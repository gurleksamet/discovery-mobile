"""Coverage report: unknown geography is never guessed."""
import json,pathlib,collections
ROOT=pathlib.Path(__file__).resolve().parent
def report(rows,districts):
    counts=collections.Counter()
    categories=collections.defaultdict(set)
    for handle,source,district,category in rows:
        counts[district]+=1
        categories[district].add(category)
    return sorted([dict(district=d,candidates=counts[d],categories=len(categories[d])) for d in districts],key=lambda x:(x['candidates'],x['categories'],x['district']))
if __name__=='__main__':
    p=ROOT/'candidates.json'
    rows=json.loads(p.read_text()) if p.exists() else []
    result=report(rows,json.loads((ROOT/'geography.json').read_text()))
    (ROOT/'coverage.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
    print(json.dumps(result,ensure_ascii=False))
