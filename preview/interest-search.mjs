import {nextBatch} from './interest-queue.mjs';
export function diagnose(records,seen=[],interests=[]){
 if(!Array.isArray(records))throw Error('invalid_catalog');
 const batch=nextBatch(records,seen,interests);
 if(batch.length)return {batch,state:'ready',total:records.length};
 const eligible=nextBatch(records,[],[],()=>0);
 return {batch,state:!records.length?'empty_catalog':!eligible.length?'no_eligible_profiles':!nextBatch(records,seen).length?'exhausted':'no_matching_interest',total:records.length};
}
export async function loadCatalog(fetcher=fetch,timeout=8000){
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeout);
 try{
 const r=await fetcher('./interest-profiles.json',{cache:'no-store',signal:controller.signal});
 if(!r.ok)throw Error(r.status===429?'rate_limited':[401,403].includes(r.status)?'access_blocked':'catalog_http_error');
 let d;try{d=await r.json();}catch(e){if(e.name==='AbortError')throw e;throw Error('invalid_catalog');}if(d?.version!==1||!Array.isArray(d.profiles))throw Error('invalid_catalog');
 return d.profiles;
 }finally{clearTimeout(timer);}
}
