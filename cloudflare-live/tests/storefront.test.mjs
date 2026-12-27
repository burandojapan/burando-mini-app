import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog,normalizeProduct} from '../catalog.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
const read=name=>fs.readFileSync(new URL('../../static/'+name+'.js',import.meta.url),'utf8');
test('Catalog queries in Uzbek, Russian, SKU and JP notation',()=>{
 const source=read('app'),ctx={};
 vm.runInNewContext(source.slice(source.indexOf('function catalogText'),source.indexOf('const uqAudience')),ctx);
 const p=normalizeProduct({code:'BD-000319',name:'GU Dry Wide T-Shirt',category:'clothing',colors:['BLACK'],sizes:['M'],active:true});
 const matches=q=>ctx.matchesSearch(p,ctx.catalogText(q).split(' '));
 for(const q of ['GU futbolka','GU футболка','qora M','BD000319','BD-000319','черная футболка'])assert(matches(q),q);
 for(const q of ['on','GU XL','BD-000320'])assert(!matches(q),q);
});
test('Photo search skips disabled and missing images and ranks identical signatures first',async()=>{
 const ctx={window:{},atob,setTimeout};vm.runInNewContext(read('visual-match'),ctx);
 const v=ctx.window.VisualMatch,raw=Buffer.alloc(1201,255);raw[0]=127;
 for(let i=5;i<15;i++)for(let j=5;j<15;j++)raw.fill(10,1+3*(20*i+j),4+3*(20*i+j));
 const grid=raw.toString('base64'),q=v.unpack(grid);
 const r=await v.rank(q,[{id:'missing'},{id:'match',category:'oncloud'},{id:'off',active:false}],new Map([['match',grid],['off',grid]]),'',new AbortController().signal);
 assert.equal(r.ids[0],'match');assert.equal(r.checked,1);assert.equal(r.total,2);
});
test('Pages rejects unknown API routes',async()=>{
 const res=await catalog(new Request('https://example.com/api/unknown'),'test');
 assert.equal(res.status,404);
});

test('Screen framing removes phone status, controls and margins',()=>{
 const ctx={window:{},atob,setTimeout};vm.runInNewContext(read('visual-match'),ctx);
 const v=ctx.window.VisualMatch,w=200,h=420,data=new Uint8Array(w*h*4).fill(255);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   if(y<36||y>=356||x>=25&&x<175&&y>=100&&y<300)data[4*(y*w+x)]=80;
 }
 const box=v.photoBox(data,w,h);
 assert(Math.abs(box[0]-25)<=2&&Math.abs(box[1]-100)<=2&&box[2]>=150&&box[3]>=200);
 assert.equal(v.photoBox(data,w,220),null);
});
test('A gallery image beats unrelated covers and preserves color preview',async()=>{
 const ctx={window:{},atob,setTimeout};vm.runInNewContext(read('visual-match'),ctx);
 const v=ctx.window.VisualMatch,buf=Buffer.alloc(1201,240);buf[0]=109;
 for(let i=0;i<300;i++)buf[1+i]=30;
 const a=buf.toString('base64'),q=v.unpack(a);
 buf.fill(60,1,1000);const b=buf.toString('base64');
 const views=new Map([['B',['01'+Buffer.from(v.signature(q)).toString('base64')]]]);
 const items=[{id:'A',category:'shoes'},{id:'B',category:'clothing',images:['black','navy'],color_images:{NAVY:'navy'}}];
 const grids=new Map([['A',b],['B',b]]);
 const rank=group=>v.rank(q,items,grids,group,new AbortController().signal,()=>{},views);
 const r=await rank('');
 assert.equal(r.ids[0],'B');assert.equal(r.previews.get('B'),'navy');
 assert.equal((await rank('shoes')).ids.join(),'A');
 assert.equal((await rank('clothes')).ids.join(),'B');
});
test('Gallery API returns only valid compact samples',async()=>{
 const response=await catalog(new Request('https://example.com/api/photo-views'),'sb_publishable_test',async()=>Response.json([{sku:'B',samples:['invalid','a'.repeat(238)],private:'hidden'}]));
 assert.deepEqual(await response.json(),[{sku:'B',samples:['a'.repeat(238)]}]);
});
