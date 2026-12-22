// Complete admin bundle with synthetic activity and a recording Web Audio stub.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const errors=[],calls=[],sounds=[],vc=new VirtualConsole();
vc.on('jsdomError',e=>errors.push(e));
const dom=new JSDOM(fs.readFileSync('static/admin.html','utf8'),{url:'https://burando.test/admin',pretendToBeVisual:true,virtualConsole:vc,runScripts:'outside-only'});
const w=dom.window,d=w.document,$=id=>d.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,35));
const code='BR-DEMO',now=new Date().toISOString();
const order={order_code:code,total:33,total_uzs:399916,payment_status:'receipt_submitted',payment_version:1,order_status:'awaiting_payment',items:[],payment_plan:'split_50',payment_phase:'deposit',deposit_uzs:199958,balance_uzs:199958,created_at:now,receipt_path:'private',customer_name:'SpecialName',phone:'555123456'};
order.items.push({title:'DEMO',qty:1,line_total:33});
const events=[{id:'o1',kind:'order',title:'Yangi buyurtma',code,at:now}];
let orders=[order],error=false;
w.matchMedia=()=>({matches:false,addEventListener(){}});
w.scrollTo=()=>{};
w.AudioContext=class{
  state='running';currentTime=1;
  createOscillator(){return {frequency:{},connect(){},start(t){sounds.push(t)},stop(){}}}
  createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}
  async close(){this.state='closed'}
};
w.fetch=async(url,opt={})=>{
  calls.push([url,opt.method||'GET']);
  if(url==='/api/admin/activity'&&error)throw Error('offline');
  const value=({'/api/admin/orders':orders,'/api/admin/products':[],'/api/admin/activity':{events,reviews_ready:true},
    '/api/admin/boutique':{settings:{weekly:'',media:[],promos:[],policy_uz:'',policy_ru:''}},
    '/api/admin/feedback':[], '/api/admin/shop-report?days=1':{orders:4,paid:1,deposits:1,paid_usd:33,counts:[],popular:[{sku:'BD-123',views:7,baskets:2}]},
    '/api/admin/shop-report?days=7':{orders:6,paid:1,deposits:3,paid_usd:100,counts:[]}})[url]||{};
  return {ok:true,json:async()=>structuredClone(value),clone(){return this;}};
};
const refresh=async()=>{w.dispatchEvent(new w.Event('online'));await tick()};
const ask=async q=>{$('deskQuestion').value=q;$('deskAi').querySelector('form').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();return $('deskAnswer').textContent;};
(async()=>{
  const bundle=[...d.scripts].map(tag=>fs.readFileSync('.'+new URL(tag.src).pathname,'utf8')).join('\n;\n');
  w.eval(bundle);await tick();
  assert.equal($('deskBell').hidden,true);
  assert.equal(calls.filter(([u])=>u==='/api/admin/activity').length,0);
  $('adminKey').value='session-test';$('loginBtn').click();await tick();
  assert.equal($('deskBell').hidden,false);
  assert.equal(calls.filter(([u])=>u==='/api/admin/products').length,1);
  assert.equal(sounds.length,0);
  assert.equal($('deskSound').getAttribute('aria-pressed'),'true');
  assert.equal($('deskConnection').textContent,'Xabarlar faol');
  $('deskBell').click();$('deskMark').click();$('deskClose').click();
  assert.equal($('deskCount').hidden,true);
  events.unshift({id:'o2',code,kind:'receipt',title:'Yangi chek',at:now});
  await refresh();assert.equal(sounds.length,2);
  await refresh();assert.equal(sounds.length,2,'one chime for a new event');
  assert.match($('deskAlert').textContent,/Yangi chek/);$('deskAlert').click();await tick();
  assert.equal($('adminOrderSearch').value,code);
  assert.ok(d.querySelector('.v7-order details').open);
  assert.equal(d.querySelector('.v7-order-item').textContent,'DEMO × 1 · 33.00 USD');
  assert.equal($('deskCount').hidden,true);
  $('deskSound').click();events.unshift({id:'o3',code:'BR-NEW',title:'Buyurtma yangilandi',kind:'update',at:now});
  await refresh();assert.equal(sounds.length,2,'muted');
  $('deskBell').click();$('testTone').click();await tick();assert.equal(sounds.length,4);
  $('deskClose').click();error=true;await refresh();assert.match($('deskConnection').textContent,/Qayta/);
  error=false;await refresh();assert.equal(sounds.length,4,'no duplicate on reconnect');
  events.unshift({id:'r5',code:'BD-000455',kind:'feedback',title:'Yangi izoh',at:now});
  await refresh();assert.equal(sounds.length,6);assert.match($('deskAlert').textContent,/Yangi izoh/);
  events.unshift({id:'o9',code,kind:'order',title:'Yangi buyurtma',at:now});
  await refresh();assert.equal(sounds.length,8);assert.match($('deskAlert').textContent,/Yangi buyurtma/);
  await refresh();assert.equal(sounds.length,8);
  assert.match(await ask('Qaysi cheklar tekshiruvda?'),/1 ta chek/);
  assert.match(await ask('Bugungi savdo'),/\$33.00/);
  assert.match(await ask('7 kunlik savdo qancha?'),/\$100.00/);
  assert.match(await ask('Top mahsulotlar'),/BD-123/);
  assert.match(await ask('Qoldiq'),/ikkinchi to‘lov/);
  assert.match(await ask('Mijozga javob BR-DEMO'),/Qayta to‘lamang/);
  assert.match(await ask('BR-DEMO tasdiqla'),/faqat ma’lumot/);
  assert.equal(calls.every(([url,method])=>method==='GET'&&!url.includes('SpecialName')),true);
  assert.ok(!JSON.stringify(w.localStorage).includes('SpecialName'));
  $('logoutBtn').click();await tick();
  const n=calls.length;await refresh();assert.equal(calls.length,n);
  assert.equal($('deskFeed').textContent+ $('deskAnswer').textContent,'');
  assert.equal($('deskBell').hidden,true);
  assert.deepEqual(errors.map(e=>e.message),[]);
  console.log('PASS authenticated inbox, audio, mute, dedup, open orders, recovery, local assistant, privacy and logout');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>w.close());
