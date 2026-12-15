"""Rate-limited public Bing RSS discovery; search mentions are candidates, never verified profiles."""
import json, pathlib, sqlite3, urllib.request, urllib.parse, xml.etree.ElementTree as ET
import re, time, html, base64
ROOT=pathlib.Path(__file__).resolve().parent
PROFILE=re.compile(r'(?:https?://)?(?:www\.)?instagram\.com/([A-Za-z0-9_.]{1,30})/?',re.I)
AT_HANDLE=re.compile(r'@([A-Za-z0-9_.]{1,30})')
BLOCK={'p','reel','reels','stories','explore','accounts','direct','about','legal','developer','tv'}

def decode_redirects(text):
    """Decode Bing base64-wrapped destination URLs before profile extraction."""
    values=[text]
    for match in re.findall(r'[?&]u=(a1[A-Za-z0-9_=-]+)',text):
        token=match[2:]
        try:
            raw=base64.urlsafe_b64decode(token+'='*((4-len(token)%4)%4)).decode('utf-8','ignore')
            if raw.startswith(('http://','https://')): values.append(raw)
        except Exception:
            pass
    return ' '.join(values)

def extract(item):
    title=html.unescape(item.findtext('title') or '')
    link=html.unescape(item.findtext('link') or '')
    snippet=html.unescape(item.findtext('description') or '')
    raw=' '.join((link,title,snippet))
    decoded=urllib.parse.unquote(decode_redirects(raw))
    hrefs=re.findall(r'''href=["']([^"']+)["']''',decoded,re.I)
    decoded+=' '+' '.join(urllib.parse.unquote(decode_redirects(h)) for h in hrefs)
    found={m.group(1).lower() for m in PROFILE.finditer(decoded)}
    if 'instagram' in decoded.lower():
        found.update(m.group(1).lower() for m in AT_HANDLE.finditer(title+' '+snippet))
    return [(h,title,snippet,link) for h in found if h not in BLOCK]

def run(limit=50):
    plan=json.loads((ROOT/'active-research-queries.json').read_text(encoding='utf-8'))[:limit]
    db=sqlite3.connect(ROOT/'state.sqlite')
    db.execute('create table if not exists search_evidence(query_id text,handle text,title text,snippet text,result_url text,checked_at integer,primary key(query_id,handle))')
    db.execute('create table if not exists candidates(handle text,source text,district text,category text,primary key(handle,source))')
    found=0;completed=0;empty=0;errors=[];now=int(time.time());samples=[]
    for task in plan:
        try:
            params=urllib.parse.urlencode({'format':'rss','q':task['query']})
            url='https://www.bing.com/search?'+params
            req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; DiscoveryCatalog/2.0; +https://github.com/gurleksamet/discovery-mobile)','Accept':'application/rss+xml, application/xml,text/xml'})
            with urllib.request.urlopen(req,timeout=18) as response:
                data=response.read(1200000)
                content_type=response.headers.get('Content-Type','')
            root=ET.fromstring(data)
            items=root.findall('.//item')
            completed+=1
            if not items:
                empty+=1
                print('QUERY_EMPTY',task['district'],task['category'],task['service'],'bytes',len(data),'type',content_type[:60])
            hits=0
            for item in items:
                for h,title,snippet,link in extract(item):
                    source=link or url
                    before=db.total_changes
                    db.execute('insert or ignore into search_evidence values(?,?,?,?,?,?)',(task['id'],h,title,snippet,source,now))
                    db.execute('insert or ignore into candidates values(?,?,?,?)',(h,source,task['district'],task['category']))
                    if db.total_changes>before:
                        found+=1;hits+=1
                        if len(samples)<12:
                            samples.append({'handle':h,'district':task['district'],'category':task['category'],'title':title[:120]})
            print('QUERY',task['district'],task['category'],task['service'],'items',len(items),'profiles',hits)
        except Exception as e:
            errors.append({'district':task['district'],'category':task['category'],'error':type(e).__name__})
            print('QUERY_ERROR',task['district'],task['category'],task['service'],type(e).__name__,str(e)[:160])
        db.commit()
        time.sleep(1.1)
    rows=db.execute('select handle,source,district,category from candidates order by handle').fetchall()
    (ROOT/'search-candidates.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    report={'queries_attempted':len(plan),'queries_succeeded':completed,'empty_feeds':empty,'errors':errors,
      'new_evidence_rows':found,'candidate_rows':len(rows),'sample_candidates':samples,'checked_at':now}
    (ROOT/'search-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('SEARCH_REPORT',json.dumps({k:v for k,v in report.items() if k!='errors'},ensure_ascii=False))
if __name__=='__main__': run()
