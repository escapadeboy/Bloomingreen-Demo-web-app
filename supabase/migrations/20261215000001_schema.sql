-- Bloom in Green 7.0 demo: core schema
-- Six tables. Programme data is public-read; organisers edit it (Phase 4).

create table public.stages (
  id text primary key,                 -- 'bloom', 'bush', 'prana', 'maya', 'leela', 'aix', 'after'
  name text not null,
  color text not null,
  is_music boolean not null default false,
  map_x int, map_y int,                -- pin position on the map image (Phase 3)
  sort int not null
);

create table public.programme_items (
  id text primary key,                 -- e.g. 'd2-bloom-catching'
  stage_id text references public.stages,         -- null for all-day and BiG 7.0 TBA items
  day smallint check (day between 1 and 3),       -- null for BiG 7.0 TBA items
  slot text not null default 'timed' check (slot in ('timed','all_day','tba')),
  starts_at timestamptz,
  ends_at timestamptz,
  title text not null,
  category text not null check (category in ('music','workshop','experience','conversation')),
  edition text not null default '6.0' check (edition in ('6.0','7.0')),
  approx_time boolean not null default false,     -- '~' in the source: time is our estimate
  tags text[] not null default '{}',
  blurb text,
  spotify_id text,
  original_starts_at timestamptz,      -- seed time, used by reset_demo()
  original_ends_at timestamptz,
  previous_starts_at timestamptz,      -- set when an organiser moves it
  updated_at timestamptz not null default now(),
  check ((slot = 'timed') = (starts_at is not null and ends_at is not null))
);

create index programme_items_day_idx on public.programme_items (day, starts_at);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  kind text not null check (kind in ('info','change','weather','safety')),
  item_id text references public.programme_items on delete set null,
  created_at timestamptz not null default now()
);

create table public.picks (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  item_id text not null references public.programme_items on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table public.events (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid(),
  kind text not null check (kind in ('open','preview','save','unsave','share','open_modal')),
  item_id text,
  source text,                         -- where an open_modal came from: schedule, map, alert, share, next_up
  created_at timestamptz not null default now()
);

create index events_kind_idx on public.events (kind, created_at);

create table public.organisers (
  user_id uuid primary key references auth.users on delete cascade
);

-- Helper: is the caller an organiser?
create or replace function public.is_organiser()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.organisers o where o.user_id = (select auth.uid()));
$$;

-- Row-level security
alter table public.stages enable row level security;
alter table public.programme_items enable row level security;
alter table public.alerts enable row level security;
alter table public.picks enable row level security;
alter table public.events enable row level security;
alter table public.organisers enable row level security;

-- stages, programme_items, alerts: anyone reads; organisers write
create policy "stages readable" on public.stages for select using (true);
create policy "stages organiser write" on public.stages for all
  using ((select public.is_organiser())) with check ((select public.is_organiser()));

create policy "programme readable" on public.programme_items for select using (true);
create policy "programme organiser write" on public.programme_items for all
  using ((select public.is_organiser())) with check ((select public.is_organiser()));

create policy "alerts readable" on public.alerts for select using (true);
create policy "alerts organiser write" on public.alerts for all
  using ((select public.is_organiser())) with check ((select public.is_organiser()));

-- picks: own rows only; organisers read all
create policy "picks own read" on public.picks for select
  using (user_id = (select auth.uid()) or (select public.is_organiser()));
create policy "picks own insert" on public.picks for insert
  with check (user_id = (select auth.uid()));
create policy "picks own delete" on public.picks for delete
  using (user_id = (select auth.uid()));

-- events: insert own; only organisers read
create policy "events own insert" on public.events for insert
  with check (user_id = (select auth.uid()));
create policy "events organiser read" on public.events for select
  using ((select public.is_organiser()));

-- organisers: no policies, so nobody reads or writes it from the app

-- Realtime
alter publication supabase_realtime add table public.programme_items, public.alerts, public.picks, public.events;

-- reset_demo(): organisers only. Clears picks, events, alerts; restores set times.
create or replace function public.reset_demo()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_organiser() then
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
