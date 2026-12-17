import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {discoverDistrict,restoreSourceHealth,snapshotSourceHealth} from './osm-source.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const write=(p,v)=>{const dest=new URL(p,import.meta.url),tmp=new URL(p+'.tmp',import.meta.url);writeFileSync(tmp,JSON.stringify(v,null,2)+'\n');renameSync(tmp,dest);};
const config=read('./query-config.json'), state=read('./state.json');
restoreSourceHealth(state.endpointHealth);
const profiles=read('../profiles.json'), metadata=read('../preview/catalog-metadata.json');
const queue=read('./discovery-queue.json');
if(!Array.isArray(queue))throw new Error('Invalid discovery queue');
const seen=new Set([...queue.map(r=>String(r.handle||'').toLowerCase().replace(/^@/,'')),...profiles.map(p=>p[1].toLowerCase()),...Object.keys(metadata).filter(h=>['removed','broken','invalid'].includes(metadata[h]?.status)).map(h=>h.toLowerCase())]);
const rules=[['Güzellik',/hairdresser|beauty|massage|spa|cosmetics|nail|barber/],['Dans',/dance|ballet/],['Müzik',/music|musical/],['Spor',/fitness|sport|swimming|tennis|gym|yoga/],['Sanat',/art|gallery|museum|theatre|ceramic|craft/],['Kahve',/cafe|coffee|bakery|restaurant/],['Eğitim',/school|college|university|kindergarten|language/],['Moda',/clothes|fashion|shoes|jewelry|tailor/],['Etkinlik',/event|community_centre|conference|cinema/]];
const start=state.osmCursor||0;
let added=0, completed=0, errors=[], districtResults=[];
const target=50, deadline=Date.now()+10*60*1000;
state.sourceHealth ||= {};
const checkpoint=()=>{state.endpointHealth=snapshotSourceHealth();write('./discovery-queue.json',queue);write('./state.json',state);};
const rotated=config.districts.map((_,i)=>config.districts[(start+i)%config.districts.length]);
const order=[...new Set([...rotated.slice(0,3),...(state.retryDistricts||[]).slice(0,2),...rotated])].filter(d=>config.districts.includes(d));
let attempted=0;
for(const district of order){
 if(added>=target || Date.now()>deadline-110000)break;
 attempted++;
 await new Promise(resolve=>setTimeout(resolve,1500));
 try{
  const rows=await discoverDistrict(district);
  const health=state.sourceHealth[district]||{attempts:0,failures:0,added:0}; health.attempts++; health.failures+=Number(!!rows.sourceFailures?.length); health.lastAttempt=new Date().toISOString(); state.sourceHealth[district]=health;
  const before=added;
  for(const row of rows){
   if(!row.name || !/^[a-z0-9._]{1,30}$/.test(row.username) || !row.source || seen.has(row.username))continue;
   const tags=Object.entries(row.tags).filter(([k])=>! /^(contact:|addr:|website|instagram|phone|email)/.test(k)).map(([k,v])=>k+' '+v).join(' ').toLowerCase();
   const categories=rules.filter(([,re])=>re.test(tags)).map(([c])=>c);
   if(!categories.length)continue;
   if(!/^https?:\/\/[^\s/]+/i.test(row.source))continue;
   queue.push({name:row.name,handle:row.username,district,categories,evidence:[row.source],kind:'organization',status:'pending',link_verified:false});seen.add(row.username);
   added++;
  }
  districtResults.push({district,found:rows.length,added:added-before,sourceFailures:rows.sourceFailures||[]});
  if(rows.sourceFailures?.length)errors.push({district,error:rows.sourceFailures.join('; '),partial:true});
  completed++; health.added+=added-before; checkpoint();
 }catch(e){errors.push({district,error:String(e)});const h=state.sourceHealth[district]||{attempts:0,failures:0,added:0};h.attempts++;h.failures++;h.lastAttempt=new Date().toISOString();state.sourceHealth[district]=h;checkpoint();continue;}
}
const attemptedSet=new Set(order.slice(0,attempted));
const next=rotated.findIndex(d=>!attemptedSet.has(d));
state.osmCursor=attempted ? (start+(next<0?1:next))%config.districts.length : start;
state.retryDistricts=[...new Set([...errors.map(e=>e.district),...(state.retryDistricts||[]).filter(d=>!order.slice(0,attempted).includes(d))])];
state.totalQueued=(state.totalQueued||0)+added;
state.lastRun={added:0,queued:added,completed,attempted,target,targetMet:added>=target,errors,districtResults,at:new Date().toISOString()};
if(districtResults.some(r=>!r.sourceFailures.length))state.lastSourceSuccess=state.lastRun.at;
if(added>0)state.lastSuccessfulRun=state.lastRun.at;
if(added>0)state.lastProductiveRun=state.lastRun.at;
state.lastRun.outcome=added>=target?'target_met':added>0?'partial_yield':districtResults.some(r=>!r.sourceFailures.length)?(errors.length?'partial_source_failure':'no_new_accounts'):'source_failure';
write('./discovery-queue.json',queue);write('./state.json',state);
state.endpointHealth=snapshotSourceHealth();write('./state.json',state);
console.log(JSON.stringify(state.lastRun));
if(!added && errors.length)process.exitCode=1;
