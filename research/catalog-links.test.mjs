import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = file => readFileSync(new URL('../'+file, import.meta.url),'utf8');
const script = read('index.html').split('<script>')[1].split('</script>')[0];
const catalog = JSON.parse(read('profiles.json'));

async function launch(rows) {
  const elements = {};
  const storage = new Map([['communitySaved', JSON.stringify([['A & B', 'test_user']])]]);
  const document = {
    getElementById: id => elements[id] ??= {},
    createElement: () => ({})
  };
  await vm.runInNewContext(script, {
    document, localStorage: {getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v)},
    fetch:async()=>({ok:!!rows,json:async()=>rows})
  });
  return {elements,storage};
}

test('every catalog card keeps its profile and offers matching search', async()=>{
  const {elements:e}=await launch(catalog);
  const remaining=new Map(catalog.map(([name,h])=>[h,name]));
  for (const row of catalog) {
    e.next.onclick();
    const h=e.area.textContent.slice(1);
    assert.equal(remaining.get(h),e.topic.textContent);
    assert.equal(e.ig.href,'https://www.instagram.com/'+h+'/');
    assert.equal(new URL(e.web.href).searchParams.get('q'),remaining.get(h)+' @'+h+' Instagram');
    assert.ok(!e.web.hidden);
    remaining.delete(h);
  }
  e.skip.onclick();
  assert.equal(e.card.hidden,true);
  assert.equal(remaining.size,0);
});

test('fallback catalog and previous favorites work without catalog fetch',async()=>{
  const {elements:e,storage}=await launch(null);
  e.next.onclick();
  assert.ok(e.web.href);
  e.save.onclick();
  e.save.onclick();
  const links=[];
  e.list={replaceChildren(){},append:(...items)=>links.push(...items)};
  e.show.onclick();
  assert.equal(links.length,4);
  assert.equal(new URL(links[1].href).searchParams.get('q'),'A & B @test_user Instagram');
  assert.equal(links[2].href,e.ig.href);
  assert.equal(links[3].href,e.web.href);
  assert.equal(JSON.parse(storage.get('communitySaved')).length,2);
});
