import {get} from './organization-sources.mjs';
import {setTimeout as wait} from 'node:timers/promises';

// Only previously identified organization sites. Never fetch arbitrary queue URLs.
const sites=new Map([
 ['sirrseramik',['https://sirrseramik.com/tr/pages/contact','sirrseramik']],
 ['studiomohs',['https://www.studiomohs.com/contact/','studiomohs']],
 ['hepdans',['https://www.hepdans.com/iletisim/','hepdans']]
]);
const normalize=s=>s.toLocaleLowerCase('tr-TR').replaceAll('ı','i').normalize('NFD').replace(/[^a-z0-9]/g,'');
const reserved=new Set('p reel reels stories explore accounts direct tv about developer legal privacy challenge web share'.split(' '));
export function profile(html,h,brand){
 const head=html.split(/<\/head>/i)[0].replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
 const tags=new Map();
 for(const [tag] of head.matchAll(/<meta\s[^>]*>/gi)){
  const attrs=Object.fromEntries([...tag.matchAll(/\s([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)].map(m=>[m[1].toLowerCase(),m[3]]));
  if(attrs.property)tags.set(attrs.property,attrs.content||'');
 }
 const title=tags.get('og:title')||'';
 if(/<title[^>]*>[^<]*(log in|login|sign in|giriş yap|challenge|checkpoint)|<form[^>]*(login|challenge)|<input[^>]*password/i.test(html))return 'blocked';
 if(/log in to (?:see|view|continue)|login required|giriş yaparak devam|challenge_required|checkpoint_required/i.test(html))return 'blocked';
 if(/page isn't available|page isn.t available|private account|account is private|is_private["']?\s*:\s*true|hesap gizli|sayfaya ulaşılamıyor/i.test(html))return 'unavailable';
 if(!html.match(/<\/head>/i)||tags.get('og:url')?.toLowerCase().replace(/\/$/,'')!=='https://www.instagram.com/'+h)return 'no_profile';
 const identity=title.match(/^(.+?)\s*\(@([\w.]+)\)/);
 if(!identity||identity[2].toLowerCase()!==h||brand.length<5||!normalize(identity[1]).includes(brand))return 'identity_uncertain';
 if(!/\b[1-9][\d,.]*\s+(posts?|gönderi)\b/i.test(tags.get('og:description')||''))return 'no_public_posts';
 return 'verified';
}

export async function verify({profiles,metadata,queue,proofs,districts,removed,quarantine,load=get,pause=wait}){
 const seen=new Set(profiles.map(x=>x[1].toLowerCase()));
 const denied=new Set(removed.map(x=>String(x.username||x.handle).toLowerCase()));
 const rows=queue.filter(x=>x.status==='pending').sort((a,b)=>(a.last_attempt||'').localeCompare(b.last_attempt||''));
 const results={},added=[];
 let stopped=false,requests=0;
 for(const row of rows){
  const h=String(row.handle||'').toLowerCase();
  const mark=reason=>{row.review={date:new Date().toISOString().slice(0,10),reason};results[h]=reason};
  row.link_verified=false;
  if(!/^[a-z0-9_]+(?:\.[a-z0-9_]+)*$/.test(h)||h.length>30||reserved.has(h)||row.kind!=='organization'||!row.name||!row.categories?.length||!districts.includes(row.district)||!Array.isArray(row.evidence)){mark('scope');continue}
  if(seen.has(h)||denied.has(h)||Object.hasOwn(metadata,h)||rows.filter(x=>x.handle?.toLowerCase()===h).length>1){mark('duplicate_or_excluded');continue}
  const hold=quarantine.find(x=>x.username?.toLowerCase()===h);
  if(hold && !(hold.status==='uncertain'&&hold.reason==='Live Instagram profile not verified')){mark('quarantine');continue}
  const proof=proofs.get(h);
  let source,brand;
  if(proof&&proof.name===row.name&&row.evidence.includes(proof.url)&&proof.district===row.district&&proof.categories.every(c=>row.categories.includes(c))){
   source=proof.url;brand=normalize(proof.name);
  }else if(sites.has(h)){
   [source,brand]=sites.get(h);
   if(!row.evidence.includes(source)||normalize(row.name)!==brand){mark('organization_mismatch');continue}
   let html;
   try{html=await load(source)}catch{mark('official_site_unavailable');continue}
   const links=[...html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>/gi,'').matchAll(/<a\b[^>]*?\shref=["']https:\/\/(?:www\.)?instagram\.com\/([\w.]+)\/?["']/gi)];
   if(!links.some(m=>m[1].toLowerCase()===h)){mark('no_official_link');continue}
  }else{mark('missing_current_official_proof');continue}
  if(stopped||requests>=12){mark(stopped?'deferred_after_block':'daily_limit');continue}
  if(requests++)await pause(5000);
  const url='https://www.instagram.com/'+h+'/';
  row.last_attempt=new Date().toISOString();
  let verdict;
  try{verdict=profile(await load(url),h,brand)}
  catch(e){verdict=/HTTP (401|403|429)/.test(e.message)?'blocked':'request_failed';}
  if(verdict==='blocked'||verdict==='request_failed')stopped=true;
  mark(verdict);
  if(verdict!=='verified')continue;
  seen.add(h);added.push(h);
  profiles.push([row.name,h]);
  metadata[h]={district:row.district,categories:row.categories,status:'source_supported',link_verified:true,evidence:[source,url],checked_at:row.review.date,light_review:{format_valid:true,scope:'district_candidate',category_assigned:true}};
  row.status='applied';row.link_verified=true;
  if(hold)quarantine.splice(quarantine.indexOf(hold),1);
 }
 return {checked:rows.length,requests,added,pending:rows.length-added.length,total:profiles.length,results};
}
