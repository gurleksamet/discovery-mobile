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
