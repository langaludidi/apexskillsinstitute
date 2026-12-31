'use strict';
const {SUPABASE_URL,apiHeaders}=require('./config');
const {jsonReply,isUuid,readBody}=require('./http');
async function sendResendMessage(key,reference,label,message){
 try{
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'apex-'+reference+'-'+label},body:JSON.stringify({from:'Apex Skills Institute <noreply@apexskillsinstitute.co.za>',reply_to:'info@apexskillsinstitute.co.za',...message}),signal:AbortSignal.timeout(7000)});
  if(!response.ok){console.warn('Apex notification rejected',reference,label,response.status);return false}
  console.info('Apex notification accepted',reference,label);return true;
 }catch{console.warn('Apex notification transport failure',reference,label);return false}
}
async function sendSubmissionMail(kind,reference,applicationId,email,programme){
 const key=process.env.RESEND_API_KEY||process.env.resend;
 if(!key){console.warn('Apex notification not configured',kind,reference);return false}
 try{
  const faculty=kind==='faculty',learner=kind==='learner';
  const rpc=faculty?'claim_faculty_website_mail':'claim_website_mail';
  const params=faculty?{p_reference:reference,p_faculty_id:applicationId,p_email:email}:{p_kind:kind,p_reference:reference,p_application_id:applicationId||null};
  const claim=await fetch(SUPABASE_URL+'/rest/v1/rpc/'+rpc,{method:'POST',headers:apiHeaders,body:JSON.stringify(params),signal:AbortSignal.timeout(5000)});
  if(!claim.ok||await claim.json()!==true){console.warn('Apex notification claim declined',kind,reference);return false}
  const msg=faculty?[
   {label:'applicant',to:[email],subject:'Apex Faculty Network application received — '+reference,text:'Thank you for your interest in the Apex Faculty Network. Your application reference is '+reference+'. Submission does not guarantee appointment or an assignment.'},
   {label:'administrator',to:['chairman@apexskillsinstitute.co.za'],subject:'New Faculty Network application — '+reference,text:'A new Faculty Network application has been received. Reference: '+reference+'. Review it at https://apexskillsinstitute.co.za/admin/faculty/.'}
  ]:[
   {label:'applicant',to:[email],subject:learner?'Apex programme application received — '+reference:'Apex enquiry received — '+reference,text:learner?'Thank you for applying to Apex Skills Institute. Your application reference is '+reference+'. We will review your application and contact you about the next steps. This is not an offer of admission or confirmation of payment.':'Thank you for contacting Apex Skills Institute. Your enquiry reference is '+reference+'. Our team will respond as soon as possible.'},
   {label:'administrator',to:[learner?'chairman@apexskillsinstitute.co.za':'info@apexskillsinstitute.co.za'],subject:learner?'New Apex learner application — '+reference:'New Apex website enquiry — '+reference,text:learner?'A new learner application has been received. Reference: '+reference+'. Review it at https://apexskillsinstitute.co.za/admin/learners/.':'A website enquiry has been received. Reference: '+reference+'. Reply to the enquiry sender or review the recorded enquiry.',reply_to:email}
  ];
  const results=await Promise.all(msg.map(({label,...m})=>sendResendMessage(key,reference,label,m)));return results.every(Boolean);
 }catch{console.warn('Apex notification processing failure',kind,reference);return false}
}
async function handleFacultyNotification(req,res){
 if(req.method!=='POST')return jsonReply(res,405,{error:'Method not allowed'});
 let p;try{p=JSON.parse((await readBody(req)).toString('utf8'))}catch{return jsonReply(res,400,{error:'Invalid submission'})}
 if(!isUuid(p.faculty_id)||typeof p.reference!=='string'||!/^AFN-\d{4}-\d+$/.test(p.reference)||typeof p.email!=='string'||p.email.length>320)return jsonReply(res,400,{error:'Invalid submission'});
 const accepted=await sendSubmissionMail('faculty',p.reference,p.faculty_id,p.email,'');
 return jsonReply(res,accepted?200:409,{accepted});
}
const zar=v=>v==null?'Not stated':'ZAR '+Number(v).toFixed(2);
function simpleFinancialPdf(lines){
 const clean=x=>String(x??'').normalize('NFKD').replace(/[^\x20-\x7e]/g,' ').replace(/([\\()])/g,'\\$1');
 const cmds=['BT /F1 19 Tf 45 790 Td ('+clean('APEX SKILLS INSTITUTE')+') Tj','/F1 11 Tf 0 -30 Td'];
 for(const line of lines){const parts=String(line).match(/.{1,90}(?:\s|$)|.{1,90}/g)||[''];for(const p of parts)cmds.push('('+clean(p.trim())+') Tj 0 -19 Td')}
 cmds.push('ET');const body=cmds.join('\n');
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+Buffer.byteLength(body)+' >>\nstream\n'+body+'\nendstream'];
 let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((obj,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n'});const xref=Buffer.byteLength(pdf);pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return Buffer.from(pdf).toString('base64');
}
async function handleAdminNotification(req,res){
 if(req.method!=='POST')return jsonReply(res,405,{error:'Method not allowed'});
 const auth=req.headers.authorization;if(typeof auth!=='string'||!/^Bearer [^ ]+$/.test(auth))return jsonReply(res,401,{error:'Authentication required'});
 let p;try{p=JSON.parse((await readBody(req)).toString('utf8'))}catch{return jsonReply(res,400,{error:'Invalid request'})}
 if(!['enrolment','document','payment'].includes(p.kind)||!isUuid(p.id))return jsonReply(res,400,{error:'Invalid request'});
 const key=process.env.RESEND_API_KEY||process.env.resend;if(!key)return jsonReply(res,503,{error:'Mail not configured'});
 const headers={...apiHeaders,Authorization:auth};let d;
 try{
  const claim=await fetch(SUPABASE_URL+'/rest/v1/rpc/claim_apex_admin_mail',{method:'POST',headers,body:JSON.stringify({p_kind:p.kind,p_id:p.id}),signal:AbortSignal.timeout(5000)});
  if(!claim.ok)return jsonReply(res,claim.status===401?401:403,{error:'Not authorised or unavailable'});
  d=await claim.json();if(!d)return jsonReply(res,409,{error:'Already submitted, unavailable, or awaiting retry'});
  const enrol=d.kind==='enrolment',label=d.kind.charAt(0).toUpperCase()+d.kind.slice(1);
  const lines=[label.toUpperCase()+' — '+d.reference,'Date: '+(d.date||new Date().toISOString().slice(0,10)),'Learner: '+d.name,'Programme: '+d.programme,'Enrolment: '+d.enrolment_reference];
  if(enrol){if(d.commencement)lines.push('Commencement: '+d.commencement);lines.push('Programme fee: '+zar(d.amount))}
  else if(d.kind==='statement')lines.push('Programme fee: '+zar(d.fees),'Payments received: '+zar(d.paid),'Outstanding balance: '+zar(d.balance));
  else lines.push((d.kind==='receipt'?'Payment received: ':'Amount: ')+zar(d.amount));
  lines.push('Apex Skills Institute (Pty) Ltd — 2026/153633/07','Contact: info@apexskillsinstitute.co.za');
  const message={to:[d.email],subject:'Apex '+label+' — '+d.reference,text:lines.join('\n')+(enrol?'\nYour enrolment has been confirmed.':'\nPlease retain the attached document for your records.')};
  if(!enrol)message.attachments=[{filename:d.reference+'.pdf',content:simpleFinancialPdf(lines)}];
  const accepted=await sendResendMessage(key,d.reference,'admin-document',message);
  await fetch(SUPABASE_URL+'/rest/v1/rpc/finish_apex_admin_mail',{method:'POST',headers,body:JSON.stringify({p_reference:d.reference,p_accepted:accepted}),signal:AbortSignal.timeout(5000)}).catch(()=>{});
  return jsonReply(res,accepted?200:503,{accepted});
 }catch{return jsonReply(res,503,{error:'Notification could not be confirmed'})}
}



async function handleAdminInvitation(req,res){
 if(req.method!=='POST')return jsonReply(res,405,{error:'Method not allowed'});
 const auth=req.headers.authorization;if(typeof auth!=='string'||!/^Bearer [^ ]+$/.test(auth))return jsonReply(res,401,{error:'Authentication required'});
 let data;try{data=JSON.parse((await readBody(req)).toString('utf8'))}catch{return jsonReply(res,400,{error:'Invalid request'})}
 const email=typeof data?.email==='string'?data.email.trim().toLowerCase():'';
 if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return jsonReply(res,422,{error:'Valid email required'});
 const key=process.env.RESEND_API_KEY||process.env.resend;
 if(!key)return jsonReply(res,503,{error:'Mail not configured'});
 try{
 const claim=await fetch(SUPABASE_URL+'/rest/v1/rpc/apex_access_invite_claim',{method:'POST',headers:{...apiHeaders,Authorization:auth},body:JSON.stringify({p_email:email}),signal:AbortSignal.timeout(5000)});
 if(!claim.ok)return jsonReply(res,claim.status===401?401:403,{error:'Not authorised or unavailable'});
 if(await claim.json()!==true)return jsonReply(res,409,{error:'No eligible account or invitation recently requested'});
 const ref='INV-'+require('node:crypto').createHash('sha256').update(email+'|'+Math.floor(Date.now()/900000)).digest('hex').slice(0,32);
 const accepted=await sendResendMessage(key,ref,'admin-invite',{to:[email],subject:'Your Apex Skills Institute administrator access',text:'You have been authorised to access Apex Skills Institute administration. Open https://apexskillsinstitute.co.za/admin/ and select your assigned workspace. Enter this email address and request your own one-time sign-in code. Do not share the code. If you were not expecting this invitation, contact info@apexskillsinstitute.co.za.'});
 return jsonReply(res,accepted?200:503,{accepted,message:accepted?'Invitation accepted by mail provider.':'Invitation could not be confirmed. Try again after fifteen minutes.'});
 }catch{return jsonReply(res,503,{error:'Invitation could not be confirmed'})}
}

module.exports={handleAdminInvitation,sendSubmissionMail,sendResendMessage,simpleFinancialPdf,zar,handleFacultyNotification,handleAdminNotification};
