-- Recheck the registered identity and current allowlist at every privileged operation.
create or replace function private.is_apex_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
 select exists (
   select 1 from public.apex_admin_users a join auth.users u on u.id=a.user_id
   where a.user_id=auth.uid() and a.is_active and u.email_confirmed_at is not null
   and lower(a.email)=lower(u.email)
   and lower(a.email)=lower(btrim(coalesce(auth.jwt()->>'email','')))
 );
$$;
create or replace function private.has_apex_admin_role(p_roles public.apex_admin_role[])
returns boolean language sql stable security definer set search_path = ''
as $$
 select private.is_apex_admin() and exists (
   select 1 from public.apex_admin_users a where a.user_id=auth.uid() and a.roles && p_roles
 );
$$;
create or replace function private.is_faculty_admin(p_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path = ''
as $$
 select p_user_id=auth.uid() and exists (
   select 1 from public.faculty_admin_users f join auth.users u on u.id=f.user_id
   join public.faculty_admin_allowlist a on lower(a.email)=lower(u.email) and a.active and a.role=f.role
   where f.user_id=p_user_id and f.active and u.email_confirmed_at is not null
   and lower(u.email)=lower(btrim(coalesce(auth.jwt()->>'email','')))
 );
$$;
create or replace function private.has_faculty_admin_role(required_roles public.faculty_admin_role[])
returns boolean language sql stable security definer set search_path = ''
as $$
 select private.is_faculty_admin() and exists (
   select 1 from public.faculty_admin_users f where f.user_id=auth.uid() and f.role=any(required_roles)
 );
$$;
