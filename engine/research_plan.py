"""Create a durable, rotating neighborhood x category discovery query queue."""
import json, pathlib, sqlite3, hashlib, time, urllib.parse
ROOT=pathlib.Path(__file__).resolve().parent
CATEGORIES={
'Güzellik':['protez tırnak','tırnak stüdyosu','manikür','pedikür','kirpik lifting','kaş tasarım','güzellik salonu','cilt bakımı'],
'Spor':['pilates stüdyosu','reformer pilates','fitness salonu','yoga stüdyosu','tenis kulübü','padel','koşu kulübü','bisiklet kulübü','yüzme kursu'],
'Sanat':['sanat atölyesi','seramik atölyesi','resim kursu','fotoğraf atölyesi','tiyatro topluluğu','sanat galerisi'],
'Müzik':['müzik akademisi','müzik kursu','canlı müzik','koro','dans müziği','enstrüman kursu'],
'Dans':['dans okulu','dans stüdyosu','salsa','bachata','tango','hip hop dans','bale kursu'],
'Kahve':['kahveci','nitelikli kahve','coffee shop','roastery','kahve kavurma','üçüncü nesil kahve'],
'Eğitim':['eğitim atölyesi','dil kursu','çocuk atölyesi','robotik kodlama','yazılım kursu','kişisel gelişim'],
'Moda':['butik','tasarım atölyesi','moda tasarım','gelinlik','vintage mağaza','stil danışmanı'],
'Etkinlik':['etkinlik mekanı','sosyal topluluk','hobi kulübü','workshop','organizasyon','festival']
}
INTENTS=['instagram profile','Instagram hesabı','resmi Instagram','iletişim sosyal medya','yerel işletme rehberi Instagram']
SEARCH_ENGINES=['bing','google']
def qurl(engine,q):
    base='https://www.bing.com/search?' if engine=='bing' else 'https://www.google.com/search?'
    return base+urllib.parse.urlencode({'q':q})
def run(limit=160):
    geo=json.loads((ROOT/'europe-districts.json').read_text())
    nh=json.loads((ROOT/'neighborhoods-europe.json').read_text())['districts']
    db=sqlite3.connect(ROOT/'state.sqlite')
    db.execute('''create table if not exists search_tasks(task_id text primary key,district text,neighborhood text,category text,term text,intent text,engine text,query text,url text,status text default 'pending',attempts integer default 0,last_run integer,next_run integer default 0,results integer default 0)''')
    now=int(time.time()); inserted=0
    for district in geo['districts']:
        for neighborhood in nh[district]:
            for category,terms in CATEGORIES.items():
                for term in terms:
                    for intent in INTENTS:
                        for engine in SEARCH_ENGINES:
                            query=f'"{neighborhood}" "{district}" İstanbul "{term}" {intent} site:instagram.com'
                            tid=hashlib.sha256(query.encode()).hexdigest()
                            cur=db.execute('insert or ignore into search_tasks(task_id,district,neighborhood,category,term,intent,engine,query,url,next_run) values(?,?,?,?,?,?,?,?,?,0)',(tid,district,neighborhood,category,term,intent,engine,query,qurl(engine,query)))
                            inserted+=cur.rowcount
    db.commit()
    tasks=db.execute("select task_id,district,neighborhood,category,term,intent,engine,query,url from search_tasks where next_run<=? order by coalesce(last_run,0),district,neighborhood,category limit ?",(now,limit)).fetchall()
    out=[dict(task_id=t[0],district=t[1],neighborhood=t[2],category=t[3],term=t[4],intent=t[5],engine=t[6],query=t[7],url=t[8]) for t in tasks]
    (ROOT/'search-queue.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
    total=db.execute('select count(*) from search_tasks').fetchone()[0]
    print(json.dumps({'new_tasks':inserted,'total_tasks':total,'scheduled_this_run':len(out),'districts':len(geo['districts']),'neighborhoods':sum(len(x) for x in nh.values()),'categories':len(CATEGORIES)},ensure_ascii=False))
if __name__=='__main__': run()
