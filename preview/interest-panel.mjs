import {nextBatch,readHistory,saveHistory,markReviewed} from './interest-queue.mjs';
const panel=document.getElementById('interest-panel');
if(panel){
 const status=panel.querySelector('[role=status]'), list=panel.querySelector('.interest-list'), button=panel.querySelector('button');
 let records=[], history, batch=[];
 const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
 function render(){
  list.replaceChildren();
  status.textContent=batch.length ? batch.length+' profil kaldı' : 'Şu anda yeni uygun profil yok.';
  for(const p of batch){
   const card=node('article','');card.append(node('strong','@'+p.handle),node('p',p.source+' · '+p.interests.join(', ')));
   const link=node('a','Instagram’da incele');link.href=p.url;link.target='_blank';link.rel='noopener noreferrer';
   const done=node('button','İnceledim');done.type='button';done.onclick=()=>{
    const updated=markReviewed(history,p.handle);
    if(!saveHistory(localStorage,updated).ok){status.textContent='Geçmiş kaydedilemedi. Tekrar dene.';return;}
    history=updated;batch=batch.filter(x=>x.handle!==p.handle);
    if(!batch.length)batch=nextBatch(records,history.seen);render();
   };card.append(link,done);list.append(card);
  }
  button.disabled=batch.length>0;button.textContent=batch.length?'Mevcut grubu tamamla':'Yeni 10 profil ara';
 }
 button.onclick=async()=>{
  button.disabled=true;status.textContent='Profil havuzu yükleniyor…';
  try{
   const h=readHistory(localStorage);if(!h.ok)throw Error('Geçmiş okunamadı.');
   history=h.state;const response=await fetch('./interest-profiles.json',{cache:'no-store'});if(!response.ok)throw Error('Profil havuzu yüklenemedi.');
   const data=await response.json();if(data.version!==1||!Array.isArray(data.profiles))throw Error('Profil verisi geçersiz.');
   records=data.profiles;batch=nextBatch(records,history.seen);render();
  }catch(e){status.textContent=e.message||'Bir hata oluştu.';button.disabled=false;}
 };
}
