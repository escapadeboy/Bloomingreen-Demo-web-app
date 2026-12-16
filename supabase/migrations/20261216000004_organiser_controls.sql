-- Organiser control over what attendees see:
--   * hide a set from the app, mark it cancelled, add a short note to it
--   * one pinned notice at the top of Discover and Schedule
--   * take back an alert that was sent by mistake
-- All writes go through security-definer functions checked by private.org_ok().

alter table public.programme_items
  add column if not exists hidden boolean not null default false,
  add column if not exists cancelled boolean not null default false,
  add column if not exists org_note text check (char_length(org_note) <= 120);

create table if not exists public.notice (
  id smallint primary key default 1 check (id = 1),
  body text not null check (char_length(body) between 1 and 160),
  updated_at timestamptz not null default now()
);
alter table public.notice enable row level security;
create policy "notice readable" on public.notice for select using (true);
create policy "notice organiser write" on public.notice for all
  using ((select private.is_organiser())) with check ((select private.is_organiser()));
alter publication supabase_realtime add table public.notice;

-- Show/hide, cancel/restore, note. Cancelling can tell everyone.
create or replace function public.org_update_item(
  p_key text, p_item text, p_hidden boolean, p_cancelled boolean, p_note text, p_notify boolean default true)
returns void
language plpgsql security definer set search_path = ''
as $$
declare it public.programme_items;
begin
  if not private.org_ok(p_key) then raise exception 'organisers only'; end if;
  select * into it from public.programme_items where id = p_item;
  if not found then raise exception 'no such item'; end if;
  update public.programme_items
     set hidden = coalesce(p_hidden, hidden),
         cancelled = coalesce(p_cancelled, cancelled),
         org_note = nullif(left(btrim(coalesce(p_note, '')), 120), ''),
         updated_at = now()
   where id = p_item;
  if p_notify and coalesce(p_cancelled, false) and not it.cancelled then
    insert into public.alerts (title, body, kind, item_id)
    values (it.title || ' is cancelled', 'Sorry, this one won’t happen. Tap to check your plan.', 'change', p_item);
  end if;
end;
$$;

create or replace function public.org_set_notice(p_key text, p_body text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.org_ok(p_key) then raise exception 'organisers only'; end if;
  if nullif(btrim(coalesce(p_body, '')), '') is null then
    delete from public.notice where id = 1;
  else
    insert into public.notice (id, body, updated_at) values (1, left(btrim(p_body), 160), now())
    on conflict (id) do update set body = excluded.body, updated_at = now();
  end if;
end;
$$;

create or replace function public.org_delete_alert(p_key text, p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.org_ok(p_key) then raise exception 'organisers only'; end if;
  delete from public.alerts where id = p_id;
end;
$$;

-- Reset also clears the new controls.
create or replace function public.org_reset_demo(p_key text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.org_ok(p_key) then raise exception 'organisers only'; end if;
  delete from public.picks where true;
  delete from public.events where true;
  delete from public.alerts where true;
  delete from public.notice where true;
  update public.programme_items
     set starts_at = coalesce(original_starts_at, starts_at), ends_at = coalesce(original_ends_at, ends_at),
         previous_starts_at = null, hidden = false, cancelled = false, org_note = null, updated_at = now();
end;
$$;

revoke execute on function public.org_update_item(text, text, boolean, boolean, text, boolean) from public;
revoke execute on function public.org_set_notice(text, text) from public;
revoke execute on function public.org_delete_alert(text, uuid) from public;
grant execute on function public.org_update_item(text, text, boolean, boolean, text, boolean) to anon, authenticated;
grant execute on function public.org_set_notice(text, text) to anon, authenticated;
grant execute on function public.org_delete_alert(text, uuid) to anon, authenticated;
