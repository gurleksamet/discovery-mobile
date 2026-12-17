// Adapter for explicitly authorized community feeds; no follower scraping.
export function importCommunityFeed(feed,source){
 if(!source || source.authorized!==true || typeof source.id!=='string' || !source.id.trim() || typeof source.name!=='string' || !source.name.trim())throw Error('unauthorized_source');
 if(feed?.version!==1 || !Array.isArray(feed.profiles))throw Error('invalid_feed');
 const accepted=[], rejected=[], seen=new Set();
 for(const [index,p] of feed.profiles.entries()){
  const handle=typeof p?.handle==='string'?p.handle.trim().toLowerCase():'';
  let reason='';
  if(!/^[a-z0-9._]{1,30}$/.test(handle)||handle.startsWith('.')||handle.endsWith('.')||handle.includes('..'))reason='invalid_handle';
  else if(p.optIn!==true||p.adultConfirmed!==true)reason='missing_eligibility';
  else if(p.status!=='active')reason='inactive_or_unverified';
  else if(seen.has(handle))reason='duplicate';
  if(reason){rejected.push({index,reason});continue;}
  seen.add(handle);
  accepted.push({handle,source:source.name,sourceId:source.id,optIn:true,adultConfirmed:true,status:'active',interests:Array.isArray(source.interests)&&source.interests.length?source.interests:['Topluluk']});
 }
 return {accepted,rejected};
}
