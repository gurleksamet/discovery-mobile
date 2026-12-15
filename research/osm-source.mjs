export async function discoverDistrict(district) {
  if (!/^[\p{L}]+$/u.test(district)) throw new Error('Invalid district');
  const query = '[out:json][timeout:90];area["name"="İstanbul"]["boundary"="administrative"]->.city;area(area.city)["name"="'+district+'"]["boundary"="administrative"]->.district;nwr(area.district)[~"^(contact:instagram|instagram)$"~"."];out tags;';
  const response = await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:new URLSearchParams({data:query}),signal:AbortSignal.timeout(110000)});
  if (!response.ok) throw new Error('Overpass HTTP '+response.status);
  const data = await response.json();
  return (data.elements || []).flatMap(e => {
    const t=e.tags || {};
    if (!t.name || !(t.shop || t.amenity || t.leisure || t.office || t.craft || t.sport || t.tourism || t.healthcare)) return [];
    const raw=(t['contact:instagram'] || t.instagram || '').trim();
    const match=raw.match(/^(?:https?:\/\/(?:www\.)?instagram\.com\/|@)?([a-zA-Z0-9._]{1,30})\/?(?:\?[^ ]*)?$/i);
    if (!match || /^(p|reel|stories|explore|accounts)$/i.test(match[1])) return [];
    return [{name:t.name,username:match[1].toLowerCase(),district,tags:t,source:'https://www.openstreetmap.org/'+e.type+'/'+e.id}];
  });
}
