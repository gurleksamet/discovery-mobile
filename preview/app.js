const $=id=>document.getElementById(id);
const base=new URL('../catalog/',location.href);
let manifest,remaining=[],pool=[],busy=false,current,metadata={};
const dbp=new Promise((resolve,reject)=>{const q=indexedDB.open('discovery-v2',1);q.onupgradeneeded=()=>{q.result.createObjectStore('seen');q.result.createObjectStore('saved')};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
async function store(name,mode,fn){const db=await dbp;return new Promise((resolve,reject)=>{const tx=db.transaction(name,mode);const req=fn(tx.objectStore(name));tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
let seen=new Set();
async function migrate(){
 if(localStorage.getItem('discoveryV2Migrated'))return;
 const read=k=>{try{const x=JSON.parse(localStorage.getItem(k));return Array.isArray(x)?x:[]}catch{return []}};
 const db=await dbp;
 await new Promise((resolve,reject)=>{
 const tx=db.transaction(['seen','saved'],'readwrite');
 for(const h of read('communitySeen'))if(typeof h==='string'&&/^[a-z0-9_.]{1,30}$/i.test(h))tx.objectStore('seen').put(true,h.toLowerCase());
 for(const x of read('communitySaved'))if(Array.isArray(x)&&typeof x[0]==='string'&&typeof x[1]==='string'&&/^[a-z0-9_.]{1,30}$/i.test(x[1]))tx.objectStore('saved').put(x,x[1].toLowerCase());
 tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });
 localStorage.setItem('discoveryV2Migrated','1');
}
async function json(url){const r=await fetch(url);if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
async function shard(s){
 if(s.local)return s.local;
 const r=await fetch(new URL(s.path,base));if(!r.ok)throw Error('Shard unavailable');
 const bytes=await r.arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!==s.sha256)throw Error('Integrity check failed');
 const rows=JSON.parse(new TextDecoder().decode(bytes));
 if(!Array.isArray(rows)||rows.length!==s.count)throw Error('Invalid shard');
 return rows;
}
function take(a){const i=Math.floor(Math.random()*a.length);const x=a[i];a[i]=a[a.length-1];a.pop();return x}
async function next(){
 if(busy)return;busy=true;$('next').disabled=true;$('search').disabled=true;
 try{
 while(!pool.length&&remaining.length){const s=take(remaining);try{pool=(await shard(s)).filter(x=>!seen.has(x[1].toLowerCase())&&matches(x))}catch(e){remaining.push(s);throw e}}
 if(!pool.length){current=null;$('card').hidden=true;$('status').textContent='Bu filtrelerde görülmemiş kaynak kalmadı. Filtreleri değiştirerek devam edebilirsin.';return}
 const [name,handle]=take(pool);current=[name,handle];seen.add(handle.toLowerCase());store('seen','readwrite',s=>s.put(true,handle.toLowerCase())).catch(()=>{});
 $('name').textContent=name;$('handle').textContent='@'+handle;
 $('profile').href='https://www.instagram.com/'+encodeURIComponent(handle)+'/';
 $('card').hidden=false;
 }catch(e){$('status').textContent='Katalog parçası yüklenemedi. Tekrar deneyin.'}
 finally{busy=false;$('search').disabled=false;if(manifest)counts();else $('next').disabled=false}
}
async function init(){
 try{await migrate().catch(()=>{});seen=new Set(await store('seen','readonly',s=>s.getAllKeys()).catch(()=>[]));manifest={total:0,shards:[]};const rows=await json(new URL('../profiles.json',location.href));metadata=await json(new URL('./catalog-metadata.json',location.href)).catch(()=>({}));manifest.total=rows.length;manifest.shards=[{local:rows}];if(district&&!districtCoverage(district).every(x=>x[1]>=10)){district='';$('all').textContent='Avrupa Yakası ▾';try{localStorage.removeItem('discovery.district')}catch{}}remaining=[...manifest.shards];counts()}
 catch(e){$('status').textContent='Katalog henüz hazır değil.'}
}
$('next').onclick=next; $('skip').onclick=next;
init();


$('save').onclick=async()=>{if(!current)return;try{await store('saved','readwrite',s=>s.put(current,current[1].toLowerCase()));$('status').textContent='Kaydedildi'}catch{$('status').textContent='Kayıt başarısız'}};
$('saved').onclick=async()=>{const list=$('list');list.replaceChildren();try{for(const [name,h] of await store('saved','readonly',s=>s.getAll())){const a=document.createElement('a');a.textContent=name;a.href='https://www.instagram.com/'+encodeURIComponent(h)+'/';a.target='_blank';a.rel='noopener noreferrer';list.append(a)}}catch{list.textContent='Kayıtlar okunamadı'}};

const groups=[['Güzellik','✧','güzellik tırnak nail manikür pedikür beauty kuaför'],['Spor','◇','spor fitness pilates reformer yoga gym tenis crossfit padel yüzme koşu bowling kano sup yelken'],['Sanat','◉','sanat art resim müze atölye'],['Müzik','♫','müzik music konser'],['Dans','♧','dans dance bale ballet'],['Kahve','☕','kahve coffee cafe kafe espresso barista roastery roaster kahveci coffeeshop kavurma'],['Eğitim','▱','eğitim kurs akademi okul'],['Moda','♢','moda fashion butik'],['Etkinlik','▦','etkinlik festival event']];
const selected=new Set();
let district='';try{district=localStorage.getItem('discovery.district')||''}catch{}
const districts=["Beylikdüzü","Esenyurt","Büyükçekmece","Avcılar","Başakşehir","Küçükçekmece","Arnavutköy","Bağcılar","Bahçelievler","Bakırköy","Bayrampaşa","Beşiktaş","Beyoğlu","Çatalca","Esenler","Eyüpsultan","Fatih","Gaziosmanpaşa","Güngören","Kağıthane","Sarıyer","Silivri","Sultangazi","Şişli","Zeytinburnu"];
if(!districts.includes(district))district='';$('all').textContent=(district||'Avrupa Yakası')+' ▾';
const norm=x=>x.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i');
function near(a,b){if(a===b)return true;if(a.length<4||Math.abs(a.length-b.length)>1)return false;let i=0,j=0,e=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++e>1)return false;if(a.length>=b.length)i++;if(b.length>=a.length)j++}return e+(a.length-i)+(b.length-j)<=1}
function matches(row){const m=metadata[row[1].toLowerCase()];const s=norm([...row.flat(Infinity),...(m?.categories||[]),m?.district||''].join(' '));const q=norm($('search').value.trim());return (!m?.district||districts.includes(m.district))&&(!district||(m?.district?norm(m.district)===norm(district):s.includes(norm(district))))&&(!q||q.split(/\s+/).every(w=>(s.includes(w)||(Object.entries({tirnak:'tirnak|nail|manikur|pedikur',nail:'tirnak|nail|manikur|pedikur',kahve:'kahve|coffee|cafe|kafe|roast',dans:'dans|dance|bale|ballet',sanat:'sanat|art|atelier|atolye|muze',spor:'spor|sport|fitness|gym|pilates|tenis|run',moda:'moda|fashion|butik|boutique'}).some(([k,v])=>w===k&&new RegExp(v).test(s)))||s.split(/[^a-z0-9]+/).some(t=>near(w,t)))))&&(!selected.size||groups.some(([name,icon,words])=>selected.has(name)&&norm(words).split(' ').some(w=>s.includes(w))))}
function categoryCoverage(name){const rows=manifest?.shards?.[0]?.local||[];return new Set(rows.filter(row=>{const m=metadata[row[1].toLowerCase()];return m?.link_verified===true&&m.evidence?.length&&(!district||norm(m.district||'')===norm(district))&&(m.categories||[]).some(x=>norm(x)===norm(name))}).map(row=>row[1].toLowerCase())).size}
function refreshCategories(){for(const b of $('categories').children){const n=categoryCoverage(b.dataset.category);b.dataset.ready=String(n>=10);b.hidden=false;b.setAttribute('aria-disabled',String(n<10));b.title=n>=10?n+' doğrulanmış kaynak':n+'/10 · Hazırlanıyor';b.querySelector('.category-progress').textContent=n>=10?'Hazır':n+'/10';b.querySelector('.category-fill').style.width=Math.min(n*10,100)+'%';b.querySelector('.category-lock').textContent=n>=10?'✓':'🔒';if(n<10){selected.delete(b.dataset.category);b.setAttribute('aria-pressed','false')}}}
function counts(){refreshCategories();const visible=[...$('categories').children].filter(b=>!b.hidden).length;document.querySelector('.section-head').hidden=!visible;$('categories').hidden=!visible;document.querySelector('.section-head small').textContent=visible+' kategori';const rows=manifest?.shards?.[0]?.local||[];const matching=rows.filter(matches);const unseen=matching.filter(x=>!seen.has(x[1].toLowerCase())).length;$('status').textContent=matching.length+' uygun kaynak · '+unseen+' yeni';$('next').disabled=!unseen;return unseen}
function reset(){if(!manifest||busy)return;current=null;remaining=[...manifest.shards];pool=[];$('card').hidden=true;$('list').replaceChildren();counts();}
const iconPaths={"Güzellik":"<path d='m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z'/>","Spor":"<path d='m6 6 12 12M4 8l4-4m8 16 4-4M2 6l4-4m12 20 4-4'/>","Sanat":"<path d='M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 0-4 2 2 0 0 1 0-4h3a4 4 0 0 0 4-4c0-3-4-6-9-6z'/><path d='M7 10h.01M10 6h.01M15 6h.01'/>","Müzik":"<path d='M9 18V5l11-2v13M9 9l11-2'/><ellipse cx='6' cy='18' rx='3' ry='2'/><ellipse cx='17' cy='16' rx='3' ry='2'/>","Dans":"<circle cx='14' cy='4' r='2'/><path d='m4 9 6 2 4-3 6 3M10 11l3 5-5 5m5-5 6 5'/>","Kahve":"<path d='M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h2a3 3 0 0 1 0 6h-2M7 3v3m4-3v3m4-3v3M2 22h19'/>","Eğitim":"<path d='m2 8 10-5 10 5-10 5zM6 10v7q6 5 12 0v-7M22 8v8'/>","Moda":"<path d='m8 3-5 4 3 5 3-2v11h10V10l3 2 2-5-6-4q-5 5-10 0z' transform='translate(-1 0) scale(.95)'/>","Etkinlik":"<rect x='3' y='5' width='18' height='16' rx='2'/><path d='M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2'/>"};
for(const [name,icon] of groups){const b=document.createElement('button');const i=document.createElement('span');i.innerHTML='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(iconPaths[name]||iconPaths['Spor'])+'</svg>';b.dataset.category=name;const label=document.createElement('span');label.className='category-label';label.textContent=name;const progress=document.createElement('small');progress.className='category-progress';i.className='category-icon';const lock=document.createElement('span');lock.className='category-lock';const meter=document.createElement('div');meter.className='category-meter';const track=document.createElement('div');track.className='category-track';const fill=document.createElement('span');fill.className='category-fill';track.append(fill);meter.append(track,progress);b.append(i,lock,label,meter);b.setAttribute('aria-pressed','false');b.onclick=()=>{if(busy)return;if(categoryCoverage(name)<10){$('status').textContent=name+' hazırlanıyor · '+categoryCoverage(name)+'/10 doğrulanmış kaynak';return}selected.has(name)?selected.delete(name):selected.add(name);b.setAttribute('aria-pressed',String(selected.has(name)));reset()};$('categories').append(b)}
$('search').oninput=reset;
function showSearchResults(){if(busy)return;const rows=(manifest?.shards?.[0]?.local||[]).filter(matches);const list=$('list');list.replaceChildren();$('card').hidden=true;const heading=document.createElement('h2');heading.textContent=rows.length+' arama sonucu';list.append(heading);for(const [name,handle] of rows){const a=document.createElement('a');a.href='https://www.instagram.com/'+encodeURIComponent(handle)+'/';a.target='_blank';a.rel='noopener noreferrer';a.textContent=name+' · @'+handle;a.style.cssText='display:block;padding:14px;margin:8px 0;border-radius:12px;background:#f5f6f6;color:#345b72;text-decoration:none';list.append(a)}if(!rows.length){const note=document.createElement('p');note.textContent='Bu arama için henüz kaynak bulunamadı.';list.append(note)}}
$('search').oninput=()=>{reset();if($('search').value.trim())showSearchResults()};
$('search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();showSearchResults();$('list').scrollIntoView({block:'start'})}});

$('all').onclick=()=>{$('districts').click()};

$('home').onclick=reset;
function districtCoverage(d){const rows=manifest?.shards?.[0]?.local||[];return groups.map(([name])=>{const handles=new Set();for(const row of rows){const h=row[1].toLowerCase(),m=metadata[h];if(!m||m.link_verified!==true||!m.evidence?.length||norm(m.district||'')!==norm(d))continue;if((m.categories||[]).some(x=>norm(x)===norm(name)))handles.add(h)}return [name,handles.size]})}
$('districts').onclick=()=>{if(busy)return;const list=$('list');list.replaceChildren();$('card').hidden=true;const panel=document.createElement('section');panel.className='district-panel';const h=document.createElement('h2');h.textContent='İlçeler';const readyCount=districts.filter(d=>districtCoverage(d).every(x=>x[1]>=10)).length;const note=document.createElement('p');note.textContent=readyCount+' ilçe keşfe hazır';const search=document.createElement('input');search.placeholder='İlçe ara…';search.type='search';search.setAttribute('aria-label','İlçe ara');const grid=document.createElement('div');grid.className='district-grid';panel.append(h,note,search,grid);list.append(panel);const render=()=>{grid.replaceChildren();for(const d of ['',...districts]){if(d&&!norm(d).includes(norm(search.value)))continue;const coverage=d?districtCoverage(d):[];const n=coverage.filter(x=>x[1]>=10).length;const ready=!d||n===groups.length;if(!ready)continue;const b=document.createElement('button');b.className='district-row';const title=document.createElement('strong');title.textContent=d||'Avrupa Yakası';const status=document.createElement('small');status.textContent=d?n+'/9':'Açık';const icon=document.createElement('span');icon.className='district-lock';icon.innerHTML=ready?'✓':'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';b.append(title,status,icon);b.onclick=()=>{if(!ready){const old=grid.querySelector('.district-detail');const same=old?.dataset.district===d;old?.remove();if(same)return;const detail=document.createElement('div');detail.className='district-detail';detail.dataset.district=d;for(const [name,count] of coverage){const row=document.createElement('div');const label=document.createElement('span');label.textContent=name;const value=document.createElement('small');value.textContent=Math.min(count,10)+'/10';row.append(label,value);detail.append(row)}b.after(detail);return}district=d;try{localStorage.setItem('discovery.district',d)}catch{}$('all').textContent=(d||'Avrupa Yakası')+' ▾';$('home').click();window.scrollTo(0,0)};grid.append(b)}};search.oninput=render;render();panel.scrollIntoView({block:'start'})};
$('settings').onclick=()=>{if(busy)return;const list=$('list');list.replaceChildren();const p=document.createElement('p');p.textContent='Bu cihazda '+seen.size+' kaynak keşfedildi. Favoriler ayrı saklanır.';const b=document.createElement('button');b.textContent='Keşif geçmişini sıfırla';b.onclick=async()=>{if(!confirm('Keşif geçmişi silinsin mi? Favoriler korunacak.'))return;try{await store('seen','readwrite',s=>s.clear());seen.clear();reset()}catch{$('status').textContent='Geçmiş sıfırlanamadı'}};list.append(p,b)};
