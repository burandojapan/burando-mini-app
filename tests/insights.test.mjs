// Direct tests of the admin report without any network, credentials or customer data.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

class Element {
  constructor(tag){this.tag=tag;this.children=[];this.options=[];this.value='';}
  setAttribute(k,v){this[k]=v;}
  add(option){this.options.push(option);if(this.options.length===1)this.value=option.value;}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;this.options=[];this.value='';this.label='';}
  set textContent(v){this.replaceChildren();this.label=String(v);}
  get textContent(){return [this.label,...this.children.map(x=>x.textContent)].join(' ');}
  all(){return [this,...this.children.flatMap(c=>c.all())];}
}

function setup(api) {
  const root=new Element('section'),events={};
  const state={
    URL,adminKey:'fixture',products:[],orders:[],api,
    Option:class{constructor(text,value){Object.assign(this,{text,value});}},
    document:{querySelector:s=>s==='#overviewTab'?root:null,
      createElement:tag=>new Element(tag),addEventListener:(key,fn)=>{events[key]=fn;}}
  };
  vm.runInNewContext(fs.readFileSync(new URL('../static/admin-insights.js',import.meta.url),'utf8'),state);
  return {state,root,events,show:events['burando:overview']};
}
const report={counts:[{kind:'visit',source:'instagram',n:9},{kind:'basket',source:'instagram',n:2}],
  from_day:'2026-12-18',paid_usd:125.50,orders:2,deposits:1,paid:1,popular:[{sku:'BD-123',views:3,baskets:2}]};

test('report is readable, links open the selected model, sign out removes data',async()=>{
  const {root,state,events,show}=setup(async url=>url.includes('shop-report')?report:[{id:'1',sku:'BD-123',stars:4,state:'pending',body:'Sifatli'}]);
  await show();
  assert.match(root.textContent,/Instagram · 9 kirish/);
  assert.match(root.textContent,/\$125\.50/);
  assert.match(root.textContent,/Sifatli/);
  // Products may arrive after the order list and counts.
  state.products.push({name:'Model',code:'BD-123'},{name:'Unavailable',code:'BD-134',active:false});
  const details=root.all().find(el=>el.tag==='details');
  details.open=true;details.ontoggle();
  const [,models,source,url]=details.children;
  assert.equal(models.options.length,1);
  assert.equal(url.value,'https://burando-japan.pages.dev/?product=BD-123&utm_source=instagram');
  source.value='telegram';source.onchange();
  assert.equal(new URL(url.value).searchParams.get('utm_source'),'telegram');
  events['burando:logout']();
  assert.doesNotMatch(root.textContent,/Sifatli|125\.50/);
});

test('an old session cannot restore the report after logout',async()=>{
  const {state,root,events,show}=setup(async url=>url.includes('shop-report')?report:[]);
  const pending=show();
  state.adminKey='';events['burando:logout']();
  await pending;
  assert.doesNotMatch(root.textContent,/125\.50/);
});

test('display-only translations keep future admin edits, search has alias and both languages',()=>{
  const state={window:{}, URLSearchParams,location:{search:''},navigator:{},document:{referrer:''},tg:null,lang:'uz'};
  for (const path of ['model-names.js','shop.js'])
    vm.runInNewContext(fs.readFileSync(new URL('../static/'+path,import.meta.url),'utf8'),state);
  const shop=state.window.BurandoShop;
  const product={id:'BD-000319', title_uz:'UNIQLO Fleece Button-Up Pullover',colors_uz:['DARK GREEN'], images:['https://example.com/01.jpg','https://example.com/01_chip.jpg']};
  shop.prepare([product]);
  assert.equal(product.images.length,1);
  assert.match(shop.title(product),/pulover/);
  assert.match(product.searchExtras,/Флисовый/);
  assert.match(product.searchExtras,/To‘q yashil/);
  state.lang='ru';assert.match(shop.title(product),/Флисовый/);
  assert.equal(shop.title({...product,title_uz:'Replacement'}),null);
});

test('minor floating-point noise is accepted but a one-cent quote difference is rejected',async()=>{
  const state={cartData:()=>[{id:'BD-1',qty:3,price:0.1}],money:String,moneyUzs:String,esc:String,
    document:{querySelector:()=>({querySelector:()=>({})})},
    V7:{text:s=>s,request:async()=>({total_usd:'0.30',expires_at:Date.now()/1000+60})}};
  vm.runInNewContext(fs.readFileSync(new URL('../static/split-payments.js',import.meta.url),'utf8'),state);
  await state.V7.loadSplitQuote();
  assert.equal((await state.V7.ensureSplitQuote(state.cartData(),0.1*3)).total_usd,'0.30');
  await assert.rejects(state.V7.ensureSplitQuote(state.cartData(),0.31),/Savat/);
});
