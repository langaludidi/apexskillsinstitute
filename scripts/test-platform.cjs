'use strict';
// Zero-network regression suite. Run from the repository with node scripts/test-platform.cjs.
const assert=require('node:assert/strict'),{Readable}=require('node:stream');
const handler=require('../api/index.js'),{RECOVERED}=require('../lib/apex/recovered'),snapshot=require('../lib/apex/programme-fees.json');
const {cleanHtml}=require('../lib/apex/render'),{baselineFees}=require('../lib/apex/catalogue');
const {LEGAL}=require('../lib/apex/legal');
delete process.env.APEX_PAYSTACK_ENABLED;delete process.env.RESEND_API_KEY;delete process.env.resend;
global.fetch=async(url)=>{if(url.includes('/apex_programmes?'))return {ok:true,json:async()=>snapshot.map(x=>({...x,title:x.programme_code,school_code:'TEST'}))};if(url.includes('/apex_schools?'))return {ok:true,json:async()=>[{school_code:'TEST',school_key:'business',name:'Test School'}]};throw Error('Unexpected network request')};
async function request(url,method='GET',body='',headers={}){const req=Readable.from(body?[Buffer.from(body)]:[]);Object.assign(req,{url,method,headers});const r={statusCode:0,headers:{},setHeader(k,v){this.headers[k]=v},end(b){this.body=b?String(b):''}};await handler(req,r);return r}
(async()=>{let n=0;for(const p of [...new Set([...Object.keys(RECOVERED),...Object.keys(LEGAL)])]){const r=await request(p);assert.equal(r.statusCode,200,p);assert.equal((r.body.match(/<h1\b/gi)||[]).length,1,p);assert.match(r.body,/<title>[^<]+<\/title>/i,p);n++}
const catalogue=await request('/programmes');assert.equal((catalogue.body.match(/class="meta program-price"/g)||[]).length,60);
for(const rec of snapshot){const r=await request('/programmes/'+rec.slug);assert.ok(r.body.includes(rec.display),rec.slug)}
const changed=new Map(baselineFees);changed.set('/programmes/advanced-excel','R9 999');assert.equal((cleanHtml(RECOVERED['/programmes/advanced-excel'],'/programmes/advanced-excel',changed).match(/R9 999/g)||[]).length,2);
for(const p of ['/api/enquiries','/api/group-training'])assert.equal((await request(p,'POST','{invalid',{'content-type':'application/json'})).statusCode,400);
assert.equal((await request('/api/admin-invitation','POST','{}')).statusCode,401);
assert.equal((await request('/pay')).statusCode,503);assert.equal((await request('/paystack/callback')).statusCode,503);
assert.equal((await request('/does-not-exist')).statusCode,404);
assert.equal((await request('/apply?programme=ADM-101')).statusCode,200);
assert.equal((await request('/terms')).statusCode,308);
console.log('PASS '+n+' public routes, all 60 prices, validation, invitation authentication, disabled payment and routing checks.')})().catch(e=>{console.error(e);process.exitCode=1});
