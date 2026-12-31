alter table public.apex_programmes add column fee_zar numeric(12,2) check (fee_zar >= 0);
with published(programme_code,slug,fee_zar) as (values
('BUS-101','entrepreneurship-fundamentals',2950),
('BUS-102','starting-and-growing-a-small-business',3750),
('BUS-103','tender-readiness-for-smes',2450),
('BUS-104','cooperative-governance-and-management',3250),
('BUS-105','business-planning-and-funding-readiness',3250),
('BUS-106','digital-entrepreneurship-and-e-commerce',3250),
('FIN-101','bookkeeping-fundamentals',3750),
('FIN-102','payroll-administration',3250),
('FIN-103','finance-for-non-financial-managers',4950),
('FIN-104','budgeting-and-cash-flow-management',3750),
('ADM-101','office-administration',3250),
('ADM-102','records-and-information-management',3250),
('HR-101','hr-administration-fundamentals',3750),
('HR-102','labour-relations-for-supervisors',4950),
('HR-103','recruitment-and-selection-administration',2750),
('PFM-101','public-sector-financial-management-essentials',5250),
('ADM-103','customer-service-and-frontline-administration',2450),
('HR-104','performance-management-and-discipline',4950),
('OHS-101','occupational-health-and-safety-management',4250),
('OHS-102','hazard-identification-and-risk-assessment-hira',2750),
('OHS-103','incident-investigation',2750),
('OHS-104','construction-health-and-safety-essentials',3750),
('RSK-101','risk-management-fundamentals',4950),
('CMP-101','popia-and-data-protection',2950),
('DIG-101','digital-literacy',1950),
('DIG-102','microsoft-365-workplace-productivity',2950),
('DIG-103','excel-essentials',2450),
('DIG-104','advanced-excel',3950),
('DIG-105','cybersecurity-awareness',2450),
('DIG-106','ai-for-business-productivity',3950),
('DAT-101','power-bi-for-business-reporting',4950),
('DAT-102','data-literacy-for-managers',3950),
('DAT-103','sql-and-database-fundamentals',5950),
('CYB-101','cybersecurity-fundamentals',5950),
('AI-201','ai-for-executives-and-public-leaders',7950),
('DAT-201','data-analytics-bootcamp',8950),
('PM-101','project-management-fundamentals',4950),
('PM-201','advanced-project-management',5950),
('PM-102','project-scheduling-gantt-cpm-and-pert',4950),
('MER-101','monitoring-evaluation-and-reporting-fundamentals',4950),
('OPS-101','operations-management',4950),
('FAC-101','facilities-management',4950),
('PUB-101','public-management-fundamentals',4950),
('MUN-101','local-government-management',5250),
('SCM-201','public-procurement-and-scm-fundamentals',5250),
('MUN-201','municipal-project-management',5250),
('MER-201','monitoring-and-evaluation-for-public-programmes',5250),
('PUB-102','public-sector-ethics-and-governance',4750),
('SCM-101','supply-chain-management-fundamentals',4950),
('SCM-102','procurement-management',4750),
('SCM-103','inventory-and-stock-control',3250),
('LOG-101','logistics-management-fundamentals',4950),
('FLT-101','fleet-management-fundamentals',4750),
('SCM-104','supplier-and-contract-management',4950),
('AGR-101','farm-business-management',4250),
('AGR-102','agribusiness-planning-and-market-access',4750),
('COOP-201','cooperative-financial-management',3250),
('AGR-103','farm-bookkeeping-and-record-keeping',2950),
('RUR-101','rural-retail-and-spaza-enterprise-management',2950),
('AGR-104','agricultural-health-and-safety',2450)
)
update public.apex_programmes p set fee_zar=v.fee_zar
from published v where p.programme_code=v.programme_code and p.slug=v.slug and p.active;
do $$ begin
 if (select count(*) from public.apex_programmes where active and fee_zar is not null) <> 60
 or (select count(*) from public.apex_programmes where active) <> 60 then
   raise exception 'Published catalogue reconciliation failed';
 end if;
end $$;
alter table public.apex_programmes add constraint apex_programmes_active_fee_required check(not active or fee_zar is not null);
comment on column public.apex_programmes.fee_zar is 'Published programme fee in South African rand; historical enrolment amounts are not changed by catalogue updates.';
revoke insert,update,delete on public.apex_programmes,public.apex_schools from anon,authenticated;
