const $=id=>document.getElementById(id);
const base=new URL('../catalog/',location.href);
let manifest,remaining=[],pool=[],busy=false,current;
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
 finally{busy=false;$('next').disabled=false;$('search').disabled=false}
}
async function init(){
 try{await migrate().catch(()=>{});seen=new Set(await store('seen','readonly',s=>s.getAllKeys()).catch(()=>[]));manifest={total:0,shards:[]};const rows=await json(new URL('../profiles.json',location.href));manifest.total=rows.length;manifest.shards=[{local:rows}];remaining=[...manifest.shards];$('status').textContent=manifest.total+' katalog kaydı';$('next').disabled=false}
 catch(e){$('status').textContent='Katalog henüz hazır değil.'}
}
$('next').onclick=next; $('skip').onclick=next;
init();


$('save').onclick=async()=>{if(!current)return;try{await store('saved','readwrite',s=>s.put(current,current[1].toLowerCase()));$('status').textContent='Kaydedildi'}catch{$('status').textContent='Kayıt başarısız'}};
$('saved').onclick=async()=>{const list=$('list');list.replaceChildren();try{for(const [name,h] of await store('saved','readonly',s=>s.getAll())){const a=document.createElement('a');a.textContent=name;a.href='https://www.instagram.com/'+encodeURIComponent(h)+'/';a.target='_blank';a.rel='noopener noreferrer';list.append(a)}}catch{list.textContent='Kayıtlar okunamadı'}};

const groups=[['Güzellik','✧','güzellik tırnak nail manikür pedikür beauty kuaför'],['Spor','◇','spor fitness pilates yoga gym tenis'],['Sanat','◉','sanat art resim müze atölye'],['Müzik','♫','müzik music konser'],['Dans','♧','dans dance bale ballet'],['Kahve','☕','kahve coffee cafe kafe espresso barista roastery roaster kahveci coffeeshop kavurma'],['Eğitim','▱','eğitim kurs akademi okul'],['Moda','♢','moda fashion butik'],['Etkinlik','▦','etkinlik festival event']];
const selected=new Set();
let district='';
const districts=["Adalar","Arnavutköy","Ataşehir","Avcılar","Bağcılar","Bahçelievler","Bakırköy","Başakşehir","Bayrampaşa","Beşiktaş","Beykoz","Beylikdüzü","Beyoğlu","Büyükçekmece","Çatalca","Çekmeköy","Esenler","Esenyurt","Eyüpsultan","Fatih","Gaziosmanpaşa","Güngören","Kadıköy","Kağıthane","Kartal","Küçükçekmece","Maltepe","Pendik","Sancaktepe","Sarıyer","Silivri","Sultanbeyli","Sultangazi","Şile","Şişli","Tuzla","Ümraniye","Üsküdar","Zeytinburnu"];
const norm=x=>x.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i');
function near(a,b){if(a===b)return true;if(a.length<4||Math.abs(a.length-b.length)>1)return false;let i=0,j=0,e=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++e>1)return false;if(a.length>=b.length)i++;if(b.length>=a.length)j++}return e+(a.length-i)+(b.length-j)<=1}
function matches(row){const s=norm(row.join(' '));const q=norm($('search').value.trim());return (!district||s.includes(norm(district)))&&(!q||q.split(/\s+/).every(w=>(s.includes(w)||s.split(/[^a-z0-9]+/).some(t=>near(w,t)))))&&(!selected.size||groups.some(([name,icon,words])=>selected.has(name)&&norm(words).split(' ').some(w=>s.includes(w))))}
function reset(){if(!manifest||busy)return;current=null;remaining=[...manifest.shards];pool=[];$('card').hidden=true;$('list').replaceChildren();$('status').textContent='Keşfetmeye hazır';}
for(const [name,icon] of groups){const b=document.createElement('button');const i=document.createElement('span');i.textContent=icon;b.append(i,document.createTextNode(name));b.setAttribute('aria-pressed','false');b.onclick=()=>{if(busy)return;selected.has(name)?selected.delete(name):selected.add(name);b.setAttribute('aria-pressed',String(selected.has(name)));reset()};$('categories').append(b)}
$('search').oninput=reset;
$('all').onclick=()=>{if(busy)return;selected.clear();district='';$('all').textContent='Tüm İstanbul';$('search').value='';for(const b of $('categories').children)b.setAttribute('aria-pressed','false');reset()};
$('fresh').onclick=()=>{reset();next()};
$('home').onclick=reset;
$('districts').onclick=()=>{if(busy)return;const list=$('list');list.replaceChildren();const note=document.createElement('p');note.textContent='İlçe filtresi şu anda yalnızca kaynak adındaki açık ilçe bilgisine dayanır.';list.append(note);for(const d of ['',...districts]){const b=document.createElement('button');b.textContent=d||'Tüm İstanbul';b.onclick=()=>{district=d;$('all').textContent=d||'Tüm İstanbul';reset()};list.append(b)}};
$('settings').onclick=()=>{if(busy)return;const list=$('list');list.replaceChildren();const p=document.createElement('p');p.textContent='Bu cihazda '+seen.size+' kaynak keşfedildi. Favoriler ayrı saklanır.';const b=document.createElement('button');b.textContent='Keşif geçmişini sıfırla';b.onclick=async()=>{if(!confirm('Keşif geçmişi silinsin mi? Favoriler korunacak.'))return;try{await store('seen','readwrite',s=>s.clear());seen.clear();reset()}catch{$('status').textContent='Geçmiş sıfırlanamadı'}};list.append(p,b)};
