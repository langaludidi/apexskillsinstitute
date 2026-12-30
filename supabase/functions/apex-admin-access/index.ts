const allowed=new Set(['https://apexskillsinstitute.co.za','https://www.apexskillsinstitute.co.za']);
Deno.serve(async(req)=>{
 const origin=req.headers.get('origin')||'';
 const cors={'Access-Control-Allow-Origin':allowed.has(origin)?origin:'https://apexskillsinstitute.co.za','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
 const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});
 if(origin&&!allowed.has(origin))return reply(403,{message:'Origin not authorised'});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return reply(405,{message:'Method not allowed'});
 const token=req.headers.get('authorization')||'';
 if(!/^Bearer [^\s]+$/.test(token))return reply(401,{message:'Sign in required'});
 const base=Deno.env.get('SUPABASE_URL'), anon=Deno.env.get('SUPABASE_ANON_KEY'), service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!base||!anon||!service)return reply(503,{message:'Account provisioning is not configured'});
 const headers={apikey:anon,authorization:token,'content-type':'application/json'};
 const call=async(name:string,data:unknown)=>fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers,body:JSON.stringify(data),signal:AbortSignal.timeout(8000)});
 try{
  const who=await fetch(base+'/auth/v1/user',{headers,signal:AbortSignal.timeout(5000)});
  if(!who.ok)return reply(401,{message:'Sign in required'});
  const raw=await req.text();if(raw.length>8192)return reply(413,{message:'Request too large'});
  let b;try{b=JSON.parse(raw)}catch{return reply(400,{message:'Invalid request'})}
  const allowedRoles=['super_admin','admissions_manager','learner_admin','finance_admin','academic_admin','reviewer'];
  const faculties=['super_admin','faculty_manager','programme_manager','reviewer'];
  const email=typeof b?.email==='string'?b.email.trim().toLowerCase():'';
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!Array.isArray(b.roles)||b.roles.length>6||b.roles.some((r:unknown)=>typeof r!=='string'||!allowedRoles.includes(r))||!(b.faculty===null||faculties.includes(b.faculty))||typeof b.active!=='boolean')return reply(422,{message:'Invalid access settings'});
  const args={p_email:email,p_roles:[...new Set(b.roles)],p_faculty:b.faculty,p_active:b.active};
  const check=await call('apex_access_prepare',args);
  if(!check.ok)return reply(check.status===403?403:422,{message:'Access change not authorised or invalid. Protected accounts cannot be edited.'});
  let exists=await check.json();
  if(!exists&&!b.active)return reply(404,{message:'Account does not exist'});
  if(!exists){
   const provision=await fetch(base+'/auth/v1/admin/users',{method:'POST',headers:{apikey:service,authorization:'Bearer '+service,'content-type':'application/json'},body:JSON.stringify({email,email_confirm:false}),signal:AbortSignal.timeout(8000)});
   if(!provision.ok){
    const again=await call('apex_access_prepare',args);
    if(!again.ok||await again.json()!==true)return reply(409,{message:'Could not provision the account. Check the email and retry.'});
   }
  }
  const saved=await call('apex_access_apply',args);
  if(!saved.ok)return reply(403,{message:'Access was not changed. An unassigned sign-in identity may have been created; retry as an authorised administrator.'});
  // No invitation email is sent implicitly. The invitee starts OTP sign-in at the shared URL.
  return reply(200,{ok:true,message:b.active?'Access saved. Share the administration sign-in link with the authorised administrator.':'Access revoked.',sign_in_url:'https://apexskillsinstitute.co.za/admin/'});
 }catch{return reply(503,{message:'Account service temporarily unavailable. Refresh the register before retrying.'})}
});
