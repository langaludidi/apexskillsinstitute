create table if not exists private.apex_paystack_config (singleton boolean primary key default true check(singleton), secret_hash text not null);
create table if not exists private.apex_paystack_intents (token uuid primary key default gen_random_uuid(), reference text unique not null default ('APX-'||gen_random_uuid()::text), enrolment_id uuid not null references public.learner_enrolments(enrolment_id), email text not null, amount_minor bigint not null check(amount_minor>0), currency text not null default 'ZAR' check(currency='ZAR'), created_at timestamptz not null default now(), payment_id uuid unique references public.learner_payments(payment_id), provider_id text unique, paid_at timestamptz);
create or replace function private.apex_paystack_worker(p_secret text) returns boolean language sql security definer set search_path=pg_catalog,private as $$
select coalesce(length(p_secret)>=64 and exists(select 1 from private.apex_paystack_config where secret_hash=encode(sha256(convert_to(p_secret,'UTF8')),'hex')),false) $$;
create or replace function public.apex_create_paystack_intent(p_enrolment_id uuid) returns jsonb language plpgsql security definer set search_path=public,private,auth,pg_catalog as $$
declare a record; i private.apex_paystack_intents%rowtype; minor bigint; begin
if not private.has_apex_admin_role(array['super_admin','finance_admin']::public.apex_admin_role[]) then raise exception 'Not authorised'; end if;
perform 1 from public.learner_enrolments where enrolment_id=p_enrolment_id for update;
select * into a from public.learner_account_search(null) where enrolment_id=p_enrolment_id;
if not found or a.enrolment_status not in ('confirmed','active','completed') or a.balance<=0 or a.email is null then raise exception 'No eligible outstanding balance'; end if;
minor:=round(a.balance*100);
select * into i from private.apex_paystack_intents where enrolment_id=p_enrolment_id and payment_id is null and amount_minor=minor and email=a.email order by created_at desc limit 1;
if not found then insert into private.apex_paystack_intents(enrolment_id,email,amount_minor) values(p_enrolment_id,a.email,minor) returning * into i; end if;
return jsonb_build_object('token',i.token,'reference',i.reference,'amount_minor',i.amount_minor);
end $$;
create or replace function public.apex_get_paystack_intent(p_secret text,p_token uuid default null,p_reference text default null) returns jsonb language plpgsql security definer set search_path=public,private,pg_catalog as $$
declare i private.apex_paystack_intents%rowtype; bal numeric; st text; begin
if not private.apex_paystack_worker(p_secret) then raise exception 'Not authorised'; end if;
select * into i from private.apex_paystack_intents where (p_token is not null and token=p_token) or (p_reference is not null and reference=p_reference);
if not found then return null; end if;
select e.enrolment_status::text,greatest(coalesce(e.programme_fee,0)-coalesce((select sum(amount) from public.learner_payments where enrolment_id=e.enrolment_id and payment_status='posted'),0)-coalesce((select sum(case when adjustment_type in ('credit','waiver','concession') then amount else -amount end) from public.learner_account_adjustments where enrolment_id=e.enrolment_id and status='posted'),0),0) into st,bal from public.learner_enrolments e where e.enrolment_id=i.enrolment_id;
return jsonb_build_object('reference',i.reference,'amount_minor',i.amount_minor,'currency',i.currency,'email',i.email,'paid',i.payment_id is not null,'eligible',st in ('confirmed','active','completed') and round(bal*100)=i.amount_minor);
end $$;
create or replace function public.apex_settle_paystack_intent(p_secret text,p_reference text,p_amount_minor bigint,p_currency text,p_provider_id text,p_method text) returns jsonb language plpgsql security definer set search_path=public,private,pg_catalog as $$
declare i private.apex_paystack_intents%rowtype; pid uuid; receipt text; begin
if not private.apex_paystack_worker(p_secret) then raise exception 'Not authorised'; end if;
select * into i from private.apex_paystack_intents where reference=p_reference for update;
if not found or i.amount_minor<>p_amount_minor or i.currency<>p_currency or nullif(p_provider_id,'') is null then raise exception 'Payment verification mismatch'; end if;
if i.payment_id is not null then return jsonb_build_object('paid',true,'already_processed',true); end if;
perform 1 from public.learner_enrolments where enrolment_id=i.enrolment_id for update;
if exists(select 1 from public.learner_payments where external_reference=p_reference and payment_status='posted') then raise exception 'Payment reference already recorded; reconcile manually'; end if;
insert into public.learner_payments(enrolment_id,amount,method,external_reference,notes,recorded_by) values(i.enrolment_id,i.amount_minor/100.0,case when p_method='card' then 'card' else 'eft' end,i.reference,'Verified Paystack payment; provider ID '||p_provider_id,null) returning payment_id into pid;
receipt:='APR-'||to_char(current_date,'YYYY')||'-'||lpad(nextval('public.apex_receipt_seq')::text,6,'0');
insert into public.learner_financial_documents(enrolment_id,payment_id,document_type,document_number,amount,status) values(i.enrolment_id,pid,'receipt',receipt,i.amount_minor/100.0,'issued');
update private.apex_paystack_intents set payment_id=pid,provider_id=p_provider_id,paid_at=now() where token=i.token;
return jsonb_build_object('paid',true,'already_processed',false,'receipt',receipt,'email',i.email,'amount',i.amount_minor/100.0);
end $$;
;
