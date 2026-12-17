import {nextBatch,readHistory,saveHistory,markReviewed} from './interest-queue.mjs';
import {diagnose,loadCatalog} from './interest-search.mjs';
const messages={history_unavailable:'Geçmiş okunamadı; mevcut kayıtlar korunuyor.',empty_catalog:'Profil havuzu henüz boş.',no_eligible_profiles:'Doğrulama koşullarını karşılayan profil yok.',exhausted:'Tüm uygun profilleri inceledin.',no_matching_interest:'Bu ilgi alanında uygun profil yok.',rate_limited:'Erişim sınırı: daha sonra tekrar dene.',access_blocked:'Kaynağa erişim engellendi.',catalog_http_error:'Profil havuzuna ulaşılamadı.',invalid_catalog:'Profil verisi geçersiz.'};
const panel=document.getElementById('interest-panel');
if(panel){
 const status=panel.querySelector('[role=status]'), list=panel.querySelector('.interest-list'), button=panel.querySelector('button');
 let records=[], history, batch=[];
 const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
 function render(){
  list.replaceChildren();
  status.textContent=batch.length ? batch.length+' profil kaldı' : (messages[diagnose(records,history.seen).state]||'Yeni profil yok.');
  for(const p of batch){
   const card=node('article','');card.append(node('strong','@'+p.handle),node('p',p.source+' · '+p.interests.join(', ')));
   const link=node('a','Instagram’da incele');link.href=p.url;link.target='_blank';link.rel='noopener noreferrer';
   const done=node('button','İnceledim');done.type='button';done.onclick=()=>{
    const latest=readHistory(localStorage);if(!latest.ok){status.textContent='Geçmiş okunamadı; kayıt korunuyor.';return;}
    const updated=markReviewed({seen:[...history.seen,...latest.state.seen]},p.handle);
    if(!saveHistory(localStorage,updated).ok){status.textContent='Geçmiş kaydedilemedi. Tekrar dene.';return;}
    history=updated;batch=batch.filter(x=>!history.seen.includes(x.handle));
    if(!batch.length)batch=nextBatch(records,history.seen);render();
   };card.append(link,done);list.append(card);
  }
  button.disabled=batch.length>0;button.textContent=batch.length?'Mevcut grubu tamamla':'Yeni 10 profil ara';
 }
 button.onclick=async()=>{
  button.disabled=true;status.textContent='Profil havuzu yükleniyor…';
  try{
   const h=readHistory(localStorage);if(!h.ok)throw Error('history_unavailable');
   history=h.state;records=await loadCatalog();batch=diagnose(records,history.seen).batch;render();
  }catch(e){status.textContent=e.name==='AbortError'?'Bağlantı zaman aşımına uğradı. Tekrar dene.':messages[e.message]||'Arama tamamlanamadı. Tekrar dene.';button.disabled=false;}
 };
}
