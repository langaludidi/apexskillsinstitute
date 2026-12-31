create table public.apex_programme_content (
 programme_code text primary key references public.apex_programmes(programme_code) on delete restrict,
 slug text not null unique,
 template_html text not null check (length(template_html) between 100 and 30000),
 copy_fields jsonb not null check (jsonb_typeof(copy_fields)='array' and jsonb_array_length(copy_fields) between 1 and 100),
 revision integer not null default 1 check (revision>0),
 updated_at timestamptz not null default now()
);
alter table public.apex_programme_content enable row level security;
revoke all on public.apex_programme_content from public,anon,authenticated;
grant select on public.apex_programme_content to anon,authenticated;
create policy apex_published_programme_content on public.apex_programme_content for select to anon,authenticated using (exists(select 1 from public.apex_programmes p where p.programme_code=apex_programme_content.programme_code and p.slug=apex_programme_content.slug and p.active));
create table private.apex_programme_content_history (
 audit_id bigint generated always as identity primary key, programme_code text not null, revision integer not null,
 previous_copy jsonb not null, actor uuid not null, changed_at timestamptz not null default now()
);
alter table private.apex_programme_content_history enable row level security;
revoke all on private.apex_programme_content_history from public,anon,authenticated;
create function private.apex_publish_programme_content_impl(p_code text,p_revision integer,p_values jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare r public.apex_programme_content%rowtype; revised jsonb; i integer; value text;
begin
 if not private.has_apex_admin_role(array['super_admin']::public.apex_admin_role[]) then raise exception 'Not authorised' using errcode='42501'; end if;
 select * into r from public.apex_programme_content where programme_code=p_code for update;
 if not found or r.revision<>p_revision then raise exception 'Content changed; reload before publishing' using errcode='40001'; end if;
 if jsonb_typeof(p_values) is distinct from 'array' or jsonb_array_length(p_values)<>jsonb_array_length(r.copy_fields) then raise exception 'Invalid content fields'; end if;
 revised:=r.copy_fields;
 for i in 0..jsonb_array_length(p_values)-1 loop
  if jsonb_typeof(p_values->i) is distinct from 'string' then raise exception 'Invalid content value'; end if;
  value:=p_values->>i;
  if length(btrim(value))<1 or length(value)>4000 then raise exception 'Content must contain 1–4000 characters'; end if;
  revised:=jsonb_set(revised,array[i::text,'text'],to_jsonb(value),false);
 end loop;
 if revised=r.copy_fields then return r.revision; end if;
 insert into private.apex_programme_content_history(programme_code,revision,previous_copy,actor) values(p_code,r.revision,r.copy_fields,auth.uid());
 update public.apex_programme_content set copy_fields=revised,revision=r.revision+1,updated_at=now() where programme_code=p_code;
 return r.revision+1;
end $$;
revoke all on function private.apex_publish_programme_content_impl(text,integer,jsonb) from public,anon,authenticated;
grant execute on function private.apex_publish_programme_content_impl(text,integer,jsonb) to authenticated;
create function public.apex_publish_programme_content(p_code text,p_revision integer,p_values jsonb) returns integer
language sql security invoker set search_path='' as $$ select private.apex_publish_programme_content_impl(p_code,p_revision,p_values) $$;
revoke all on function public.apex_publish_programme_content(text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.apex_publish_programme_content(text,integer,jsonb) to authenticated;
