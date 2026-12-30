create table if not exists private.admin_mail_attempts(reference text primary key, state text not null check(state in ('sending','accepted','failed')), attempts integer not null default 1, updated_at timestamptz not null default now());
alter table private.admin_mail_attempts enable row level security;
create or replace function public.claim_apex_admin_mail(p_kind text,p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; ref text; claimed text;
begin
 if p_kind='enrolment' then
  if not private.has_apex_admin_role(array['super_admin','admissions_manager','learner_admin']::public.apex_admin_role[]) then raise exception 'Not authorised' using errcode='42501'; end if;
  select jsonb_build_object('reference',e.enrolment_reference,'kind','enrolment','email',l.email,'name',concat(l.first_name,' ',l.surname),'programme',e.programme_title,'commencement',e.commencement_date,'amount',e.programme_fee,'enrolment_reference',e.enrolment_reference) into result from public.learner_enrolments e join public.learners l using(learner_id) where e.enrolment_id=p_id and e.enrolment_status='confirmed';
 elsif p_kind in ('document','payment') then
  if not private.has_apex_admin_role(array['super_admin','finance_admin']::public.apex_admin_role[]) then raise exception 'Not authorised' using errcode='42501'; end if;
  select jsonb_build_object('reference',d.document_number,'kind',d.document_type,'email',l.email,'name',concat(l.first_name,' ',l.surname),'programme',e.programme_title,'amount',d.amount,'date',d.document_date,'enrolment_reference',e.enrolment_reference,'fees',a.programme_fee,'paid',a.total_paid,'balance',a.balance) into result
  from public.learner_financial_documents d join public.learner_enrolments e using(enrolment_id) join public.learners l using(learner_id) left join lateral public.learner_account_search(e.enrolment_reference) a on a.enrolment_id=e.enrolment_id
  where d.status='issued' and ((p_kind='document' and d.document_id=p_id) or (p_kind='payment' and d.payment_id=p_id and d.document_type='receipt')) order by d.created_at limit 1;
 else raise exception 'Unsupported notification'; end if;
 ref:=result->>'reference';
 if ref is null or nullif(trim(result->>'email'),'') is null then return null; end if;
 insert into private.admin_mail_attempts(reference,state) values(ref,'sending')
 on conflict(reference) do update set state='sending',attempts=private.admin_mail_attempts.attempts+1,updated_at=now()
 where (private.admin_mail_attempts.state='failed' or (private.admin_mail_attempts.state='sending' and private.admin_mail_attempts.updated_at<now()-interval '15 minutes')) and private.admin_mail_attempts.attempts<5
 returning reference into claimed;
 if claimed is null then return null; end if;
 return result;
end $$;
create or replace function public.finish_apex_admin_mail(p_reference text,p_accepted boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not private.has_apex_admin_role(array['super_admin','finance_admin','admissions_manager','learner_admin']::public.apex_admin_role[]) then raise exception 'Not authorised' using errcode='42501'; end if;
 update private.admin_mail_attempts set state=case when p_accepted then 'accepted' else 'failed' end,updated_at=now() where reference=p_reference and state='sending';
end $$;
revoke all on function public.claim_apex_admin_mail(text,uuid),public.finish_apex_admin_mail(text,boolean) from public,anon;
grant execute on function public.claim_apex_admin_mail(text,uuid),public.finish_apex_admin_mail(text,boolean) to authenticated;;
