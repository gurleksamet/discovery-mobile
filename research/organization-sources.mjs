import {readFileSync} from 'node:fs';
const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'));
const districtNames=read('./query-config.json').districts;
const roots=[
 ['iksv_istanbul','https://www.iksv.org/tr/haber/bizi-sosyal-medyadan-takip-edin'],
 ['ibbsporistanbul','https://spor.istanbul/',['https://maraton.istanbul/','https://istanbulukosuyorum.istanbul/','https://istanbulyarimaratonu.com/']],
 ['kultur_istanbul','https://kultur.istanbul/',['https://www.panoramikmuze.com/','https://topkapiturkdunyasi.com/']]
];
const rules=[
 ['Güzellik',/tırnak|tirnak|kuaför|kuafor|nail|hair|beauty|güzellik/],
 ['Spor',/fitness|gym|spor|koşu|maraton|yoga|pilates/],
 ['Sanat',/sanat|müze|museum|gallery|galeri|bienal|tiyatro|seramik|film/],
 ['Müzik',/müzik|music|konser|caz/],['Dans',/dans|dance|bale/],
 ['Kahve',/kahve|coffee|cafe|kafe/],['Eğitim',/eğitim|öğrenme|school|academy|akademi|okul/],
 ['Moda',/moda|fashion|butik|clothing|giyim/],['Etkinlik',/festival|etkinlik|event|maraton|topluluk/]
];
export const classify=s=>rules.filter(([,r])=>r.test(s.toLocaleLowerCase('tr-TR'))).map(([k])=>k);
const key=s=>String(s||'').replace(/^@/,'').toLowerCase();
const handle=url=>{
 const h=String(url).match(/^https:\/\/(?:www\.)?instagram\.com\/([a-z0-9._]{1,30})\/?(?:[?#].*)?$/i)?.[1]?.toLowerCase();
 return h&&!/^\.|\.$|\.\.|^(?:p|tv|reels?|accounts|stories|explore|direct|share|challenge|about|legal|web|developer|privacy)$/.test(h)?h:null;
};
const orgTypes=/^(?:Organization|LocalBusiness|Corporation|Museum|SportsOrganization|SportsClub|ExerciseGym|PerformingGroup|DanceGroup|MusicGroup|EducationalOrganization|School|BeautySalon|NailSalon|HairSalon|CafeOrCoffeeShop|ClothingStore|ArtGallery|EventVenue)$/;
export function* organizations(html,pageUrl){
 for(const [,raw] of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  let doc;
  try{doc=JSON.parse(raw)}catch{continue}
  for(const entry of [doc].flat()){
   for(const node of [entry,...(Array.isArray(entry?.['@graph'])?entry['@graph']:[])]){
    for(const org of [node,...['organizer','sponsor','subOrganization','memberOf'].flatMap(k=>[node?.[k]].flat())]){
     if(typeof org?.['@type']!=='string'||!orgTypes.test(org['@type'])||typeof org.name!=='string'||!org.name.trim())continue;
     const district=districtNames.find(d=>[org.address?.addressLocality,org.address?.addressRegion].includes(d))||null;
     const sameAs=[org.sameAs].flat();
     // An organizer or a sponsor on another site's page is not first-party evidence.
     const firstParty=org===node && typeof pageUrl==='string' && org.url===pageUrl &&
       new Set(sameAs.map(handle).filter(Boolean)).size===1;
     for(const url of sameAs){
      const h=handle(url);
      if(h)yield {firstParty,handle:h,name:org.name.trim(),district,categories:classify(org.name+' '+org['@type'])};
     }
    }
   }
  }
 }
}
function* directory(html){
 for(const [,name,url] of html.matchAll(/<strong>\s*([^<>:]{2,85}):\s*<\/strong>\s*<u><a href="([^"]+)"/gi)){
  if(!/^(İKSV |Salon İKSV|İstanbul .*(Festivali|Bienali)$|Filmekimi$|Köprüde Buluşmalar$)/u.test(name))continue;
  const alt=name==='İKSV Alt Kat';
  yield {name,handle:handle(url),district:alt?'Beyoğlu':null,categories:classify(alt?'sanat eğitim':name),
   extra:alt?['https://www.iksv.org/tr/iksv-alt-kat/bize-ulasin']:[]};
 }
}
export async function get(url){
 const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(9000),headers:{'User-Agent':'DiscoveryOrganizationReview/1.0'}});
 // Inspect only the redirect type. Never follow it or log its target.
 if(response.status!==200){
  const status=response.status;
  const location=response.headers.get('location')||'';
  await response.body?.cancel().catch(()=>{});
  if(status>=300&&status<400){
   if(/accounts\/login|challenge|checkpoint/i.test(location))throw Error('Access redirect');
   throw Error('HTTP '+status);
  }
  throw Error('HTTP '+status);
 }
 if(!response.headers.get('content-type')?.includes('text/html'))throw Error('Unexpected content');
 let size=0;const parts=[];
 for await(const chunk of response.body){
  size+=chunk.length;if(size>3000000)throw Error('Too large');parts.push(chunk);
 }
 return Buffer.concat(parts).toString('utf8');
}
export async function discover({profiles,metadata,queue,load=get,proofs=new Map()}){
 const active=new Set(profiles.map(x=>key(x[1])));
 const excluded=[...read('./removed-links.json'),...read('./catalog-quarantine.json')];
 const seen=new Set([...active,...Object.keys(metadata).map(key),...queue.map(x=>key(x.handle)),...excluded.map(x=>key(x.username||x.handle))]);
 const stats={pages:0,failed:0,queued:0};
 async function visit(url){try{const html=await load(url);stats.pages++;return html}catch{stats.failed++;return ''}}
 for(const [seed,root,partners=[]] of roots){
  if(!active.has(seed))continue;
  const html=await visit(root);
  const links=new Set(Array.from(html.matchAll(/<a\b[^>]*?\shref=["']([^"']+)["']/gi),m=>m[1]));
  for(const url of [root,...partners.filter(p=>links.has(p))]){
   const page=url===root?html:await visit(url);
   const rows=[...organizations(page,url),...(seed==='iksv_istanbul'?directory(page):[])];
   for(const {handle:h,name,district,categories,extra=[],firstParty=false} of rows){
    if(!h||!categories.length)continue;
    const owned=firstParty||seed==='iksv_istanbul'&&name==='İKSV Alt Kat'&&h==='iksvaltkat'&&extra.length>0;
    proofs.set(h,{name,url,district,categories,owned});
    if(seen.has(h))continue;
    queue.push({name,handle:h,district,categories,evidence:[...new Set([root,url,...extra])],seed,kind:'organization',status:'pending',link_verified:false});
    seen.add(h);stats.queued++;
   }
  }
 }
 return stats;
}
