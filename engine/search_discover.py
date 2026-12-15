"""Rate-limited public Bing RSS search; extracts only organization/business profile candidates."""
import json,pathlib,sqlite3,urllib.request,urllib.parse,xml.etree.ElementTree as ET,re,time,html
ROOT=pathlib.Path(__file__).resolve().parent
HANDLE=re.compile(r'(?:https?://)?(?:www\.)?instagram\.com/([A-Za-z0-9_.]{1,30})/?',re.I)
BLOCK={'p','reel','reels','stories','explore','accounts','direct','about','legal','developer','tv'}
SIGNALS=re.compile(r'nail|tırnak|tirnak|beauty|güzellik|guzellik|pilates|fitness|yoga|spor|dance|dans|sanat|atölye|atolye|seramik|kahve|coffee|cafe|kafe|butik|moda|fashion|kurs|akademi|academy|kulüp|kulup|etkinlik|workshop|studio|stüdyo|studyo|club|topluluk|salon|müzik|muzik|tenis|bale|koşu|kosu',re.I)
def fetch(task):
    q=urllib.parse.urlencode({'format':'rss','q':task['query']})
    url='https://www.bing.com/search?'+q
    req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 DiscoveryCatalog/3.0','Accept':'application/rss+xml, application/xml'})
    with urllib.request.urlopen(req,timeout=20) as r: return r.read(1500000)
def run(limit=20):
    tasks=json.loads((ROOT/'search-queue.json').read_text())[:limit]
    db=sqlite3.connect(ROOT/'state.sqlite')
    db.execute('create table if not exists search_evidence(task_id text,handle text,title text,snippet text,result_url text,checked_at integer,primary key(task_id,handle))')
    found=0; completed=0; errors=0; now=int(time.time())
    for task in tasks:
        try:
            if task['engine']!='bing': 
                db.execute('update search_tasks set next_run=? where task_id=?',(now+86400,task['task_id']))
                continue
            root=ET.fromstring(fetch(task))
            count=0
            for item in root.findall('.//item'):
                title=html.unescape(item.findtext('title') or '')
                link=html.unescape(item.findtext('link') or '')
                desc=html.unescape(item.findtext('description') or '')
                hay=title+' '+desc
                for match in HANDLE.finditer(link+' '+hay):
                    handle=match.group(1).lower()
                    if handle in BLOCK or not SIGNALS.search(hay+' '+task['term']): continue
                    db.execute('insert or ignore into search_evidence values(?,?,?,?,?,?)',(task['task_id'],handle,title,desc,link,now))
                    db.execute('insert or ignore into candidates(handle,source,district,category) values(?,?,?,?)',(handle,link or task['url'],task['district'],task['category']))
                    found+=1;count+=1
            db.execute('update search_tasks set status=?,attempts=attempts+1,last_run=?,next_run=?,results=? where task_id=?',('searched',now,now+7*86400,count,task['task_id']))
            completed+=1
        except Exception as e:
            errors+=1
            db.execute('update search_tasks set status=?,attempts=attempts+1,last_run=?,next_run=? where task_id=?',('retry',now,now+min(86400,900*2**min(4,task.get('attempts',0))),task['task_id']))
        db.commit(); time.sleep(1.5)
    print(json.dumps({'queries_completed':completed,'profile_mentions_found':found,'errors':errors},ensure_ascii=False))
if __name__=='__main__': run()
