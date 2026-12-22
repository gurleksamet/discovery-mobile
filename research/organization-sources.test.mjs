import test from 'node:test';
import assert from 'node:assert/strict';
import {discover,organizations,classify} from './organization-sources.mjs';
const ld=data=>'<script type="application/ld+json">'+JSON.stringify(data)+'</script>';
const org={'@type':'NailSalon',name:'Fixture Nail',address:{addressLocality:'Beşiktaş'},sameAs:'https://www.instagram.com/FIXTURE_NAIL/'};
test('directory accepts typed organizations only, never fetches profile links',async()=>{
 const queue=[],urls=[];
 const opts={profiles:[['Fixture','kultur_istanbul']],metadata:{},queue,load:async url=>{
  urls.push(url);
  return urls.length===1?'<a href="https://www.panoramikmuze.com/">Museum</a><a href="https://example.org/">X</a>':ld({'@type':'Event',organizer:[org,{...org,'@type':'Person',sameAs:'https://instagram.com/test_person/'}]});
 }};
 assert.equal((await discover(opts)).queued,1);
 assert.equal(urls.length,2);
 assert.equal(queue[0].district,'Beşiktaş');
 assert.equal(queue[0].status,'pending');
 assert.equal(queue[0].link_verified,false);
 assert.equal((await discover(opts)).queued,0);
});
test('reject ambiguous links, malformed schema, persons and posts',()=>{
 for(const sameAs of ['https://instagram.com/p/','https://instagram.com.evil.test/fixture/','https://instagram.com/reel/abc','https://instagram.com/a..b']){
  assert.deepEqual([...organizations(ld({...org,sameAs}))],[]);
 }
 assert.deepEqual([...organizations(ld({...org,'@type':'Person'})+'<script type="application/ld+json">{</script>')],[]);
});
test('category coverage',()=>{
 assert.equal(classify('tırnak kuaför fitness sanat müzik dans kahve eğitim moda etkinlik').length,9);
});
test('excluded and existing handles stay out, unavailable sources fail closed',async()=>{
 const queue=[];
 const result=await discover({profiles:[['Fixture','kultur_istanbul'],['Fixture','ibbsporistanbul']],metadata:{fixture_nail:{status:'removed'}},queue,load:async url=>{
  if(url.includes('spor.'))throw Error('blocked');
  return ld([org,{...org,sameAs:'https://instagram.com/KULTUR_ISTANBUL'}]);
 }});
 assert.equal(result.failed,1);
 assert.deepEqual(queue,[]);
});
test('only an organization describing itself on its own page provides direct evidence',()=>{
 const url='https://example.org/';
 const record={...org,url};
 assert.equal([...organizations(ld(record),url)][0].firstParty,true);
 assert.equal([...organizations(ld({organizer:record}),url)][0].firstParty,false);
 assert.equal([...organizations(ld(record),url+'partner')][0].firstParty,false);
 assert.equal([...organizations(ld({...record,sameAs:[org.sameAs,'https://instagram.com/other']}),url)][0].firstParty,false);
});
