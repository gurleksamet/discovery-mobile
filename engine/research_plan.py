"""Rotating, district/category-balanced public discovery query plan."""
import json, pathlib, sqlite3, time, hashlib

ROOT=pathlib.Path(__file__).resolve().parents[1]
ENGINE=ROOT/'engine'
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
TEMPLATES=[
' site:instagram.com "{service}" "{district}"',
' "{service}" "{district}" İstanbul Instagram',
' "{service}" "{district}" işletme iletişim',
' "{service}" "{district}" kulüp OR stüdyo OR atölye',
' "{district}" "{service}" sosyal medya',
' "{service}" "{district}" instagram hesabı',
' "{service}" "{district}" mahalle semt']

def build_queries():
    rows=[]
    for d in DISTRICTS:
        for cat,services in CATEGORIES.items():
            for service in services:
                for template in TEMPLATES:
                    q=template.strip().format(service=service,district=d)
                    rows.append({'id':hashlib.sha256(q.casefold().encode()).hexdigest(),
                      'district':d,'category':cat,'service':service,'query':q,'channel':'web_search'})
    return rows

def run(batch_size=50):
    db=sqlite3.connect(ENGINE/'state.sqlite')
    db.execute('create table if not exists research_queries(id text primary key,district text,category text,service text,query text,channel text,last_run integer default 0,runs integer default 0,found integer default 0)')
    rows=build_queries()
    db.executemany('insert or ignore into research_queries(id,district,category,service,query,channel) values(:id,:district,:category,:service,:query,:channel)',rows)
    now=int(time.time())
    db.execute('create table if not exists research_meta(key text primary key,value integer not null)')
    db.execute("insert or ignore into research_meta values('run_count',0)")
    run_count=db.execute("select value from research_meta where key='run_count'").fetchone()[0]
    records=db.execute('select id,district,category,service,query,channel,last_run from research_queries').fetchall()
    by_district={}
    for row in records: by_district.setdefault(row[1],[]).append(row)
    categories=list(CATEGORIES)
    selected=[]
    # Two category-diverse passes: each district receives different categories
    # in the same batch; category and service rotations advance every run.
    for pass_no in range(2):
        for district_index,district in enumerate(DISTRICTS):
            cat=categories[(district_index+run_count+pass_no*3)%len(categories)]
            options=[r for r in by_district[district] if r[2]==cat]
            if not options: continue
            options.sort(key=lambda r:(r[6],hashlib.sha256(f'{run_count}:{district}:{r[3]}:{r[0]}'.encode()).hexdigest()))
            selected.append(options[0])
            by_district[district].remove(options[0])
            if len(selected)>=batch_size: break
        if len(selected)>=batch_size: break
    # Fill any remaining capacity with least-recently-used queries, preserving
    # rotation rather than repeatedly exhausting one category.
    remaining=[r for group in by_district.values() for r in group]
    remaining.sort(key=lambda r:(r[6],hashlib.sha256(f'{run_count}:{r[1]}:{r[2]}:{r[3]}:{r[0]}'.encode()).hexdigest()))
    selected.extend(remaining[:max(0,batch_size-len(selected))])
    db.executemany('update research_queries set last_run=?,runs=runs+1 where id=?',[(now,r[0]) for r in selected])
    db.execute("update research_meta set value=value+1 where key='run_count'")
    db.commit()
    plan=[dict(id=r[0],district=r[1],category=r[2],service=r[3],query=r[4],channel=r[5]) for r in selected]
    (ENGINE/'active-research-queries.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
    report={'districts':len(DISTRICTS),'categories':len(CATEGORIES),'query_templates':len(TEMPLATES),
      'total_queries':len(rows),'scheduled_this_run':len(plan),
      'districts_in_batch':len({r['district'] for r in plan}),
      'categories_in_batch':len({r['category'] for r in plan}),
      'services_in_batch':len({r['service'] for r in plan})}
    (ENGINE/'research-plan-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__': run()
