'use strict';
const {SITE,SUPABASE_URL,apiHeaders}=require('./config');
const {esc,jsonReply,isUuid,readBody}=require('./http');
const {zar,sendResendMessage,simpleFinancialPdf}=require('./notifications');
const paystackEnabled=()=>process.env.APEX_PAYSTACK_ENABLED==='true'&&/^sk_live_/.test(process.env.PAYSTACK_SECRET_KEY||'')&&!!process.env.APEX_PAYSTACK_WORKER_SECRET;
async function payRpc(name,args){const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/'+name,{method:'POST',headers:apiHeaders,body:JSON.stringify({p_secret:process.env.APEX_PAYSTACK_WORKER_SECRET,...args}),signal:AbortSignal.timeout(6500)});if(!r.ok)throw Error('Payment database unavailable');return r.json()}
async function paystackRequest(path,body){const r=await fetch('https://api.paystack.co'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+process.env.PAYSTACK_SECRET_KEY,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(8000)});const j=await r.json();if(!r.ok||!j.status)throw Error('Payment provider unavailable');return j.data}
function payPage(res,status,title,body){res.statusCode=status;res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Robots-Tag','noindex');return res.end('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(title)+' | Apex Skills Institute</title><style>body{font:16px system-ui;max-width:38rem;margin:5rem auto;padding:1.5rem;color:#172a40}button{background:#173e68;color:white;border:0;padding:14px 24px;border-radius:7px;font:inherit;cursor:pointer}a{color:#173e68}</style></head><body><p>APEX SKILLS INSTITUTE</p><h1>'+esc(title)+'</h1>'+body+'<p><a href="/">Return to Apex</a> · <a href="mailto:info@apexskillsinstitute.co.za">Contact us</a></p></body></html>')}
async function handlePaystackLink(req,res,url){
 if(!paystackEnabled())return payPage(res,503,'Online payments not yet available','<p>Please contact Apex for approved payment arrangements. No payment has been taken.</p>');
 if(!['GET','POST'].includes(req.method))return jsonReply(res,405,{error:'Method not allowed'});
 let token=url.searchParams.get('token');if(req.method==='POST')token=new URLSearchParams((await readBody(req)).toString('utf8')).get('token');
 if(!isUuid(token))return payPage(res,404,'Payment link invalid','<p>Please request a valid link from Apex.</p>');
 const i=await payRpc('apex_get_paystack_intent',{p_token:token});
 if(!i||!i.eligible&&!i.paid)return payPage(res,409,'Payment link unavailable','<p>Your outstanding balance may have changed. Please request a new link from Apex.</p>');
 if(i.paid)return payPage(res,200,'Payment received','<p>This payment has already been recorded.</p>');
 if(req.method==='GET')return payPage(res,200,'Secure online payment','<p>Amount payable: <strong>'+esc(zar(i.amount_minor/100))+'</strong></p><p>Payment is handled on Paystack’s secure checkout.</p><form method="POST" action="/pay"><input type="hidden" name="token" value="'+esc(token)+'"><button>Continue to Paystack</button></form>');
 const d=await paystackRequest('/transaction/initialize',{email:i.email,amount:String(i.amount_minor),currency:'ZAR',reference:i.reference,callback_url:SITE+'/paystack/callback'});
 const redirect=new URL(d.authorization_url);if(redirect.protocol!=='https:'||redirect.hostname!=='checkout.paystack.com')throw Error('Invalid checkout URL');
 res.statusCode=303;res.setHeader('Location',redirect.href);res.setHeader('Cache-Control','no-store');return res.end();
}
async function verifyPaystack(reference){
 if(typeof reference!=='string'||!/^APX-[0-9a-f-]{36}$/.test(reference))return false;
 const i=await payRpc('apex_get_paystack_intent',{p_reference:reference});if(!i)return false;if(i.paid)return true;
 const d=await paystackRequest('/transaction/verify/'+encodeURIComponent(reference));
 if(d.status!=='success'||d.domain!=='live'||d.reference!==reference||d.currency!=='ZAR'||Number(d.amount)!==Number(i.amount_minor)||!d.id)return false;
 const s=await payRpc('apex_settle_paystack_intent',{p_reference:reference,p_amount_minor:Number(d.amount),p_currency:d.currency,p_provider_id:String(d.id),p_method:d.channel==='card'?'card':d.channel==='bank'||d.channel==='eft'?'eft':'other'});
 if(s?.paid&&!s.already_processed){const key=process.env.RESEND_API_KEY||process.env.resend;if(key){const lines=['PAYMENT RECEIPT — '+s.receipt,'Payment received: '+zar(s.amount),'Paystack reference: '+reference,'Contact: info@apexskillsinstitute.co.za'];try{await sendResendMessage(key,s.receipt,'paystack-receipt',{to:[s.email],subject:'Apex payment receipt — '+s.receipt,text:lines.join('\n'),attachments:[{filename:s.receipt+'.pdf',content:simpleFinancialPdf(lines)}]})}catch{console.error('Paystack receipt email failure')}}}
 return !!s?.paid;
}
async function handlePaystackCallback(req,res,url){
 if(req.method!=='GET')return jsonReply(res,405,{error:'Method not allowed'});
 if(!paystackEnabled())return payPage(res,503,'Online payments not yet available','<p>Please contact Apex for assistance.</p>');
 const ok=await verifyPaystack(url.searchParams.get('reference')||url.searchParams.get('trxref'));
 return payPage(res,ok?200:202,ok?'Payment confirmed':'Payment not yet confirmed',ok?'<p>Your payment has been recorded. Please retain your receipt.</p>':'<p>If you were charged, do not pay again. Contact Apex to reconcile your payment.</p>');
}
// Prefer timestamped webhook signing when the separate secret is configured.
function verifyWebhookSignature(raw,headers,now=Math.floor(Date.now()/1000)){
 const crypto=require('node:crypto'),secret=process.env.PAYSTACK_WEBHOOK_SECRET;
 const equal=(expected,hex)=>typeof hex==='string'&&/^[0-9a-f]{128}$/i.test(hex)&&crypto.timingSafeEqual(expected,Buffer.from(hex,'hex'));
 if(secret){
  const header=headers['paystack-signature'];if(typeof header!=='string'||header.length>4096)return false;
  let stamp=null;const signatures=[];
  for(const part of header.split(',')){const [k,...rest]=part.trim().split('=');const val=rest.join('=');
   if(k==='t'){if(stamp!==null||!/^\d{1,12}$/.test(val))return false;stamp=Number(val)}
   else if(k==='v1'){const m=val.match(/^whk_[A-Za-z0-9_-]+:([a-f0-9]{128})$/i);if(m)signatures.push(m[1])}
  }
  if(stamp===null||Math.abs(now-stamp)>300||!signatures.length)return false;
  const digest=crypto.createHmac('sha512',secret).update(String(stamp)+'.').update(raw).digest();
  return signatures.some(s=>equal(digest,s));
 }
 const expected=crypto.createHmac('sha512',process.env.PAYSTACK_SECRET_KEY||'').update(raw).digest();
 return equal(expected,headers['x-paystack-signature']);
}
async function handlePaystackWebhook(req,res){
 if(req.method!=='POST')return jsonReply(res,405,{error:'Method not allowed'});
 if(!paystackEnabled())return jsonReply(res,503,{error:'Gateway disabled'});
 let raw;try{raw=await readBody(req)}catch{return jsonReply(res,400,{error:'Invalid body'})}
 if(!verifyWebhookSignature(raw,req.headers))return jsonReply(res,401,{error:'Invalid signature'});
 let e;try{e=JSON.parse(raw.toString('utf8'));if(!e||typeof e.event!=='string')throw Error('Invalid event')}catch{return jsonReply(res,400,{error:'Invalid event'})}
 if(e.event==='charge.success'&&!await verifyPaystack(e.data?.reference))return jsonReply(res,409,{error:'Payment not yet verified'});
 return jsonReply(res,200,{ok:true});
}


module.exports={handlePaystackLink,handlePaystackCallback,handlePaystackWebhook,verifyWebhookSignature};
