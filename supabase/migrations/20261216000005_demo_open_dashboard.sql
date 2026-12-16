-- Demo only (Nithin, 16 Dec 2026): the organiser dashboard opens without a key.
-- Every organiser action is allowed for anyone who has the app's address.
-- Before going live, restore the key check from 20261215000003_alerts_dashboard.sql.
create or replace function private.org_ok(p_key text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select true;
$$;
revoke execute on function private.org_ok(text) from public, anon, authenticated;
