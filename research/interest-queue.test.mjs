import test from 'node:test';
import assert from 'node:assert/strict';
import {nextBatch,markReviewed,readHistory,saveHistory} from '../preview/interest-queue.mjs';
const profile=(handle,extra={})=>({handle,optIn:true,adultConfirmed:true,status:'active',source:'Test community',interests:['Koşu'],...extra});
test('ten per batch and no repeats',()=>{const rows=Array.from({length:23},(_,i)=>profile('fixture_'+i));const a=nextBatch(rows);assert.equal(a.length,10);const b=nextBatch(rows,a.map(p=>p.handle));assert.equal(b.length,10);assert.equal(nextBatch(rows,[...a,...b].map(p=>p.handle)).length,3);});
test('reject invalid, private, unconsented and duplicate records',()=>{assert.deepEqual(nextBatch([null,profile('bad/name'),profile('a',{optIn:false}),profile('b',{adultConfirmed:false}),profile('c',{status:'private'}),profile('d',{source:''}),profile('Valid'),profile('valid')]).map(x=>x.handle),['valid']);});
test('interest normalization and malformed inputs',()=>{assert.equal(nextBatch([profile('a')],null,[' KOŞU ']).length,1);assert.deepEqual(nextBatch(null,null,null),[]);});
test('history round trip and duplicate prevention',()=>{let raw=null;const storage={getItem:()=>raw,setItem:(_,v)=>{raw=v}};const state=markReviewed(markReviewed(null,'ABC'),'abc');assert.deepEqual(state.seen,['abc']);assert.equal(saveHistory(storage,state).ok,true);assert.deepEqual(readHistory(storage).state,state);});
test('corruption and storage errors are explicit',()=>{assert.equal(readHistory({getItem:()=>'{broken'}).ok,false);assert.equal(saveHistory({setItem:()=>{throw Error()}},null).ok,false);});

test('source diversity when enough communities exist',()=>{const rows=Array.from({length:50},(_,i)=>profile('fixture_'+i,{source:'Community '+(i%5)}));const batch=nextBatch(rows,[],[],()=>0.42);assert.equal(batch.length,10);const counts=new Map();for(const p of batch)counts.set(p.source,(counts.get(p.source)||0)+1);assert.equal(counts.size,5);assert.ok([...counts.values()].every(n=>n===2));});
test('empty catalog never invents profiles',()=>assert.deepEqual(nextBatch([]),[]));

import {importCommunityFeed} from '../preview/interest-source-adapter.mjs';
import {diagnose,loadCatalog} from '../preview/interest-search.mjs';
test('authorized feed preserves provenance and rejects duplicates',()=>{
 const source={id:'fixture',name:'Test community',authorized:true};
 const p=profile('Example');
 const r=importCommunityFeed({version:1,profiles:[p,p,profile('other',{optIn:false})]},source);
 assert.equal(r.accepted.length,1);assert.equal(r.accepted[0].sourceId,'fixture');
 assert.deepEqual(r.rejected.map(x=>x.reason),['duplicate','missing_eligibility']);
});
test('unauthorized source is rejected',()=>assert.throws(()=>importCommunityFeed({version:1,profiles:[]},{authorized:false}),/unauthorized_source/));
test('search distinguishes empty, exhausted and unmatched',()=>{
 assert.equal(diagnose([]).state,'empty_catalog');
 assert.equal(diagnose([profile('a')],['a']).state,'exhausted');
 assert.equal(diagnose([profile('a')],[],['Tenis']).state,'no_matching_interest');
 assert.equal(diagnose([profile('a',{status:'private'})]).state,'no_eligible_profiles');
});
test('catalog distinguishes blocked and throttled responses',async()=>{
 for(const [status,reason] of [[403,'access_blocked'],[429,'rate_limited'],[500,'catalog_http_error']]){
 await assert.rejects(loadCatalog(async()=>({ok:false,status})),new RegExp(reason));
 }
 await assert.rejects(loadCatalog(async()=>({ok:true,json:async()=>({version:2})})),/invalid_catalog/);
});
