import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const S=require('../static/stylist.js');
const code=name=>fs.readFileSync(new URL('../static/'+name,import.meta.url),'utf8');
const ctx={window:{}};
vm.runInNewContext(code('japan.js'),ctx);
vm.runInNewContext(code('admin-prices.js'),ctx);
const {JapanCatalog:catalog,JapanJPY:prices}=ctx.window;
const shoe={id:'BD-000001',title_uz:'Onitsuka Tiger Mexico 66',category:'shoes',price:145,sizes:['41','42','43'],colors_uz:['Oq/Qizil','Qora/Oq','Bej']};
const running={id:'BD-000385',title_uz:'On Cloudtilt',desc_uz:'Ayollar uchun',category:'oncloud',price:200,sizes:['27'],colors_uz:['Grain | White']};
const sample=[shoe,running];
test('all inquiry cards point to first-party listings, never payable SKUs',()=>{
  assert.equal(catalog.length,90);
  const all={};
  for(const p of catalog){
    all[p.brand]=(all[p.brand]||0)+1;
    assert.match(p.id,/^J\d+$/);
    assert.ok(prices[p.id]>0 && !p.price && !p.jpy);
    assert.match(p.url,/^https:\/\/www\.(on\.com|onitsukatiger\.com|adidas\.jp|nike\.com|canmake\.com)\//);
    assert.match(p.img,/^https:\/\/(images\.ctfassets\.net|asics\.scene7\.com|assets\.adidas\.com|static\.nike\.com|www\.canmake\.com)\//);
    if(p.category==='oncloud')assert.ok(p.sizes.length&&p.color);
  }
  assert.equal(new Set(catalog.map(p=>p.url)).size,90);
  assert.deepEqual(all,{'On Running':20,'Onitsuka Tiger':30,Nike:10,adidas:10,CANMAKE:20});
});
test('bilingual sales example, obey all constraints, handle a follow-up',()=>{
  for(const q of ['Menga 150 dollargacha, 42-razmer, oq krossovka kerak','Нужны белые кроссовки 42 размера до 150 долларов']){
    const first=S.parse(q,{},[...sample,...catalog]);
    assert.equal(first.intent,'shop');
    assert.deepEqual(sample.filter(p=>S.match(p,first.ctx)),[shoe]);
    assert.equal(S.match({...shoe,price:151},first.ctx),false);
    assert.equal(S.match({...shoe,colors_uz:['Bej']},first.ctx),false);
    assert.equal(S.match({...shoe,sizes:['42.5']},first.ctx),false);
    const next=S.parse('qorasi',first.ctx);
    assert.equal(next.ctx.max,'150');
    assert.equal(next.ctx.color,'black');
    assert.equal(next.ctx.size,'42');
    assert.equal(S.parse('boshidan',next.ctx).intent,'reset');
  }
  assert.equal(S.parse('Как оплатить?').intent,'payment');
  assert.equal(S.parse('Yaponiyada qolmasa?').intent,'refund');
  assert.equal(S.parse('Сроки доставки?').intent,'shipping');
  assert.equal(S.parse('razmer 42, 600 ming som').intent,'currency');
  assert.equal(S.parse('Qancha kun kutaman?').intent,'shipping');
  assert.equal(S.parse('крем').ctx.kind,'care');
});
test('brand and measurement systems differ, no oversized fallback',()=>{
  assert.equal(S.shoe('On','M',26.5).eu,'42');
  assert.equal(S.shoe('On','W',26.5).eu,'41');
  assert.equal(S.shoe('Onitsuka Tiger','M',26.4).eu,'42');
  assert.equal(S.shoe('adidas','M',25.9).eu,'42');
  assert.equal(S.shoe('Nike','M',25.9).eu,'42');
  assert.equal(S.shoe('On','W',39),null);
  assert.equal(S.match(running,{size:'42'}),true);
  assert.equal(S.match({...running,sizes:['26.5']},{size:'42'}),false);
  assert.deepEqual(S.clothes('M','chest',96).map(x=>x.size),['M','L']);
  assert.deepEqual(S.clothes('W','waist',70).map(x=>x.size),['L']);
  assert.deepEqual(S.clothes('M','waist',200),[]);
});
test('code must be in the server response, savings change when cart or code changes',async()=>{
  const input={value:' abc123 ',setAttribute(){}},root={prepend(e){this.savings=e.textContent;},querySelector:()=>({})};
  const dom={'#promoCode':input,'#applyPromo':{},'#splitQuote':root,'#confirmOrder':{}};
  const state={money:String,moneyUzs:String,esc:String,cartData:()=>[{id:'BD-2',qty:1,price:125}],
    document:{querySelector:s=>dom[s],createElement:()=>({})},V7:{text:x=>x,request:async(_,o)=>{
      const {total,promo_code}=JSON.parse(o.body);
      assert.equal(total,125);
      return {total_usd:'115',discount_usd:'10',subtotal_usd:'125',promo_code,expires_at:Date.now()/1000+600};
    }}};
  vm.runInNewContext(code('split-payments.js'),state);
  await state.V7.loadSplitQuote();
  assert.match(root.savings,/ABC123/);
  assert.equal((await state.V7.ensureSplitQuote(state.cartData(),125)).total_usd,'115');
  input.value='DIFFERENT';
  await assert.rejects(state.V7.ensureSplitQuote(state.cartData(),125));
});
