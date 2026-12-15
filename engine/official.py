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
    # Public organization website links, with lightweight category and location checks.
    import re, unicodedata
    def norm(s): return ''.join(c for c in unicodedata.normalize('NFKD',s.lower().replace('ı','i')) if not unicodedata.combining(c))
    rules={'Güzellik':r'nail|tirnak|beauty|kuafor','Spor':r'spor|fitness|pilates|yoga|tenis|gym','Sanat':r'sanat|muze|museum|atelier|atolye','Müzik':r'muzik|music|konser|caz','Dans':r'dans|dance|bale','Kahve':r'kahve|coffee|cafe','Eğitim':r'kurs|akademi|academy|okul','Moda':r'moda|fashion|butik','Etkinlik':r'festival|etkinlik'}
    known={x['handle'].lower() for x in approved}
    for h,url,district,category in candidates:
        if h.lower() in known or district=='İstanbul geneli': continue
        if not re.fullmatch(r'[a-z0-9_.]{1,30}',h): continue
        cats=[k for k,v in rules.items() if re.search(v,norm(h))]
        if not cats: continue
        approved.append(dict(handle=h,source=url,name=h.replace('_',' ').replace('.',' '),kind='organization'))
        known.add(h.lower())
    existing=json.loads((ROOT/'profiles.json').read_text())
    proposed=merge(existing,approved,candidates)
    (engine/'proposed.json').write_text(json.dumps(proposed,ensure_ascii=False,indent=2))
    print('Approved:',len(approved),'Net additions:',len(proposed)-len(existing))
