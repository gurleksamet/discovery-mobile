"""Rotating, district-first public discovery query plan."""
import json,pathlib,sqlite3,time,hashlib
ROOT=pathlib.Path(__file__).resolve().parents[1]; ENGINE=ROOT/'engine'
DISTRICTS=json.loads((ENGINE/'europe-districts.json').read_text(encoding='utf-8'))['districts']
CATEGORIES={
'Güzellik':['protez tırnak','tırnak stüdyosu','manikür','pedikür','kirpik','güzellik merkezi','kaş tasarım','cilt bakımı','nail studio','beauty salon'],
'Spor':['spor kulübü','fitness','gym','pilates','reformer pilates','yoga','tenis kulübü','yüzme','padel','crossfit','koşu kulübü'],
'Sanat':['sanat atölyesi','resim kursu','seramik atölyesi','fotoğrafçılık','tasarım atölyesi','galeri','art studio'],
'Müzik':['müzik kursu','müzik okulu','enstrüman kursu','koro','müzik stüdyosu','music academy'],
'Dans':['dans stüdyosu','dans kursu','bale','salsa','bachata','tango','hip hop dans','dance academy'],
'Kahve':['kahveci','kahve dükkanı','specialty coffee','coffee shop','roastery','kahve kavurucu','kafe'],
'Eğitim':['kurs merkezi','dil kursu','eğitim akademisi','atölye','özel ders','workshop','çocuk atölyesi'],
'Moda':['butik','giyim mağazası','tasarımcı','moda atölyesi','aksesuar tasarım','fashion studio'],
'Etkinlik':['etkinlik mekanı','organizasyon','etkinlik topluluğu','festival','workshop etkinliği','sosyal topluluk']}
TEMPLATES=['"{service}" "{district}" Instagram','site:instagram.com "{service}" "{district}"','"{service}" "{district}" İstanbul','"{service}" "{district}" iletişim','"{service}" "{district}" işletme','"{service}" "{district}" kulüp OR stüdyo OR atölye','"{district}" "{service}" sosyal medya']
def build_queries():
 rows=[]
 for d in DISTRICTS:
  for cat,services in CATEGORIES.items():
   for service in services:
    queries=[t.format(service=service,district=d) for t in TEMPLATES]+[f'"{d}" "{service}" "{area}" Instagram' for area in ['mahalle','semt','yakını','merkez','çarşı','sahil','meydan']]
    for q in queries:
     rows.append({'id':hashlib.sha256(q.casefold().encode()).hexdigest(),'district':d,'category':cat,'service':service,'query':q,'channel':'web_search'})
 return rows
def run(batch_size=60):
 db=sqlite3.connect(ENGINE/'state.sqlite')
 db.execute('create table if not exists research_queries(id text primary key,district text,category text,service text,query text,channel text,last_run integer default 0,runs integer default 0,found integer default 0)')
 rows=build_queries()
 db.executemany('insert or ignore into research_queries(id,district,category,service,query,channel) values(:id,:district,:category,:service,:query,:channel)',rows)
 now=int(time.time())
 selected=db.execute('select id,district,category,service,query,channel from research_queries order by last_run asc,district,category,service limit ?',(batch_size,)).fetchall()
 db.executemany('update research_queries set last_run=?,runs=runs+1 where id=?',[(now,r[0]) for r in selected]);db.commit()
 plan=[dict(id=r[0],district=r[1],category=r[2],service=r[3],query=r[4],channel=r[5]) for r in selected]
 (ENGINE/'active-research-queries.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
 report={'districts':len(DISTRICTS),'categories':len(CATEGORIES),'query_templates':len(TEMPLATES)+6,'total_queries':len(rows),'scheduled_this_run':len(plan),'districts_in_batch':len({r['district'] for r in plan})}
 (ENGINE/'research-plan-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':run()
