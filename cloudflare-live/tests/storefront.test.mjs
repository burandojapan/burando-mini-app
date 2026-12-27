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
