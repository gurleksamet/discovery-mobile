import json,pathlib
from validate import merge
ROOT=pathlib.Path(__file__).resolve().parents[1]
def approve(candidates,registry):
    evidence={(h.lower(),url) for h,url,*_ in candidates}
    return [dict(handle=x['handle'],source=x['url'],name=x['name'],kind='organization') for x in registry if (x['handle'].lower(),x['url']) in evidence]
if __name__=='__main__':
    engine=ROOT/'engine'
    candidates=json.loads((engine/'candidates.json').read_text())
    registry=json.loads((engine/'official-registry.json').read_text())
    approved=approve(candidates,registry)
    existing=json.loads((ROOT/'profiles.json').read_text())
    proposed=merge(existing,approved,candidates)
    (engine/'proposed.json').write_text(json.dumps(proposed,ensure_ascii=False,indent=2))
    print('Approved:',len(approved),'Net additions:',len(proposed)-len(existing))
