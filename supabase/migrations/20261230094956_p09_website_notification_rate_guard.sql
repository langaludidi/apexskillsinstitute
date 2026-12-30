create table if not exists private.website_mail_claims (
  reference text primary key, recipient_hash text not null, created_at timestamptz not null default now()
);
alter table private.website_mail_claims enable row level security;
create index if not exists website_mail_claims_time_idx on private.website_mail_claims(created_at);
create index if not exists website_mail_claims_recipient_idx on private.website_mail_claims(recipient_hash,created_at);
create or replace function public.claim_website_mail(p_kind text,p_reference text,p_application_id uuid default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare email_address text; h text;
begin
  if p_kind='learner' then
    select a.email into email_address from public.learner_applications a where a.application_reference=p_reference and a.application_id=p_application_id and a.created_at>now()-interval '10 minutes';
  elsif p_kind='enquiry' then
    select e.email into email_address from public.public_enquiries e where e.reference=p_reference and e.submitted_at>now()-interval '10 minutes';
  else return false;
  end if;
  if email_address is null then return false; end if;
  h:=md5(lower(trim(email_address)));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('apex-website-mail',0));
  if exists(select 1 from private.website_mail_claims where reference=p_reference) then return false; end if;
  if (select count(*) from private.website_mail_claims where created_at>now()-interval '1 hour')>=40 or
     (select count(*) from private.website_mail_claims where recipient_hash=h and created_at>now()-interval '1 hour')>=3 then return false; end if;
  insert into private.website_mail_claims(reference,recipient_hash) values(p_reference,h);
  return true;
end $$;
revoke all on function public.claim_website_mail(text,text,uuid) from public;
grant execute on function public.claim_website_mail(text,text,uuid) to anon,authenticated;;
