'use strict';
// Generate immutable content seeds from the checked-in snapshots into a temporary directory.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const {RECOVERED}=require('../lib/apex/recovered'),{assemble}=require('../lib/apex/content');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'apex-cms-'));try{
 cp.execFileSync('python3',['scripts/seed-programme-content.py',temp],{stdio:'pipe'});
 const rows=JSON.parse(fs.readFileSync(path.join(temp,'content','rows.json')));
 assert.equal(rows.length,60);let n=0;
 for(const x of rows){const row={programme_code:x.programme_code,slug:x.slug,template_html:x.template,copy_fields:x.copy};const orig=RECOVERED['/programmes/'+x.slug];assert.equal(assemble(row,x.slug,orig),orig,x.slug);n++}
 const x=rows[0],row={programme_code:x.programme_code,slug:x.slug,template_html:x.template,copy_fields:x.copy};row.copy_fields[0].text='New <script>alert(1)</script> content';const out=assemble(row,x.slug,RECOVERED['/programmes/'+x.slug]);assert.ok(out.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));assert.ok(!out.includes('<script>alert(1)</script>'));assert.throws(()=>assemble({...row,copy_fields:row.copy_fields.slice(1)},x.slug,RECOVERED['/programmes/'+x.slug]));console.log('PASS',n,'identical baseline templates, escaped edits, malformed-record rejection');
}finally{fs.rmSync(temp,{recursive:true,force:true})}
