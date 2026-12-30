-- Plan with friends: a small group (up to six) sees each other's picks on the Schedule and can nudge
-- each other. Purely additive: nothing the current app uses changes.
-- The tables have RLS and no policies, so they are only reached through the functions below.
-- User ids never leave the database: friends are known by a member id, a name and a colour.

create table if not exists public.plan_groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z2-9]{8}$'),
  channel uuid not null default gen_random_uuid(),   -- realtime topic; changes when someone leaves
  created_at timestamptz not null default now()
);
create table if not exists public.plan_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.plan_groups on delete cascade,
  user_id uuid not null unique references auth.users on delete cascade,  -- one group at a time
  name text not null check (char_length(name) between 1 and 20),
  color smallint not null check (color between 0 and 5),
  owner boolean not null default false,
  joined_at timestamptz not null default clock_timestamp(),
  unique (group_id, color)
);
create table if not exists public.plan_nudges (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.plan_groups on delete cascade,
  member_id uuid not null references public.plan_members on delete cascade,
  body text not null check (char_length(body) between 1 and 100),
  item_id text references public.programme_items on delete set null,
  is_reply boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists plan_nudges_group on public.plan_nudges (group_id, created_at);
alter table public.plan_groups enable row level security;
alter table public.plan_members enable row level security;
alter table public.plan_nudges enable row level security;
revoke all on public.plan_groups, public.plan_members, public.plan_nudges from anon, authenticated;

/* ---------- Helpers ---------- */

create or replace function private.clean_name(p text)
returns text language sql immutable set search_path = ''
as $$ select left(btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g')), 20) $$;

create or replace function private.new_group_code()
returns text language plpgsql volatile set search_path = ''
as $$
declare
  alphabet constant text := 'abcdefghijkmnpqrstuvwxyz23456789';
  bytes bytea;
  i int;
  c text;
begin
  loop
    bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    c := '';
    -- 32 letters, so five bits a byte. Skip bytes 6 and 8: a uuid fixes some of their bits.
    foreach i in array array[0,1,2,3,4,5,9,10] loop
      c := c || substr(alphabet, 1 + (get_byte(bytes, i) & 31), 1);
    end loop;
    exit when not exists (select 1 from public.plan_groups g where g.code = c);
  end loop;
  return c;
end $$;

-- The wanted colour if free, else the first free one. Null when the group is full.
create or replace function private.free_color(p_group uuid, p_want int, p_self uuid default null)
returns int language sql stable set search_path = ''
as $$
  select c from generate_series(0, 5) c
   where not exists (select 1 from public.plan_members m where m.group_id = p_group and m.color = c and m.id is distinct from p_self)
   order by (c = p_want) desc nulls last, c limit 1
$$;

-- Tell a group's phones something changed. Never lets a realtime problem undo the write itself.
create or replace function private.tell_group(p_group uuid, p_event text, p_payload jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare ch uuid;
begin
  select g.channel into ch from public.plan_groups g where g.id = p_group;
  if ch is not null then
    perform realtime.send(p_payload, p_event, 'group:' || ch::text, true);
  end if;
exception when others then
  raise warning 'tell_group: %', sqlerrm;
end $$;

-- The caller's group topic, for the realtime policy.
create or replace function private.my_group_topic()
returns text language sql stable security definer set search_path = ''
as $$
  select 'group:' || g.channel::text from public.plan_members m join public.plan_groups g on g.id = m.group_id
   where m.user_id = (select auth.uid())
$$;

-- Everything a member's phone needs to draw the group.
create or replace function private.group_state(p_uid uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'code', g.code,
    'topic', 'group:' || g.channel::text,
    'me', me.id,
    'members', (
      select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'color', m.color, 'owner', m.owner,
               'picks', (select coalesce(jsonb_agg(p.item_id order by p.item_id), '[]'::jsonb) from public.picks p where p.user_id = m.user_id))
               order by m.joined_at)
        from public.plan_members m where m.group_id = g.id),
    'nudges', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
        select n.id, n.member_id as member, n.body, n.item_id, n.is_reply, n.created_at
          from public.plan_nudges n
         where n.group_id = g.id and n.created_at > now() - interval '1 day' and n.created_at >= me.joined_at
         order by n.created_at desc limit 50) x))
    from public.plan_members me join public.plan_groups g on g.id = me.group_id
   where me.user_id = p_uid
