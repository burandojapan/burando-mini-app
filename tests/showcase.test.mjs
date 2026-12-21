import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=name=>readFileSync(new URL('../static/'+name+'.js',import.meta.url),'utf8');
const rows=[
  {id:'coat',brand:'UNIQLO',title_uz:'UNIQLO PUFFTECH Jacket'},
  {id:'scarf',brand:'UNIQLO',title_uz:'UNIQLO Wool Scarf',uniqlo:{ref:'E123-000/00'}},
  {id:'other-size',brand:'UNIQLO',title_uz:'UNIQLO Wool Scarf',uniqlo:{ref:'E123-000/01'}},
  {id:'limited',brand:'UNIQLO',title_uz:'UNIQLO Gloves',uniqlo:{limited:true}},
  {id:'bag',brand:'UNIQLO',title_uz:'UNIQLO Shoulder Bag'},
  {id:'sneaker',brand:'On',title_uz:'Cloudmonster',category:'oncloud'},
  {id:'shoe',brand:'Onitsuka Tiger',title_uz:'Mexico 66',category:'shoes'}
].map(p=>({...p,image:p.id+'.jpg',price:40}));

function fixture({products=rows,now='2026-12-21T00:00Z',reduced=false}={}){
  const nodes={},timers=new Map(),actions=[];
  const node=()=>({
    children:[],dataset:{},events:{},classList:{remove(){}},value:'',hidden:false,
    addEventListener(k,f){this.events[k]=f;},
    append(...args){this.children.push(...args);},prepend(n){this.children.unshift(n);},
    replaceChildren(...args){this.children=args;},setAttribute(k,v){this[k]=v;},
    contains(){return false;},focus(){},scrollIntoView(){},
    querySelector:k=>get(k),click(){this.onclick?.();},
  });
  const get=k=>nodes[k]??=node();
  const env={
    window:{matchMedia:()=>({matches:reduced})},Date:class extends Date {static now(){return Date.parse(now);}},
    document:{...node(),createElement:node,createElementNS:node,getElementById:k=>get('#'+k),querySelector:k=>k==='.section-title'?get(k):null},
    products,lang:'uz',setCat:k=>actions.push(k),
    setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout(fn){timers.delete(fn);}
  };
  vm.runInNewContext(source('boutique'),env);
  env.window.Boutique.open=(key,items)=>actions.push({key,items});
  get('#openImageSearch').onclick=()=>actions.push('photo');
  vm.runInNewContext(source('showcase'),env);
  const stage=get('#scStage'),root=get('#showcase');
  const dots=()=>get('.sc-dots').children;
  const pick=key=>dots().find(n=>n.dataset.slide===key).click();
  const active=()=>stage.children.find(c=>!c.hidden);
  const tap=()=>active().children[0].events.click({preventDefault(){}});
  const tick=()=>{
    const task=[...timers.keys()].find(fn=>timers.get(fn)===5000);
    assert.ok(task);timers.delete(task);task();
  };
  return {env,stage,root,dots,pick,active,tap,tick,timers,actions,get};
}

test('holiday uses Uzbekistan midnight and brand cards require active products',()=>{
  for(const [now,shown] of [['2026-11-30T18:59Z',false],['2026-11-30T19:00Z',true],
    ['2027-01-07T18:59Z',true],['2027-01-07T19:00Z',false]]){
    const f=fixture({now});
    assert.equal(f.dots().some(n=>n.dataset.slide==='gifts'),shown);
  }
  assert.deepEqual(fixture({products:rows.slice(-1)}).dots().map(n=>n.dataset.slide),
    ['tokyo','payment','tiger','offers','photo']);
});
test('real destinations, unique gifts, localized controls and preserved active slide',()=>{
  const f=fixture();
  assert.equal(f.dots().length,8);
  for(const d of f.dots()){f.pick(d.dataset.slide);f.tap();}
  assert.deepEqual(f.actions.map(a=>a.key||a),['delivery','gifts','winter','oncloud','payment','onitsuka','offers','photo']);
  assert.deepEqual(Array.from(f.actions[1].items,p=>p.id),['scarf','bag']);
  assert.ok(f.actions[2].items.some(p=>p.id==='coat'));
  f.env.lang='ru';f.env.window.StorefrontBanners.refresh();
  assert.equal(f.root.dataset.current,'photo');
  assert.match(f.dots().at(-1)['aria-label'],/Поиск по фото/);
  f.env.window.StorefrontBanners.admin([{title_ru:'Весна',image:'spring.jpg',link:'/collection'}]);
  f.pick('custom-0');assert.equal(f.active().children[0].href,'/collection');
});
test('only genuine markdowns replace the weekly pick',()=>{
  for(const [is_sale,original_price,theme] of [[false,60,'weekly'],[true,40,'weekly'],[true,60,'sale']]){
    const f=fixture({products:[{...rows.at(-1),is_sale,original_price}]});
    f.pick('offers');assert.equal(f.root.dataset.theme,theme);
    assert.equal(f.dots().some(d=>d['aria-label'].includes('SALE')),theme==='sale');
  }
});
test('one five-second timer, swipe suppression, keyboard, manual and reduced-motion pauses',()=>{
  const f=fixture();
  assert.equal(f.timers.size,1);f.tick();assert.equal(f.root.dataset.current,'gifts');
  f.get('.sc-toggle').click();assert.equal(f.timers.size,0);
  f.get('.sc-toggle').click();f.tick();assert.equal(f.root.dataset.current,'winter');
  f.stage.events.pointerdown({isPrimary:true,pointerId:1,target:{},button:0,clientX:200,clientY:50});
  f.stage.events.pointerup({pointerId:1,clientX:45,clientY:55});
  f.tap();assert.equal(f.actions.length,0);assert.equal(f.root.dataset.current,'on');
  assert.equal([...f.timers.values()].includes(5000),false);
  f.root.events.keydown({key:'ArrowLeft',preventDefault(){}});
  assert.equal(f.root.dataset.current,'winter');
  assert.equal(fixture({reduced:true}).timers.size,0);
});
