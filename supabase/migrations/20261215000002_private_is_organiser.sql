-- Move is_organiser() out of the exposed API schema (Supabase security advisor).
-- RLS policies keep working: they reference the function by id, not by name.
create schema if not exists private;
grant usage on schema private to anon, authenticated;
alter function public.is_organiser() set schema private;
revoke execute on function private.is_organiser() from public;
grant execute on function private.is_organiser() to anon, authenticated;

create or replace function public.reset_demo()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_organiser() then
    raise exception 'organisers only';
  end if;
  delete from public.picks where true;
  delete from public.events where true;
  delete from public.alerts where true;
  update public.programme_items
     set starts_at = original_starts_at,
         ends_at = original_ends_at,
         previous_starts_at = null,
         updated_at = now()
   where slot = 'timed';
end;
$$;
revoke execute on function public.reset_demo() from public, anon;
grant execute on function public.reset_demo() to authenticated;
