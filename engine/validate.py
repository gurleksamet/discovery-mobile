"""Lightweight syntactic and deduplication checks; no profile verification gate."""
import re
def merge(existing,approved,candidates):
 evidence={(x[0].lower(),x[1]) for x in candidates}
 result={x[1].lower():x for x in existing}
 for item in approved:
  h=item['handle'].lower()
  if not re.fullmatch(r'[a-z0-9_.]{1,30}',h): continue
  if (h,item['source']) not in evidence: continue
  if not item.get('categories'): continue
  result.setdefault(h,[item.get('name') or h,h])
 return list(result.values())
if __name__=='__main__':
 import json,pathlib
 ROOT=pathlib.Path(__file__).resolve().parents[1]
 candidates=json.loads((ROOT/'engine/candidates.json').read_text())
 approved=json.loads((ROOT/'engine/approved.json').read_text())
 existing=json.loads((ROOT/'profiles.json').read_text())
 rows=merge(existing,approved,candidates)
 (ROOT/'engine/proposed.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\\n')
 print('Proposed records:',len(rows))
