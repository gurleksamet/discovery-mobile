import json, pathlib, re, datetime
from urllib.parse import urlparse
root=pathlib.Path(__file__).resolve().parents[1]
p=root/'profiles.json'; m=root/'preview/catalog-metadata.json'; q=root/'research/discovery-queue.json'
profiles=json.loads(p.read_text()); meta=json.loads(m.read_text()); queue=json.loads(q.read_text())
districts=set("Arnavutköy Avcılar Bağcılar Bahçelievler Bakırköy Başakşehir Bayrampaşa Beşiktaş Beylikdüzü Beyoğlu Büyükçekmece Çatalca Esenler Esenyurt Eyüpsultan Fatih Gaziosmanpaşa Güngören Kağıthane Küçükçekmece Sarıyer Silivri Sultangazi Şişli Zeytinburnu".split())
seen=set(); clean=[]
for name,handle in profiles:
    key=handle.lower()
    if key not in seen: clean.append([name,handle]); seen.add(key)
reserved_handles=set('p reel reels stories explore accounts direct tv about developer legal privacy challenge web share'.split())
added=[]
for row in queue:
    if row.get('status')=='applied': continue
    h=row.get('handle','').lower().lstrip('@')
    if not re.fullmatch(r'[a-z0-9._]{1,30}',h) or h in reserved_handles or row.get('district') not in districts or not row.get('categories') or not row.get('name') or not row.get('evidence') or row.get('kind')!='organization' or row.get('status')!='reviewed': continue
    if row.get('link_verified') is not True: continue
    if not all(urlparse(u).scheme in ('https','http') and urlparse(u).netloc for u in row['evidence']): continue
    if meta.get(h,{}).get('status') in ('removed','broken','invalid'):
        row['status']='excluded'; continue
    if h in seen:
        # Existing catalog records retain their verification and metadata.
        row['status']='applied'; continue
    clean.append([row['name'],h]); seen.add(h); added.append(h)
    meta[h]={**meta.get(h,{}),'district':row['district'],'categories':row['categories'],'evidence':row['evidence'],'status':'source_supported','link_verified':True,'checked_at':datetime.date.today().isoformat(),'light_review':{'format_valid':True,'scope':'district_candidate','category_assigned':True}}
    row['status']='applied'
for path,obj in [(p,clean),(m,meta),(q,queue)]:
    path.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'added':added,'total':len(clean),'metadata':len(meta)},ensure_ascii=False))
