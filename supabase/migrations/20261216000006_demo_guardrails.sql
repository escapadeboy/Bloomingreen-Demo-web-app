-- Guardrails while the demo dashboard is open without a key (see 20261216000005).
-- Anyone with the link can use the dashboard, so the database itself limits how fast
-- things can change and how much can pile up. Triggers run whatever path the write takes.

create table if not exists private.rate_log (
  bucket text not null,
  at timestamptz not null default now()
);
create index if not exists rate_log_bucket_at on private.rate_log (bucket, at);

-- Raises "slow down" if `bucket` has been hit `max_hits` times inside `win`.
create or replace function private.throttle(bucket text, max_hits int, win interval)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from private.rate_log where at < now() - interval '1 day';
  if (select count(*) from private.rate_log r where r.bucket = throttle.bucket and r.at > now() - win) >= max_hits then
    raise exception 'Slow down: too many changes in a short time. Try again in a minute.' using errcode = 'P0001';
  end if;
  insert into private.rate_log (bucket) values (throttle.bucket);
end;
$$;
revoke execute on function private.throttle(text, int, interval) from public, anon, authenticated;

-- Alerts: at most 6 a minute, and only the latest 50 are kept.
create or replace function private.guard_alerts()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform private.throttle('alert', 6, interval '1 minute');
  return new;
end;
$$;
create or replace function private.trim_alerts()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.alerts where id in (select id from public.alerts order by created_at desc offset 50);
  return null;
end;
$$;
drop trigger if exists guard_alerts on public.alerts;
create trigger guard_alerts before insert on public.alerts for each row execute function private.guard_alerts();
drop trigger if exists trim_alerts on public.alerts;
create trigger trim_alerts after insert on public.alerts for each statement execute function private.trim_alerts();

-- Pinned notice: at most 10 changes a minute.
create or replace function private.guard_notice()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform private.throttle('notice', 10, interval '1 minute');
  return coalesce(new, old);
end;
$$;
drop trigger if exists guard_notice on public.notice;
create trigger guard_notice before insert or update or delete on public.notice for each statement execute function private.guard_notice();

-- Programme edits (move, hide, cancel, note): at most 30 a minute.
create or replace function private.guard_programme()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform private.throttle('programme', 30, interval '1 minute');
  return null;
end;
$$;
drop trigger if exists guard_programme on public.programme_items;
create trigger guard_programme before update on public.programme_items for each statement execute function private.guard_programme();

-- Reset demo (the only thing that deletes events): once every 5 minutes.
create or replace function private.guard_reset()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform private.throttle('reset', 1, interval '5 minutes');
  return null;
end;
$$;
drop trigger if exists guard_reset on public.events;
create trigger guard_reset before delete on public.events for each statement execute function private.guard_reset();

-- Usage counts: each phone may log at most 200 events an hour; extra ones are quietly dropped.
create or replace function private.guard_events()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.events e where e.device_id = new.device_id and e.created_at > now() - interval '1 hour') >= 200 then
    return null;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_events on public.events;
create trigger guard_events before insert on public.events for each row execute function private.guard_events();
create index if not exists events_device_at on public.events (device_id, created_at);
