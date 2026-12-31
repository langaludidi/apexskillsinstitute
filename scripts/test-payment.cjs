'use strict';
// Offline fixtures only; no access to merchant accounts, live transactions or email.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),{Readable}=require('node:stream');
const {handlePaystackLink,handlePaystackCallback,handlePaystackWebhook,verifyWebhookSignature}=require('../lib/apex/payments');
const token='00000000-0000-4000-8000-000000000001',reference='APX-'+token,base='https://example.invalid';const key='sk_live_fixture_NOT_REAL';let paid=false,settles=0,amount=195000,currency='ZAR',domain='live',initCalls=0,n=0;
delete process.env.RESEND_API_KEY;delete process.env.resend;delete process.env.PAYSTACK_WEBHOOK_SECRET;delete process.env.APEX_PAYSTACK_ENABLED;process.env.PAYSTACK_SECRET_KEY=key;process.env.APEX_PAYSTACK_WORKER_SECRET='fixture';
const response=o=>({ok:true,json:async()=>o});
global.fetch=async(url,opts)=>{if(url.includes('apex_get_paystack_intent'))return response({eligible:true,paid,amount_minor:195000,email:'test@example.invalid',reference});if(url.includes('apex_settle_paystack_intent')){settles++;paid=true;return response({paid:true,already_processed:false})}if(url.endsWith('/transaction/initialize')){initCalls++;const b=JSON.parse(opts.body);assert.equal(b.amount,'195000');assert.equal(b.currency,'ZAR');return response({status:true,data:{authorization_url:'https://checkout.paystack.com/fixture'}})}if(url.includes('/transaction/verify/'))return response({status:true,data:{id:'fixture-id',status:'success',domain,amount,currency,reference,channel:'card'}});throw Error('Unexpected network call')};
async function call(fn,path,method='GET',body='',headers={}){const req=Readable.from(body?[Buffer.from(body)]:[]);Object.assign(req,{method,headers});const res={statusCode:0,headers:{},setHeader(k,v){this.headers[k]=v},end(b){this.body=String(b||'')}};await fn(req,res,new URL(path,base));return res}
(async()=>{
 assert.equal((await call(handlePaystackLink,'/pay?token='+token)).statusCode,503);n++;
 process.env.APEX_PAYSTACK_ENABLED='true';assert.equal((await call(handlePaystackLink,'/pay')).statusCode,404);n++;
 assert.equal((await call(handlePaystackLink,'/pay?token='+token)).statusCode,200);n++;
 const init=await call(handlePaystackLink,'/pay','POST','token='+token);assert.equal(init.statusCode,303);assert.equal(initCalls,1);n++;
 amount=194999;assert.equal((await call(handlePaystackCallback,'/paystack/callback?reference='+reference)).statusCode,202);assert.equal(settles,0);n++;
 amount=195000;currency='USD';assert.equal((await call(handlePaystackCallback,'/paystack/callback?reference='+reference)).statusCode,202);assert.equal(settles,0);n++;
 currency='ZAR';domain='test';assert.equal((await call(handlePaystackCallback,'/paystack/callback?reference='+reference)).statusCode,202);assert.equal(settles,0);n++;
 domain='live';const body=JSON.stringify({event:'charge.success',data:{reference}}),signature=crypto.createHmac('sha512',key).update(body).digest('hex');
 assert.equal((await call(handlePaystackWebhook,'/hook','POST',body,{'x-paystack-signature':'0'.repeat(128)})).statusCode,401);n++;
 assert.equal((await call(handlePaystackWebhook,'/hook','POST',body,{'x-paystack-signature':signature})).statusCode,200);assert.equal(settles,1);n++;
 assert.equal((await call(handlePaystackWebhook,'/hook','POST',body,{'x-paystack-signature':signature})).statusCode,200);assert.equal(settles,1);n++;
 const stamp=Math.floor(Date.now()/1000);process.env.PAYSTACK_WEBHOOK_SECRET='whsec_fixture_NOT_REAL';const signed=t=>crypto.createHmac('sha512',process.env.PAYSTACK_WEBHOOK_SECRET).update(t+'.').update(body).digest('hex');
 assert.ok(verifyWebhookSignature(Buffer.from(body),{'paystack-signature':'t='+stamp+',v1=whk_fixture:'+signed(stamp)},stamp));n++;
 assert.ok(!verifyWebhookSignature(Buffer.from(body),{'paystack-signature':'t='+(stamp-301)+',v1=whk_fixture:'+signed(stamp-301)},stamp));n++;
 assert.ok(!verifyWebhookSignature(Buffer.from(body+' '),{'paystack-signature':'t='+stamp+',v1=whk_fixture:'+signed(stamp)},stamp));n++;
 assert.ok(!verifyWebhookSignature(Buffer.from(body),{'x-paystack-signature':signature},stamp));n++;
 console.log('PASS',n,'offline payment activation, verification, idempotency and signature checks');
})().catch(e=>{console.error(e);process.exitCode=1});
