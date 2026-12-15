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
    rules={'Güzellik':r'nail|tirnak|beauty|kuafor|kirpik|manikur|pedikur','Spor':r'spor|fitness|pilates|yoga|tenis|gym|runclub|running|padel|yuzme|bisiklet','Sanat':r'sanat|muze|museum|atelier|atolye|seramik|resim|galeri|gallery','Müzik':r'muzik|music|konser|caz|jazz|orkestra','Dans':r'dans|dance|bale|bachata|salsa|tango','Kahve':r'kahve|coffee|cafe|kafe|roastery|roaster','Eğitim':r'kurs|akademi|academy|okul|egitim|workshop','Moda':r'moda|fashion|butik|giyim|stil','Etkinlik':r'festival|etkinlik|event|bilet|sahne'}
    known={x['handle'].lower() for x in approved}
    for h,url,district,category in candidates:
        if h.lower() in known or district=='İstanbul geneli': continue
        if not re.fullmatch(r'[a-z0-9_.]{1,30}',h): continue
        cats=[k for k,v in rules.items() if re.search(v,norm(h))]
        source_category=next((x for x in ['Güzellik','Spor','Sanat','Müzik','Dans','Kahve','Eğitim','Moda','Etkinlik'] if norm(category)==norm(x)),None)
        if source_category and source_category not in cats: cats.append(source_category)
        if not cats: continue
        approved.append(dict(handle=h,source=url,name=h.replace('_',' ').replace('.',' '),kind='organization',categories=sorted(cats)))
        known.add(h.lower())
    existing=json.loads((ROOT/'profiles.json').read_text())
    proposed=merge(existing,approved,candidates)
    (engine/'proposed.json').write_text(json.dumps(proposed,ensure_ascii=False,indent=2))
    print('Approved:',len(approved),'Net additions:',len(proposed)-len(existing))
