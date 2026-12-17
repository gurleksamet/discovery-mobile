#!/usr/bin/env python3
"""Sequential public-link audit. Never treats login walls or HTTP 200 alone as proof."""
import argparse, json, re, time, urllib.request, urllib.error
from pathlib import Path
from datetime import datetime, timezone

def classify(code, body, final_url, handle):
    body = body.lower()
    if code in (401, 403, 429) or '/accounts/login' in final_url or '/challenge' in final_url:
        return 'blocked'
    if code in (404, 410):
        return 'suspect_missing'
    if code != 200:
        return 'unknown'
    if any(s in body for s in ("sorry, this page isn't available", "this page isn't available", "üzgünüz, bu sayfaya ulaşılamıyor")):
        return 'suspect_missing'
    if re.search(r'property=["\']og:url["\']\s+content=["\']https://www\.instagram\.com/'+re.escape(handle)+r'/?["\']', body):
        return 'profile_evidence'
    return 'unknown'

def check(handle):
    url = 'https://www.instagram.com/'+handle+'/'
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent':'DiscoveryLinkAudit/1.0'}), timeout=15) as response:
            return classify(response.status,response.read(1000000).decode('utf-8','replace'),response.geturl(),handle)
    except urllib.error.HTTPError as e:
        return classify(e.code,'',e.geturl(),handle)
    except (OSError, ValueError):
        return 'unknown'

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--limit',type=int,default=20)
    p.add_argument('--delay',type=float,default=5)
    p.add_argument('--catalog',default='profiles.json')
    p.add_argument('--state',default='research/instagram-link-audit.json')
    a=p.parse_args()
    handles=list(dict.fromkeys(row[1].lower() for row in json.loads(Path(a.catalog).read_text()) if isinstance(row,list) and len(row)>1 and isinstance(row[1],str) and re.fullmatch(r'[a-zA-Z0-9._]{1,30}',row[1])))
    path=Path(a.state)
    state=json.loads(path.read_text()) if path.exists() else {}
    queue=sorted(handles,key=lambda h:state.get(h,{}).get('checked_at',''))
    for h in queue[:max(0,a.limit)]:
        status=check(h)
        previous=state.get(h,{})
        state[h]={'status':status,'checked_at':datetime.now(timezone.utc).isoformat(),'attempts':previous.get('attempts',0)+1,'previous_status':previous.get('status')}
        path.parent.mkdir(parents=True,exist_ok=True)
        tmp=path.with_suffix('.tmp')
        tmp.write_text(json.dumps(state,ensure_ascii=False,indent=2)+'\n')
        tmp.replace(path)
        print(h,status,flush=True)
        if status=='blocked':
            print('Access blocked; stopping without deleting any profile.')
            break
        time.sleep(max(5,a.delay))
    print('Catalog:',len(handles),'Attempted:',sum(h in state for h in handles))
if __name__=='__main__':
    main()
