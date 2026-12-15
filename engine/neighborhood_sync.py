"""Refresh Istanbul neighborhood names from a public ArcGIS feature service."""
import json, pathlib, urllib.parse, urllib.request, time
ROOT=pathlib.Path(__file__).resolve().parent
SERVICE='https://services6.arcgis.com/eIKAfiKO5wlLvzXR/ArcGIS/rest/services/%C4%B0stanbul_Mahalle_S%C4%B1n%C4%B1rlar%C4%B1/FeatureServer/0/query'
def fetch(params):
    url=SERVICE+'?'+urllib.parse.urlencode(params)
    req=urllib.request.Request(url,headers={'User-Agent':'DiscoveryCatalog/3.0 (public research)'})
    with urllib.request.urlopen(req,timeout=30) as r: return json.loads(r.read().decode('utf-8'))
def run():
    districts=json.loads((ROOT/'europe-districts.json').read_text())['districts']
    where="ILADI='İstanbul' AND ILCEADI IN ("+','.join("'"+d.replace("'","''")+"'" for d in districts)+")"
    rows=[]; offset=0
    while True:
        data=fetch({'where':where,'outFields':'ILCEADI,MAHALLEADI','returnGeometry':'false','returnDistinctValues':'true','orderByFields':'ILCEADI,MAHALLEADI','resultOffset':offset,'resultRecordCount':1500,'f':'json'})
        if 'error' in data: raise RuntimeError(data['error'])
        batch=data.get('features',[])
        rows.extend((f.get('attributes') or {}) for f in batch)
        if not data.get('exceededTransferLimit') and len(batch)<1500: break
        offset+=len(batch)
        if not batch: break
        time.sleep(.2)
    result={d:set() for d in districts}
    for row in rows:
        d=(row.get('ILCEADI') or '').strip(); n=(row.get('MAHALLEADI') or '').strip()
        if d in result and n: result[d].add(n)
    normalized={d:sorted(v,key=lambda x:x.casefold()) for d,v in result.items()}
    missing=[d for d,v in normalized.items() if not v]
    if missing: raise RuntimeError('Mahalle verisi alınamayan ilçeler: '+', '.join(missing))
    out={'source':SERVICE,'refreshed_at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'district_count':len(districts),'neighborhood_count':sum(map(len,normalized.values())),'districts':normalized}
    (ROOT/'neighborhoods-europe.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'districts':len(normalized),'neighborhoods':out['neighborhood_count'],'per_district':{k:len(v) for k,v in normalized.items()}},ensure_ascii=False))
if __name__=='__main__': run()
