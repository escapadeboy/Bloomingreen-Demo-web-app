-- Share links that stay current: /p/<code> shows the sharer's plan as it is now,
-- read from their picks, instead of a snapshot baked into the link.

create table if not exists public.plan_shares (
  code text primary key check (code ~ '^[a-z2-9]{8}$'),
  user_id uuid not null unique references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.plan_shares enable row level security;
-- No policies: the table is only reached through the two functions below.

-- The caller's share code, made once and reused.
create or replace function public.share_my_plan()
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  c text;
  alphabet constant text := 'abcdefghijkmnpqrstuvwxyz23456789';
begin
  if uid is null then raise exception 'sign in first'; end if;
  select code into c from public.plan_shares where user_id = uid;
  if c is not null then return c; end if;
  loop
    c := '';
    for i in 1..8 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    begin
      insert into public.plan_shares (code, user_id) values (c, uid);
      return c;
    exception when unique_violation then
      select code into c from public.plan_shares where user_id = uid;
      if c is not null then return c; end if;
    end;
  end loop;
end;
$$;
revoke execute on function public.share_my_plan() from public, anon;
grant execute on function public.share_my_plan() to authenticated;

-- The item ids in a shared plan (nothing about the person). Null if the code is unknown.
create or replace function public.shared_plan(p_code text)
returns text[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(p.item_id order by p.item_id) filter (where p.item_id is not null), '{}')
    from public.plan_shares s
    left join public.picks p on p.user_id = s.user_id
   where s.code = lower(p_code)
  having count(s.code) > 0;
$$;
revoke execute on function public.shared_plan(text) from public;
grant execute on function public.shared_plan(text) to anon, authenticated;
