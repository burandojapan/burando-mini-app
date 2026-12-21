import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {catalog} from '../cloudflare-live/catalog.mjs';
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const env={window:{},atob,DOMException,setTimeout};
vm.runInNewContext(read('static/visual-match.js'),env);
const v=env.window.VisualMatch;

function grid(rgb,flip=false,margin=0) {
  const data=Buffer.alloc(1201,255);
  data[0]=152;
  for(let y=6+margin;y<15-margin;y++)for(let x=2+margin;x<18-margin;x++){
    if(x<11&&y<10)continue;
    const offset=1+3*(20*y+(flip?19-x:x));
    data.set(y===14?[30,30,30]:rgb,offset);
  }
  return data.toString('base64');
}
test('foreground, mirror and color comparison keep the matching shoe ahead of lookalikes',()=>{
  const q=v.unpack(grid([18,33,55]));
  const d=(c,mirror)=>v.distance(q,v.unpack(grid(c,mirror)));
  assert.equal(d([18,33,55],false),0);
  assert.ok(d([20,35,60],true)<d([216,45,37],false));
  assert.equal(v.unpack('broken'),undefined);
  assert.equal(v.unpack(Buffer.from([120,...Array(1200).fill(245)]).toString('base64')).uniform,true);
});
test('a match beyond item 120 is searchable; hidden cards, missing photos and duplicates are skipped',async()=>{
  const products=Array.from({length:213},(_,i)=>({id:'BD-'+i,category:i===211?'oncloud':'clothing'}));
  const candidate=grid([98,39,37]),other=grid([36,33,20]);
  const grids=new Map([['BD-0',candidate],['BD-3',other],['BD-211',candidate],['BD-212',candidate]]);
  products[0].active=false;
  const c=new AbortController(),query=v.unpack(candidate);
  const result=await v.rank(query,products,grids,'',c.signal);
  assert.equal(result.checked,3);assert.equal(result.ids[0],'BD-211');assert.ok(!result.ids.includes('BD-212'));
  const shoes=await v.rank(query,products,grids,'shoes',c.signal);
  assert.equal(shoes.total,1);assert.equal(shoes.ids[0],'BD-211');
  c.abort();
  await assert.rejects(v.rank(query,products,grids,'',c.signal),{name:'AbortError'});
});
test('Pages fetches only public fields and paginates photo grids with no customer payload',async()=>{
  const url='https://burando-japan.pages.dev/api/photo-index';
  const key='sb_publishable_synthetic';
  const one=grid([18,33,55]);let n=0;
  const response=await catalog(new Request(url+'?select=*'),key,async(address,options)=>{
    const u=new URL(address);
    assert.equal(options.method,'GET');assert.equal(options.body,undefined);
    assert.equal(options.redirect,'manual');
    assert.equal(u.pathname,'/rest/v1/burando_photo_index');
    assert.equal(u.searchParams.get('select'),'sku,grid');
    if(n++) {
      assert.equal(u.searchParams.get('sku'),'gt.BD-1499');
      return Response.json([{sku:'BD-1500',grid:one,private:true}]);
    }
    return Response.json(Array.from({length:500},(_,i)=>({sku:'BD-'+(i+1000),grid:one})));
  });
  assert.equal(response.status,200);const rows=await response.json();
  assert.equal(rows.length,501);
  assert.deepEqual(rows.at(-1),{sku:'BD-1500',grid:one});
  assert.equal((await catalog(new Request(url,{method:'POST'}),key)).status,405);
});
test('gallery and rear camera are distinct and the Mini App never posts photo bytes',async()=>{
  const ui=read('static/image-search.js'),html=read('static/index.html');
  assert.match(html,/id="imageSearchCamera"[^>]+capture="environment"/);
  assert.match(html,/id="imageSearchFile"[^>]+aria-labelledby="imageGalleryLabel"/);
  assert.match(html,/id="imageSearchPreview"/);
  assert.doesNotMatch(ui,/new FormData|api\/search\/image|\.toDataURL|localStorage/);
  const calls=[];
  const ctx={window:{fetch:async (...args)=>{calls.push(args);return Response.json([])}},URL,URLSearchParams,
    location:{origin:'https://burando-japan.pages.dev',hash:''},AbortSignal,setTimeout,clearTimeout};
  vm.runInNewContext(read('cloudflare-live/live-store.js'),ctx);
  await ctx.window.fetch('/api/photo-index');
  assert.equal(calls.length,1);
  assert.equal(calls[0][0],'/api/photo-index');
  assert.equal(calls[0][1].body,undefined);
});