$$;

-- Take a member out. The channel changes so their phone can't keep listening, the next person takes
-- over if they started the group, and an empty group is deleted.
create or replace function private.drop_member(p_member uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare gone public.plan_members;
begin
  delete from public.plan_members where id = p_member returning * into gone;
  if gone.id is null then return; end if;
  if not exists (select 1 from public.plan_members m where m.group_id = gone.group_id) then
    delete from public.plan_groups where id = gone.group_id;
    return;
  end if;
  if gone.owner then
    update public.plan_members set owner = true
     where id = (select m.id from public.plan_members m where m.group_id = gone.group_id order by m.joined_at limit 1);
  end if;
  perform private.tell_group(gone.group_id, 'members', '{}'::jsonb);
  update public.plan_groups set channel = gen_random_uuid() where id = gone.group_id;
end $$;

revoke execute on function private.clean_name(text), private.new_group_code(), private.free_color(uuid, int, uuid),
  private.tell_group(uuid, text, jsonb), private.my_group_topic(), private.group_state(uuid), private.drop_member(uuid)
  from public, anon, authenticated;
grant execute on function private.my_group_topic() to authenticated;

/* ---------- What the app calls ---------- */

create or replace function public.my_group()
returns jsonb language sql stable security definer set search_path = ''
as $$ select private.group_state((select auth.uid())) $$;

-- Make a group, or return the one I'm in.
create or replace function public.create_group(p_name text, p_color int)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); nm text := private.clean_name(p_name); gid uuid;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if nm = '' then raise exception 'name needed'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if not exists (select 1 from public.plan_members m where m.user_id = uid) then
    perform private.throttle('group:' || uid::text, 10, interval '1 hour');
    insert into public.plan_groups (code) values (private.new_group_code()) returning id into gid;
    insert into public.plan_members (group_id, user_id, name, color, owner) values (gid, uid, nm, private.free_color(gid, p_color), true);
  end if;
  return private.group_state(uid);
end $$;

-- What a link shows before joining: names, colours and picks. Limited, so codes can't be guessed.
create or replace function public.peek_group(p_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); gid uuid;
begin
  if uid is null then raise exception 'sign in first'; end if;
  perform private.throttle('peek:' || uid::text, 30, interval '1 minute');
  select g.id into gid from public.plan_groups g where g.code = lower(p_code);
  if gid is null then return null; end if;
  return jsonb_build_object(
    'joined', exists (select 1 from public.plan_members m where m.group_id = gid and m.user_id = uid),
    'members', (select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'color', m.color, 'owner', m.owner,
        'picks', (select coalesce(jsonb_agg(p.item_id), '[]'::jsonb) from public.picks p where p.user_id = m.user_id)) order by m.joined_at)
      from public.plan_members m where m.group_id = gid));
end $$;

create or replace function public.join_group(p_code text, p_name text, p_color int)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); nm text := private.clean_name(p_name); gid uuid; old public.plan_members; c int; mid uuid;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if nm = '' then raise exception 'name needed'; end if;
  perform private.throttle('join:' || uid::text, 20, interval '1 minute');
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  -- The row lock makes two people joining at once take turns, so six stays six.
  select g.id into gid from public.plan_groups g where g.code = lower(p_code) for update;
  if gid is null then raise exception 'group not found'; end if;
  select * into old from public.plan_members m where m.user_id = uid;
  if old.group_id = gid then return private.group_state(uid); end if;
  c := private.free_color(gid, p_color);
  if c is null then raise exception 'group full'; end if;
  if old.id is not null then perform private.drop_member(old.id); end if;
  insert into public.plan_members (group_id, user_id, name, color) values (gid, uid, nm, c) returning id into mid;
  perform private.tell_group(gid, 'members', jsonb_build_object('joined', mid));
  return private.group_state(uid);
end $$;

create or replace function public.update_me(p_name text, p_color int)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); nm text := private.clean_name(p_name); me public.plan_members;
begin
  if nm = '' then raise exception 'name needed'; end if;
  perform private.throttle('me:' || uid::text, 20, interval '1 minute');
  select * into me from public.plan_members m where m.user_id = uid;
  if me.id is null then return null; end if;
  perform 1 from public.plan_groups g where g.id = me.group_id for update;
  update public.plan_members set name = nm, color = private.free_color(me.group_id, p_color, me.id) where id = me.id;
  perform private.tell_group(me.group_id, 'members', '{}'::jsonb);
  return private.group_state(uid);
