import json,glob,re,html,sys
from pathlib import Path
root=Path(sys.argv[1] if len(sys.argv)>1 else './generated-programme-content');(root/'content').mkdir(parents=True,exist_ok=True)
p={k:v for f in glob.glob('data/recovered/*.json') for k,v in json.load(open(f)).items()}
fees=json.load(open('lib/apex/programme-fees.json'))
rows=[]
for row in fees:
 slug=row['slug']; source=p['/programmes/'+slug]
 main=re.search(r'<main\b[\s\S]*?</main>',source,re.I).group(0)
 copy=[]
 def slot(match,label):
  orig=match.group(2)
  if not orig.strip():return match.group(0)
  idx=len(copy);copy.append({'label':label,'text':html.unescape(orig),'original':orig})
  return match.group(1)+'<!--APX_COPY_'+str(idx)+'-->'+match.group(3)
 def sec(match):
  key=match.group(1); s=match.group(0)
  if key=='status':return s  # preserve accreditation disclosure
  rx=r'(<(?:h2|h3|p|li|span)\b[^>]*>)([^<>]+)(</(?:h2|h3|p|li|span)>)'
  s=re.sub(rx,lambda m:slot(m,key.title()+' · '+re.match(r'<(\w+)',m.group(1))[1]),s)
  if key=='assessment':
   s=re.sub(r'(<strong>Programme output:</strong>\s*)([^<>]+)(</p>)',lambda m:slot(m,'Assessment · programme output'),s)
  return s
 main=re.sub(r'(<p class="lead">)([^<>]+)(</p>)',lambda m:slot(m,'Introduction'),main,count=1)
 main=re.sub(r'<section id="(overview|outcomes|curriculum|assessment|audience|status)"[\s\S]*?</section>',sec,main)
 assert copy and len(copy)>10 and len(copy)<=100,(slug,len(copy))
 rows.append({'programme_code':row['programme_code'],'slug':slug,'title':row.get('title', row['programme_code']),'template':main,'copy':copy})
(root/'content'/'rows.json').write_text(json.dumps(rows,ensure_ascii=False))
def quote(s):return "'"+s.replace("'","''")+"'"
for i in range(0,len(rows),5):
 vals=[]
 for x in rows[i:i+5]: vals.append('('+','.join([quote(x['programme_code']),quote(x['slug']),quote(x['template']),quote(json.dumps(x['copy'],ensure_ascii=False))+'::jsonb'])+')')
 sql='insert into public.apex_programme_content(programme_code,slug,template_html,copy_fields) values\n'+',\n'.join(vals)+'\non conflict (programme_code) do nothing;'
 (root/'content'/f'seed-{i//5+1:02}.sql').write_text(sql)
print(len(rows),'pages',sum(len(x['copy']) for x in rows),'editable fields',max(len(x['copy']) for x in rows))
