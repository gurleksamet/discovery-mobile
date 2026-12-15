"""Lightweight candidate intake from public website links; no Instagram open-check."""
import json,pathlib,re,unicodedata
from validate import merge
ROOT=pathlib.Path(__file__).resolve().parents[1]
CATEGORIES={
'Güzellik':r'nail|tirnak|beauty|kuafor|kirpik|manikur|pedikur|brow|lash',
'Spor':r'spor|fitness|pilates|yoga|tenis|gym|runclub|running|padel|yuzme|bisiklet|crossfit',
'Sanat':r'sanat|muze|museum|atelier|atolye|seramik|resim|galeri|gallery|art',
'Müzik':r'muzik|music|konser|caz|jazz|orkestra',
'Dans':r'dans|dance|bale|bachata|salsa|tango|ballet',
'Kahve':r'kahve|coffee|cafe|kafe|roastery|roaster',
'Eğitim':r'kurs|akademi|academy|okul|egitim|workshop|education',
'Moda':r'moda|fashion|butik|giyim|stil|design',
'Etkinlik':r'festival|etkinlik|event|bilet|sahne|community'}
def norm(s):
 return ''.join(c for c in unicodedata.normalize('NFKD',s.lower().replace('ı','i')) if not unicodedata.combining(c))
EXCLUDED_HANDLES={'yasinkartoglu'}  # Personal account discovered via a municipal page; catalog is for organizations.
def approve(candidates,registry=()):
 known={x['handle'].lower() for x in registry}
 approved=[]
 for h,url,district,source_category in candidates:
  h=h.lower()
  if h in EXCLUDED_HANDLES: continue
  if h in known or not re.fullmatch(r'[a-z0-9_.]{1,30}',h): continue
  # Lightweight relevance only: source context or public handle wording.
  text=norm(h+' '+source_category)
  cats=[]
  category_norm=norm(source_category)
  for name,pattern in CATEGORIES.items():
   if category_norm==norm(name) or re.search(pattern,text): cats.append(name)
  if not cats: continue
  approved.append({'handle':h,'source':url,'name':h.replace('_',' ').replace('.',' '),'kind':'public_candidate','categories':cats,'district':district if district!='İstanbul geneli' else None,'status':'candidate'})
  known.add(h)
 return approved
if __name__=='__main__':
 engine=ROOT/'engine'
 candidates=json.loads((engine/'candidates.json').read_text())
 registry=json.loads((engine/'official-registry.json').read_text())
 approved=approve(candidates,registry)
 existing=json.loads((ROOT/'profiles.json').read_text())
 proposed=merge(existing,approved,candidates)
 (engine/'proposed.json').write_text(json.dumps(proposed,ensure_ascii=False,indent=2)+'\n')
 (engine/'candidate-metadata.json').write_text(json.dumps({x['handle']:dict(status='candidate',categories=x['categories'],district=x['district'],source=x['source']) for x in approved},ensure_ascii=False,indent=2)+'\n')
 print('Candidates admitted:',len(approved),'Net additions:',len(proposed)-len(existing))