end $$;

create or replace function public.leave_group()
returns void language plpgsql security definer set search_path = ''
as $$
declare mid uuid;
begin
  select m.id into mid from public.plan_members m where m.user_id = auth.uid();
  if mid is not null then perform private.drop_member(mid); end if;
end $$;

-- Whoever started the group can take someone out. The code changes too, so the old link stops working.
create or replace function public.remove_member(p_member uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare me public.plan_members;
begin
  select * into me from public.plan_members m where m.user_id = auth.uid();
  if me.id is null or not me.owner or me.id = p_member
     or not exists (select 1 from public.plan_members m where m.id = p_member and m.group_id = me.group_id) then
    raise exception 'not allowed';
  end if;
  perform private.drop_member(p_member);
  update public.plan_groups set code = private.new_group_code() where id = me.group_id;
  return private.group_state(auth.uid());
end $$;

-- A nudge to everyone in the group: one every 30 seconds each; quick replies have their own limit.
create or replace function public.send_nudge(p_body text, p_item text default null, p_reply boolean default false)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare me public.plan_members; n public.plan_nudges; b text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g')); out jsonb;
begin
  select * into me from public.plan_members m where m.user_id = auth.uid();
  if me.id is null then raise exception 'not in a group'; end if;
  if b = '' or char_length(b) > 100 then raise exception 'message must be 1 to 100 characters'; end if;
  if p_reply then perform private.throttle('reply:' || me.user_id::text, 10, interval '1 minute');
  else perform private.throttle('nudge:' || me.user_id::text, 1, interval '30 seconds');
  end if;
  delete from public.plan_nudges where created_at < now() - interval '1 day';
  insert into public.plan_nudges (group_id, member_id, body, item_id, is_reply)
  values (me.group_id, me.id, b, (select i.id from public.programme_items i where i.id = p_item), coalesce(p_reply, false)) returning * into n;
  out := jsonb_build_object('id', n.id, 'member', n.member_id, 'body', n.body, 'item_id', n.item_id, 'is_reply', n.is_reply, 'created_at', n.created_at);
  perform private.tell_group(me.group_id, 'nudge', out);
  return out;
end $$;

-- Totals for the dashboard: no names.
create or replace function public.org_group_stats(p_key text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.org_ok(p_key) then raise exception 'organisers only'; end if;
  return jsonb_build_object(
    'groups', (select count(*) from public.plan_groups),
    'people', (select count(*) from public.plan_members),
    'friend_saves', (select count(*) from public.events e where e.kind = 'save' and e.source = 'friends'));
end $$;

revoke execute on function public.my_group(), public.create_group(text, int), public.peek_group(text), public.join_group(text, text, int),
  public.update_me(text, int), public.leave_group(), public.remove_member(uuid), public.send_nudge(text, text, boolean), public.org_group_stats(text) from public, anon;
grant execute on function public.my_group(), public.create_group(text, int), public.peek_group(text), public.join_group(text, text, int),
  public.update_me(text, int), public.leave_group(), public.remove_member(uuid), public.send_nudge(text, text, boolean) to authenticated;
grant execute on function public.org_group_stats(text) to anon, authenticated;

/* ---------- Live updates ---------- */

-- A pick added or removed by someone in a group reaches the others' phones.
create or replace function private.picks_to_group()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare me public.plan_members; r public.picks := coalesce(new, old);
begin
  select * into me from public.plan_members m where m.user_id = r.user_id;
  if me.id is not null then
    perform private.tell_group(me.group_id, 'pick', jsonb_build_object('member', me.id, 'item', r.item_id, 'on', tg_op = 'INSERT'));
  end if;
  return null;
end $$;
revoke execute on function private.picks_to_group() from public, anon, authenticated;
drop trigger if exists picks_to_group on public.picks;
create trigger picks_to_group after insert or delete on public.picks for each row execute function private.picks_to_group();

-- Only a group's members can listen to its channel, and nobody can post to it from the app.
drop policy if exists "group members listen" on realtime.messages;
create policy "group members listen" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast' and (select realtime.topic()) = (select private.my_group_topic()));
