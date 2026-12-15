"""Merge public web-search mentions and public-site links without verification."""
import json,pathlib
ROOT=pathlib.Path(__file__).resolve().parent
def run():
 paths=[ROOT/'candidates.json',ROOT/'search-candidates.json']
 merged={}
 for p in paths:
  if not p.exists(): continue
  for row in json.loads(p.read_text(encoding='utf-8')):
   if len(row)<4: continue
   h,source,district,category=row
   key=(str(h).lower(),str(source))
   merged[key]=[str(h).lower(),str(source),str(district),str(category)]
 rows=list(merged.values())
 (ROOT/'candidates.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 print('Merged candidate evidence:',len(rows),'unique handle/source pairs:',len(merged))
if __name__=='__main__':run()
