"""Evidence review gate. Candidates never publish merely because a URL exists."""
import json,re,pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
def merge(existing,approved,candidates):
    evidence={(x[0].lower(),x[1]) for x in candidates}
    result={x[1].lower():x for x in existing}
    for item in approved:
        h=item['handle'].lower()
        if not re.fullmatch(r'[a-z0-9_.]{1,30}',h): raise ValueError('Invalid handle')
        if (h,item['source']) not in evidence: raise ValueError('Missing source evidence')
        if item.get('kind')!='organization' or not item.get('name','').strip(): raise ValueError('Organization evidence required')
        result.setdefault(h,[item['name'].strip(),h])
    return list(result.values())
if __name__=='__main__':
    candidates=ROOT/'engine/candidates.json'
    approved=ROOT/'engine/approved.json'
    existing=json.loads((ROOT/'profiles.json').read_text())
    rows=merge(existing,json.loads(approved.read_text()),json.loads(candidates.read_text()) if candidates.exists() else [])
    target=ROOT/'engine/proposed.json'
    target.write_text(json.dumps(rows,ensure_ascii=False,indent=2))
    print('Proposed records:',len(rows))
