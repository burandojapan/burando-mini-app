import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {catalog,publicDetails} from '../catalog.mjs';
const ref='E484840-000/00',sku='BD-002181';
const photo='https://image.uniqlo.com/UQ/ST3/jp/imagesgoods/484840/';
const item=photo+'item/jpgoods_09_484840_3x4.jpg';
const detail=photo+'sub/jpgoods_484840_sub4_3x4.jpg';
const detail2=photo+'feature/jpgoods_484840_feature2.jpg';
const html='<img src="'+item+'"><img src="'+detail+'?width=320"><img src="'+detail+'?width=450"><img src="'+detail2+'">商品番号: 484840 <h3>素材</h3>94% 綿, 6% ポリウレタン <p>取扱い</p>洗濯機可, 乾燥機不可';
test('photos are deduplicated and limited to the correct supplier listing',()=>{
  const result=publicDetails(html+'<img src="'+detail.replaceAll('484840','999999')+'"><script>"'+detail.replace('sub4','sub99')+'"</script>',ref);
  assert.deepEqual(result.images,[detail+'?width=900',detail2+'?width=900']);
  assert.equal(result.facts.uz[0],'Tarkibi · 94% paxta, 6% elastan');
  assert.equal(result.facts.ru[0],'Состав · 94% хлопок, 6% эластан');
  assert.equal(publicDetails(html,'E999999-000/00'),null);
  assert.equal(publicDetails(html.replace('94%','96%'),ref).facts.uz.some(t=>t.includes('%')),false);
});
test('supplier cannot receive database headers or arbitrary URL input',async()=>{
  const url='https://burando-japan.pages.dev/api/uniqlo/';
  const calls=[];
  const send=async(href,options)=>{
    calls.push(href);
    if(calls.length===1){
      const u=new URL(href);
      assert.equal(u.searchParams.get('active'),'eq.true');
      assert.equal(u.searchParams.get('code'),'eq.'+sku);
      return Response.json([{uniqlo:{ref},images:[item]}]);
    }
    assert.equal(href,'https://www.uniqlo.com/jp/ja/products/'+ref+'?colorDisplayCode=09');
    assert.deepEqual(options.headers,{accept:'text/html'});
    return new Response(html,{headers:{'Content-Type':'text/html'}});
  };
  const key='sb_publishable_synthetic';
  assert.equal((await catalog(new Request(url+'other'),key,send)).status,404);
  assert.equal((await catalog(new Request(url+sku,{method:'POST'}),key,send)).status,405);
  const result=await catalog(new Request(url+sku+'?link=untrusted'),key,send);
  assert.equal((await result.json()).images.length,2);
  assert.equal(calls.length,2);
});
test('late photos preserve deliberate colour selection and do not affect another item',()=>{
  const src=fs.readFileSync(new URL('../../static/app.js',import.meta.url),'utf8');
  const p={uniqlo:{ref},images:[item,'navy']};
  let draws=0;
  const scope={detailProduct:p,detailImageIndex:1,renderProductPhotos:()=>draws++,renderSourceDetails:()=>{}};
  const add=vm.runInNewContext(src.slice(src.indexOf('function addSupplierImages('),src.indexOf('async function loadProductGallery('))+'\naddSupplierImages',scope);
  add(p,publicDetails(html,ref));
  assert.equal(p.images[scope.detailImageIndex],'navy');
  assert.equal(p.images.length,4);
  assert.equal(draws,1);
  scope.detailProduct={};scope.detailImageIndex=0;
  add(p,{ref,images:[detail+'?width=900','https://example.com/wrong.jpg']});
  assert.equal(draws,1);
  assert.equal(p.images.length,4);
  assert.equal(scope.detailImageIndex,0);
});
test('display whole UNIQLO dollars without dropping a fractional payment or changing shoe formatting',()=>{
  const s=fs.readFileSync(new URL('../../static/app.js',import.meta.url),'utf8');
  const money=vm.runInNewContext(s.slice(s.indexOf('const money ='),s.indexOf('const moneyUzs'))+'money');
  assert.equal(money(22,{uniqlo:{ref}}),'$22');
  assert.equal(money(11.5,{uniqlo:{ref}}),'$11.50');
  assert.equal(money(200,{}),'$200.00');
});
test('a missing source or unavailable photo cannot create empty thumbnails or mix SKUs',async()=>{
  const src=fs.readFileSync(new URL('../../static/app.js',import.meta.url),'utf8');
  const p={uniqlo:{ref},image:item,images:[item]};
  const scope={detailProduct:p,detailImageIndex:0,setTimeout,clearTimeout,
    Image:class{
      set src(url){this.naturalWidth=900;this.naturalHeight=1200;
        if(url===detail2+'?width=900'||url.endsWith('_feature1.jpg?width=900'))this.onload();else this.onerror();
      }
    },renderProductPhotos:()=>{},renderSourceDetails:()=>{}};
  const {get,load}=vm.runInNewContext(src.slice(src.indexOf('function addSupplierImages('),src.indexOf('async function loadProductGallery('))+'\n({get:officialPhoto,load:supplementGallery})',scope);
  assert.equal(get(p,'f2'),detail2+'?width=900');
  assert.equal(get({...p,image:item.replaceAll('484840','999999')},'f1'),'');
  assert.equal(get(p,'not_a_photo'),'');
  assert.equal(await load(p),true);
  assert.equal(p.images.length,3);
  assert.equal(p.images[0],item);
  assert.equal(p.images[2],detail2+'?width=900');
});
