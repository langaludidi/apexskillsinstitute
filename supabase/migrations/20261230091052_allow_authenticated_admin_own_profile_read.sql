-- Allow the logged-in role to read its own active profile through existing RLS.
-- Anonymous and write permissions remain unchanged.
grant select on table public.apex_admin_users to authenticated;
