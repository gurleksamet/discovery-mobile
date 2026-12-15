const cooldown=new Map();
let preferred=null;
export async function discoverDistrict(district) {
  if (!/^[\p{L}]+$/u.test(district)) throw new Error('Invalid district');
  const query = '[out:json][timeout:25];area["name"="İstanbul"]["boundary"="administrative"]->.city;area(area.city)["name"="'+district+'"]["boundary"="administrative"]->.district;(nwr(area.district)["contact:instagram"];nwr(area.district)["instagram"];);out tags;';
  let data;
  const errors=[];
  const endpoints=['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
  if(preferred) endpoints.sort((a,b)=>Number(b===preferred)-Number(a===preferred));
  for(const endpoint of endpoints){
    if((cooldown.get(endpoint)||0)>Date.now()){errors.push(endpoint+': temporary cooldown');continue;}
    try{
      const response=await fetch(endpoint,{method:'POST',body:new URLSearchParams({data:query}),headers:{'Accept':'application/json','User-Agent':'DiscoveryCatalog/1.0 (github.com/gurleksamet/discovery-mobile)'},signal:AbortSignal.timeout(32000)});
      if(!response.ok) throw new Error('HTTP '+response.status+' '+(await response.text()).slice(0,200));
      const body=await response.text();
      if(!body.trimStart().startsWith('{')) throw new Error('Non-JSON response: '+body.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,350));
      const candidate=JSON.parse(body);
      if(!Array.isArray(candidate.elements)||candidate.remark)throw new Error(candidate.remark||'Invalid response');
      data=candidate;
      preferred=endpoint;
      cooldown.delete(endpoint);
      break;
    }catch(e){errors.push(endpoint+': '+String(e)); cooldown.set(endpoint,Date.now()+60000); if(preferred===endpoint)preferred=null; await new Promise(resolve=>setTimeout(resolve,3000));}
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
