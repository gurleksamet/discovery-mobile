import {readFileSync,writeFileSync} from 'node:fs';
import {discoverDistrict} from './osm-source.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const write=(p,v)=>writeFileSync(new URL(p,import.meta.url),JSON.stringify(v,null,2)+'\n');
const config=read('./query-config.json'), state=read('./state.json');
const profiles=read('../profiles.json'), metadata=read('../preview/catalog-metadata.json');
const seen=new Set(profiles.map(p=>p[1].toLowerCase()));
const rules=[['Güzellik',/hairdresser|beauty|massage|spa|cosmetics|nail|barber/],['Dans',/dance|ballet/],['Müzik',/music|musical/],['Spor',/fitness|sport|swimming|tennis|gym|yoga/],['Sanat',/art|gallery|museum|theatre|ceramic|craft/],['Kahve',/cafe|coffee|bakery|restaurant/],['Eğitim',/school|college|university|kindergarten|language/],['Moda',/clothes|fashion|shoes|jewelry|tailor/],['Etkinlik',/event|community_centre|conference|cinema/]];
const start=state.osmCursor||0;
let added=0, completed=0, errors=[], districtResults=[];
const target=50, deadline=Date.now()+10*60*1000;
const order=[...new Set([...config.districts.map((_,i)=>config.districts[(start+i)%config.districts.length]),...(state.retryDistricts||[])])].filter(d=>config.districts.includes(d));
let attempted=0, consecutiveFailures=0;
for(const district of order){
 if(added>=target || Date.now()>deadline-160000)break;
 attempted++;
 await new Promise(resolve=>setTimeout(resolve,1500));
 try{
  const rows=await discoverDistrict(district);
  const before=added;
  for(const row of rows){
   if(seen.has(row.username))continue;
   const tags=Object.entries(row.tags).filter(([k])=>! /^(contact:|addr:|website|instagram|phone|email)/.test(k)).map(([k,v])=>k+' '+v).join(' ').toLowerCase();
   const categories=rules.filter(([,re])=>re.test(tags)).map(([c])=>c);
   if(!categories.length)continue;
   profiles.push([row.name,row.username]);seen.add(row.username);
   metadata[row.username]={district,categories,status:'public_source_candidate',link_verified:false,evidence:[row.source],checked_at:new Date().toISOString().slice(0,10),light_review:{format_valid:true,scope:'district_candidate',category_assigned:true}};
   added++;
  }
  districtResults.push({district,found:rows.length,added:added-before,sources:rows.diagnostics||[]});
  completed++;
  consecutiveFailures=0;
 }catch(e){
  errors.push({district,error:String(e)});
  consecutiveFailures++;
  if(consecutiveFailures>=5)break;
  const delay=Math.min(10000,2000*2**(consecutiveFailures-1));
  if(Date.now()+delay>deadline-160000)break;
  await new Promise(resolve=>setTimeout(resolve,delay));
 }
}
state.osmCursor=attempted ? (config.districts.indexOf(order[attempted-1])+1)%config.districts.length : start;
state.retryDistricts=[...new Set([...errors.map(e=>e.district),...(state.retryDistricts||[]).filter(d=>!order.slice(0,attempted).includes(d))])];
state.totalAdded=(state.totalAdded||0)+added;
state.lastRun={added,completed,attempted,stopReason:added>=target?'target_met':consecutiveFailures>=5?'source_cooldown':attempted===order.length?'districts_exhausted':'time_budget',target,targetMet:added>=target,errors,districtResults,at:new Date().toISOString()};
if(completed)state.lastSuccessfulRun=state.lastRun.at;
if(added>0)state.lastProductiveRun=state.lastRun.at;
state.lastRun.outcome=added>=target?'target_met':added>0?'partial_yield':completed?'no_new_accounts':'source_failure';
write('../profiles.json',profiles);write('../preview/catalog-metadata.json',metadata);write('./state.json',state);
console.log(JSON.stringify(state.lastRun));
if(!completed)process.exitCode=1;
