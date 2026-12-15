import json,re,unicodedata
from pathlib import Path
def norm(s):
 return ''.join(c for c in unicodedata.normalize('NFD',s.lower().replace('ı','i')) if not unicodedata.combining(c))
RULES={'Pilates':['pilates','reformer'],'Yoga':['yoga'],'Fitness':['fitness','gym','crossfit'],'Kahve':['kahve','coffee','barista','roastery','kafe'],'Protez tırnak':['protez tırnak','nail extension'],'Manikür':['manikür','manicure'],'Pedikür':['pedikür','pedicure'],'Dans':['dans','dance','bale'],'Sanat':['seramik','resim','sanat'],'Müzik':['müzik','music'],'Güzellik':['beauty','güzellik','kirpik']}
RULES.update({'Spor':['spor','tenis','padel','yüzme','bowling','kano','yelken'],'Eğitim':['eğitim','akademi','dil kursu'],'Moda':['moda','fashion','butik'],'Etkinlik':['etkinlik','festival','buluşma']})
PARENTS={'Pilates':'Spor','Yoga':'Spor','Fitness':'Spor','Protez tırnak':'Güzellik','Manikür':'Güzellik','Pedikür':'Güzellik'}
def classify(record):
 # Only use explicitly reviewed institutional evidence, never inferred personal traits.
 if record.get('status')!='verified' or not record.get('evidence'): return []
 text=norm(' '.join([record.get('bio') or '',record.get('description') or '',*record.get('hashtags',[])]))
 found={k for k,words in RULES.items() if any(re.search(r'(?<!\w)'+re.escape(norm(w))+r'(?!\w)',text) for w in words)}
 return sorted(found|{PARENTS[k] for k in found if k in PARENTS})
def run():
 p=Path('engine/catalog-audit.json')
 records=json.loads(p.read_text())
 live=Path('engine/live-profiles.json')
 catalog=json.loads((live if live.exists() else Path('profiles.json')).read_text())
 known={row['handle'].lower() for row in records}
 for name,handle in catalog:
  if handle.lower() not in known:
   records.append({'name':name,'handle':handle,'status':'pending','district':None,'categories':[],'bio':None,'hashtags':[],'evidence':[],'link_verified':False})
   known.add(handle.lower())
 Path('engine/audit-queue.json').write_text(json.dumps(records,ensure_ascii=False,indent=2))
 result={}
 for row in records:
  if row.get('status')!='verified' or not row.get('evidence'): continue
  result[row['handle'].lower()]={'district':row.get('district'),'categories':classify(row),'evidence':row['evidence'],'link_verified':row.get('link_verified') is True}
 Path('engine/catalog-metadata.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
 print(f'{len(result)}/{len(records)} evidence-reviewed records')
if __name__=='__main__': run()
