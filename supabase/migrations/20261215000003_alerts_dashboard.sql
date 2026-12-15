-- Phase 4: alerts, dashboard counts and organiser actions without a login screen.
--
-- Organiser actions run through security-definer functions. Each one accepts EITHER a signed-in
-- organiser (private.is_organiser()) OR the demo organiser link key. Only a SHA-256 hash of the key
-- is stored (inserted outside migrations, so it is never in the repo).
-- Attendee counts don't need sign-up: each phone has a random device id (no personal data).

create extension if not exists pgcrypto with schema extensions;

create table if not exists private.org_keys (
  key_hash text primary key,
  created_at timestamptz not null default now()
);
revoke all on private.org_keys from public, anon, authenticated;

create or replace function private.org_ok(p_key text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_organiser()
      or exists (
        select 1 from private.org_keys k
        where k.key_hash = encode(extensions.digest(coalesce(p_key, ''), 'sha256'), 'hex')
      );
$$;
revoke execute on function private.org_ok(text) from public, anon, authenticated;

-- Events: a device id instead of an account.
alter table public.events add column if not exists device_id uuid;
alter table public.events alter column user_id drop not null;
create index if not exists events_device_idx on public.events (device_id);

create or replace function public.log_event(p_device uuid, p_kind text, p_item text default null, p_source text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_kind not in ('open','preview','save','unsave','share','open_modal') then
    raise exception 'bad kind';
  end if;
  if p_item is not null and not exists (select 1 from public.programme_items where id = p_item) then
    return;
  end if;
  insert into public.events (user_id, device_id, kind, item_id, source)
  values (auth.uid(), p_device, p_kind, p_item, left(p_source, 20));
end;
$$;
revoke execute on function public.log_event(uuid, text, text, text) from public;
grant execute on function public.log_event(uuid, text, text, text) to anon, authenticated;

-- Send an alert to every phone.
create or replace function public.org_send_alert(p_key text, p_title text, p_body text, p_kind text default 'info', p_item text default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare new_id uuid;
begin
  if not private.org_ok(p_key) then raise exception 'organisers only'; end if;
  insert into public.alerts (title, body, kind, item_id)
  values (left(p_title, 80), left(p_body, 280), p_kind, p_item)
  returning id into new_id;
  return new_id;
end;
$$;

-- Move a set to a new start time (keeps its length); remembers the time before the first move.
create or replace function public.org_move_item(p_key text, p_item text, p_starts timestamptz, p_notify boolean default true)
returns void
language plpgsql security definer set search_path = ''
as $$
declare it public.programme_items;
declare new_end timestamptz;
begin
  if not private.org_ok(p_key) then raise exception 'organisers only'; end if;
  select * into it from public.programme_items where id = p_item and slot = 'timed';
  if not found then raise exception 'no such timed item'; end if;
  new_end := p_starts + (it.ends_at - it.starts_at);
  update public.programme_items
     set previous_starts_at = coalesce(previous_starts_at, starts_at),
         starts_at = p_starts,
         ends_at = new_end,
         updated_at = now()
   where id = p_item;
  if p_notify then
    insert into public.alerts (title, body, kind, item_id)
    values (
      it.title || ' has moved',
      'Now ' || to_char(p_starts at time zone 'Asia/Kolkata', 'FMHH12:MI AM') || ', was ' ||
        to_char(it.starts_at at time zone 'Asia/Kolkata', 'FMHH12:MI AM') || '. Tap to check your plan.',
      'change', p_item
    );
  end if;
end;
$$;

-- Live numbers for the dashboard (totals only).
create or replace function public.org_stats(p_key text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.org_ok(p_key) then raise exception 'organisers only'; end if;
  return jsonb_build_object(
    'devices', (select count(distinct device_id) from public.events),
    'opens', (select count(*) from public.events where kind = 'open'),
    'previews', (select count(*) from public.events where kind = 'preview'),
    'saves', (select count(*) filter (where kind = 'save') - count(*) filter (where kind = 'unsave') from public.events),
    'shares', (select count(*) from public.events where kind = 'share'),
    'top', coalesce((
      select jsonb_agg(t order by t.net desc, t.item_id)
      from (
        select item_id,
               count(*) filter (where kind = 'save') - count(*) filter (where kind = 'unsave') as net,
               count(*) filter (where kind = 'preview') as previews
          from public.events
         where item_id is not null
         group by item_id
        having count(*) filter (where kind = 'save') - count(*) filter (where kind = 'unsave') > 0
            or count(*) filter (where kind = 'preview') > 0
         order by 2 desc, 3 desc
         limit 10
      ) t), '[]'::jsonb),
    'paths', coalesce((
      select jsonb_object_agg(source, n) from (
        select source, count(*) as n from public.events where kind = 'open_modal' and source is not null group by source
      ) p), '{}'::jsonb)
  );
end;
$$;

create or replace function public.org_reset_demo(p_key text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.org_ok(p_key) then raise exception 'organisers only'; end if;
  delete from public.picks where true;
  delete from public.events where true;
  delete from public.alerts where true;
  update public.programme_items
     set starts_at = original_starts_at, ends_at = original_ends_at, previous_starts_at = null, updated_at = now()
   where slot = 'timed';
end;
$$;

revoke execute on function public.org_send_alert(text, text, text, text, text) from public;
revoke execute on function public.org_move_item(text, text, timestamptz, boolean) from public;
revoke execute on function public.org_stats(text) from public;
revoke execute on function public.org_reset_demo(text) from public;
grant execute on function public.org_send_alert(text, text, text, text, text) to anon, authenticated;
grant execute on function public.org_move_item(text, text, timestamptz, boolean) to anon, authenticated;
grant execute on function public.org_stats(text) to anon, authenticated;
grant execute on function public.org_reset_demo(text) to anon, authenticated;
