"""Rate-limited public Bing RSS search. Results are candidate mentions, not verified profiles."""
import json,pathlib,sqlite3,urllib.request,urllib.parse,xml.etree.ElementTree as ET,re,time,html
ROOT=pathlib.Path(__file__).resolve().parent
PROFILE=re.compile(r'(?:https?://)?(?:www\\.)?instagram\\.com/([A-Za-z0-9_.]{1,30})/?',re.I)
AT_HANDLE=re.compile(r'@([A-Za-z0-9_.]{1,30})')
BLOCK={'p','reel','reels','stories','explore','accounts','direct','about','legal','developer','tv'}
def extract(item):
 title=html.unescape(item.findtext('title') or '')
 link=html.unescape(item.findtext('link') or '')
 snippet=html.unescape(item.findtext('description') or '')
 decoded=urllib.parse.unquote(link+' '+title+' '+snippet)
 found={m.group(1).lower() for m in PROFILE.finditer(decoded)}
 # Search engines often show an Instagram handle in the title instead of a profile URL.
 if 'instagram' in decoded.lower():
  found.update(m.group(1).lower() for m in AT_HANDLE.finditer(title+' '+snippet))
 return [(h,title,snippet,link) for h in found if h not in BLOCK]
def run(limit=30):
 plan=json.loads((ROOT/'active-research-queries.json').read_text(encoding='utf-8'))[:limit]
 db=sqlite3.connect(ROOT/'state.sqlite')
 db.execute('create table if not exists search_evidence(query_id text,handle text,title text,snippet text,result_url text,checked_at integer,primary key(query_id,handle))')
 db.execute('create table if not exists candidates(handle text,source text,district text,category text,primary key(handle,source))')
 found=0;completed=0;errors=[];now=int(time.time());samples=[]
 for task in plan:
  try:
   q=urllib.parse.urlencode({'format':'rss','q':task['query']})
   req=urllib.request.Request('https://www.bing.com/search?'+q,headers={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36','Accept':'application/rss+xml, application/xml,text/xml'})
   with urllib.request.urlopen(req,timeout=18) as response: data=response.read(1200000)
   root=ET.fromstring(data);completed+=1;hits=0
   for item in root.findall('.//item'):
    for h,title,snippet,link in extract(item):
     before=db.total_changes
     source=link or 'https://www.bing.com/search?'+q
     db.execute('insert or ignore into search_evidence values(?,?,?,?,?,?)',(task['id'],h,title,snippet,source,now))
     db.execute('insert or ignore into candidates values(?,?,?,?)',(h,source,task['district'],task['category']))
     if db.total_changes>before:
      found+=1;hits+=1
      if len(samples)<8:samples.append({'handle':h,'district':task['district'],'category':task['category'],'title':title[:120]})
   print('QUERY',task['district'],task['category'],task['service'],'hits',hits)
  except Exception as e:
   errors.append({'district':task['district'],'category':task['category'],'error':type(e).__name__})
   print('QUERY_ERROR',task['district'],task['service'],type(e).__name__,str(e)[:160])
  db.commit();time.sleep(1.1)
 rows=db.execute('select handle,source,district,category from candidates order by handle').fetchall()
 (ROOT/'search-candidates.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\\n',encoding='utf-8')
 report={'queries_attempted':len(plan),'queries_succeeded':completed,'errors':errors,'new_evidence_rows':found,'candidate_rows':len(rows),'sample_candidates':samples,'checked_at':now}
 (ROOT/'search-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\\n',encoding='utf-8')
 print('SEARCH_REPORT',json.dumps({k:v for k,v in report.items() if k!='errors'},ensure_ascii=False))
if __name__=='__main__':run()
