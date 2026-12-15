"""Rate-limited Bing RSS search adapter. Results are candidates, not verified profiles."""
import json,pathlib,sqlite3,urllib.request,urllib.parse,xml.etree.ElementTree as ET,re,time,html
ROOT=pathlib.Path(__file__).resolve().parent
HANDLE=re.compile(r'(?:https?://)?(?:www\\.)?instagram\\.com/([A-Za-z0-9_.]{1,30})/?',re.I)
BLOCK={'p','reel','reels','stories','explore','accounts','direct','about','legal','developer','tv'}
def run(limit=25):
 plan=json.loads((ROOT/'active-research-queries.json').read_text(encoding='utf-8'))[:limit]
 db=sqlite3.connect(ROOT/'state.sqlite')
 db.execute('create table if not exists search_evidence(query_id text,handle text,title text,snippet text,result_url text,checked_at integer,primary key(query_id,handle))')
 db.execute('create table if not exists candidates(handle text,source text,district text,category text,primary key(handle,source))')
 found=0;completed=0;errors=0;now=int(time.time())
 for task in plan:
  try:
   q=urllib.parse.urlencode({'format':'rss','q':task['query']})
   req=urllib.request.Request('https://www.bing.com/search?'+q,headers={'User-Agent':'Mozilla/5.0 DiscoveryPublicSearch/1.0','Accept':'application/rss+xml, application/xml'})
   with urllib.request.urlopen(req,timeout=18) as response: data=response.read(1200000)
   root=ET.fromstring(data);completed+=1
   for item in root.findall('.//item'):
    title=html.unescape(item.findtext('title') or '')
    link=html.unescape(item.findtext('link') or '')
    snippet=html.unescape(item.findtext('description') or '')
    for match in HANDLE.finditer(link+' '+title+' '+snippet):
     h=match.group(1).lower()
     if h in BLOCK: continue
     before=db.total_changes
     db.execute('insert or ignore into search_evidence values(?,?,?,?,?,?)',(task['id'],h,title,snippet,link,now))
     db.execute('insert or ignore into candidates values(?,?,?,?)',(h,link or 'https://www.bing.com/',task['district'],task['category']))
     found+=int(db.total_changes>before)
  except Exception as e:
   errors+=1;print('Bing RSS:',type(e).__name__)
  db.commit();time.sleep(1.2)
 rows=db.execute('select handle,source,district,category from candidates order by handle').fetchall()
 (ROOT/'search-candidates.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\\n',encoding='utf-8')
 report={'queries_attempted':len(plan),'queries_succeeded':completed,'errors':errors,'new_evidence_rows':found,'candidate_rows':len(rows)}
 (ROOT/'search-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\\n',encoding='utf-8')
 print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':run()
