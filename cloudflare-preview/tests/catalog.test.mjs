import test from 'node:test';
import assert from 'node:assert/strict';
import {handleApi,normalizeProduct,STAGING_URL} from '../lib/catalog.mjs';
import fs from 'node:fs';
const row={id:1,code:'TEST-001',name:'Test shoes',price:100,price_uzs:1250000,sale_price:75,sale_price_uzs:900000,sale_start:'2026-01-01T00:00:00Z',sale_end:'2027-01-01T00:00:00Z',active:true,category:'Oyoq kiyim',sizes:['25'],colors:['Black'],images:['https://example.com/test.jpg','https://burando-mini-app.onrender.com/image.jpg']};
const req=(path,method='GET')=>new Request('https://preview.example'+path,{method});
const env={STAGING_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test'};
test('sale + currency + category + image policy',()=>{const p=normalizeProduct(row,Date.parse('2026-12-19T00:00:00Z'));assert.equal(p.id,'TEST-001');assert.equal(p.price,75);assert.equal(p.discount_percent,25);assert.equal(p.price_uzs,900000);assert.equal(p.category,'shoes');assert.deepEqual(p.images,['https://example.com/test.jpg']);assert.equal(normalizeProduct(row,Date.parse('2027-01-01T00:00:00Z')).price,100);});
test('product lookup fixed to staging, active only, no credentials echoed',async()=>{
  const resp=await handleApi(req('/api/products'),env,async(input,options)=>{
    const url=new URL(input);
    assert.equal(url.origin,STAGING_URL);
    assert.equal(url.pathname,'/rest/v1/products');
    assert.equal(url.searchParams.get('active'),'eq.true');
    assert.equal(options.method,'GET');
    assert.equal(options.headers.apikey,'sb_publishable_test');
    assert.equal(options.redirect,'manual');
    assert.equal(options.signal.aborted,false);
    return Response.json([row,{...row,id:2,active:false}]);
  });
  assert.equal(resp.status,200);
  const list=await resp.json();
  assert.equal(list.length,1);
  assert.equal(list[0].id,'TEST-001');
  assert.equal(list[0].apikey,undefined);
});
test('redirect responses are never followed or sent to the browser',async()=>{
  let visits=0;
  const response=await handleApi(req('/api/products'),env,async()=>{
    visits++;
    return Response.redirect('https://example.org/redirection',302);
  });
  assert.equal(response.status,503);
  assert.equal(response.headers.get('location'), null);
  assert.equal(visits,1);
});
test('all writes and private endpoints are blocked before fetching',async()=>{const never=()=>{throw Error('network called')};for(const [path,method,status] of [['/api/order','POST',405],['/api/admin/products','GET',404],['/api/telegram/orders','POST',405],['/api/orders/BR-test','GET',404],['/api/search/image','POST',405]]) assert.equal((await handleApi(req(path,method),env,never)).status,status);});
test('missing and secret keys fail closed',async()=>{for(const key of [undefined,'sb_secret_no','eyJlegacy']) assert.equal((await handleApi(req('/api/products'),{STAGING_SUPABASE_PUBLISHABLE_KEY:key},()=>assert.fail())).status,503);});
test('upstream errors do not leak details',async()=>{const r=await handleApi(req('/api/products'),env,async()=>{throw Error('private detail')});assert.equal(r.status,503);assert.ok(!(await r.text()).includes('private detail'));});
test('build ships storefront only and has no render entry redirect',()=>{const root=new URL('../dist/',import.meta.url);const html=fs.readFileSync(new URL('index.html',root),'utf8');assert.match(html,/renderlessTestNotice/);assert.doesNotMatch(html,/entry-link\.js|onrender\.com/);assert.ok(!fs.existsSync(new URL('static/admin.html',root)));assert.ok(!fs.existsSync(new URL('static/entry-link.js',root)));assert.match(fs.readFileSync(new URL('_headers',root),'utf8'),/noindex/);});
test('only intended TEST scripts ship and local assets resolve',()=>{
  const root=new URL('../dist/',import.meta.url);
  const html=fs.readFileSync(new URL('index.html',root),'utf8');
  assert.doesNotMatch(html,/telegram-link\.|split-payments\.|sb_publishable_|sb_secret_/);
  assert.match(html,/<script defer src="\/static\/app\.js/);
  for(const match of html.matchAll(/(?:href|src)="\/(static\/[^"?]+)/g)) {
    assert.ok(fs.existsSync(new URL(match[1],root)),match[1]);
  }
});
