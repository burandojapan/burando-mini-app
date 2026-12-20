import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../static/shop.js',import.meta.url),'utf8');
const store='https://burando-japan.pages.dev/';
function fixture(lang){
  const nodes={};
  function element(tag){
    return {tag,children:[],classList:{toggle(){}},
      append(...items){this.children.push(...items);},
      replaceChildren(...items){this.children=items;},
      set id(value){nodes['#'+value]=this;}
    };
  }
  const product={id:'BD-000457',title_uz:'Onitsuka Tiger MEXICO 66 SD',category:'shoes',
    price:180,images:['cream'],color_images:{'Cream / Peacoat':'cream'}};
  const $=key=>nodes[key]??=element('div');
  const state={URL,URLSearchParams,lang,window:{},$,navigator:{},tg:null,modelNames:{},
    location:{search:'?private=do-not-send&product=BD-111',hash:'#tgWebAppData=private'},
    document:{referrer:'',createElement:element,querySelectorAll:()=>[]},
    T:{[lang]:{}},products:[product],detailProduct:product,detailSize:'',detailColorIndex:0,
    detailImageIndex:0,detailQty:1,money:String,badge:()=>'',title:p=>p.title_uz,
    colors:()=>['Cream / Peacoat','A+B & #2']};
  vm.runInNewContext(source,state);
  return {state,shop:state.window.BurandoShop,$};
}
function draft(anchor){
  const url=new URL(anchor.href);
  assert.equal(url.origin+url.pathname,'https://t.me/burando_admin');
  assert.deepEqual([...url.searchParams.keys()],['text']);
  assert.equal(url.hash,'');
  assert.doesNotMatch(url.href,/\+|private|tgWebAppData|BD-111/);
  // Decode like a Telegram client which leaves '+' intact.
  const msg=decodeURIComponent(url.search.slice('?text='.length));
  assert.equal(msg,url.searchParams.get('text'));
  return msg;
}
for(const lang of ['uz','ru']){
  test(lang+' product inquiries use the displayed SKU and current selection',()=>{
    const {shop,state,$}=fixture(lang);
    shop.detail();
    const read=()=>draft($('#productSupport').children[0]);
    assert.match(read(),lang==='ru'?/^Здравствуйте!/:/^Assalomu alaykum!/);
    assert.ok(read().includes('Onitsuka Tiger MEXICO 66 SD · BD-000457'));
    assert.ok(read().includes('Cream / Peacoat'));
    assert.ok(read().endsWith('\n'+store+'?product=BD-000457'));
    assert.doesNotMatch(read(),/undefined|null|Размер ·|O‘lcham ·/);
    state.detailSize='42.5';state.detailColorIndex=1;
    shop.selection();
    assert.ok(read().includes('42.5')&&read().includes('A+B & #2'));
    assert.ok(!read().includes('Cream / Peacoat'));
    assert.equal(draft($('#sizeGuideHelp')),read());
    const photo=draft($('#photoWarning').children[1]);
    assert.match(photo,lang==='ru'?/фото/:/suratini/);
    assert.ok(photo.endsWith(store+'?product=BD-000457'));
    state.detailProduct={...state.detailProduct,id:'BD-000442',title_uz:'Cloud X 5',category:'oncloud'};
    state.detailSize='26.5';shop.detail();
    assert.ok(read().includes('26.5 JP'));
    assert.ok(read().endsWith(store+'?product=BD-000442'));
    assert.doesNotMatch(read(),/000457/);
  });
  test(lang+' general inquiries contain only the public catalog URL',()=>{
    const {shop,$}=fixture(lang);
    shop.home();
    const msg=draft($('#shopRequest').children.at(-1));
    assert.ok(msg.endsWith('\n'+store));
    assert.doesNotMatch(msg,/BD-|product=/);
  });
}
