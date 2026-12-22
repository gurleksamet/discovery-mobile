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
 assert.equal(r.requests,1);assert.equal(r.pending,2);assert.equal(r.results.hepdans,'deferred_after_block');
});
test('personal profiles, third party evidence, exclusions and unresolved holds get no profile requests',async()=>{
 for(const edit of [x=>x.queue[0].kind='person',x=>x.queue[0].evidence=['https://example.com'],x=>x.removed.push({username:'studiomohs'}),x=>x.quarantine.push({username:'studiomohs'}),x=>x.load=async()=>'<html/>']){
  const x=setup();edit(x);assert.equal((await verify(x)).requests,0);
 }
});
