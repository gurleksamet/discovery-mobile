async function discoverOSM(district) {
  if (!/^[\p{L}]+$/u.test(district)) throw new Error('Invalid district');
  const query = '[out:json][timeout:25];area["name"="İstanbul"]["boundary"="administrative"]->.city;area(area.city)["name"="'+district+'"]["boundary"="administrative"]->.district;nwr(area.district)[~"^(contact:instagram|instagram)$"~"."];out tags;';
  let data;
  const errors=[];
  for(const endpoint of ['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter','https://overpass.kumi.systems/api/interpreter']){
    try{
      const response=await fetch(endpoint+'?'+new URLSearchParams({data:query}),{headers:{'Accept':'application/json','User-Agent':'DiscoveryCatalog/1.0 (github.com/gurleksamet/discovery-mobile)'},signal:AbortSignal.timeout(30000)});
      if(!response.ok) throw new Error('HTTP '+response.status+' '+(await response.text()).slice(0,200));
      const candidate=await response.json();
      if(!Array.isArray(candidate.elements)||candidate.remark)throw new Error(candidate.remark||'Invalid response');
      data=candidate;
      break;
    }catch(e){errors.push(endpoint+': '+String(e)); await new Promise(resolve=>setTimeout(resolve,1000));}
  }
  if(!data)throw new Error(errors.join('; '));
  return (data.elements || []).flatMap(e => {
    const t=e.tags || {};
    if (!t.name || !(t.shop || t.amenity || t.leisure || t.office || t.craft || t.sport || t.tourism || t.healthcare)) return [];
    const raw=(t['contact:instagram'] || t.instagram || '').trim();
    const match=raw.match(/^(?:https?:\/\/(?:www\.)?instagram\.com\/|@)?([a-zA-Z0-9._]{1,30})\/?(?:\?[^ ]*)?$/i);
    if (!match || /^(p|reel|stories|explore|accounts)$/i.test(match[1])) return [];
    return [{name:t.name,username:match[1].toLowerCase(),district,tags:t,source:'https://www.openstreetmap.org/'+e.type+'/'+e.id}];
  });
}

async function discoverWikidata(district) {
  const query = `SELECT DISTINCT ?item ?itemLabel ?handle ?typeLabel WHERE {
    ?district rdfs:label "${district}"@tr; wdt:P131* wd:Q406 .
    ?item wdt:P131+ ?district; wdt:P2003 ?handle; wdt:P31 ?type .
    FILTER NOT EXISTS { ?item wdt:P31/wdt:P279* wd:Q5 }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en,tr". }
  } LIMIT 500`;
  const response=await fetch('https://query.wikidata.org/sparql?'+new URLSearchParams({query,format:'json'}),{headers:{Accept:'application/sparql-results+json','User-Agent':'DiscoveryCatalog/1.0 (github.com/gurleksamet/discovery-mobile)'},signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error('Wikidata HTTP '+response.status);
  const data=await response.json();
  if(!Array.isArray(data.results?.bindings))throw Error('Invalid Wikidata response');
  return data.results.bindings.flatMap(b=>{
    const username=b.handle?.value?.replace(/^@/,'').toLowerCase();
    const name=b.itemLabel?.value, type=b.typeLabel?.value;
    if(!username||!/^[a-z0-9._]{1,30}$/.test(username)||!name||!type||/^Q\d+$/.test(name))return [];
    return [{name,username,district,tags:{type},source:b.item.value}];
  });
}
export async function discoverDistrict(district) {
  if(!/^[\p{L}]+$/u.test(district))throw Error('Invalid district');
  const results=await Promise.allSettled([discoverOSM(district),discoverWikidata(district)]);
  const successful=results.filter(r=>r.status==='fulfilled');
  if(!successful.length)throw Error(results.map(r=>String(r.reason)).join('; '));
  const diagnostics=results.map((r,i)=>({source:['overpass','wikidata'][i],status:r.status,found:r.status==='fulfilled'?r.value.length:0,...(r.status==='rejected'?{error:String(r.reason)}:{})}));
  const rows=successful.flatMap(r=>r.value);
  Object.defineProperty(rows,'diagnostics',{value:diagnostics});
  if(!rows.length && results.some(r=>r.status==='rejected'))throw Error(JSON.stringify(diagnostics));
  return rows;
}
