export const normalizeInstagramHandle = raw=>{if(typeof raw!=="string")return null;const m=raw.trim().match(/^(?:https?:\/\/(?:www\.)?instagram\.com\/|@)?([a-z0-9._]{1,30})\/?(?:\?[^\s]*)?$/i);return m&&!/^(p|reel|reels|stories|explore|accounts|direct|tv|about|developer|legal|privacy|challenge|web|share)$/i.test(m[1])?m[1].toLowerCase():null;};
const cooldown=new Map();
const failuresByEndpoint=new Map();
export function restoreSourceHealth(saved={}){for(const [key,value] of Object.entries(saved)){if(Number.isFinite(value.until)&&value.until>Date.now())cooldown.set(key,value.until);if(Number.isInteger(value.failures))failuresByEndpoint.set(key,value.failures);}}
export function snapshotSourceHealth(){return Object.fromEntries([...new Set([...cooldown.keys(),...failuresByEndpoint.keys()])].map(key=>[key,{until:cooldown.get(key)||0,failures:failuresByEndpoint.get(key)||0}]));}
let preferred=null;
function retryDelay(value, now=Date.now()){
  if(value==null || !String(value).trim())return 60000;
  const seconds=Number(value);
  const delay=Number.isFinite(seconds)?seconds*1000:Date.parse(value)-now;
  return Number.isFinite(delay)?Math.max(60000,delay):60000;
}
const wikidataKey='https://query.wikidata.org/sparql';

async function discoverOverpass(district) {
  if (!/^[\p{L}]+$/u.test(district)) throw new Error('Invalid district');
  const query = '[out:json][timeout:12];area["name"="İstanbul"]["boundary"="administrative"]->.city;area(area.city)["name"="'+district+'"]["boundary"="administrative"]->.district;(nwr(area.district)["contact:instagram"];nwr(area.district)["instagram"];);out tags;';
  let data;
  const errors=[];
  const endpoints=['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter'];
  if(preferred) endpoints.sort((a,b)=>Number(b===preferred)-Number(a===preferred));
  for(const endpoint of endpoints){
    if((cooldown.get(endpoint)||0)>Date.now()){errors.push(endpoint+': temporary cooldown');continue;}
    try{
      const response=await fetch(endpoint,{method:'POST',body:new URLSearchParams({data:query}),headers:{'Accept':'application/json','User-Agent':'DiscoveryCatalog/1.0 (github.com/gurleksamet/discovery-mobile)'},signal:AbortSignal.timeout(15000)});
      if(!response.ok){
        cooldown.set(endpoint,Date.now()+(response.status===403?24*60*60*1000:retryDelay(response.headers.get('Retry-After'))));
        throw new Error('HTTP '+response.status+' '+(await response.text()).slice(0,200));
      }
      const body=await response.text();
      if(!body.trimStart().startsWith('{')) throw new Error('Non-JSON response: '+body.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,350));
      const candidate=JSON.parse(body);
      if(!Array.isArray(candidate.elements)||candidate.remark)throw new Error(candidate.remark||'Invalid response');
      data=candidate;
      preferred=endpoint;
      cooldown.delete(endpoint); failuresByEndpoint.delete(endpoint);
      break;
    }catch(e){errors.push(endpoint+': '+String(e)); const failures=(failuresByEndpoint.get(endpoint)||0)+1; failuresByEndpoint.set(endpoint,failures); cooldown.set(endpoint,Math.max(cooldown.get(endpoint)||0,Date.now()+Math.min(3600000,60000*2**Math.min(failures-1,6)))); if(preferred===endpoint)preferred=null; await new Promise(resolve=>setTimeout(resolve,1000));}
  }
  if(!data)throw new Error(errors.join('; '));
  return (data.elements || []).flatMap(e => {
    const t=e.tags || {};
    if (!t.name || !(t.shop || t.amenity || t.leisure || t.office || t.craft || t.sport || t.tourism || t.healthcare)) return [];
    const raw=(t['contact:instagram'] || t.instagram || '').trim();
    const username=normalizeInstagramHandle(raw);
    if (!username) return [];
    return [{name:t.name,username,district,tags:t,source:'https://www.openstreetmap.org/'+e.type+'/'+e.id}];
  });
}

async function queryWikidata(district){
  if(Date.now()<(cooldown.get(wikidataKey)||0))throw new Error('Wikidata temporary cooldown');
  const literal=JSON.stringify(district);
  const query=`SELECT DISTINCT ?item ?name ?handle ?kind WHERE {
    ?district rdfs:label ${literal}@tr; wdt:P131* wd:Q406.
    ?item wdt:P131+ ?district; wdt:P2003 ?handle; wdt:P31 ?type.
    ?type wdt:P279* ?root.
    VALUES ?root { wd:Q43229 wd:Q4830453 }
    ?item rdfs:label ?name. FILTER(LANG(?name)="tr" || LANG(?name)="en")
    OPTIONAL { ?type rdfs:label ?kind. FILTER(LANG(?kind)="en") }
  } LIMIT 250`;
  const response=await fetch('https://query.wikidata.org/sparql?'+new URLSearchParams({query,format:'json'}),{headers:{Accept:'application/sparql-results+json','User-Agent':'DiscoveryCatalog/1.0 (github.com/gurleksamet/discovery-mobile)'},signal:AbortSignal.timeout(20000)});
  if(!response.ok){
    cooldown.set(wikidataKey,Date.now()+(response.status===403?24*60*60*1000:retryDelay(response.headers.get('Retry-After'))));
    throw new Error('Wikidata HTTP '+response.status);
  }
  const data=await response.json();
  if(!Array.isArray(data.results?.bindings))throw new Error('Invalid Wikidata response');
  return data.results.bindings.flatMap(b=>{
    const username=normalizeInstagramHandle(b.handle?.value);
    if(!username || !/^[a-z0-9._]{1,30}$/.test(username) || !b.name?.value || !b.item?.value) return [];
    return [{name:b.name.value,username,district,tags:{office:'organization',kind:b.kind?.value||'',name:b.name.value},source:b.item.value}];
  });
}
async function discoverWikidata(district){
 if(Date.now()<(cooldown.get(wikidataKey)||0))throw new Error('Wikidata temporary cooldown');
 try{const rows=await queryWikidata(district);cooldown.delete(wikidataKey);failuresByEndpoint.delete(wikidataKey);return rows;}catch(e){const n=(failuresByEndpoint.get(wikidataKey)||0)+1;failuresByEndpoint.set(wikidataKey,n);cooldown.set(wikidataKey,Math.max(cooldown.get(wikidataKey)||0,Date.now()+Math.min(3600000,60000*2**Math.min(n-1,6))));throw e;}
}
export async function discoverDistrict(district){
  if(!/^[\p{L}]+$/u.test(district))throw new Error('Invalid district');
  const results=await Promise.allSettled([discoverOverpass(district),discoverWikidata(district)]);
  const rows=results.flatMap(r=>r.status==='fulfilled'?r.value:[]);
  const failures=results.flatMap((r,i)=>r.status==='rejected'?[['overpass','wikidata'][i]+': '+String(r.reason)]:[]);
  if(results.every(r=>r.status==='rejected'))throw new Error(failures.join('; '));
  if(failures.length)console.warn(district,failures.join('; '));
  Object.defineProperty(rows,'sourceFailures',{value:failures,enumerable:false});
  return rows;
}
