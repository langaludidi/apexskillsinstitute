const RECOVERED=Object.assign(Object.create(null),
  require('../data/recovered/pages-01.json'),
  require('../data/recovered/pages-02.json'),
  require('../data/recovered/pages-03.json'),
  require('../data/recovered/pages-04.json'),
  require('../data/recovered/pages-05.json'),
  require('../data/recovered/pages-06.json'),
  require('../data/recovered/pages-07.json'),
  require('../data/recovered/pages-08.json'),
  require('../data/recovered/pages-09.json'),
  require('../data/recovered/pages-10.json'),
  require('../data/recovered/pages-11.json'),
  require('../data/recovered/pages-12.json'),
  require('../data/recovered/pages-13.json')
);
const SITE='https://apexskillsinstitute.co.za';
const SUPABASE_URL='https://vmgmjvakronmkncipzhh.supabase.co';
const SUPABASE_KEY='sb_publishable_KSA8xpm5fMS7IsckTTQEjQ_nCgAh5UB';

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cleanPath=p=>{
  if(p==='/index'||p==='/index.html') return '/';
  if(p.endsWith('.html')) return p.slice(0,-5)||'/';
  return p;
};
const canonicalRoute=p=>{
  p=cleanPath(p);
  if(p==='/terms') return '/terms-and-conditions';
  if(p==='/privacy') return '/privacy-policy';
  return p;
};
const cleanInternalUrl=(raw,pagePath)=>{
  if(!raw||raw.startsWith('#')||/^(mailto:|tel:|sms:|javascript:|data:)/i.test(raw)) return raw;
  try{
    const u=new URL(raw,new URL(pagePath,SITE));
    if(u.origin!==SITE) return raw;
    u.pathname=canonicalRoute(u.pathname);
    return `${u.pathname}${u.search}${u.hash}`;
  }catch{return raw}
};
const markCurrentNavigation=(html,pagePath)=>{
  const section=pagePath.startsWith('/schools/')?'/schools':pagePath.startsWith('/programmes/')?'/programmes':canonicalRoute(pagePath);
  return html.replace(/(<header\b[\s\S]*?<nav\b[\s\S]*?<\/nav>)/i,nav=>nav.replace(/<a\b([^>]*?)href=(['"])(.*?)\2([^>]*)>/gi,(m,before,q,href,after)=>{
    const target=cleanInternalUrl(href,pagePath).split(/[?#]/)[0];
    const attrs=`${before}href=${q}${href}${q}${after}`.replace(/\saria-current=(['"])page\1/gi,'');
    const isCta=/\bnav-cta\b/i.test(`${before} ${after}`);
    return target===section&&!isCta?`<a${attrs} aria-current="page">`:`<a${attrs}>`;
  }));
};
// Search-result copy is intentionally aligned to the published institutional, non-credit-bearing offering.
const seoCopy={
 '/':['Short Courses & Skills Training | Apex Skills Institute','Explore practical short courses and professional skills training across nine schools in South Africa, for individuals and organisations.'],
 '/programmes':['Short Courses & Professional Training | Apex Skills Institute','Browse 60 practical short courses in digital skills, business, finance, project management, safety, logistics, agriculture and public-sector training.'],
 '/schools':['Nine Skills Training Schools | Apex Skills Institute','Explore nine schools of applied learning, from digital technology and data to business, finance, public-sector management, safety and agriculture.'],
 '/about':['About Apex Skills Institute | South African Skills Training','Learn about Apex Skills Institute, its practical learning model and professional skills programmes for individuals and organisations in South Africa.'],
 '/for-organisations':['Corporate & Workforce Training | Apex Skills Institute','Arrange practical group training and workplace skills development for teams, businesses and public institutions in South Africa.'],
 '/contact':['Contact Apex Skills Institute | Training Enquiries','Contact Apex Skills Institute in the Eastern Cape for short course enquiries, learner admissions and customised organisational training.']
};
const decodeMarkup=s=>String(s).replace(/&(?:amp|quot|apos|lt|gt|#39|#160|nbsp);/g,m=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>','&#39;':"'",'&#160;':' ','&nbsp;':' '}[m]||m));
const shorten=(s,max=156)=>s.length<=max?s:s.slice(0,max-1).replace(/\s+\S*$/,'').trim()+'…';
const courseMetadata=html=>{for(const m of html.matchAll(/<script\b[^>]*type=(['"])application\/ld\+json\1[^>]*>([\s\S]*?)<\/script>/gi)){try{const d=JSON.parse(m[2]);if(d['@type']==='Course'&&d.name&&d.description){return [d.name+' Course | Apex Skills Institute',shorten(d.description.replace(/^Build practical capability in /,'Build practical skills in ').replace(/\bai\b/gi,'AI').replace(/\bexcel\b/gi,'Excel').replace(/\bsql\b/gi,'SQL').replace(/\bpower bi\b/gi,'Power BI').replace(/\bpopia\b/gi,'POPIA').replace(/\bpivottables\b/gi,'PivotTables'))]}}catch{}}return null};
const normaliseSocialMetadata=(html,pagePath)=>{
  const route=canonicalRoute(pagePath);
  if(route.startsWith('/admin/')) return html;
  const canonical=`${SITE}${route==='/'?'/':route}`;
  const image=`${SITE}/assets/apex-social-card-v3.jpg`;
  const originalTitle=(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'Apex Skills Institute').trim();
  const originalDescription=(html.match(/<meta\b[^>]*name=(['"])description\1[^>]*content=(['"])([^'"]*)\2[^>]*>/i)?.[3]
    ||html.match(/<meta\b[^>]*content=(['"])([^'"]*)\1[^>]*name=(['"])description\3[^>]*>/i)?.[2]
    ||'Practical, applied professional and skills programmes for individuals and organisations.').trim();
  const copy=seoCopy[route]||(route.startsWith('/programmes/')?courseMetadata(html):null)||[decodeMarkup(originalTitle),decodeMarkup(originalDescription)];
  const title=esc(copy[0]),description=esc(copy[1]);
  const tags=`<link rel="canonical" href="${canonical}"><meta property="og:locale" content="en_ZA"><meta property="og:site_name" content="Apex Skills Institute"><meta property="og:type" content="website"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${image}"><meta property="og:image:secure_url" content="${image}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Apex Skills Institute — Practical Learning for Real Capability"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${description}"><meta name="twitter:image" content="${image}"><meta name="twitter:image:alt" content="Apex Skills Institute — Practical Learning for Real Capability">`;
  let out=html.replace(/<title[^>]*>[\s\S]*?<\/title>/i,'<title>'+title+'</title>')
    .replace(/<meta\b(?=[^>]*\bname=(['"])description\1)[^>]*>/gi,'')
    .replace(/<link\b[^>]*rel=(['"])canonical\1[^>]*>/gi,'')
    .replace(/<meta\b[^>]*(?:property|name)=(['"])(?:og:[^'"]+|twitter:[^'"]+)\1[^>]*>/gi,'');
  return out.replace('</head>',`<meta name="description" content="${description}">${tags}</head>`);
};
const MEDIA='/assets/media/';
const formCss=`<style id="apex-form-feedback">.form-feedback{margin-top:14px;padding:12px 14px;border-radius:8px;background:#eef3fb;color:#07183d}.form-feedback:empty{display:none}.form-feedback.success{background:#e8f6ed;color:#155b31}.form-feedback.error{background:#fff0ed;color:#8c241b}button:disabled{cursor:wait;opacity:.7}</style>`;
const cookieHead='<link rel="stylesheet" href="/assets/cookie-consent.css?v=1.0">';
const faviconHead='<link rel="icon" href="/assets/favicon/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/assets/favicon/favicon.svg"><link rel="icon" type="image/svg+xml" href="/assets/favicon/reverse/favicon.svg" media="(prefers-color-scheme:dark)"><link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon/favicon-32x32.png"><link rel="icon" type="image/png" sizes="16x16" href="/assets/favicon/favicon-16x16.png"><link rel="apple-touch-icon" sizes="180x180" href="/assets/favicon/apple-touch-icon.png"><link rel="manifest" href="/assets/favicon/site.webmanifest">';
const designHead=`${faviconHead}<link rel="stylesheet" href="/assets/design-system.css?v=1.0">`;
const cookieScript='<script src="/assets/cookie-consent.js?v=1.0" defer></script>';
const mobileNavCss=`<style id="apex-mobile-navigation">@media(max-width:980px){html{scroll-padding-top:84px}body{padding-top:74px}header{position:fixed!important;top:0!important;right:0!important;left:0!important;width:100%!important;z-index:1000!important}header nav{position:fixed!important;top:74px!important;right:0!important;bottom:auto!important;left:0!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;gap:0!important;width:100%!important;height:calc(100dvh - 74px)!important;min-height:calc(100dvh - 74px)!important;max-height:none!important;margin:0!important;padding:22px 24px calc(24px + env(safe-area-inset-bottom))!important;background:linear-gradient(180deg,#fff 0%,#fbfcfe 100%)!important;box-shadow:0 14px 28px rgba(7,24,61,.12)!important;z-index:999!important;overflow-x:hidden!important;overflow-y:auto!important;-webkit-overflow-scrolling:touch!important;overscroll-behavior:contain!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important;transform:translateY(-10px)!important;transition:opacity .18s ease,transform .18s ease,visibility 0s linear .18s!important}header nav.open{visibility:visible!important;opacity:1!important;pointer-events:auto!important;transform:none!important;transition:opacity .18s ease,transform .18s ease!important}header nav a{display:block!important;width:100%!important;flex:0 0 auto!important;margin:0!important;padding:15px 10px!important;color:#07183d!important;border-bottom:1px solid #e8edf4!important}header nav a[aria-current=page]{background:linear-gradient(90deg,#fff5e8,transparent)!important;color:#b94808!important}header nav .nav-cta{margin-top:14px!important;border:0!important;text-align:center!important;background:#d8aa42!important;color:#07183d!important;box-shadow:0 10px 24px rgba(216,170,66,.22)!important}header nav:after{content:"PRACTICAL LEARNING. REAL CAPABILITY.\A\A9 Schools  ·  60 programmes  ·  Applied learning"!important;display:block!important;flex:0 0 auto!important;margin:20px 0 0!important;margin-top:auto!important;padding:24px 22px!important;border-radius:18px!important;background:radial-gradient(circle at 90% 10%,#163b82 0,#0b255d 42%,#07183d 100%)!important;color:#fff!important;font-size:.88rem!important;font-weight:700!important;line-height:1.55!important;letter-spacing:.02em!important;white-space:pre-line!important;box-shadow:0 16px 32px rgba(7,24,61,.18)!important}body.menu-open{overflow:hidden!important;overscroll-behavior:none!important}.fine{display:block!important}.fine>span{display:block!important;width:100%!important}.fine>span+span{margin-top:14px!important;line-height:1.8!important}.fine a{display:inline!important;margin:0!important;white-space:normal!important}}@media(max-width:600px){html{scroll-padding-top:78px}body{padding-top:68px}header nav{top:68px!important;height:calc(100dvh - 68px)!important;min-height:calc(100dvh - 68px)!important}}</style>`;
const mobileNavPolishCss=`<style>@media(max-width:980px){header nav:after{content:"Practical learning. Real capability.  •  9 Schools  •  60 programmes"!important}}</style>`;
const imageForRoute=pagePath=>{
  const p=canonicalRoute(pagePath);
  if(p==='/') return ['institutional/home_team_collaboration.webp','Apex learners collaborating on a practical laptop-based activity'];
  if(p==='/schools') return ['institutional/schools_skills_training.webp','Facilitator presenting an applied skills training session'];
  if(p==='/programmes') return ['institutional/programme_individual_study.webp','Apex learner completing an individual study activity'];
  if(p==='/for-organisations') return ['institutional/organisational_boardroom_training.webp','Professionals participating in organisation-based boardroom training'];
  if(p==='/about') return ['institutional/about_values_presentation.webp','Apex presenter discussing the institution’s values'];
  if(p==='/contact') return ['institutional/contact_apex_lounge.webp','Apex Skills Institute branded reception and consultation space'];
  if(p==='/payment-flexibility') return ['institutional/payment_professional_laptop.webp','Professional reviewing programme and payment information on a laptop'];
  if(p==='/faculty-network') return ['institutional/faculty_workshop_facilitation.webp','Experienced facilitator leading an interactive applied-learning workshop'];
  if(p.startsWith('/schools/')){
    const slug=p.split('/').pop();
    const school={
      'business-entrepreneurship':'schools/01_school_of_business_entrepreneurship.webp',
      'finance-administration':'schools/02_school_of_finance_administration.webp',
      'human-resources-public-finance':'schools/03_school_of_human_resources_public_finance.webp',
      'ohs-risk-compliance':'schools/04_school_of_ohs_risk_compliance.webp',
      'digital-technology-data':'schools/05_school_of_digital_technology_data.webp',
      'project-operations-built-environment':'schools/06_school_of_project_operations_built_environment.webp',
      'public-sector-municipal-management':'schools/07_school_of_public_sector_municipal_management.webp',
      'supply-chain-fleet-logistics':'schools/08_school_of_supply_chain_fleet_logistics.webp',
      'agriculture-rural-enterprise':'schools/09_school_of_agriculture_rural_enterprise.webp'
    }[slug]||'institutional/schools_skills_training.webp';
    return [school,`Applied-learning participants in the ${slug.replace(/-/g,' ')} school`];
  }
  if(p.startsWith('/programmes/')){
    if(/farm|agri|rural|cooperative/.test(p)) return ['schools/09_school_of_agriculture_rural_enterprise.webp','Agriculture and rural-enterprise learners working through a practical planning activity'];
    if(/digital|excel|cyber|data|sql|microsoft|ai-/.test(p)) return ['schools/05_school_of_digital_technology_data.webp','Digital technology and data learners collaborating around analytical tools'];
    if(/bookkeeping|payroll|finance|budget|office|records|administration/.test(p)) return ['schools/02_school_of_finance_administration.webp','Finance and administration learners completing an applied group exercise'];
    if(/human-resource|hr-|people-management|labour|performance-management/.test(p)) return ['schools/03_school_of_human_resources_public_finance.webp','Human resources and public finance participants in a facilitated learning session'];
    if(/health|safety|risk|incident|popia|compliance/.test(p)) return ['schools/04_school_of_ohs_risk_compliance.webp','Occupational health, safety, risk and compliance learners in a practical workshop'];
    if(/project|operations|facilities|construction|monitoring|built-environment/.test(p)) return ['schools/06_school_of_project_operations_built_environment.webp','Project, operations and built-environment participants reviewing practical plans'];
    if(/supply|logistics|fleet|inventory|supplier|warehouse/.test(p)) return ['schools/08_school_of_supply_chain_fleet_logistics.webp','Supply chain, fleet and logistics learners analysing an operational workflow'];
    if(/public|municipal|government|procurement/.test(p)) return ['schools/07_school_of_public_sector_municipal_management.webp','Public-sector and municipal-management participants discussing institutional capability'];
    if(/business|entrepreneur|tender|enterprise|sme/.test(p)) return ['schools/01_school_of_business_entrepreneurship.webp','Business and entrepreneurship learners collaborating on an enterprise activity'];
    return ['institutional/programme_individual_study.webp','Professional learner completing an applied programme activity'];
  }
  return null;
};
const mediaCss=`<style id="apex-media-quality">header nav a[aria-current="page"]{color:#07183d;box-shadow:inset 0 -3px #d85700}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #e56a14!important;outline-offset:3px}.brand img,.footer-logo{height:auto;image-rendering:auto}.page-hero-media,.school-hero-media{background:#07183d;overflow:hidden}.page-hero-media img,.school-hero-media img{width:100%;height:100%;object-fit:cover;object-position:center;display:block}.school-hero .photo-frame{height:auto!important;min-height:0!important;aspect-ratio:4/3}.school-hero .photo-frame img{width:100%;height:100%;display:block;object-fit:cover;object-position:center}.apex-context-media{max-width:1180px;margin:0 auto 42px;padding:0 24px}.apex-context-media div{overflow:hidden;background:#07183d;aspect-ratio:16/7}.apex-context-media img{width:100%;height:100%;display:block;object-fit:cover;object-position:center}.apex-context-media figcaption{margin-top:10px;color:#475569;font-size:.82rem}@media(max-width:760px){header nav a[aria-current="page"]{box-shadow:none;background:#eef3fb}.apex-context-media{padding:0 18px;margin-bottom:28px}.apex-context-media div{aspect-ratio:4/3}.school-hero .photo-frame{aspect-ratio:4/3}}</style>`;
const applyRouteImage=(html,pagePath)=>{
  const choice=imageForRoute(pagePath);
  let out=html.replace('</head>',`${mediaCss}${formCss}${mobileNavCss}${mobileNavPolishCss}${cookieHead}${designHead}</head>`);
  if(!choice) return out;
  const [file,alt]=choice,src=`${MEDIA}${file}`;
  if(/class="(?:page-hero-media|school-hero-media|photo-frame)"/i.test(out)) return out.replace(/(<(?:div|figure) class="(?:page-hero-media|school-hero-media|photo-frame)"[^>]*>[\s\S]*?<img\b)([^>]*)(>)/i,(m,start,attrs,end)=>`${start}${attrs.replace(/\bsrc="[^"]*"/i,`src="${src}"`).replace(/\balt="[^"]*"/i,`alt="${alt}"`)}${end}`);
  if(pagePath==='/') return out.replace(/(<img\b[^>]*?alt=")Learners collaborating around a laptop("[^>]*?src=")([^"]+)/i,`$1${alt}$2${src}`);
  if(pagePath==='/payment-flexibility'){
    const figure=`<figure class="apex-context-media"><div><img src="${src}" alt="${alt}" width="1600" height="1067" loading="eager" decoding="async"></div></figure>`;
    return out.replace(/(<\/section>\s*)(<section class="section">)/i,`$1${figure}$2`);
  }
  if(pagePath.startsWith('/programmes/')){
    const figure=`<figure class="apex-context-media"><div><img src="${src}" alt="${alt}" width="1536" height="1024" loading="eager" decoding="async"></div></figure>`;
    return out.replace(/(<\/section>\s*)(<section class="section">)/i,`$1${figure}$2`);
  }
  return out;
};
// Display the existing published detail-page fee consistently in every programme list.
const programmeFees=new Map(Object.entries(RECOVERED).filter(([p])=>p.startsWith('/programmes/')).map(([p,h])=>[p,h.match(/<strong\b[^>]*class=(['"])programme-fee\1[^>]*>([^<]+)<\/strong>/i)?.[2]]).filter(([,fee])=>fee&&/^R[\d\s,.]+$/.test(fee)));
const renderProgrammeRowFees=html=>html.replace(/<a\b[^>]*class=(['"])program-row\1[^>]*>[\s\S]*?<\/a>/gi,row=>{
 const href=row.match(/\bhref=(['"])([^'"]+)\1/i)?.[2],fee=programmeFees.get(href);
 if(!fee)return row;
 const amount='<span class="meta program-price">'+esc(fee)+'</span>';
 if(/class=(['"])[^'"]*\bprogram-price\b[^'"]*\1/i.test(row))return row.replace(/<span\b[^>]*class=(['"])[^'"]*\bprogram-price\b[^'"]*\1[^>]*>[\s\S]*?<\/span>/i,amount);
 return row.replace(/<span\b[^>]*class=(['"])arrow\1/i,amount+'<span class="arrow"');
});
const cleanHtml=(html,pagePath)=>{
  let out=html.replace(/\b(href|src|action)=(['"])(.*?)\2/gi,(m,a,q,u)=>`${a}=${q}${cleanInternalUrl(u,pagePath)}${q}`);
  if(pagePath.startsWith('/programmes/')) out=out.replace(/href=(['"])\/contact\?programme=([A-Z0-9-]+)\1/gi,(m,q,code)=>'href='+q+'/apply?programme='+code+q);
  if(pagePath==='/contact')out=out.replace('<h2>Speak to a real person.</h2>','<h2>Speak to a real person.</h2><p>Ready to enrol? <a href="/apply">Submit a learner application</a>.</p>');
  out=out.replace(/<link\b[^>]*\bhref=(['"])\/assets\/favicon\.png\1[^>]*>/gi,'');
  out=out.replace(/info@apexskills\.ac\.za/gi,'info@apexskillsinstitute.co.za');
  out=out.replace(/\/assets\/apex-logo-light\.webp/g,'/assets/brand/apex-logo-light-hd.webp');
  out=out.replace(/\/assets\/apex-logo-dark\.webp/g,'/assets/brand/apex-logo-dark-hd.webp');
  out=out.replace(/\/assets\/site\.js\?v=[^'"<]+/g,'/assets/site.js?v=2.18.0');
  out=out.replace(/<a\b([^>]*?)href="\/privacy-policy"([^>]*)>Privacy<\/a>\s*·\s*<a\b([^>]*?)href="\/terms-and-conditions"([^>]*)>Terms<\/a>/i,'<a$1href="/privacy-policy"$2>Privacy Policy</a> · <a$3href="/terms-and-conditions"$4>Terms &amp; Conditions</a> · <a href="/disclaimer" style="display:inline;margin:0">Disclaimer</a>');
  out=out.replace(/(<a[^>]+href="\/disclaimer"[^>]*>Disclaimer<\/a>)/i,'$1 · <a href="/cookie-policy" style="display:inline;margin:0">Cookie Policy</a> · <a href="#cookie-settings" class="cookie-settings-link" style="display:inline;margin:0">Cookie Settings</a>');
  out=out.replace(/(<h3 class="footer-heading">Institution<\/h3>[\s\S]*?<a href="\/about">About Apex<\/a>)/i,'$1<a href="/faculty-network">Faculty Network</a>');
  if(!out.includes('/assets/cookie-consent.js')) out=out.replace('</body>',`${cookieScript}</body>`);
  let rendered=applyRouteImage(normaliseSocialMetadata(markCurrentNavigation(out,pagePath),pagePath),pagePath);
  const preferred=imageForRoute(pagePath)?.[0]||'institutional/home_team_collaboration.webp';
  rendered=rendered.replace(/\/assets\/(?:group|learner)\.webp/g,`/assets/media/${preferred}`);
  rendered=rendered.replace(/\/assets\/schools\/[^"'<>\s]+\.webp/g,`/assets/media/${preferred}`);
  return renderProgrammeRowFees(rendered);
};

function shell({title,description,label,heading,body}){
return normaliseSocialMetadata(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0A1B4A"><title>${esc(title)} | Apex Skills Institute</title><meta name="description" content="${esc(description)}"><link rel="stylesheet" href="/assets/styles.css?v=2.13.0">${cookieHead}${designHead}</head><body><a class="skip" href="#main">Skip to content</a><header><div class="wrap head"><a class="brand" href="/" aria-label="Apex Skills Institute home"><img src="/assets/brand/apex-logo-light-hd.webp" alt="Apex Skills Institute"></a><nav aria-label="Primary navigation"><a href="/schools">Schools</a><a href="/programmes">Programmes</a><a href="/for-organisations">For Organisations</a><a href="/about">About</a><a href="/contact">Contact</a><a class="nav-cta" href="/contact">Enquire</a></nav><button class="menu" aria-expanded="false" aria-label="Open menu"><span></span><span></span><span></span></button></div></header><main id="main"><section class="page-hero"><div class="wrap"><div class="eyebrow">${esc(label)}</div><h1>${esc(heading)}</h1><p class="lead">Effective 21 August 2026 · Version 1.0</p><div class="status-note"><strong>Draft — Legal Review.</strong> This page is published for institutional transparency and remains subject to review by an appropriate South African legal or privacy professional.</div></div></section><section class="section"><div class="wrap" style="max-width:900px"><div class="legal-copy">${body}</div></div></section></main>${footer()}<script src="/assets/site.js?v=2.13.0"></script>${cookieScript}</body></html>`,locationFor(title))}
function locationFor(title){return title==='Terms and Conditions'?'/terms-and-conditions':title==='Privacy Policy'?'/privacy-policy':title==='Cookie Policy'?'/cookie-policy':'/disclaimer'}
function footer(){return `<footer><div class="wrap"><div class="foot-grid"><div><img class="footer-logo" src="/assets/brand/apex-logo-dark-hd.webp" alt="Apex Skills Institute"><p>Practical learning for real capability.</p></div><div><h3 class="footer-heading">Explore</h3><a href="/schools">Schools</a><a href="/programmes">Programmes</a><a href="/for-organisations">For Organisations</a></div><div><h3 class="footer-heading">Legal</h3><a href="/terms-and-conditions">Terms and Conditions</a><a href="/privacy-policy">Privacy Policy</a><a href="/cookie-policy">Cookie Policy</a><a href="#cookie-settings" class="cookie-settings-link">Cookie Settings</a><a href="/disclaimer">Disclaimer</a><a href="/payment-flexibility">Payment Flexibility</a></div><div><h3 class="footer-heading">Contact</h3><a href="tel:+27731433319">073 143 3319</a><a href="mailto:info@apexskillsinstitute.co.za">info@apexskillsinstitute.co.za</a><span>Port Elizabeth, Eastern Cape</span></div></div><div class="fine"><span>Apex Skills Institute (Pty) Ltd · 2026/153633/07</span><span>© 2026 Apex Skills Institute</span></div></div></footer>`}
const s=(h,p)=>`<section${h==='3. Programme status'?' id="programme-status"':''}><h2>${h}</h2>${p}</section>`;
const list=a=>`<ul>${a.map(x=>`<li>${x}</li>`).join('')}</ul>`;
const TERMS=shell({title:'Terms and Conditions',description:'Terms governing the Apex Skills Institute website, programme enrolment, fees, payment flexibility, learning and related services.',label:'Legal',heading:'Terms and Conditions',body:
 s('1. About Apex Skills Institute',`<p>Apex Skills Institute (Pty) Ltd (“Apex”, “we”, “us” or “our”) is a South African private company providing professional-development, applied-learning, workforce-development and organisational-capability programmes.</p><p><strong>Registration number:</strong> 2026/153633/07<br><strong>Registered office:</strong> 27 Trichardt Street, Parsons Hill, Port Elizabeth, Eastern Cape, 6001, South Africa.</p>`)+
 s('2. Scope of these Terms',`<p>These Terms apply, where relevant, to individual and prospective learners, website users, applicants, persons purchasing or participating in Apex programmes, organisations arranging learning interventions and users of Apex digital services. Separate signed agreements may apply to organisation-based training, funded projects and customised interventions.</p>`)+
 s('3. Programme status',`<p>Unless expressly stated otherwise for a specific programme, an Apex programme is an <strong>institutional, non-credit-bearing learning programme</strong>. Apex does not represent such a programme as an NQF-registered qualification, QCTO- or SETA-accredited programme, SAQA-registered qualification, professional designation or other externally accredited or registered programme.</p>`)+
 s('4. Programme information',`<p>Apex takes reasonable steps to keep programme descriptions, outcomes, duration, delivery information and fees accurate. Information may be updated to improve learning quality, maintain relevance, reflect regulatory or industry developments, correct errors or accommodate reasonable operational requirements.</p>`)+
 s('5. Applications and enrolment',`<p>Submitting an application does not automatically constitute acceptance or enrolment. An enrolment is confirmed only when Apex has communicated acceptance and applicable enrolment requirements have been satisfied. Apex may decline or cancel an application where materially false, misleading or fraudulent information has been supplied, subject to applicable law.</p>`)+
 s('6. Programme fees',`<p>The Programme Fee is the price displayed on the relevant programme page or otherwise formally quoted by Apex. Apex may change prices prospectively, but a subsequent price change will not retrospectively alter a Programme Fee already agreed for a confirmed enrolment except where permitted by law or expressly agreed.</p>`)+
 s('7. Payment Flexibility',`<p>Certain Apex programmes may offer flexible monthly payments. Where available, this allows the agreed Programme Fee to be paid over an approved payment period. Apex does not increase the Programme Fee solely because an eligible learner chooses monthly payment.</p><table><tr><th>Payment option</th><th>Amount</th></tr><tr><td>Programme Fee</td><td>R4,950</td></tr><tr><td>Pay in full</td><td>R4,950</td></tr><tr><td>Flexible monthly option</td><td>2 × R2,475</td></tr><tr><td>Total payable</td><td>R4,950</td></tr></table><p>Not every programme is necessarily eligible. See <a href="/payment-flexibility">Payment Flexibility</a>.</p>`)+
 s('8. Payment obligations',`<p>A learner selecting monthly payment agrees to pay each instalment on the disclosed dates. Instalments form part of payment of the agreed Programme Fee and are not separate programme purchases. Apex will not impose an undisclosed interest charge, finance charge or payment-plan premium.</p>`)+
 s('9. Cancellations, withdrawals and refunds',`<p>Apex recognises applicable consumer rights under South African law. Outcomes may depend on timing, commencement, digital materials or services already supplied, the nature and reason for cancellation and services already performed. Where applicable, Apex may charge only a lawful and reasonable cancellation amount. Nothing in these Terms waives a statutory consumer right that cannot legally be waived.</p>`)+
 s('10. Cooling-off and electronic transactions',`<p>Where a statutory cooling-off or cancellation right applies, Apex will respect that right in accordance with applicable South African law.</p>`)+
 s('11. Programme commencement and scheduling',`<p>Programme commencement may be subject to operational requirements, including minimum viable cohort sizes where applicable. Apex will communicate confirmed commencement information and reasonable options where postponement or rescheduling is required.</p>`)+
 s('12. Changes or cancellation by Apex',`<p>Apex may reasonably reschedule sessions, change facilitators, modify delivery arrangements, update learning materials or adjust sequencing without materially diminishing the programme purchased. If Apex cancels a programme without a reasonable alternative, affected learners will receive an appropriate remedy in accordance with applicable law.</p>`)+
 s('13. Learning materials and intellectual property',`<p>Apex owns or lawfully uses its learner guides, facilitator guides, presentations, toolkits, templates, assessments, rubrics, case studies, videos and digital resources. Enrolment grants a limited, personal, non-transferable learning-use right. Materials may not be sold, publicly uploaded, commercially reproduced, redistributed or represented as the learner’s own without written permission.</p>`)+
 s('14. Digital learning and account security',`<p>Digital-learning accounts are personal. Learners must protect their credentials. Temporary interruptions may occur because of maintenance, telecommunications failures, third-party systems or circumstances outside Apex’s reasonable control.</p>`)+
 s('15. Learner conduct',`<p>Learners are expected to act respectfully and professionally. Apex may proportionately address harassment, discrimination, threats, fraud, academic dishonesty, deliberate disruption, unauthorised system access, impersonation and serious intellectual-property infringement.</p>`)+
 s('16. Assessment',`<p>Assessment requirements vary and may include practical exercises, applied assignments, case analysis, workplace scenarios, projects, presentations, portfolios or capstone outputs. Attendance alone does not necessarily constitute successful completion.</p>`)+
 s('17. Academic and assessment integrity',`<p>Plagiarism, impersonation, falsification of evidence, unauthorised collaboration or other material misconduct may result in rejection of an assessment or other appropriate action. AI-tool use may be regulated by programme-specific instructions.</p>`)+
 s('18. Certificates',`<p>Certificate type depends on the programme and successful satisfaction of requirements. An Apex certificate does not confer an NQF qualification, professional designation, statutory licence or external accreditation unless expressly stated.</p>`)+
 s('19. Organisation-based training',`<p>Organisation training may be governed by a separate proposal, quotation, service agreement, purchase order or contract. Organisation pricing is quotation-based and individual website prices do not automatically determine organisation-based pricing.</p>`)+
 s('20. Facilitators and subject-matter experts',`<p>Apex may use appropriately selected employees, independent facilitators, practitioners, subject-matter experts, assessors, moderators or guest speakers. A particular facilitator is not guaranteed unless expressly agreed.</p>`)+
 s('21. External services and links',`<p>Third-party platforms, payment services, software and websites are governed by their own terms and privacy practices. A link does not necessarily constitute endorsement of every third-party statement, product or service.</p>`)+
 s('22. Privacy',`<p>Apex processes personal information in accordance with applicable South African data-protection law and the <a href="/privacy-policy">Privacy Policy</a>.</p>`)+
 s('23. Limitation and statutory rights',`<p>Apex will exercise reasonable care in providing its services. To the maximum extent permitted by law, Apex is not responsible for indirect losses arising from circumstances outside its reasonable control or reliance on educational content outside its intended context. Nothing excludes liability or consumer rights where doing so would be unlawful.</p>`)+
 s('24. Complaints',`<p>Apex encourages concerns to be raised directly with sufficient information to identify the programme, issue and requested resolution. Nothing prevents use of an external statutory right or remedy.</p>`)+
 s('25. Governing law',`<p>These Terms are governed by the laws of the Republic of South Africa and applicable mandatory consumer-protection jurisdiction.</p>`)+
 s('26. Changes to these Terms',`<p>Apex may update these Terms. The current version and effective date will be published here. Material changes affecting an existing contractual relationship will be dealt with in accordance with applicable law.</p>`)+
 s('27. Contact',`<p>Questions may be submitted through the <a href="/contact">Contact page</a> or to <a href="mailto:chairman@apexskillsinstitute.co.za">chairman@apexskillsinstitute.co.za</a>.</p>`)
});
const PRIVACY=shell({title:'Privacy Policy',description:'How Apex Skills Institute processes and protects personal information in accordance with South Africa’s Protection of Personal Information Act (POPIA).',label:'Privacy & POPIA',heading:'Privacy & POPIA Policy',body:
 `<p><strong>Your information. Handled responsibly.</strong></p><p>Apex Skills Institute (Pty) Ltd respects the privacy of learners, prospective learners, clients, Faculty Network applicants, website users and other individuals whose personal information it processes. This Policy explains how Apex collects, uses, stores, discloses and protects personal information in accordance with the <strong>Protection of Personal Information Act 4 of 2013 (POPIA)</strong> and other applicable South African law.</p>`+
 s('1. Responsible party',`<p>For purposes of POPIA, Apex Skills Institute (Pty) Ltd is the responsible party for personal information processed for its own purposes.</p><p><strong>Apex Skills Institute (Pty) Ltd</strong><br>Registration number: 2026/153633/07<br>27 Trichardt Street, Parsons Hill, Port Elizabeth, Eastern Cape, 6001, South Africa.</p>`)+
 s('2. Application of POPIA',`<p>Apex processes personal information in accordance with POPIA’s conditions for lawful processing:</p>${list(['Accountability','Processing limitation','Purpose specification','Further processing limitation','Information quality','Openness','Security safeguards','Data-subject participation'])}<p>Personal information will be processed only for a lawful and appropriate purpose.</p>`)+
 s('3. Personal information',`<p>Personal information includes information relating to an identifiable living natural person and, where applicable, an identifiable existing juristic person. Depending on the relationship, Apex may process:</p>${list(['Names and surnames','Contact details and location','Identification information where legitimately required','Education, qualification, employment and professional information','Programme selections, applications and enrolments','Assessment, learning and certification records','Communications','Payment and transaction records','Organisation or client information','Technical website information','Information voluntarily supplied'])}<p>Apex seeks to collect only information reasonably relevant to its stated purpose.</p>`)+
 s('4. Lawful purposes for processing',`<p>Apex may process information to provide a requested service; process an application or enrolment; perform or prepare a contract; manage learning, assessment, certification and payments; respond to enquiries; manage organisation engagements and Faculty Network applications; comply with legal obligations; protect legitimate interests; maintain security; improve services; and conduct lawful marketing.</p><p>Where Apex relies on consent, it will request consent for a specific, explained purpose. Consent may be withdrawn, subject to lawful consequences.</p>`)+
 s('5. Purpose limitation',`<p>Information is collected for specific, explicitly defined and lawful purposes. Apex will not use it for an unrelated purpose unless further processing is permitted by POPIA or another lawful basis applies.</p><p>Faculty Network information is primarily used to evaluate suitability, verify information where appropriate, categorise expertise, contact applicants, manage the faculty pipeline, identify potential assignments and manage subsequent professional engagements. Submission does not guarantee appointment or work.</p>`)+
 s('6. Special personal information',`<p>Apex will not intentionally request or process special personal information unless a lawful basis exists and it is reasonably necessary for a defined purpose. This may include information concerning religious or philosophical beliefs, race or ethnic origin, trade-union membership, political persuasion, health or sex life, biometric information, or criminal behaviour. Do not submit such information unless Apex requests it through an authorised process or it is necessary for a lawful purpose.</p>`)+
 s('7. Children’s personal information',`<p>Apex will not intentionally process children’s personal information unless permitted by POPIA or other applicable law and any required consent or authorisation has been obtained. Programmes intended for minors will use appropriate additional safeguards.</p>`)+
 s('8. Faculty Network information',`<p>Faculty applicants may provide names, contact information, location, professional profile, employment history, qualifications, registrations, expertise, sector and facilitation experience, delivery preferences, languages, geographic availability, a CV or supporting documents, and rate expectations where requested.</p><p>Initial applications should not require unnecessary banking, tax or identity-document information. Such information may be requested later only where reasonably required for lawful contractor onboarding, contracting, payment or compliance.</p>`)+
 s('9. Direct marketing',`<p>Apex will manage direct marketing in accordance with POPIA and applicable electronic-communications law. Where consent is required, it will be requested separately and transparently.</p><p>Faculty application or learner-service consent does not constitute marketing consent. Marketing consent is optional, separate, clearly distinguishable, unselected by default and capable of being withdrawn. Recipients may unsubscribe using the mechanism provided or by contacting the Information Officer.</p>`)+
 s('10. Operators and service providers',`<p>Apex may appoint website, hosting, learning-platform, payment, cloud-storage, communications, assessment, quality-assurance, professional-advisory, technology and security providers to process information on its behalf. Apex will seek to ensure operators act only for authorised purposes and implement appropriate safeguards.</p>`)+
 s('11. Cross-border transfers',`<p>Some providers may store or process information outside South Africa. Apex will take reasonable steps to ensure transfers are lawful and the information receives an appropriate level of protection in accordance with POPIA.</p>`)+
 s('12. Security safeguards',`<p>Apex will implement reasonable technical and organisational safeguards designed to protect information against loss, damage, unauthorised access, disclosure, alteration, destruction and misuse. Faculty records and supporting documents must be stored in protected systems with appropriate access controls. No information system can be guaranteed completely secure.</p>`)+
 s('13. Personal-information compromise',`<p>If Apex reasonably believes information has been accessed or acquired by an unauthorised person, it will assess and respond to the incident. Where POPIA requires it, affected data subjects and the Information Regulator will be notified in accordance with applicable requirements.</p>`)+
 s('14. Data quality',`<p>Apex will take reasonably practicable steps to keep personal information complete, accurate, not misleading and updated where necessary. Individuals should notify Apex when information changes or is inaccurate.</p>`)+
 s('15. Retention',`<p>Apex will not retain information longer than necessary for its collection purpose unless retention is required or permitted by law. Retention may be necessary for contractual, enrolment, academic, assessment, financial, legal, regulatory, dispute-management or legitimate operational purposes, or to establish or defend legal claims. Unsuccessful Faculty applications will not automatically be retained indefinitely.</p>`)+
 s('16. Data-subject rights',`<p>Subject to applicable law, a data subject may have the right to be notified of collection; ask whether Apex holds their information; request access, correction or updating; request deletion or destruction where appropriate; object to certain processing or direct marketing; withdraw consent; lodge a complaint; and seek available remedies.</p><p>Apex may require sufficient information to verify the requester’s identity and locate the relevant record.</p>`)+
 s('17. Privacy-rights request process',`<ol><li>Contact the Information Officer by email.</li><li>Describe the information or processing activity concerned.</li><li>Explain the request clearly.</li><li>Provide reasonable information to verify your identity.</li><li>Include supporting information that may help Apex locate the record.</li></ol><p>Apex may request additional information reasonably necessary to process the request securely and lawfully.</p>`)+
 s('18. Information Officer',`<p><strong>Langa Ludidi</strong><br>Information Officer<br>Apex Skills Institute (Pty) Ltd<br>Email: <a href="mailto:chairman@apexskillsinstitute.co.za">chairman@apexskillsinstitute.co.za</a></p><p>This address is reserved for privacy-rights requests, retention concerns, consent withdrawals, direct-marketing objections, Faculty Network privacy enquiries and POPIA complaints. General enquiries must use <a href="mailto:info@apexskillsinstitute.co.za">info@apexskillsinstitute.co.za</a>.</p>`)+
 s('19. Complaints to the Information Regulator',`<p>Individuals are encouraged to contact the Information Officer first so Apex can consider and address the concern. A person retains the right to approach the <a href="https://inforegulator.org.za/" rel="noopener noreferrer">South African Information Regulator</a> where permitted by law.</p>`)+
 s('20. Cookies and website technologies',`<p>Apex may use cookies and similar technologies for essential operation, security, preferences, analytics, performance and other lawful purposes. Where required, appropriate notices and choices will be provided, including ways to manage non-essential cookies. See the <a href="/cookie-policy">Cookie Policy</a> or open <a href="#cookie-settings" class="cookie-settings-link">Cookie Settings</a>.</p>`)+
 s('21. Automated decision-making',`<p>Apex will not subject a data subject to a decision with legal or similarly significant effects based solely on automated processing unless permitted by law and appropriate safeguards exist. Where applicable, Apex will explain the process and available means of requesting human intervention or review.</p>`)+
 s('22. Policy updates',`<p>Apex may update this Policy as its systems, services, activities or legal obligations develop. The latest version and effective date will be published on this page.</p>`)
});
const COOKIE=shell({title:'Cookie Policy',description:'Learn how Apex Skills Institute uses cookies and similar technologies, how to manage your preferences and how to contact the Information Officer.',label:'Privacy & POPIA',heading:'Cookie Policy',body:
 s('1. Introduction',`<p>This Cookie Policy explains how Apex Skills Institute (Pty) Ltd uses cookies and similar technologies when you visit or use the Apex website. Read it together with the <a href="/privacy-policy">Privacy Policy</a> and <a href="/terms-and-conditions">Terms and Conditions</a>.</p><p>Apex uses cookies or similar technologies to support website operation, improve performance, understand website use and, where permitted, support communications and marketing.</p>`)+
 s('2. What are cookies?',`<p>A cookie is a small text file placed on a device when a website is visited. Cookies may remember preferences, sessions, pages viewed, interactions, security information and technical browser or device information. Similar technologies include pixels, tags, software development kits and local storage.</p><p>Cookies do not necessarily identify a person by name, but information associated with a cookie or online identifier may constitute personal information where it can reasonably be linked to an identifiable person.</p>`)+
 s('3. Types of cookies we may use',`<h3>3.1 Strictly necessary</h3><p>Required for navigation, secure areas, forms, session management, fraud prevention, security, cookie preferences, accessibility and core functionality. These cannot generally be disabled through the preference tool.</p><h3>3.2 Preference</h3><p>Remember choices such as language, region, display settings, cookie choices and previously selected options.</p><h3>3.3 Analytics and performance</h3><p>May help Apex understand pages visited, time on page, navigation paths, referrals, devices, errors, general location and performance. Where reasonably possible, analytics should be aggregated or de-identified.</p><h3>3.4 Marketing and advertising</h3><p>Where used, these may measure campaign performance, content interactions, advertising frequency, relevant communications and conversions. They will not be activated unless the required consent has been provided.</p><h3>3.5 Third-party cookies</h3><p>Integrated analytics, video, payment, social-media, advertising, map or other external providers may place cookies under their own policies. Apex should review and document each active third-party script, its purpose, information collected and cross-border processing.</p>`)+
 s('4. Lawful use of cookies',`<p>Apex uses cookies and similar technologies for specific, lawful and transparent purposes, consistently with POPIA, applicable electronic-communications and e-commerce requirements, the Apex Privacy Policy and relevant provider requirements. Where a technology is not strictly necessary, Apex will seek consent where required.</p>`)+
 s('5. Cookie consent',`<p>On a first visit, the consent interface allows visitors to accept all, reject non-essential technologies or manage categories. Declining is presented as an equally accessible choice. Optional technologies remain blocked until the relevant choice is recorded.</p><p>Apex records the consent date and time, category choices, status and Policy version in the visitor’s browser. Apex currently stores this preference locally on the visitor’s device and does not use it to identify the visitor by name.</p>`)+
 s('6. Changing or withdrawing consent',`<p>Preferences may be changed or withdrawn at any time using <a href="#cookie-settings" class="cookie-settings-link">Cookie Settings</a> in the footer. Cookies or stored website data can also be managed through browser settings. Disabling necessary technologies may affect functionality. Withdrawal does not affect processing that lawfully occurred before withdrawal.</p>`)+
 s('7. Current cookie and technology schedule',`<p>This schedule reflects the website configuration as published. It must be reviewed whenever analytics, advertising, video, payments, forms, chat, social media, marketing pixels or CRM integrations change.</p><table><thead><tr><th>Technology</th><th>Provider</th><th>Category</th><th>Purpose</th><th>Duration</th><th>Information</th><th>Consent</th></tr></thead><tbody><tr><td>apex_cookie_preferences_v1 (local storage)</td><td>Apex</td><td>Necessary</td><td>Stores cookie-category choices and policy version</td><td>Until browser data is cleared or the Policy version changes</td><td>Consent timestamp and category choices; no name or contact details</td><td>No — necessary to remember the user’s choice</td></tr></tbody></table><p><strong>Current position:</strong> Apex does not presently activate optional analytics or marketing technologies through this consent system. Any future non-essential script must be registered and blocked until the relevant consent is recorded.</p>`)+
 s('8. Personal information and analytics',`<p>If analytics are introduced, Apex will consider IP masking, aggregated reporting, restricted access, shorter retention, disabled advertising features, limited user-level tracking and documented provider processing.</p>`)+
 s('9. Cross-border processing',`<p>Some future third-party providers may process information outside South Africa. Apex will assess providers and manage transfers in accordance with applicable data-protection requirements, making relevant provider policies available where appropriate.</p>`)+
 s('10. Children',`<p>The website is not intended to collect children’s information without a lawful basis and required consent or authorisation. Features directed at minors will require additional privacy and consent safeguards.</p>`)+
 s('11. Information Officer',`<p><strong>Langa Ludidi</strong><br>Information Officer<br>Apex Skills Institute (Pty) Ltd<br>Email: <a href="mailto:chairman@apexskillsinstitute.co.za">chairman@apexskillsinstitute.co.za</a></p><p>Contact the Information Officer about cookie-related information, correction, retention, withdrawal, objections, third-party providers or POPIA concerns. General enquiries should use <a href="mailto:info@apexskillsinstitute.co.za">info@apexskillsinstitute.co.za</a>.</p>`)+
 s('12. Policy updates',`<p>Apex may update this Policy when the website, technologies, providers or legal obligations change. The current version and effective date will be published on this page.</p>`)
});
const DISCLAIMER=shell({title:'Disclaimer',description:'Important information about Apex programme status, educational content, professional advice, outcomes and website information.',label:'Legal',heading:'Website and Programme Disclaimer',body:
 s('Programme status',`<p>Unless expressly stated otherwise for a specific programme, Apex programmes are institutional, non-credit-bearing professional-development programmes. They are not represented as NQF-registered qualifications or as QCTO-, SETA-, SAQA- or otherwise externally accredited programmes unless specifically stated.</p>`)+
 s('Educational information',`<p>Apex programmes are designed for learning and capability development. Content concerning law, finance, taxation, occupational health and safety, human resources, procurement, technology, agriculture, risk, compliance or other professional subjects is educational and does not replace advice tailored to a person’s or organisation’s circumstances.</p>`)+
 s('Employment and career outcomes',`<p>Participation or completion does not guarantee employment, promotion, salary increase, professional registration or career advancement.</p>`)+
 s('Tender and procurement outcomes',`<p>Tender, procurement and supplier-development programmes build knowledge and practical capability but do not guarantee CSD approval, tender eligibility or responsiveness, contract awards, government business or any other procurement outcome.</p>`)+
 s('Business and funding outcomes',`<p>Business, entrepreneurship and funding-readiness programmes do not guarantee business success, funding approval, investment, loans, grants, revenue, profitability or market access.</p>`)+
 s('Technology and software',`<p>Technology, AI, cybersecurity, Microsoft, data and software-related content may be affected by product updates and technological change. Third-party product names and trademarks remain the property of their respective owners.</p>`)+
 s('Accuracy and currency',`<p>Apex seeks to maintain accurate and useful information, but content may change as laws, technologies, industry practices and programme designs develop. Users should verify information where decisions carry significant legal, financial, safety or professional consequences.</p>`)+
 s('External links',`<p>Links are provided for convenience or reference. Apex does not control independently operated third-party websites and does not necessarily endorse all of their content.</p>`)+
 s('Limitation',`<p>Nothing on this page excludes liability or statutory rights that cannot lawfully be excluded. Please also read the <a href="/terms-and-conditions">Terms and Conditions</a> and <a href="/privacy-policy">Privacy Policy</a>.</p>`)
});
const LEGAL={'/terms-and-conditions':TERMS,'/privacy-policy':PRIVACY,'/cookie-policy':COOKIE,'/disclaimer':DISCLAIMER};


const admissionFields = [
 ['first_name','First name','text',true,120],['surname','Surname','text',true,120],
 ['email','Email address','email',true,254],['mobile','Mobile number','tel',true,40],
 ['city','Town / city','text',true,120],['highest_qualification','Highest qualification (optional)','text',false,200]
];
const provinceOptions=['Eastern Cape','Free State','Gauteng','KwaZulu-Natal','Limpopo','Mpumalanga','Northern Cape','North West','Western Cape','Outside South Africa'];
const deliveryOptions=['Live online','In person','Blended','Not sure'];
const paymentOptions=[['pay_in_full','Pay in full'],['flexible_monthly','Flexible monthly payments (subject to approval)']];
const apiHeaders={apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'};
async function admissionCatalogue(){
 const [pr,sc]=await Promise.all([
  fetch(SUPABASE_URL+'/rest/v1/apex_programmes?select=programme_code,title,school_code&active=eq.true&order=title',{headers:apiHeaders}),
  fetch(SUPABASE_URL+'/rest/v1/apex_schools?select=school_code,school_key,name&active=eq.true&order=name',{headers:apiHeaders})
 ]);
 if(!pr.ok||!sc.ok)throw new Error('Catalogue unavailable');
 const [programmes,schools]=await Promise.all([pr.json(),sc.json()]);
 return programmes.map(p=>({...p,school:schools.find(s=>s.school_code===p.school_code)})).filter(p=>p.school);
}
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
 return cleanHtml(html,'/apply').replace('</head>',formCss+'</head>');
}
// Send only after a recorded submission and a durable database mail claim.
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
function jsonReply(res,status,data){res.statusCode=status;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');return res.end(JSON.stringify(data))}
const isUuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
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

const readBody=req=>new Promise((resolve,reject)=>{const chunks=[];let size=0;req.on('data',chunk=>{size+=chunk.length;if(size>100000){reject(new Error('Request too large'));req.destroy();return}chunks.push(chunk)});req.on('end',()=>resolve(Buffer.concat(chunks)));req.on('error',reject)});
const field=(form,key,max=4000)=>String(form.get(key)||'').trim().slice(0,max);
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
async function handlePaystackWebhook(req,res){
 if(req.method!=='POST')return jsonReply(res,405,{error:'Method not allowed'});
 if(!paystackEnabled())return jsonReply(res,503,{error:'Gateway disabled'});
 const raw=await readBody(req),signature=req.headers['x-paystack-signature'],c=require('node:crypto');
 if(typeof signature!=='string'||!/^\w{128}$/.test(signature)||!(/^[a-f0-9]{128}$/i.test(signature)))return jsonReply(res,401,{error:'Invalid signature'});
 const expected=c.createHmac('sha512',process.env.PAYSTACK_SECRET_KEY).update(raw).digest();
 if(!c.timingSafeEqual(expected,Buffer.from(signature,'hex')))return jsonReply(res,401,{error:'Invalid signature'});
 const e=JSON.parse(raw.toString('utf8'));
 if(e.event==='charge.success'&&!await verifyPaystack(e.data?.reference))return jsonReply(res,409,{error:'Payment not yet verified'});
 return jsonReply(res,200,{ok:true});
}

module.exports=async function(req,res){
  try{
    const incoming=new URL(req.url||'/',SITE);
    const originalPath=incoming.pathname;
    const routePath= /^\/api\/index(?:\.js)?$/.test(originalPath) && incoming.searchParams.has('path') ? '/'+incoming.searchParams.get('path').replace(/^\/+/, '') : originalPath;
    const p=routePath.length>1?routePath.replace(/\/+$/, ''):routePath;
    if(p==='/pay')return handlePaystackLink(req,res,incoming);
    if(p==='/paystack/callback')return handlePaystackCallback(req,res,incoming);
    if(p==='/api/paystack-webhook')return handlePaystackWebhook(req,res);
    if(p==='/apply')return handleAdmission(req,res,incoming);
    if(p==='/api/faculty-notification')return handleFacultyNotification(req,res);
    if(p==='/api/admin-notification')return handleAdminNotification(req,res);
    if(p==='/api/enquiries')return handleEnquiry(req,res,'contact');
    if(p==='/api/group-training')return handleEnquiry(req,res,'group_training');
    if(p==='/terms'||p==='/terms.html'){res.statusCode=308;res.setHeader('Location','/terms-and-conditions');return res.end()}
    if(p==='/privacy'||p==='/privacy.html'||p==='/popia'||p==='/popia-policy'){res.statusCode=308;res.setHeader('Location','/privacy-policy');return res.end()}
    if(p==='/index'||p==='/index.html'||p.endsWith('.html')){res.statusCode=308;res.setHeader('Location',canonicalRoute(p)+(incoming.search||''));return res.end()}
    if(LEGAL[p]){const b=Buffer.from(LEGAL[p]);res.statusCode=200;res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','public, max-age=0, must-revalidate');res.setHeader('Content-Length',String(b.length));return res.end(b)}
    const method=(req.method||'GET').toUpperCase();
    if(method!=='GET'&&method!=='HEAD'){res.statusCode=405;res.setHeader('Allow','GET, HEAD');return res.end('Method Not Allowed')}
    if(!Object.hasOwn(RECOVERED,p)){res.statusCode=404;res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(method==='HEAD'?undefined:'<!doctype html><html lang="en"><head><title>Page not found | Apex Skills Institute</title></head><body><h1>Page not found</h1><p><a href="/">Return to the Apex website</a></p></body></html>')}
    const b=Buffer.from(cleanHtml(RECOVERED[p],p),'utf8');
    res.statusCode=200;
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
    res.setHeader('X-Apex-Release-Layer','recovery-local');
    res.setHeader('Content-Length',String(b.length));
    return res.end(method==='HEAD'?undefined:b);
  }catch(e){console.error('Apex local website failed',e);res.statusCode=503;res.setHeader('Content-Type','text/plain; charset=utf-8');res.end('Apex Skills Institute is temporarily unavailable. Please try again shortly.')}
};
