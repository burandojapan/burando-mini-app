import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {normalizeProduct} from '../cloudflare-live/catalog.mjs';

const read=file=>fs.readFileSync(new URL('../static/'+file,import.meta.url),'utf8');
const html=read('index.html');
const brandTags=[...html.matchAll(/data-category="([^"]+)" data-catalog-brand="([^"]+)" aria-label="([^"]+)"[^>]*>\s*<span class="brand-badge"><img src="\/static\/(brands\/[^"]+)"/g)];
const rows=[
  ['On Running Cloudmonster 3','oncloud'],['Cloudvista 3','oncloud'],
  ['Onitsuka Tiger MEXICO 66 SD','Oyoq kiyim'],['Nike Air Max','shoes'],
  ['adidas Samba OG','shoes'],['UNIQLO Fleece Jacket','clothing'],
  ['UNIQLO HEATTECH Half Socks','accessories']
].map(([name,category],i)=>({code:'BD-'+i,name,category,price:100+i,sizes:['42'],active:true}));

function fixture(list){
  const node=()=>({value:'',children:[],classList:{toggle(){},remove(){},contains(){return false;}},
    append(item){this.children.push(item)},setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},
    click(){this.onclick()},focus(){}});
  const buttons=brandTags.map(([,category,catalogBrand,name])=>({...node(),dataset:{category,catalogBrand},'aria-label':name}));
  const nodes={},get=id=>nodes[id]??=node();
  const env={window:{},location:{search:''},navigator:{},URLSearchParams,URL,
    document:{referrer:'',body:node(),currentScript:{defer:true},readyState:'loading',addEventListener(){},
      querySelector:get,querySelectorAll:s=>s.startsWith('#brandChoices')?buttons:[]},
    localStorage:{getItem:()=>null,setItem(){}},Option:class {constructor(label,value){Object.assign(this,{label,value})}},
    items:list.map(p=>normalizeProduct(p)),buttons};
  const run=s=>vm.runInNewContext(s,env);
  run(read('model-names.js')+'\n'+read('app.js')+'\n'+read('shop.js'));
  const v7=read('v7.js');
  run('const V7={favorites:new Set()};\n'+v7.slice(v7.indexOf('const originalRender ='),v7.indexOf('const originalDetail =')));
  run('products=items;window.BurandoShop.prepare(products);initBrands();bind();');
  const render=()=>{run('renderProducts();syncBrandNav()');return [...get('#products').innerHTML.matchAll(/data-open-product="([^"]+)"/g)].map(m=>m[1]).filter((_,i)=>i%2===0)};
  const pick=slug=>{run('setCat('+JSON.stringify(slug)+')');return render()};
  return {get,buttons,run,render,pick};
}

test('local brand artwork is distinct and the active selection tracks the filter sheet',()=>{
  assert.equal(brandTags.length,5);
  assert.equal(new Set(brandTags.map(m=>m[4])).size,5);
  for(const [,,,,path] of brandTags){
    const svg=read(path);assert.match(svg,/<svg.*viewBox=/);assert.doesNotMatch(svg,/<script|href=|onload=/i);
  }
  const {buttons,pick,get,render,run}=fixture(rows);
  for(const [key,ids] of Object.entries({oncloud:[0,1],onitsuka:[2],nike:[3],adidas:[4],uniqlo:[5,6]})){
    assert.deepEqual(pick(key),ids.map(i=>'BD-'+i));
    assert.deepEqual(buttons.filter(b=>b['aria-pressed']==='true').map(b=>b.dataset.category),[key]);
  }
  get('#brandFilter').value='On';assert.deepEqual(render(),['BD-0','BD-1']);
  assert.equal(get('#sectionProductsTitle').textContent,'On Cloud');
  get('#search').value='Cloudvista';assert.deepEqual(render(),['BD-1']);get('#search').value='';
  run('catalogAction({target:{closest:()=>buttons.find(b=>b.dataset.category==="oncloud")}})');
  assert.equal(render().length,rows.length);
  assert.equal(get('#clearBrand').hidden,true);
  pick('uniqlo');assert.equal(pick('shoes').length,5);assert.deepEqual(pick('clothes'),['BD-5']);
  run('lang="ru"');assert.equal(pick('All').length,rows.length);assert.equal(get('#sectionProductsTitle').textContent,'Каталог');
});
test('empty brands disappear and changing brands preserves cart lines and prices',()=>{
  const {buttons,pick,run}=fixture(rows.slice(0,3));
  assert.deepEqual(buttons.filter(b=>!b.hidden).map(b=>b.dataset.category),['oncloud','onitsuka']);
  pick('oncloud');
  run('renderCart=()=>{};showToast=()=>{};closeProduct=()=>{};detailProduct=products[0];detailSize="42";addDetailToCart()');
  assert.deepEqual(pick('onitsuka'),['BD-2']);
  assert.equal(run('cartData()[0].id'),'BD-0');assert.equal(run('cartData()[0].price'),100);
  assert.equal(run('cartData()[0].size'),'42');assert.equal(run('cartData()[0].qty'),1);
});

test('UNIQLO filters, pages and search reach the entire catalog without losing other brands',()=>{
  const big=Array.from({length:1770},(_,i)=>({...rows[5],code:'BD-'+(500+i),
    uniqlo:{ref:'E'+(490000+i)+'-000/00',who:i%2?'women':'men',kind:i%2?'tees':'outer'}}));
  const {pick,get,run,render}=fixture([...big,...rows.slice(0,3)]);
  run('indexUniqlo(products)');
  assert.equal(pick('uniqlo').length,36);
  assert.equal(run('catalogResultCount'),1770);
  get('#catalogNext').onclick();
  assert.equal(render()[0],'BD-536');
  get('#uqWho').value='women';
  assert.equal(render()[0],'BD-501');
  assert.equal(run('catalogResultCount'),885);
  get('#search').value='491769';
  assert.deepEqual(render(),['BD-2269']);
  assert.equal(get('#catalogPager').hidden,true);
  get('#search').value='';
  assert.deepEqual(pick('oncloud'),['BD-0','BD-1']);
  assert.equal(get('#uqWho').value,'');
});
