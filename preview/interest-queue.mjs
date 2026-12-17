// Independent queue; no network requests or automatic following.
export function nextBatch(records, seen = [], interests = []) {
  const used = new Set(seen.map(x => String(x).toLowerCase()));
  const result = [];
  for (const p of Array.isArray(records) ? records : []) {
    if (!p || p.optIn !== true || p.adultConfirmed !== true || p.status !== 'active') continue;
    const handle = typeof p.handle === 'string' ? p.handle.toLowerCase() : '';
    if (!/^[a-z0-9._]{1,30}$/.test(handle) || used.has(handle)) continue;
    if (typeof p.source !== 'string' || !p.source.trim() || !Array.isArray(p.interests)) continue;
    if (interests.length && !p.interests.some(x => interests.includes(x))) continue;
    used.add(handle);
    result.push({handle, source:p.source, interests:p.interests.slice(), url:'https://www.instagram.com/'+handle+'/'});
    if (result.length === 10) break;
  }
  return result;
}
