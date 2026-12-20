import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {catalog, normalizeProduct} from '../catalog.mjs';
const origin='https://burando-japan.pages.dev', api='https://burando-mini-app.onrender.com';
const key='sb_publishable_synthetic';
const item={code:'BD-SYN',active:true,name:'Model',price:110,category:'Oyoq kiyim',images:['https://example.com/1.jpg'],sizes:['25','26'],colors:['White']};
test('catalog reads only active public production products',async()=>{
  const response=await catalog(new Request(origin+'/api/products?select=private'),key,async (address,init)=>{
    const url=new URL(address);
    assert.equal(url.origin,'https://rnzubppxzbpbubacpfno.supabase.co');
    assert.equal(url.pathname,'/rest/v1/products');
    assert.equal(url.searchParams.get('active'),'eq.true');
    assert.equal(url.searchParams.get('select').includes('private'),false);
    assert.equal(init.redirect,'manual');
    assert.equal(init.headers.apikey,key);
    assert.equal(init.method,'GET');
    return Response.json([{...item,private:'hidden'},{...item,active:false}]);
  });
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),[normalizeProduct(item)]);
});
test('no writes, receipt or admin data on Pages, no secrets, no redirects',async()=>{
  const fake = async()=>Response.redirect('https://example.org/',302);
  for (const [path,method,value,status] of [['/api/products','POST',key,405],['/api/admin/orders','GET',key,404],
    ['/api/orders/BR-X/receipt','GET',key,404],['/api/products','GET','sb_secret_dummy',503],['/api/products','GET',key,503]]) {
    const response=await catalog(new Request(origin+path,{method}),value,fake);
    assert.equal(response.status,status);
    assert.equal(response.headers.get('location'),null);
  }
});
test('sale and UZS values use the live cart contract',()=>{
  const sale={...item,sale_price:99,price_uzs:1100000,sale_price_uzs:990000};
  const data=normalizeProduct(sale);
  assert.equal(data.price,99); assert.equal(data.price_uzs,990000);
  assert.equal(data.category,'shoes');assert.equal(data.discount_percent,10);
  assert.equal(normalizeProduct({...sale,sale_end:'2020-01-01T00:00:00Z'}).price,110);
  assert.throws(()=>normalizeProduct({...sale,sale_price:111}));
});
const script=fs.readFileSync(new URL('../live-store.js',import.meta.url),'utf8');
function setup(fetch,hash='') {
  const storage=new Map();
  const context={URL,URLSearchParams,AbortSignal,setTimeout,clearTimeout,
    location:{origin,pathname:'/',search:'?product=BD-SYN',hash},history:{replaceState:(_,__,path)=>storage.set('history',path)},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},window:{fetch}};
  vm.runInNewContext(script,context);
  return {fetch:context.window.fetch,storage};
}
test('opening the catalog needs no Render request',async()=>{
  const calls=[];
  const {fetch}=setup(async (path)=>{calls.push(path);return Response.json([item]);});
  assert.equal((await (await fetch('/api/products')).json())[0].code,item.code);
  assert.deepEqual(calls,['/api/products']);
});
test('customer API uses direct, cookie-free production requests and no write replay',async()=>{
  const calls=[];
  const {fetch}=setup(async (url,options)=>{
    calls.push([url,options]);
    if(url===api+'/healthz')return Response.json({ok:true,environment:'production'});
    if(url===api+'/api/order')throw Error('offline');
    return Response.json({});
  });
  await Promise.all([fetch('/api/settings'),fetch('/api/banners')]);
  await fetch('/api/orders/BR-1/receipt?phase=deposit',{headers:{'X-Order-Token':'synthetic'},credentials:'include'});
  const [url,opts]=calls.at(-1);
  assert.equal(url,api+'/api/orders/BR-1/receipt?phase=deposit');
  assert.equal(opts.headers['X-Order-Token'],'synthetic');assert.equal(opts.credentials,'omit');
  await fetch('/api/checkout/quote',{method:'POST',body:'synthetic'});
  await assert.rejects(fetch('/api/order',{method:'POST',body:'synthetic'}));
  await assert.rejects(fetch('/api/admin/orders'));
  assert.equal(calls.filter(([url])=>url.endsWith('/api/order')).length,1);
  assert.equal(calls.filter(([url])=>url.endsWith('/healthz')).length,1);
  assert.equal(calls.length,6);
});
test('keep launch hash and transfer only cart variants, never prices or identity',()=>{
  const line={id:'BD-1',qty:2,size:'26',color:'blue',price:12,name:'not transferred'};
  const {storage}=setup(()=>{},'#tgWebAppData=synthetic&burando_cart_handoff='+encodeURIComponent(JSON.stringify({x:line})));
  assert.equal(storage.get('history'),'/?product=BD-SYN#tgWebAppData=synthetic');
  assert.deepEqual(JSON.parse(storage.get('burando_cart_v5')),{'BD-1__26__blue':{id:'BD-1',qty:2,size:'26',color:'blue'}});
});
test('brand and legacy clothing categories remain discoverable without changing rows',()=>{
  const src=fs.readFileSync(new URL('../../static/app.js',import.meta.url),'utf8');
  const matches=vm.runInNewContext(src.slice(src.indexOf('function matchesCatalogCategory'),src.indexOf('function renderProducts()'))+'\nmatchesCatalogCategory');
  const product={category:'clothing',brand:'UNIQLO'};
  assert.equal(matches(product,'uniqlo'),true);
  assert.equal(matches(product,'clothes'),true);
  assert.equal(matches(product,'shoes'),false);
  assert.equal(matches({brand:'Uniqlo',category:'accessories'},'uniqlo'),true);
  assert.equal(matches({category:'oncloud'},'shoes'),true);
  assert.equal(matches({category:'oncloud'},'oncloud'),true);
});
test('old static entry moves new visitors, keeps guests with private order links in place',()=>{
  const source=fs.readFileSync(new URL('../../entry/pages-handoff.js',import.meta.url),'utf8');
  const launch=(hash,items={})=>{
    let result;
    vm.runInNewContext(source+'\nhandoffToPages();',{URL,URLSearchParams,
      location:{origin:'https://burando-live-entry.onrender.com',hash,search:'?product=BD-1&other=ignored',replace:v=>result=v},
      localStorage:{getItem:k=>items[k]},sessionStorage:{getItem:k=>items[k]}});
    return result;
  };
  assert.equal(launch(''),origin+'/?product=BD-1');
  assert.equal(launch('#order=BR-1&token=private'),undefined);
  assert.equal(launch('',{burando_order_access:'private'}),undefined);
  assert.equal(launch('',{burando_pending_checkout:'private'}),undefined);
  assert.equal(launch('',{burando_cart_v5:'{"cart":2}'}),undefined);
  const tg=launch('#tgWebAppData=launch%26data',{burando_cart_v5:JSON.stringify({x:{id:'BD-1',qty:2,price:45,user:'private'}})});
  assert.match(tg,/#tgWebAppData=launch%26data&burando_cart_handoff=/);
  assert.doesNotMatch(tg,/price|private/);
});

test('rate preview uses CBU nominal, expires and rejects stale or future dates',async()=>{
  const {ratePreview}=await import('../catalog.mjs');
  const now=Date.parse('2026-12-20T12:00:00Z');
  const feed=date=>async url=>{
    assert.equal(url,'https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/');
    return Response.json([{Ccy:'USD',Date:date,Rate:'24691.10',Nominal:'2'}]);
  };
  assert.equal((await ratePreview(feed('12.12.2026'),now)).status,503);
  assert.equal((await ratePreview(feed('21.12.2026'),now)).status,503);
  assert.deepEqual(await (await ratePreview(feed('18.12.2026'),now)).json(),{rate:'12345.55',date:'2026-12-18',source:'CBU'});
  assert.equal((await ratePreview(feed('18.12.2026'),now+10*86400000)).status,503);
});

test('review submission goes once to the customer API, admin endpoints never do',async()=>{
  const calls=[];
  const {fetch}=setup(async (url,init)=>{
    calls.push([url,init.method]);
    return Response.json({ok:true,environment:'production'});
  });
  await fetch('/api/reviews');
  await fetch('/api/orders/BR-123/review',{method:'POST',body:'synthetic'});
  await fetch('/api/shop/event',{method:'POST',body:'synthetic'});
  await assert.rejects(fetch('/api/admin/feedback'));
  assert.deepEqual(calls.slice(1),[[api+'/api/reviews','GET'],[api+'/api/orders/BR-123/review','POST'],[api+'/api/shop/event','POST']]);
});

test('storefront reads public merchandising only',async()=>{
  const calls=[];
  const {fetch}=setup(async (url,init)=>{
    calls.push([url,init.method]);
    return Response.json({ok:true,environment:'production'});
  });
  await fetch('/api/boutique');
  await assert.rejects(fetch('/api/boutique',{method:'POST'}));
  await assert.rejects(fetch('/api/admin/boutique'));
  assert.deepEqual(calls.slice(1),[[api+'/api/boutique','GET']]);
});

test('cursor pages include older shoes and reject a repeated database page',async()=>{
  const request=new Request(origin+'/api/products');
  const page=Array.from({length:800},(_,i)=>({...item,id:1610-i,code:'BD-'+(1610-i)}));
  let calls=0;
  const r=await catalog(request,key,async address=>{
    const q=new URL(address).searchParams;
    const top=1610-calls*800;
    assert.equal(q.get('id'),calls?'lt.'+(top+1):null);
    calls++;
    return Response.json(page.slice(0,Math.min(800,top)).map((p,i)=>({...p,id:top-i,code:'BD-'+(top-i)})),{status:206});
  });
  const rows=await r.json();
  assert.equal(calls,3);
  assert.equal(new Set(rows.map(p=>p.id)).size,1610);
  assert.equal(rows.at(-1).id,'BD-1');
  assert.equal((await catalog(request,key,async()=>Response.json(page))).status,503);
});
