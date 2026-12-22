import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {discover} from './organization-sources.mjs';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const path='research/discovery-queue.json';
const queue=read(path);
if(!Array.isArray(queue))throw Error('Invalid queue');
const before=queue.length;
const stats=await discover({profiles:read('profiles.json'),metadata:read('preview/catalog-metadata.json'),queue});
console.log(JSON.stringify(stats));
if(!stats.pages)throw Error('No official sources available');
if(stats.failed)console.warn('::warning::Some organization sources were unavailable');
if(stats.queued){
 if(queue.slice(before).some(r=>r.status!=='pending'||r.link_verified!==false||r.kind!=='organization'))throw Error('Unexpected candidate');
 writeFileSync(path+'.tmp',JSON.stringify(queue,null,2)+'\n');
 renameSync(path+'.tmp',path);
}
