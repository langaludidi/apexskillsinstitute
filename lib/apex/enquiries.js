'use strict';
const {SUPABASE_URL,SUPABASE_KEY}=require('./config');
const {jsonReply,readBody,field}=require('./http');
const {sendSubmissionMail}=require('./notifications');
async function handleEnquiry(req,res,type){
  if(req.method!=='POST'){res.statusCode=405;res.setHeader('Allow','POST');return res.end('Method Not Allowed')}
  const raw=await readBody(req),contentType=req.headers['content-type']||'';let form;
  if(contentType.includes('application/json')){try{const data=JSON.parse(raw.toString('utf8')||'{}');if(!data||typeof data!=='object'||Array.isArray(data))throw Error();form=new Map(Object.entries(data))}catch{return jsonReply(res,400,{message:'Invalid enquiry data. Please try again.'})}}
  else form=new URLSearchParams(raw.toString('utf8'));
  if(field(form,'website',200)){res.statusCode=200;res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({ok:true}))}
  const name=field(form,'name',160),email=field(form,'email',254);
  const programme=field(form,'programme',240)||field(form,'programmes',240);
  const message=type==='contact'?field(form,'message',6000):(field(form,'notes',6000)||programme);
  if(name.length<2||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||message.length<5){res.statusCode=422;res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({message:'Please complete your name, a valid email address and enquiry details.'}))}
  if(type==='group_training'&&(!field(form,'organisation',200)||!field(form,'programme',240)&&!field(form,'programmes',240)||!Number.isInteger(Number(field(form,'learner_count',8)))||Number(field(form,'learner_count',8))<1))return jsonReply(res,422,{message:'Please enter the organisation, programme and a positive whole number of learners.'});
  const reference=`APX-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${crypto.randomUUID().slice(0,8).toUpperCase()}`;
  const payload={reference,enquiry_type:type,name,email,phone:field(form,'phone',80)||null,organisation:field(form,'organisation',200)||null,interest:field(form,'interest',200)||null,programme:programme||null,learner_count:Number(field(form,'learner_count',8))||null,delivery_format:field(form,'format',100)||null,message};
  const saved=await fetch(`${SUPABASE_URL}/rest/v1/public_enquiries`,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${SUPABASE_KEY}`,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(payload)});
  if(!saved.ok){console.error('Enquiry save failed',saved.status,await saved.text());res.statusCode=503;res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({message:'Your enquiry could not be saved right now. Please try again or email info@apexskillsinstitute.co.za.'}))}
  await sendSubmissionMail('enquiry',reference,null,email,programme);
  res.statusCode=201;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');return res.end(JSON.stringify({ok:true,reference}));
}



module.exports={handleEnquiry};
