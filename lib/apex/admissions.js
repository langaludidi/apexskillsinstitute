'use strict';
const {SUPABASE_URL,apiHeaders}=require('./config');
const {esc,readBody,field}=require('./http');
const {RECOVERED}=require('./recovered');
const {cleanHtml}=require('./render');
const {admissionCatalogue}=require('./catalogue');
const {sendSubmissionMail}=require('./notifications');
const admissionFields = [
 ['first_name','First name','text',true,120],['surname','Surname','text',true,120],
 ['email','Email address','email',true,254],['mobile','Mobile number','tel',true,40],
 ['city','Town / city','text',true,120],['highest_qualification','Highest qualification (optional)','text',false,200]
];
const provinceOptions=['Eastern Cape','Free State','Gauteng','KwaZulu-Natal','Limpopo','Mpumalanga','Northern Cape','North West','Western Cape','Outside South Africa'];
const deliveryOptions=['Live online','In person','Blended','Not sure'];
const paymentOptions=[['pay_in_full','Pay in full'],['flexible_monthly','Flexible monthly payments (subject to approval)']];
function admissionPage(catalogue,values={},error='',reference=''){
 const opt=(value,label,selected)=>'<option value="'+esc(value)+'"'+(selected?' selected':'')+'>'+esc(label)+'</option>';
 const select=(name,label,options,required=false)=>'<div class="field"><label for="'+name+'">'+label+'</label><select id="'+name+'" name="'+name+'"'+(required?' required':'')+'><option value="">Select</option>'+options.map(x=>opt(x[0],x[1],values[name]===x[0])).join('')+'</select></div>';
 const input=([name,label,type,required,max])=>'<div class="field"><label for="'+name+'">'+label+'</label><input id="'+name+'" name="'+name+'" type="'+type+'" maxlength="'+max+'" value="'+esc(values[name]||'')+'"'+(required?' required':'')+'></div>';
 const check=(name,label,required=false)=>'<label style="display:flex;align-items:flex-start;gap:10px;font-weight:400"><input style="width:auto;min-height:0;margin-top:5px" type="checkbox" name="'+name+'" value="yes"'+(required?' required':'')+(values[name]==='yes'?' checked':'')+'><span>'+label+'</span></label>';
 const programmeOptions=catalogue.map(p=>[p.programme_code,p.title+' ('+p.programme_code+')']);
 let body=reference?'<div role="status" class="status-note"><h2>Application received</h2><p>Your application reference is <strong>'+esc(reference)+'</strong>. Please keep this for your records. Apex will review your application and contact you about the next steps. This is not an offer of admission or confirmation of payment.</p><a class="btn primary" href="/programmes">Explore programmes</a></div>':
 '<form class="form-panel" method="post" action="/apply"><div class="form-grid">'+
 (error?'<div class="field full"><p role="alert" class="form-feedback error">'+esc(error)+'</p></div>':'')+
 '<div class="field full"><h2>Programme selection</h2>'+select('programme','Programme',programmeOptions,true)+'</div>'+
 select('delivery','Preferred delivery',deliveryOptions.map(x=>[x,x]))+select('payment','Payment preference (optional)',paymentOptions)+
 '<div class="field full"><h2>Your details</h2></div>'+admissionFields.map(input).join('')+
 select('province','Province / region',provinceOptions.map(x=>[x,x]),true)+
 '<div class="field"><label for="country">Country</label><input id="country" name="country" maxlength="100" required value="'+esc(values.country||'South Africa')+'"></div>'+
 '<div class="field full"><label for="motivation">Why would you like to take this programme? (optional)</label><textarea id="motivation" name="motivation" maxlength="2000">'+esc(values.motivation||'')+'</textarea></div>'+
 '<div class="field full"><h2>Consent and submission</h2><p>We use the details you supply to assess your application and contact you about admissions. Do not provide identity numbers, bank details or other sensitive documents here.</p>'+
 check('privacy','I have read the <a href="/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a> and consent to processing my information for my application.',true)+
 check('terms','I have read and accept the <a href="/terms-and-conditions" target="_blank" rel="noopener">Terms and Conditions</a>.',true)+
 check('marketing','I would like to receive optional updates about Apex programmes.')+
 '<div hidden aria-hidden="true"><label>Leave this blank<input name="website" tabindex="-1" autocomplete="off"></label></div>'+
 '<p class="form-note">Submitting an application does not create a payment obligation or guarantee admission. Fees, availability and delivery arrangements will be confirmed before enrolment.</p><button class="btn primary" type="submit">Submit application</button></div></div></form>';
 const main='<main id="main"><section class="page-hero"><div class="wrap"><div class="eyebrow">Learner admissions</div><h1>Apply for an Apex programme</h1><p class="lead">Choose a programme and submit your application for review.</p></div></section><section class="section soft"><div class="wrap" style="max-width:850px">'+body+'<p style="margin-top:24px">Not ready to apply? <a href="/contact">Ask us a question</a>.</p></div></section></main>';
 let html=RECOVERED['/contact'].replace(/<title[^>]*>[\s\S]*?<\/title>/i,'<title>Apply | Apex Skills Institute</title>').replace(/<main\b[\s\S]*?<\/main>/i,main).replace(/<meta\b[^>]*name="description"[^>]*>/i,'<meta name="description" content="Apply for an Apex Skills Institute programme.">');
 return cleanHtml(html,'/apply');
}
// Send only after a recorded submission and a durable database mail claim.
async function handleAdmission(req,res,incoming){
 const method=req.method||'GET';
 const send=(status,html)=>{res.statusCode=status;res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');return res.end(method==='HEAD'?undefined:html)};
 if(!['GET','HEAD','POST'].includes(method)){res.statusCode=405;res.setHeader('Allow','GET, HEAD, POST');return res.end('Method Not Allowed')}
 let catalogue;try{catalogue=await admissionCatalogue()}catch{return send(503,admissionPage([],{},'Programme selection is temporarily unavailable. Please try again shortly.'))}
 if(method!=='POST')return send(200,admissionPage(catalogue,{programme:incoming.searchParams.get('programme')||''}));
 let form;try{form=new URLSearchParams((await readBody(req)).toString('utf8'))}catch{return send(400,admissionPage(catalogue,{},'Invalid submission. Please try again.'))}
 const values={};for(const [name,,, ,max] of admissionFields)values[name]=field(form,name,max);
 for(const name of ['programme','delivery','payment','province','country','privacy','terms','marketing','website'])values[name]=field(form,name,120);
 values.motivation=field(form,'motivation',2000);
 const fail=message=>send(422,admissionPage(catalogue,values,message));
 const programme=catalogue.find(p=>p.programme_code===values.programme);
 if(values.website)return fail('Unable to submit. Please try again.');
 if(!programme)return fail('Select an available programme.');
 if(!values.first_name||!values.surname||!values.city||!values.country||!provinceOptions.includes(values.province)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)||!/^[+\d().\s-]{7,40}$/.test(values.mobile)||values.mobile.replace(/\D/g,'').length<7)return fail('Please complete your name, town, province, country, valid email and mobile number.');
 if(values.privacy!=='yes'||values.terms!=='yes')return fail('Privacy consent and acceptance of the terms are required.');
 if(values.delivery&&!deliveryOptions.includes(values.delivery)||values.payment&&!paymentOptions.some(x=>x[0]===values.payment))return fail('Please select valid delivery and payment preferences.');
 const payload={p_first_name:values.first_name,p_surname:values.surname,p_email:values.email,p_mobile:values.mobile,p_programme_code:programme.programme_code,p_programme_title:programme.title,p_apex_school:programme.school.school_key,p_city:values.city,p_province:values.province,p_country:values.country,p_delivery_preference:values.delivery||null,p_highest_qualification:values.highest_qualification||null,p_motivation:values.motivation||null,p_payment_option:values.payment||null,p_privacy_consent:true,p_terms_accepted:true,p_marketing_consent:values.marketing==='yes',p_source:'website'};
 try{
  const saved=await fetch(SUPABASE_URL+'/rest/v1/rpc/learner_submit_application',{method:'POST',headers:apiHeaders,body:JSON.stringify(payload)});
  if(!saved.ok)throw new Error('Application RPC returned '+saved.status);
  const result=await saved.json(),ref=result[0]?.application_reference;
  if(!ref)throw new Error('Missing application reference');
  await sendSubmissionMail('learner',ref,result[0]?.application_id,values.email,programme.title);
  return send(201,admissionPage(catalogue,{},'',ref));
 }catch(e){console.error('Application submission failed',e.message);return send(503,admissionPage(catalogue,values,'We could not confirm your application. Please contact info@apexskillsinstitute.co.za before submitting again.'))}
}


module.exports={handleAdmission};
