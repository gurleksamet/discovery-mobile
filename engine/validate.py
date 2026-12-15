"""Lightweight evidence, account-type and deduplication checks; never opens Instagram profiles."""
import re
def merge(existing,approved,candidates):
 evidence={(str(x[0]).lower(),str(x[1])) for x in candidates if len(x)>=2}
 result={str(x[1]).lower():x for x in existing if len(x)>=2}
 for item in approved:
  h=str(item.get('handle','')).lower()
  if not re.fullmatch(r'[a-z0-9_.]{1,30}',h): continue
  if item.get('kind') in ('person','personal','individual'):
   raise ValueError('Personal accounts are outside the catalog scope')
  if (h,str(item.get('source',''))) not in evidence:
   raise ValueError('Candidate has no public source evidence')
  result.setdefault(h,[item.get('name') or h,h])
 return list(result.values())
if __name__=='__main__':
 import json,pathlib
 ROOT=pathlib.Path(__file__).resolve().parents[1]
 candidates=json.loads((ROOT/'engine/candidates.json').read_text())
 approved=json.loads((ROOT/'engine/approved.json').read_text())
 existing=json.loads((ROOT/'profiles.json').read_text())
 rows=merge(existing,approved,candidates)
 (ROOT/'engine/proposed.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
 print('Proposed records:',len(rows))
