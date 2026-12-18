import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {plan} from './query-planner.mjs';
const c=JSON.parse(readFileSync(new URL('./query-config.json',import.meta.url)));
test('dictionary and district scope',()=>{
 assert.equal(c.districts.length,25);
 assert.equal(new Set(c.districts).size,25);
 assert.ok(c.terms.length>=200);
 assert.equal(new Set(c.terms).size,c.terms.length);
 assert.ok(c.terms.every(t=>typeof t==='string'&&t.length>0&&!/\s/.test(t)));
});
test('complete unique two-word coverage',()=>{
 const p=plan(0,c.districts.length*c.terms.length);
 assert.equal(p.queries.length,c.districts.length*c.terms.length);
 assert.equal(new Set(p.queries).size,p.queries.length);
 assert.ok(p.queries.every(q=>q.split(' ').length===2));
 assert.equal(p.nextCursor,0);
});
test('successive batches do not overlap',()=>{
 const a=plan(0,50),b=plan(a.nextCursor,50);
 assert.equal(a.queries.filter(q=>b.queries.includes(q)).length,0);
});
test('invalid inputs rejected',()=>{
 assert.throws(()=>plan(-1,50));
 assert.throws(()=>plan(0,0));
});

import {normalizeInstagramHandle} from './osm-source.mjs';
test('production adapter rejects non-profile routes',()=>{
 for(const [input,expected] of [["@Studio.Example","studio.example"],["https://www.instagram.com/Studio.Example/?hl=tr","studio.example"],["https://instagram.com/p/abc/",null],["reels",null],["accounts",null],["https://instagram.com.evil.example/studio",null],["direct",null],["",null],[null,null]]) assert.equal(normalizeInstagramHandle(input),expected,String(input));
});
