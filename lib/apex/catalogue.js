'use strict';
const {SUPABASE_URL,apiHeaders}=require('./config');
const snapshot=require('./programme-fees.json');
const baselineFees=new Map(snapshot.map(x=>['/programmes/'+x.slug,x.display]));
let cache=baselineFees, expires=0, inflight=null;
function priceLabel(value){const n=Number(value);return 'R'+new Intl.NumberFormat('en-ZA',{minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2}).format(n);}
async function loadProgrammeFees(){
 if(Date.now()<expires)return cache;
 if(inflight)return inflight;
 inflight=(async()=>{try{
 const res=await fetch(SUPABASE_URL+'/rest/v1/apex_programmes?select=programme_code,slug,fee_zar&active=eq.true',{headers:apiHeaders,signal:AbortSignal.timeout(1800)});
 if(!res.ok)throw Error('Catalogue unavailable');const rows=await res.json();
 const byCode=new Map(rows.map(r=>[r.programme_code,r]));
 const next=new Map();for(const p of snapshot){const r=byCode.get(p.programme_code);if(!r||r.slug!==p.slug||r.fee_zar===null||r.fee_zar===''||!Number.isFinite(Number(r.fee_zar))||Number(r.fee_zar)<0)throw Error('Incomplete catalogue');next.set('/programmes/'+p.slug,Number(r.fee_zar)===Number(p.fee_zar)?p.display:priceLabel(r.fee_zar));}
 cache=next;expires=Date.now()+300000;
 }catch{expires=Date.now()+15000;}finally{inflight=null;}return cache;})();
 return inflight;
}
async function admissionCatalogue(){
 const [pr,sc]=await Promise.all([
  fetch(SUPABASE_URL+'/rest/v1/apex_programmes?select=programme_code,title,school_code&active=eq.true&order=title',{headers:apiHeaders}),
  fetch(SUPABASE_URL+'/rest/v1/apex_schools?select=school_code,school_key,name&active=eq.true&order=name',{headers:apiHeaders})
 ]);
 if(!pr.ok||!sc.ok)throw new Error('Catalogue unavailable');
 const [programmes,schools]=await Promise.all([pr.json(),sc.json()]);
 return programmes.map(p=>({...p,school:schools.find(s=>s.school_code===p.school_code)})).filter(p=>p.school);
}

module.exports={baselineFees,loadProgrammeFees,admissionCatalogue};
