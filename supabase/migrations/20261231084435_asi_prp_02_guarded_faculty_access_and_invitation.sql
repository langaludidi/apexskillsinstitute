-- Use the central access register rather than browser-level faculty table writes.
create function private.apex_faculty_bootstrap_impl()
returns table(user_id uuid, role public.faculty_admin_role)
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_email text:=lower(btrim(coalesce(auth.jwt()->>'email',''))); v_role public.faculty_admin_role;
begin
 if v_uid is null or not exists(select 1 from auth.users u where u.id=v_uid and u.email_confirmed_at is not null and lower(u.email)=v_email) then raise exception 'Verified identity required' using errcode='42501'; end if;
 select a.role into v_role from public.faculty_admin_allowlist a where a.email=v_email and a.active;
 if v_role is null then raise exception 'This account is not authorised for Faculty administration' using errcode='42501'; end if;
 insert into public.faculty_admin_users as fau(user_id,role,active) values(v_uid,v_role,true)
 on conflict on constraint faculty_admin_users_pkey do update set role=excluded.role,active=true,updated_at=now();
 return query select v_uid,v_role;
end$$;
revoke all on function private.apex_faculty_bootstrap_impl() from public,anon,authenticated;
grant execute on function private.apex_faculty_bootstrap_impl() to authenticated;
create or replace function public.bootstrap_faculty_admin()
returns table(user_id uuid,role public.faculty_admin_role)
language sql security invoker set search_path='' as $$select * from private.apex_faculty_bootstrap_impl()$$;
revoke all on function public.bootstrap_faculty_admin() from public,anon,authenticated;
grant execute on function public.bootstrap_faculty_admin() to authenticated;
revoke insert,update,delete on public.faculty_admin_users,public.faculty_admin_allowlist from anon,authenticated;
revoke execute on function public.apex_create_paystack_intent(uuid) from public,anon;
grant execute on function public.apex_create_paystack_intent(uuid) to authenticated;

-- A deliberate administrator invitation can be sent once per fifteen minutes per authorised email.
create table private.apex_access_invitation_attempts(email text primary key,last_requested timestamptz not null);
alter table private.apex_access_invitation_attempts enable row level security;
revoke all on private.apex_access_invitation_attempts from public,anon,authenticated;
create function private.apex_access_invite_claim_impl(p_email text)
returns boolean language plpgsql security definer set search_path='' as $$
declare e text:=lower(btrim(coalesce(p_email,''))); v_uid uuid; v_roles public.apex_admin_role[]; v_faculty public.faculty_admin_role; claimed text;
begin
 if not private.has_apex_admin_role(array['super_admin']::public.apex_admin_role[]) then raise exception 'Not authorised' using errcode='42501';end if;
 select u.id into v_uid from auth.users u where lower(u.email)=e;
 if v_uid is null then return false;end if;
 select a.roles into v_roles from public.apex_admin_users a where a.user_id=v_uid and a.is_active and lower(a.email)=e;
 select f.role into v_faculty from public.faculty_admin_allowlist f where f.email=e and f.active;
 if coalesce(cardinality(v_roles),0)=0 and v_faculty is null then return false;end if;
 perform private.apex_access_validate(e,coalesce(v_roles,'{}'::public.apex_admin_role[]),v_faculty,true);
 insert into private.apex_access_invitation_attempts as a(email,last_requested) values(e,now())
 on conflict(email) do update set last_requested=excluded.last_requested where a.last_requested<now()-interval '15 minutes'
 returning email into claimed;
 return claimed is not null;
end$$;
revoke all on function private.apex_access_invite_claim_impl(text) from public,anon,authenticated;
grant execute on function private.apex_access_invite_claim_impl(text) to authenticated;
create function public.apex_access_invite_claim(p_email text)
returns boolean language sql security invoker set search_path='' as $$select private.apex_access_invite_claim_impl(p_email)$$;
revoke all on function public.apex_access_invite_claim(text) from public,anon,authenticated;
grant execute on function public.apex_access_invite_claim(text) to authenticated;
