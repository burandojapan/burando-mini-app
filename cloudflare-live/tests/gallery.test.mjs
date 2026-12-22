import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,normalizeProduct} from '../catalog.mjs';
const catalogUrl='https://burando-japan.pages.dev';
const key='sb_publishable_synthetic';
test('active gallery is narrow, separate and read-only',async()=>{
 const request=new Request(catalogUrl+'/api/gallery/BD-000455?select=private');
 const res=await catalog(request,key,async(address,opts)=>{
  const u=new URL(address);
  assert.equal(u.pathname,'/rest/v1/product_gallery');
  assert.equal(u.searchParams.get('code'),'eq.BD-000455');
  assert.equal(u.searchParams.get('select'),'photos,choices');
  assert.equal(opts.method,'GET');
  return Response.json([{photos:['https://assets.adidas.com/images/example.jpg'],choices:[],private:'never'}]);
 });
 assert.deepEqual(await res.json(),{photos:['https://assets.adidas.com/images/example.jpg'],choices:[]});
 assert.equal((await catalog(new Request(catalogUrl+'/api/gallery/BD-00455abc'),key)).status,404);
});
test('a verified markdown without an earlier price never invents savings',()=>{
 const sample={id:4,active:true,price:51,supplier:{deal:true,until:'2026-12-24T17:00:00Z'}};
 assert.equal(normalizeProduct(sample,Date.parse('2026-12-22')).is_sale,true);
 assert.equal(normalizeProduct(sample,Date.parse('2026-12-22')).discount_percent,0);
 assert.equal(normalizeProduct(sample,Date.parse('2026-12-25')).is_sale,false);
 const deal=normalizeProduct({...sample,price:70,sale_price:50},Date.parse('2026-12-22'));
 assert.equal(deal.price,50);assert.equal(deal.original_price,70);
});

test('gallery refuses redirects without forwarding headers or the redirect location', async()=>{
 const res=await catalog(new Request(catalogUrl+'/api/gallery/BD-000454'),key,async()=>Response.redirect('https://example.org',302));
 assert.equal(res.status,503);
 assert.equal(res.headers.get('location'),null);
});
