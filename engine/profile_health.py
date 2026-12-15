"""Conservative Instagram profile health audit.
Only repeated explicit 404/410 responses can retire a handle; transient failures never delete.
"""
import json, pathlib, sqlite3, time, urllib.request, urllib.error
ROOT=pathlib.Path(__file__).resolve().parents[1]
DB=ROOT/'engine/state.sqlite'
def run(limit=120):
    source=ROOT/'engine/live-profiles.json'
    rows=json.loads((source if source.exists() else ROOT/'profiles.json').read_text(encoding='utf-8'))
    db=sqlite3.connect(DB)
    db.execute('create table if not exists profile_health(handle text primary key, misses integer not null default 0, first_miss integer, last_checked integer, last_status text)')
    now=int(time.time())
    # Rotate fairly: prioritize never checked or oldest checked profiles.
    known={h.lower() for _,h in rows}
    db.executemany('insert or ignore into profile_health(handle) values(?)',[(h,) for h in known])
    targets=db.execute('select handle from profile_health where last_checked is null or last_checked<=? order by coalesce(last_checked,0) limit ?', (now-86400,limit)).fetchall()
    retired=set(); checked=0; inconclusive=0; status_counts={};
    for (handle,) in targets:
        req=urllib.request.Request('https://www.instagram.com/'+handle+'/',headers={'User-Agent':'Mozilla/5.0 (compatible; DiscoveryCatalog/2.0)'})
        status='unknown'
        try:
            with urllib.request.urlopen(req,timeout=15) as response:
                body=response.read(800000).decode('utf-8','ignore').lower()
                status=str(response.status)
                unavailable=any(marker in body for marker in ('sorry, this page isn\'t available','the link may be broken','page may have been removed','this page isn\'t available'))
                if status=='200' and unavailable: status='profile_unavailable'
        except urllib.error.HTTPError as e:
            status=str(e.code)
        except Exception:
            status='network_error'
        checked+=1
        status_counts[status]=status_counts.get(status,0)+1
        if status in ('404','410','profile_unavailable'):
            old=db.execute('select misses,first_miss from profile_health where handle=?',(handle,)).fetchone()
            misses,first=old if old else (0,None)
            misses+=1
            first=first or now
            # Require two independent explicit not-found checks at least 6h apart.
            if misses>=2 and now-first>=21600:
                retired.add(handle.lower())
            db.execute('update profile_health set misses=?,first_miss=?,last_checked=?,last_status=? where handle=?',(misses,first,now,status,handle))
        elif status=='200':
            db.execute('update profile_health set misses=0,first_miss=null,last_checked=?,last_status=? where handle=?',(now,status,handle))
        else:
            inconclusive+=1
            db.execute('update profile_health set last_checked=?,last_status=? where handle=?',(now,status,handle))
        time.sleep(0.5)
    (ROOT/'engine/retired-handles.json').write_text(json.dumps(sorted(retired),ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    if retired:
        rows=[row for row in rows if row[1].lower() not in retired]
        (ROOT/'profiles.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        meta=ROOT/'preview/catalog-metadata.json'
        if meta.exists():
            data=json.loads(meta.read_text())
            for h in retired: data.pop(h,None)
            meta.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    db.commit()
    report={'checked':checked,'retired':len(retired),'inconclusive':inconclusive,'remaining':len(rows),'status_counts':status_counts,'retired_handles':sorted(retired),'checked_at':now}
    (ROOT/'engine/health-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\\n',encoding='utf-8')
    print(json.dumps({k:v for k,v in report.items() if k!='retired_handles'}))
if __name__=='__main__': run()
