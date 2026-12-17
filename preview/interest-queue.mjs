// Pure, isolated queue. No scraping, network requests or automatic following.
export const BATCH_SIZE = 10;
const array = x => Array.isArray(x) ? x : [];
const handleOf = x => typeof x === 'string' ? x.trim().toLowerCase() : '';
const validHandle = x => /^[a-z0-9._]{1,30}$/.test(x) && !x.startsWith('.') && !x.endsWith('.') && !x.includes('..');
const tags = x => [...new Set(array(x).filter(v=>typeof v==='string').map(v=>v.trim().normalize('NFC').toLocaleLowerCase('tr')).filter(Boolean))];
export function nextBatch(records, seen = [], interests = []) {
  const used = new Set(array(seen).map(handleOf));
  const wanted = new Set(tags(interests));
  const result = [];
  for (const p of array(records)) {
    if (!p || p.optIn !== true || p.adultConfirmed !== true || p.status !== 'active') continue;
    const handle = handleOf(p.handle);
    if (!validHandle(handle) || used.has(handle)) continue;
    const source = typeof p.source === 'string' ? p.source.trim() : '';
    const interests = tags(p.interests);
    if (!source || !interests.length || (wanted.size && !interests.some(x=>wanted.has(x)))) continue;
    used.add(handle);
    result.push({handle, source, interests, url:'https://www.instagram.com/'+handle+'/'});
    if (result.length === BATCH_SIZE) break;
  }
  return result;
}
export function normalizeHistory(value) {
  return {version:1, seen:[...new Set(array(value?.seen).map(handleOf).filter(validHandle))]};
}
export function markReviewed(history, handle) {
  const state = normalizeHistory(history);
  const key = handleOf(handle);
  if (validHandle(key) && !state.seen.includes(key)) state.seen.push(key);
  return state;
}
// Storage is injected; errors are reported rather than silently resetting history.
export function readHistory(storage, key='discovery.interest.history.v1') {
  try { const raw=storage.getItem(key); if(raw===null) return {ok:true,state:normalizeHistory(null)};
    const value=JSON.parse(raw); if(value?.version!==1 || !Array.isArray(value.seen)) throw new Error('Invalid history schema');
    return {ok:true,state:normalizeHistory(value)};
  } catch { return {ok:false,error:'history_unavailable'}; }
}
export function saveHistory(storage, history, key='discovery.interest.history.v1') {
  try { storage.setItem(key,JSON.stringify(normalizeHistory(history))); return {ok:true}; }
  catch { return {ok:false,error:'history_write_failed'}; }
}
