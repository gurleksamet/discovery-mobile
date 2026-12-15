"""Conservative discovery from explicitly configured public organization sites."""
import json, pathlib, re, time, urllib.request, urllib.parse, urllib.robotparser, sqlite3
from html.parser import HTMLParser
from frontier import expand, expand_institutions
ROOT=pathlib.Path(__file__).resolve().parents[1]
AGENT='DiscoveryCatalog/2.0'
class Links(HTMLParser):
    def __init__(self): super().__init__(); self.links=[]
    def handle_starttag(self,tag,attrs):
        if tag=='a':
            href=dict(attrs).get('href')
            if href: self.links.append(href)
def fetch(url):
    req=urllib.request.Request(url,headers={'User-Agent':AGENT})
    with urllib.request.urlopen(req,timeout=12) as res:
        if res.headers.get_content_type()!='text/html': return ''
        return res.read(1000000).decode('utf-8','replace')
def handle(url):
    p=urllib.parse.urlsplit(url)
    if p.hostname not in ('instagram.com','www.instagram.com'): return None
    s=p.path.strip('/')
    if s.lower() in {'p','reel','reels','stories','explore','accounts','direct','about','legal','developer','tv'}: return None
    return s.lower() if re.fullmatch(r'[A-Za-z0-9_.]{1,30}',s) else None
def run():
    sources=json.loads((ROOT/'engine/sources.json').read_text())
    db=sqlite3.connect(ROOT/'engine/state.sqlite')
    db.execute('create table if not exists jobs(url text primary key, next_run integer, failures integer)')
    db.execute('create table if not exists candidates(handle text, source text, district text, category text, primary key(handle,source))')
    db.execute('create table if not exists frontier(url text primary key, district text, category text)')
    known={s['url'] for s in sources}
    for url,district,category in db.execute('select url,district,category from frontier order by url'):
        if url not in known: sources.append(dict(url=url,district=district,category=category))
    now=int(time.time())
    for s in sources:
        db.execute('insert or ignore into jobs values(?,0,0)',(s['url'],))
    db.commit()
    from concurrent.futures import ThreadPoolExecutor
    due_by_url={url:(due,fail) for url,due,fail in db.execute('select url,next_run,failures from jobs')}
    sources.sort(key=lambda s:(due_by_url[s['url']][0],s['district'],s['url']))
    pending={}
    for s in sources:
        if due_by_url[s['url']][0]>now: continue
        host=urllib.parse.urlsplit(s['url']).hostname
        pending.setdefault(host,[]).append(s)
    batch=[]
    while pending and len(batch)<30:
        for host in list(pending):
            if len(batch)>=30: break
            batch.append(pending[host].pop(0))
            if not pending[host]: del pending[host]
    def scan_group(group):
        results=[]
        for s in group:
            url=s['url']
            try:
                p=urllib.parse.urlsplit(url)
                if p.scheme!='https': raise ValueError('HTTPS required')
                rp=urllib.robotparser.RobotFileParser()
                req=urllib.request.Request(p.scheme+'://'+p.netloc+'/robots.txt',headers={'User-Agent':AGENT})
                try:
                    with urllib.request.urlopen(req,timeout=12) as res: rp.parse(res.read(200000).decode('utf-8','replace').splitlines())
                except urllib.error.HTTPError as e:
                    if e.code!=404: raise
                    rp.parse([])
                if not rp.can_fetch(AGENT,url): raise ValueError('robots denied')
                parser=Links();parser.feed(fetch(url))
                results.append((s,parser.links,None))
            except Exception as e: results.append((s,[],type(e).__name__))
            time.sleep(2)
        return results
    groups={}
    for s in batch: groups.setdefault(urllib.parse.urlsplit(s['url']).hostname,[]).append(s)
    with ThreadPoolExecutor(max_workers=4) as executor:
        for results in executor.map(scan_group,groups.values()):
            for s,links,error in results:
                url=s['url'];fail=due_by_url[url][1]
                if error:
                    print(url,error)
                    db.execute('update jobs set next_run=?,failures=? where url=?',(now+min(86400,300*2**min(fail,8)),fail+1,url))
                else:
                    for child in expand_institutions(url,links): db.execute('insert or ignore into frontier values(?,?,?)',(child,'İstanbul geneli','Kurum'))
                    for child in expand(url,links): db.execute('insert or ignore into frontier values(?,?,?)',(child,s['district'],s['category']))
                    for link in links:
                        h=handle(urllib.parse.urljoin(url,link))
                        if h: db.execute('insert or ignore into candidates values(?,?,?,?)',(h,url,s['district'],s['category']))
                    db.execute('update jobs set next_run=?,failures=0 where url=?',(now+86400,url))
                db.commit()
    rows=db.execute('select handle,source,district,category from candidates order by handle,source').fetchall()
    (ROOT/'engine/candidates.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
    print('Candidates:',len(rows))
if __name__=='__main__': run()
