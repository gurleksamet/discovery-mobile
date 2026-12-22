import test from 'node:test';
import assert from 'node:assert/strict';
import {verify,profile} from './verify-organizations.mjs';
const page='<head><meta property="og:url" content="https://www.instagram.com/studiomohs/"><meta content="Studio Mohs (@studiomohs)" property="og:title"><meta property="og:description" content="82 posts"></head>';
const site='<a href="https://www.instagram.com/studiomohs/">Instagram</a>';
const setup=()=>({queue:[{name:'Studio Mohs',handle:'studiomohs',kind:'organization',status:'pending',district:'Beşiktaş',categories:['Sanat'],evidence:['https://www.studiomohs.com/contact/']}],proofs:new Map(),profiles:[],metadata:{},districts:['Beşiktaş'],removed:[],quarantine:[],load:async url=>url.includes('instagram.com')?page:site});
test('exact dual proof applies once',async()=>{
 const x=setup();
 assert.deepEqual((await verify(x)).added,['studiomohs']);
 assert.equal(x.metadata.studiomohs.link_verified,true);
 x.queue[0].status='pending';assert.equal((await verify(x)).requests,0);
 assert.equal(x.profiles.length,1);
});
test('unknown, login, empty, unrelated, private and placeholder responses cannot pass',()=>{
 for(const html of ['',page+'<form action="/login">',page.replace('Studio Mohs','Someone'),page.replace('82 posts','0 posts'),page.replace('studiomohs/','other/'),page+'This account is private']){
  assert.notEqual(profile(html,'studiomohs','studiomohs'),'verified');
 }
});
test('blocked access stops next request',async()=>{
 const x=setup();
 x.queue.push({...x.queue[0],name:'Hep Dans',handle:'hepdans',evidence:['https://www.hepdans.com/iletisim/']});
 x.load=async u=>{if(u.includes('instagram.com'))throw Error('HTTP 429');return u.includes('hepdans')?site.replace('studiomohs','hepdans'):site};
 const r=await verify(x);
 assert.equal(r.requests,1);assert.equal(r.pending,0);assert.ok(x.queue.every(r=>!r.link_verified));assert.equal(r.results.hepdans,'deferred_after_block');
});
test('personal profiles, third party evidence, exclusions and unresolved holds get no profile requests',async()=>{
 for(const edit of [x=>x.queue[0].kind='person',x=>x.queue[0].evidence=['https://example.com'],x=>x.removed.push({username:'studiomohs'}),x=>x.quarantine.push({username:'studiomohs'}),x=>x.load=async()=>'<html/>']){
  const x=setup();edit(x);assert.equal((await verify(x)).requests,0);
 }
});

test('quarantine never grants an exception, prior uncertain audit stays pending',async()=>{
 for(const type of ['quarantine','uncertain_prior_audit']){
  const x=setup();
  if(type==='quarantine')x.quarantine.push({username:'studiomohs',status:'uncertain',reason:'Live Instagram profile not verified'});
  else x.audit={studiomohs:{status:'uncertain'}};
  const report=await verify(x);
  assert.equal(report.results.studiomohs,type);
  assert.equal(report.requests,0);
  assert.equal(x.profiles.length,0);
 }
});
test('network failures and responses have separate safe diagnostic codes',async()=>{
 for(const [error,expected] of [[new Error('HTTP 503'),'http_503'],[new Error('Unexpected content'),'non_html'],[new Error('Too large'),'size_limit'],[new DOMException('timeout','TimeoutError'),'timeout'],[new Error('fetch failed',{cause:{code:'ENOTFOUND'}}),'network_ENOTFOUND']]){
  const x=setup();
  x.load=async u=>{if(u.includes('instagram.com'))throw error;return site};
  assert.equal((await verify(x)).results.studiomohs,expected);
 }
});
test('no redirect following and no later profile attempts after an access wall',async t=>{
 const {get}=await import('./organization-sources.mjs');
 let calls=0;
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  calls++;assert.equal(opts.redirect,'manual');
  return new Response(null,{status:302,headers:{location:'/accounts/login/?next=private'}});
 });
 const x=setup();
 x.load=async url=>url.includes('instagram.com')?get(url):site;
 assert.equal((await verify(x)).results.studiomohs,'access_redirect');
 x.queue.push({...setup().queue[0],name:'Hep Dans',handle:'hepdans',evidence:['https://www.hepdans.com/iletisim/']});
 assert.equal((await verify(x)).requests,0);
 assert.equal((await verify(x)).requests,0);
 assert.equal(calls,1);
});
test('official identity never implies live verification',async()=>{
 const x=setup();
 x.officialOnly=true;
 const r=await verify(x);
 assert.equal(r.requests,0);
 assert.deepEqual(r.added,['studiomohs']);
 assert.equal(x.metadata.studiomohs.verification_method,'official_site_only');
 assert.equal(x.metadata.studiomohs.link_verified,false);
});
test('conflicts, 404 and third party markup cannot supply fallback',async()=>{
 for(const edit of [x=>x.load=async()=>site+site.replace('studiomohs','another'),x=>x.load=async url=>{if(url.includes('instagram.com'))throw Error('HTTP 404');return site},x=>{x.officialOnly=true;x.proofs.set('studiomohs',{...x.queue[0],url:x.queue[0].evidence[0]})}]){
  const x=setup();edit(x);assert.equal((await verify(x)).added.length,0);
 }
});
