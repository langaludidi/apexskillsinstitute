create or replace function public.claim_faculty_website_mail(p_reference text,p_faculty_id uuid,p_email text)
returns boolean language plpgsql security definer set search_path='' as $$
declare h text;
begin
 if not exists(select 1 from public.faculty_applications a where a.application_reference=p_reference and a.faculty_id=p_faculty_id and lower(trim(a.email))=lower(trim(p_email)) and a.created_at>now()-interval '30 minutes' and a.application_status='applied' and exists(select 1 from public.faculty_documents d where d.faculty_id=a.faculty_id and d.document_type='cv')) then return false; end if;
 h:=md5(lower(trim(p_email)));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('apex-website-mail',0));
 if exists(select 1 from private.website_mail_claims where reference=p_reference) or (select count(*) from private.website_mail_claims where created_at>now()-interval '1 hour')>=40 or (select count(*) from private.website_mail_claims where recipient_hash=h and created_at>now()-interval '1 hour')>=3 then return false; end if;
 insert into private.website_mail_claims(reference,recipient_hash) values(p_reference,h); return true;
end $$;
revoke all on function public.claim_faculty_website_mail(text,uuid,text) from public;
grant execute on function public.claim_faculty_website_mail(text,uuid,text) to anon,authenticated;;
