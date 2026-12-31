'use strict';
const {SITE}=require('./config');
const {esc}=require('./http');
const {RECOVERED}=require('./recovered');
const {baselineFees}=require('./catalogue');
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
const cookieHead='<link rel="stylesheet" href="/assets/cookie-consent.css?v=1.0">';
const faviconHead='<link rel="icon" href="/assets/favicon/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/assets/favicon/favicon.svg"><link rel="icon" type="image/svg+xml" href="/assets/favicon/reverse/favicon.svg" media="(prefers-color-scheme:dark)"><link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon/favicon-32x32.png"><link rel="icon" type="image/png" sizes="16x16" href="/assets/favicon/favicon-16x16.png"><link rel="apple-touch-icon" sizes="180x180" href="/assets/favicon/apple-touch-icon.png"><link rel="manifest" href="/assets/favicon/site.webmanifest">';
const designHead=`${faviconHead}<link rel="stylesheet" href="/assets/design-system.css?v=1.0">`;
const cookieScript='<script src="/assets/cookie-consent.js?v=1.0" defer></script>';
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
const applyRouteImage=(html,pagePath)=>{
  const choice=imageForRoute(pagePath);
  let out=html.replace('</head>',`<link rel="stylesheet" href="/assets/apex-runtime.css?v=1.0">${cookieHead}${designHead}</head>`);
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
const renderProgrammeRowFees=(html,programmeFees)=>html.replace(/<a\b[^>]*class=(['"])program-row\1[^>]*>[\s\S]*?<\/a>/gi,row=>{
 const href=row.match(/\bhref=(['"])([^'"]+)\1/i)?.[2],fee=programmeFees.get(href);
 if(!fee)return row;
 const amount='<span class="meta program-price">'+esc(fee)+'</span>';
 if(/class=(['"])[^'"]*\bprogram-price\b[^'"]*\1/i.test(row))return row.replace(/<span\b[^>]*class=(['"])[^'"]*\bprogram-price\b[^'"]*\1[^>]*>[\s\S]*?<\/span>/i,amount);
 return row.replace(/<span\b[^>]*class=(['"])arrow\1/i,amount+'<span class="arrow"');
});
const cleanHtml=(html,pagePath,programmeFees=baselineFees)=>{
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
  if(pagePath.startsWith('/programmes/')){
    const original=baselineFees.get(pagePath),fee=programmeFees.get(pagePath);
    if(original&&fee&&fee!==original) rendered=rendered.replace(/<strong\b[^>]*>[^<]*<\/strong>/gi,m=>m.includes(original)?m.replace(original,esc(fee)):m);
  }
  return renderProgrammeRowFees(rendered,programmeFees);
};

function shell({title,description,label,heading,body}){
return normaliseSocialMetadata(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0A1B4A"><title>${esc(title)} | Apex Skills Institute</title><meta name="description" content="${esc(description)}"><link rel="stylesheet" href="/assets/styles.css?v=2.13.0">${cookieHead}${designHead}</head><body><a class="skip" href="#main">Skip to content</a><header><div class="wrap head"><a class="brand" href="/" aria-label="Apex Skills Institute home"><img src="/assets/brand/apex-logo-light-hd.webp" alt="Apex Skills Institute"></a><nav aria-label="Primary navigation"><a href="/schools">Schools</a><a href="/programmes">Programmes</a><a href="/for-organisations">For Organisations</a><a href="/about">About</a><a href="/contact">Contact</a><a class="nav-cta" href="/contact">Enquire</a></nav><button class="menu" aria-expanded="false" aria-label="Open menu"><span></span><span></span><span></span></button></div></header><main id="main"><section class="page-hero"><div class="wrap"><div class="eyebrow">${esc(label)}</div><h1>${esc(heading)}</h1><p class="lead">Effective 21 August 2026 · Version 1.0</p><div class="status-note"><strong>Draft — Legal Review.</strong> This page is published for institutional transparency and remains subject to review by an appropriate South African legal or privacy professional.</div></div></section><section class="section"><div class="wrap" style="max-width:900px"><div class="legal-copy">${body}</div></div></section></main>${footer()}<script src="/assets/site.js?v=2.13.0"></script>${cookieScript}</body></html>`,locationFor(title))}
function locationFor(title){return title==='Terms and Conditions'?'/terms-and-conditions':title==='Privacy Policy'?'/privacy-policy':title==='Cookie Policy'?'/cookie-policy':'/disclaimer'}
function footer(){return `<footer><div class="wrap"><div class="foot-grid"><div><img class="footer-logo" src="/assets/brand/apex-logo-dark-hd.webp" alt="Apex Skills Institute"><p>Practical learning for real capability.</p></div><div><h3 class="footer-heading">Explore</h3><a href="/schools">Schools</a><a href="/programmes">Programmes</a><a href="/for-organisations">For Organisations</a></div><div><h3 class="footer-heading">Legal</h3><a href="/terms-and-conditions">Terms and Conditions</a><a href="/privacy-policy">Privacy Policy</a><a href="/cookie-policy">Cookie Policy</a><a href="#cookie-settings" class="cookie-settings-link">Cookie Settings</a><a href="/disclaimer">Disclaimer</a><a href="/payment-flexibility">Payment Flexibility</a></div><div><h3 class="footer-heading">Contact</h3><a href="tel:+27731433319">073 143 3319</a><a href="mailto:info@apexskillsinstitute.co.za">info@apexskillsinstitute.co.za</a><span>Port Elizabeth, Eastern Cape</span></div></div><div class="fine"><span>Apex Skills Institute (Pty) Ltd · 2026/153633/07</span><span>© 2026 Apex Skills Institute</span></div></div></footer>`}
module.exports={cleanHtml,canonicalRoute,shell};
