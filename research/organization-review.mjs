import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {discover} from './organization-sources.mjs';
import {verify} from './verify-organizations.mjs';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const files={profiles:'profiles.json',metadata:'preview/catalog-metadata.json',queue:'research/discovery-queue.json',quarantine:'research/catalog-quarantine.json'};
const data=Object.fromEntries(Object.entries(files).map(([k,p])=>[k,read(p)]));

const proofs=new Map();
const stats=await discover({...data,proofs});
console.log(JSON.stringify(stats));
if(stats.failed)console.warn('::warning::Some organization sources were unavailable');
const report=await verify({officialOnly:process.argv.includes("--official-only"),...data,proofs,audit:read('research/link-audit.json').accounts,removed:read('research/removed-links.json'),districts:read('research/query-config.json').districts});
console.log(JSON.stringify(report));
if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,JSON.stringify(report,null,2).replace(/^/gm,'    ')+'\n',{flag:'a'});
for(const [k,path] of Object.entries(files)){
 if(k!=='queue'&&!report.added.length)continue;
 if(k==='quarantine')continue;
 writeFileSync(path+'.tmp',JSON.stringify(data[k],null,2)+'\n');
 renameSync(path+'.tmp',path);
}
