-- The 6.0 acts replaced by the BiG 7.0 lineup are "retired": hidden, and they stay hidden when the
-- organisers press Reset demo (which used to unhide everything).
alter table public.programme_items add column if not exists retired boolean not null default false;

update public.programme_items set retired = true, hidden = true where id in (
  'd1-bush-pulse','d1-bush-akaj','d1-bush-nicky','d1-bush-kohra','d1-bloom-giddy','d1-bloom-gowwli',
  'd1-bloom-bottlesmoker','d1-bloom-hang','d1-bloom-nasiri','d2-bush-amrit','d2-bush-fernanda',
  'd2-bush-sensient','d2-bush-merkaba','d2-bloom-hang-sunrise','d2-bloom-daira','d2-bloom-izadora',
  'd2-bloom-catching','d2-bloom-calm','d3-bush-halya','d3-bush-lunatic','d3-bush-brewed','d3-bush-nitin',
  'd3-bush-braindrop','d3-bloom-snax','d3-bloom-sahil','d3-bloom-symbolico','d3-bloom-shtuby'
);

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
         previous_starts_at = null, hidden = retired, cancelled = false, org_note = null, updated_at = now();
end;
$$;
