'use strict';
const {SUPABASE_URL,apiHeaders}=require('./config');
const {esc}=require('./http');
const snapshot=require('./programme-fees.json');
const bySlug=new Map(snapshot.map(x=>[x.slug,x]));
const cache=new Map();
const named={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:'\u00a0'};
function decode(s){return s.replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi,(m,v)=>{try{return v[0]==='#'?String.fromCodePoint(v[1].toLowerCase()==='x'?parseInt(v.slice(2),16):Number(v.slice(1))):named[v.toLowerCase()]??m}catch{return m}})}
function assemble(row,slug,fallback){
 if(!row||row.slug!==slug||row.programme_code!==bySlug.get(slug)?.programme_code||typeof row.template_html!=='string'||!Array.isArray(row.copy_fields)||row.copy_fields.length>100||row.template_html.length>30000)throw Error('Invalid content record');
 if(!/^<main\b[\s\S]*<\/main>$/i.test(row.template_html))throw Error('Invalid content layout');
 const used=new Set();
 const main=row.template_html.replace(/<!--APX_COPY_(\d+)-->/g,(m,index)=>{const i=Number(index),p=row.copy_fields[i];if(used.has(i)||!p||typeof p.text!=='string'||typeof p.original!=='string'||p.text.length>4000||/[<>]/.test(p.original))throw Error('Invalid content field');used.add(i);return p.text===decode(p.original)?p.original:esc(p.text)});
 if(used.size!==row.copy_fields.length)throw Error('Incomplete content');
 return fallback.replace(/<main\b[\s\S]*?<\/main>/i,()=>main);
}
async function loadProgrammeContent(p,fallback){
 const slug=p.split('/').pop();if(!bySlug.has(slug))return {html:fallback,source:'snapshot'};
 const previous=cache.get(slug);if(previous&&Date.now()<previous.until)return previous;
 try{const r=await fetch(SUPABASE_URL+'/rest/v1/apex_programme_content?select=programme_code,slug,template_html,copy_fields,revision&slug=eq.'+encodeURIComponent(slug),{headers:apiHeaders,signal:AbortSignal.timeout(1800)});
 if(!r.ok)throw Error('Content unavailable');const rows=await r.json();if(!Array.isArray(rows)||rows.length>1)throw Error('Invalid content response');
 if(!rows.length)return {html:fallback,source:'snapshot'}; // preserve existing route while catalogue authoring is being reconciled
 const out={html:assemble(rows[0],slug,fallback),source:'database',until:Date.now()+30000};cache.set(slug,out);return out;
 }catch{return previous||{html:fallback,source:'snapshot'}}
}
module.exports={assemble,loadProgrammeContent};
