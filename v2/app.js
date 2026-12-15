const $=id=>document.getElementById(id);
const base=new URL('../catalog/',location.href);
let manifest,remaining=[],pool=[],busy=false;
async function json(url){const r=await fetch(url);if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
async function shard(s){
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
 if(busy)return;busy=true;$('next').disabled=true;
 try{
 if(!pool.length&&remaining.length){const s=take(remaining);try{pool=await shard(s)}catch(e){remaining.push(s);throw e}}
 if(!pool.length){$('status').textContent='Bu oturumdaki katalog tamamlandı.';return}
 const [name,handle]=take(pool);
 $('name').textContent=name;$('handle').textContent='@'+handle;
 $('profile').href='https://www.instagram.com/'+encodeURIComponent(handle)+'/';
 $('card').hidden=false;
 }catch(e){$('status').textContent='Katalog parçası yüklenemedi. Tekrar deneyin.'}
 finally{busy=false;$('next').disabled=false}
}
async function init(){
 try{manifest=await json(new URL('manifest.json',base));remaining=[...manifest.shards];$('status').textContent=manifest.total+' katalog kaydı';$('next').disabled=false}
 catch(e){$('status').textContent='Katalog henüz hazır değil.'}
}
$('next').onclick=next;
init();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
