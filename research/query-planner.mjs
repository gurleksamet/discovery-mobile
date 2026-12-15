import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
const config = JSON.parse(readFileSync(new URL('./query-config.json', import.meta.url), 'utf8'));
export function plan(cursor = 0, batch = 50) {
  const queries = [...new Set(config.districts.flatMap(d => config.terms.map(t => d + ' ' + t)))];
  const hash = s => createHash('sha256').update(s).digest('hex');
  queries.sort((a,b) => hash(a).localeCompare(hash(b)));
  if (!Number.isSafeInteger(cursor) || cursor < 0 || !Number.isSafeInteger(batch) || batch < 1) throw new Error('Invalid cursor or batch');
  const count = Math.min(batch, queries.length);
  return { total: queries.length, nextCursor: (cursor + count) % queries.length, queries: Array.from({length:count}, (_,i) => queries[(cursor+i)%queries.length]) };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(plan(Number(process.argv[2] ?? 0), Number(process.argv[3] ?? 50)),null,2));
