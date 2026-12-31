'use strict';
const {SITE}=require('../lib/apex/config');
const {RECOVERED}=require('../lib/apex/recovered');
const {cleanHtml,canonicalRoute}=require('../lib/apex/render');
const {LEGAL}=require('../lib/apex/legal');
const {loadProgrammeContent}=require('../lib/apex/content');
const {baselineFees,loadProgrammeFees}=require('../lib/apex/catalogue');
const {handleAdmission}=require('../lib/apex/admissions');
const {handleFacultyNotification,handleAdminNotification,handleAdminInvitation}=require('../lib/apex/notifications');
const {handleEnquiry}=require('../lib/apex/enquiries');
const {handlePaystackLink,handlePaystackCallback,handlePaystackWebhook}=require('../lib/apex/payments');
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
    if(p==='/api/admin-invitation')return handleAdminInvitation(req,res);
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
    const original=RECOVERED[p];
    const programme=p.startsWith('/programmes/');
    const [content,fees]=await Promise.all([programme?loadProgrammeContent(p,original):{html:original,source:'snapshot'},programme||original.includes('program-row')?loadProgrammeFees():baselineFees]);
    const template=content.html;
    const b=Buffer.from(cleanHtml(template,p,fees),'utf8');
    res.statusCode=200;
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
    res.setHeader('X-Apex-Release-Layer','modular-catalogue');
    if(programme)res.setHeader('X-Apex-Programme-Content',content.source);
    res.setHeader('Content-Length',String(b.length));
    return res.end(method==='HEAD'?undefined:b);
  }catch(e){console.error('Apex local website failed',e);res.statusCode=503;res.setHeader('Content-Type','text/plain; charset=utf-8');res.end('Apex Skills Institute is temporarily unavailable. Please try again shortly.')}
};
