// Run with NODE_PATH pointing to test dependencies (jsdom).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM, VirtualConsole } = require("jsdom");
const sample = {
  id: "BD-000001",
  title_uz: "Test oyoq kiyim",
  title_ru: "Тестовая обувь",
  price: 150,
  price_uzs:1777000,
  original_price: 200,
  is_sale: true,
  discount_percent: 25,
  category: "oncloud",
  brand: "On",
  image: "https://example.invalid/shoe.jpg",
  images: ["https://example.invalid/shoe.jpg", "https://example.invalid/shoe2.jpg"],
  desc_uz: "Tavsif",
  desc_ru: "Описание",
  sizes: ["42"],
  colors_uz: ["Oq", "Qora", "Biriktirilmagan"],
  colors_ru: ["Oq", "Qora", "Biriktirilmagan"],
  color_images:{Oq:'https://example.invalid/shoe.jpg',Qora:'https://example.invalid/shoe2.jpg'},
};
(async () => {
  const errors = [];
  const requests = [];
  let paymentStatus='awaiting_payment',hasReceipt=false,splitPhase=null;
  let pairConfirmed=false;
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(e));
  const dom = new JSDOM(fs.readFileSync("static/index.html", "utf8"), {
    url: "https://burando.test/",
    runScripts: "outside-only",
    pretendToBeVisual: true,
    virtualConsole: vc,
  });
  const w = dom.window;
  Object.defineProperty(w, "crypto", {
    value: require("node:crypto").webcrypto,
  });
  w.TextEncoder = TextEncoder;
  w.AbortSignal = AbortSignal;
  w.matchMedia = () => ({ matches: false });
  w.alert = () => {};
  let writeAllowed=false;
  w.Telegram={WebApp:{initData:'',ready(){},expand(){},requestWriteAccess(callback){callback(writeAllowed)}}};
  w.scrollTo = () => {};
  const viewport=new w.EventTarget();viewport.height=800;w.visualViewport=viewport;
  w.navigator.clipboard = { writeText: async () => {} };
  const photoPixels=Uint8ClampedArray.from({length:1600},(_,i)=>i%4===3?255:(i>=400&&i<1160?29:245));
  w.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){},drawImage(){},getImageData(){return {data:photoPixels};}});
  w.Image=class{
    naturalWidth=200;naturalHeight=150;
    set src(url){queueMicrotask(()=>this.onload());}
  };
  const sampleGrid=Buffer.from([146,...photoPixels.filter((v,i)=>i%4!==3)]).toString('base64');
  w.URL.createObjectURL=()=> 'blob:test-photo';w.URL.revokeObjectURL=()=>{};
  w.fetch = async (url, options = {}) => {
    requests.push([url, options]);
    let data;
    if (url === "/api/products") data = [sample];
    else if (url === "/api/rate") data={rate:'12000.50',date:new Date().toISOString().slice(0,10),source:'CBU'};
    else if (url === "/api/reviews") data=[];
    else if (url === "/api/settings")
      data = {
        payment_details_uz: "Test rekvizit",
        telegram_url: "https://t.me/synthetic_test_contact",
        instagram_url: "https://www.instagram.com/synthetic_test_contact/",
        payment_details_ru: "Тестовые реквизиты",
      };
    else if (url === "/api/banners") data = [{image:sample.image,title_uz:'TEST',title_ru:'ТЕСТ',link:'/?category=sale'}];
    else if(url==='/api/telegram-link/start') data={token:'c'.repeat(64),url:'https://t.me/burando_news_bot?startapp=link_'+'d'.repeat(43),code:'123456',expires_at:new Date(Date.now()+1800000).toISOString()};
    else if(url==='/api/telegram-link/status') data=pairConfirmed?{state:'confirmed',account:'Synthetic',username:'synthetic'}:{state:'pending'};
    else if(url==='/api/telegram-link/revoke') data={ok:true};
    else if (url === '/api/checkout/quote') data={payment_plan:JSON.parse(options.body).payment_plan,quote_token:'signed-synthetic',total_usd:'150.00',total_uzs:1800000,deposit_uzs:900000,balance_uzs:900000,exchange_rate:12000,exchange_date:'2026-10-22',expires_at:Math.floor(Date.now()/1000)+900};
    else if (url === "/api/order")
      data = { ok: true, order_code: "BR-TEST", total: 150 };
    else if (url === '/api/photo-index') data=[{sku:sample.id,grid:sampleGrid}];
    else if(url.endsWith('/receipt')&&options.method==='POST') {
      paymentStatus='receipt_submitted';hasReceipt=true;
      data={ok:true,payment_status:paymentStatus};
    }
    else if (url.startsWith("/api/orders/"))
      data = {
        ...(splitPhase?{payment_plan:'split_50',payment_phase:splitPhase,exchange_rate:12000,exchange_date:'2026-10-22',deposit_uzs:900000,balance_uzs:900000,deposit_paid_at:paymentStatus==='deposit_paid'||splitPhase==='balance'?'2026-10-22T00:00:00Z':null,amount_due_uzs:paymentStatus==='deposit_paid'?0:900000}:{}),
        order_code: "BR-TEST",
        total: 150,
        total_uzs:1777000,
        payment_status: paymentStatus,
        has_receipt:hasReceipt,
        order_status: "received",
        items: [],
      };
    else throw Error("Unexpected request " + url);
    return { ok: true, json: async () => data };
  };
  w.eval(
    fs.readFileSync("static/model-names.js","utf8")+"\n"+fs.readFileSync("static/app.js", "utf8") +
      "\n" +
      fs.readFileSync("static/v7.js", "utf8") + "\n" + fs.readFileSync("static/storefront-ui.js", "utf8") + "\n" + fs.readFileSync("static/catalog-tools.js", "utf8") + "\n" + fs.readFileSync("static/visual-match.js", "utf8")+"\n"+fs.readFileSync("static/image-search.js", "utf8") + "\n" + fs.readFileSync("static/marketplace.js", "utf8") + "\n" + fs.readFileSync("static/telegram-link.js", "utf8")+"\n"+fs.readFileSync("static/split-payments.js", "utf8")+"\n"+fs.readFileSync("static/shop.js","utf8"),
  );
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(
    w.document.querySelector("#v7Loading").hidden,
    true,
    "loader disappears on ready",
  );
  assert.equal(w.document.querySelectorAll(".product-card").length, 1);
  w.document.querySelector('[data-category="oncloud"]').click();
  assert.equal(w.document.querySelectorAll('.product-card').length,1,'On Cloud category includes assigned product');
  assert.match(w.document.querySelector('[data-category="oncloud"]').textContent,/On Cloud/);
  w.document.querySelector('[data-category="shoes"]').click();
  assert.equal(w.document.querySelectorAll('.product-card').length,1,'On Cloud remains in all shoes');
  assert.equal(w.document.querySelector('[data-category="clothes"]'),null,'Empty clothing category is omitted');
  assert.equal(w.BurandoShop.uzs(1),12001,'CBU preview rounds half up to whole som');
  assert.match(w.document.querySelector('#benefits').textContent,/7–10/);
  w.document.querySelector('[data-category="All"]').click();
  assert.equal(w.document.querySelectorAll('.header-actions #v7TopContacts a').length,2);
  assert.equal(w.document.querySelector('#v7TopContacts').previousElementSibling.id,'langBtn');
  assert.equal(w.document.querySelector('#v7TopContacts a[aria-label="Telegram"]').href,'https://t.me/synthetic_test_contact');
  assert.ok(w.document.querySelector('#v7TopContacts a[aria-label="Instagram"] svg'));
  assert.equal(w.document.querySelector('main #v7TopContacts'),null,'no separate contact row above banner');
  assert.equal(w.document.querySelector(".v7-sale").textContent, "−25% USD");
  assert.equal(w.document.querySelector('.product-info').children.length,2);
  assert.match(w.document.querySelector('.product-price').textContent,/[$]150.00/);
  assert.equal(w.document.querySelector('.product-variants,.product-brand,.product-code,.estimate'),null);
  assert.match(w.document.querySelector('#catalogCount').textContent,/1 ta mahsulot/);
  assert.ok(w.document.body.classList.contains('has-promotion'),'avoid duplicate hero and promotional banner');
  const panel=w.document.querySelector('#searchPanel');
  assert.equal(panel.hidden,false,'search field is always visible below the header');
  assert.equal(w.document.querySelector('#headerSearch'),null);
  assert.equal(w.document.querySelector('header').nextElementSibling,panel);
  const search=w.document.querySelector('#search');search.focus();assert.ok(w.document.body.classList.contains('search-mode'));
  viewport.height=450;viewport.dispatchEvent(new w.Event('resize'));assert.ok(w.document.body.classList.contains('search-keyboard'));
  viewport.height=800;viewport.dispatchEvent(new w.Event('resize'));assert.ok(!w.document.body.classList.contains('search-keyboard'));
  search.value='On';
  w.document.querySelector('#searchForm').dispatchEvent(new w.Event('submit',{cancelable:true}));
  assert.equal(w.document.querySelectorAll('.product-card').length,1,'brand text search');search.value='';
  w.document.querySelector('#openImageSearch').click();
  const imageInput=w.document.querySelector('#imageSearchFile');
  Object.defineProperty(imageInput,'files',{configurable:true,value:[new w.File(['invalid'],'photo.gif',{type:'image/gif'})]});
  imageInput.dispatchEvent(new w.Event('change'));
  assert.equal(w.document.querySelector('#runImageSearch').disabled,true);
  Object.defineProperty(imageInput,'files',{configurable:true,value:[new w.File(['test'],'photo.png',{type:'image/png'})]});
  imageInput.dispatchEvent(new w.Event('change'));
  await new Promise(r=>setTimeout(r,10));
  assert.equal(w.document.querySelector('#runImageSearch').disabled,false);
  w.document.querySelector('#runImageSearch').click();await new Promise(r=>setTimeout(r,20));
  assert.ok(!w.document.querySelector('#imageSearchModal').classList.contains('open'));
  assert.equal(w.document.querySelector('#imageSearchResult').hidden,false);
  assert.ok(requests.some(([url,options])=>url==='/api/photo-index'&&options.method==='GET'&&!options.body));
  assert.ok(!requests.some(([url])=>url==='/api/search/image'));
  w.document.querySelector('#clearImageSearch').click();
  assert.equal(w.document.querySelector('#imageSearchResult').hidden,true);
  w.document.querySelector('#closeSearchPanel').click();assert.equal(panel.hidden,false);assert.equal(search.value,'');assert.ok(!w.document.body.classList.contains('search-mode'));
  assert.equal(w.document.querySelectorAll('#v7Banner .v7-banner-controls').length,0,'one banner has no redundant arrows');
  const filters=w.document.querySelector('#filtersModal');
  w.document.querySelector('#openFilters').click();
  assert.ok(filters.classList.contains('open'));
  assert.equal(w.document.querySelector('#bottomNav').inert,true);
  const min=w.document.querySelector('#minPrice'),max=w.document.querySelector('#maxPrice');
  min.value='160'; min.dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.equal(w.document.querySelectorAll('.product-card').length,0);
  assert.match(w.document.querySelector('#applyFilters').textContent,/0/);
  w.document.querySelector('#closeFilters').click();
  assert.equal(min.value,'','cancel discards draft filters');
  assert.equal(w.document.querySelectorAll('.product-card').length,1);
  assert.notEqual(w.document.querySelector('#bottomNav').inert,true);
  w.document.querySelector('#openFilters').click();
  min.value='200';max.value='100';
  w.document.querySelector('#applyFilters').click();
  assert.ok(filters.classList.contains('open'),'invalid price range cannot apply');
  assert.ok(w.document.querySelector('#filterError').textContent.length>0);
  w.document.querySelector('#resetFilters').click();
  const brand=w.document.querySelector('#brandFilter');brand.value='On';brand.dispatchEvent(new w.Event('change',{bubbles:true}));
  w.document.querySelector('#applyFilters').click();
  assert.ok(!filters.classList.contains('open'));
  assert.equal(w.document.querySelector('#filterCount').textContent,'1');
  assert.equal(w.document.querySelector('#activeFilterSummary').textContent,'On');
  w.document.querySelector('#openFilters').click();w.document.querySelector('#resetFilters').click();w.document.querySelector('#applyFilters').click();
  assert.equal(w.document.querySelector('#filterCount').hidden,true);
  search.value='no such item';search.dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.equal(w.document.querySelectorAll('.product-card').length,0);
  w.document.querySelector('.catalog-reset').click();assert.equal(w.document.querySelectorAll('.product-card').length,1);
  w.document.querySelector(".v7-favorite").click();
  assert.match(w.localStorage.getItem("burando_favorites"), /BD-000001/);
  w.document.querySelector("#langBtn").click();
  assert.equal(w.document.documentElement.lang, "ru");
  await new Promise(r=>setTimeout(r,0));
  const nav=w.document.querySelector('#bottomNav');
  assert.equal(nav.querySelector('[data-page="orders"] span').textContent,'Заказы');
  assert.equal(w.document.querySelector('#filterButtonLabel').textContent,'Фильтры');
  nav.querySelector('[data-page="info"]').click();
  assert.ok(w.document.querySelector('#infoModal').classList.contains('open'));
  assert.equal(w.document.querySelectorAll('#infoHowSteps li').length,4);
  assert.match(w.document.querySelector('#infoHowTitle').textContent,/Как оформить/);
  assert.equal(w.document.querySelectorAll('#infoHowSteps strong').length,4);
  assert.equal(w.document.querySelectorAll('.info-faq details').length,5);
  assert.equal(w.document.querySelectorAll('.info-faq details[open]').length,0,'details are initially collapsed');
  assert.match(w.document.querySelector('#infoReceiptDescription').textContent,/5 МБ/);
  w.document.querySelector('.info-faq details').open=true;
  assert.equal(w.document.querySelector('.info-faq details').open,true);
  assert.match(w.document.querySelector('#infoPaymentNote').textContent,/не подтверждает/);
  assert.match(w.document.querySelector('#infoNotificationsDescription').textContent,/контактам/);
  assert.equal(w.document.querySelector('#infoContacts a').href,'https://t.me/synthetic_test_contact');
  assert.match(w.document.querySelector('#infoContacts a').textContent,/администратору/);
  assert.equal(w.document.querySelector('#infoContactUnavailable').hidden,true);
  w.document.querySelector('#closeInfo').click();
  nav.querySelector('[data-page="cart"]').click();
  assert.ok(w.document.querySelector('#cartDrawer').classList.contains('open'));
  w.document.querySelector('#closeCart').click();
  nav.querySelector('[data-page="orders"]').click();
  await new Promise(r=>setTimeout(r,10));
  assert.ok(w.document.querySelector('#ordersModal').classList.contains('open'));
  w.document.querySelector('#closeOrders').click();
  assert.match(
    w.document.querySelector(".product-card h3").textContent,
    /обувь/,
  );
  w.document.querySelector('.card-link').click();
  assert.equal(
    w.document.querySelectorAll("#v7DetailActions button").length,
    2,
  );
  assert.equal(w.document.querySelector('.detail-sale-info del').textContent,'$200.00');
  assert.match(w.document.querySelector('#termsSummary').textContent,/7–10/);
  assert.match(w.document.querySelector('#sizeGuide').textContent,/almashtirilmaydi|не обменивается/);
  assert.equal(w.document.querySelectorAll('#colorOptions button img').length,2,'Show only explicitly mapped color photos');
  w.document.querySelector('[data-detail-color="1"]').click();
  assert.equal(w.document.querySelector('#detailMainImage').src,sample.images[1],'color selects explicitly mapped photo');
  assert.equal(w.document.querySelector('.detail-thumb.active').dataset.detailImage,'1');
  const previousFavorite=w.document.querySelector('.detail-favorite').getAttribute('aria-pressed');
  w.document.querySelector('.detail-favorite').click();
  assert.equal(w.document.querySelector('#detailMainImage').src,sample.images[1],'favorite keeps selected color photo');
  assert.notEqual(w.document.querySelector('.detail-favorite').getAttribute('aria-pressed'),previousFavorite);
  w.document.querySelector('[data-detail-color="2"]').click();
  assert.equal(w.document.querySelector('#detailColorPhotoNote').hidden,false,'unmapped color is disclosed rather than guessed');
  w.document.querySelector('[data-detail-color="0"]').click();
  assert.equal(w.document.querySelector('#detailColorPhotoNote').hidden,true);
  const viewer=w.document.querySelector('#imageViewer'), photo=w.document.querySelector('#viewerImage'), stage=w.document.querySelector('#viewerStage');
  function touch(target, count, type='touchmove') {
    const event=new w.Event(type,{bubbles:true,cancelable:true});
    Object.defineProperty(event,'touches',{value:Array.from({length:count},()=>({}))});
    target.dispatchEvent(event);return event;
  }
  assert.equal(touch(w.document.body,2,'touchstart').defaultPrevented,true,'catalog pinch does not zoom the page');
  assert.equal(touch(w.document.body,2).defaultPrevented,true);
  assert.equal(touch(w.document.body,1).defaultPrevented,false,'normal scroll stays available');
  const nativeGesture=new w.Event('gesturechange',{bubbles:true,cancelable:true});
  w.document.body.dispatchEvent(nativeGesture);assert.equal(nativeGesture.defaultPrevented,true,'iOS native viewport zoom blocked');
  w.document.querySelector('#detailMainImage').click();
  assert.equal(viewer.hidden,false);
  assert.equal(touch(stage,2).defaultPrevented,false,'custom image pointer gestures remain available');
  assert.equal(w.document.querySelector('#viewerCounter').textContent,'1 / 2');
  assert.equal(w.document.querySelector('#productModal').inert,true);
  assert.equal(viewer.querySelectorAll('button').length,1,'only close remains visible');
  for(const element of [stage,photo]) for(const key of ['clientWidth','clientHeight']) Object.defineProperty(element,key,{value:300});
  stage.getBoundingClientRect=()=>({left:0,top:0,width:300,height:300});
  function pointer(type,id,x,y){const e=new w.MouseEvent(type,{clientX:x,clientY:y,bubbles:true,cancelable:true});Object.defineProperty(e,'pointerId',{value:id});stage.dispatchEvent(e);return e;}
  pointer('pointerdown',1,250,150);pointer('pointermove',1,100,150);pointer('pointerup',1,100,150);
  assert.equal(photo.src,sample.images[1],'left swipe advances photo');
  assert.equal(w.document.querySelector('#detailMainImage').src,sample.images[1]);
  pointer('pointerdown',1,100,150);pointer('pointermove',1,250,150);pointer('pointerup',1,250,150);
  assert.equal(photo.src,sample.images[0],'right swipe goes back');
  pointer('pointerdown',1,150,250);pointer('pointerup',1,150,100);
  assert.equal(photo.src,sample.images[0],'vertical gesture does not change photo');
  assert.equal(pointer('pointerdown',1,100,150).defaultPrevented,true);
  pointer('pointerdown',2,200,150);pointer('pointermove',2,300,150);
  assert.match(photo.style.transform,/scale\(2\)/,'pinch scales only the photo');
  assert.equal(w.document.body.style.transform,'');
  pointer('pointerup',2,300,150);pointer('pointerup',1,100,150);
  assert.equal(photo.src,sample.images[0],'pinch release never changes photo');
  pointer('pointerdown',1,250,150);pointer('pointermove',1,100,150);pointer('pointerup',1,100,150);
  assert.equal(photo.src,sample.images[0],'zoomed swipe pans rather than changes photo');
  assert.match(photo.style.transform,/translate\(-/,'zoomed photo pans');
  for(let i=0;i<2;i++){pointer('pointerdown',1,150,150);pointer('pointerup',1,150,150);}
  assert.match(photo.style.transform,/scale\(1\)/,'double tap resets zoom');
  for(let i=0;i<2;i++){pointer('pointerdown',1,150,150);pointer('pointerup',1,150,150);}
  assert.match(photo.style.transform,/scale\(3\)/,'double tap zooms photo');
  w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));
  assert.equal(viewer.hidden,true);
  assert.notEqual(w.document.querySelector('#productModal').inert,true);
  assert.equal(w.document.body.style.overflow,'hidden','underlying detail stays locked');
  assert.equal(w.document.activeElement,w.document.querySelector('#detailMainImage'));
  w.document.querySelector('#detailMainImage').click();
  w.document.querySelector('#viewerClose').click();
  w.document.querySelector('#viewerClose').click();
  assert.equal(w.document.body.style.overflow,'hidden','repeated viewer close keeps product scroll lock');
  w.document.querySelector("#detailAddBtn").click();
  assert.equal(w.document.querySelector("#cartCount").textContent,"0","Cannot add a shoe without selecting a size");
  w.document.querySelector('[data-detail-size="42"]').click();
  w.document.querySelector("#detailAddBtn").click();
  assert.equal(w.document.querySelector("#cartCount").textContent, "1");
  assert.match(w.document.querySelector('#cartTotal .cart-uzs').textContent,/≈.*1.*800.*075/);
  await new Promise(r=>setTimeout(r,0));
  assert.equal(w.document.querySelector('#bottomCartCount').textContent,'1');
  assert.equal(w.document.querySelector('#bottomCartCount').hidden,false);
  const connect=w.document.querySelector('.telegram-connect');
  assert.ok(connect.textContent.includes('Telegram'));
  connect.querySelector('button').click(); await new Promise(r=>setTimeout(r,10));
  assert.match(connect.textContent,/123456/);
  assert.ok(connect.querySelector('a').href.startsWith('https://t.me/burando_news_bot?startapp=link_'));
  assert.equal(await w.BurandoTelegramLink.checkoutToken(),'','pending pairing never attaches');
  pairConfirmed=true;
  connect.querySelector('button').click();await new Promise(r=>setTimeout(r,10));
  assert.match(connect.textContent,/@synthetic/);
  assert.equal(await w.BurandoTelegramLink.checkoutToken(),'','browser must accept the account too');
  connect.querySelector('button').click();
  assert.equal(await w.BurandoTelegramLink.checkoutToken(),'c'.repeat(64));
  const values = {
    customerName: "Demo Buyer",
    customerPhone: "+998901234567",
    customerAddress: "Demo address",
  };
  for (const [id, value] of Object.entries(values))
    w.document.getElementById(id).value = value;
  w.V7.choosePayment();
  assert.equal(w.document.querySelector('#splitQuote').textContent,'');
  assert.ok(w.document.querySelector('#confirmOrder').disabled);
  await w.document.querySelector('[data-plan=full]').onclick();
  assert.match(w.document.querySelector('.plan-now').textContent,/1.*800.*000/);
  assert.doesNotMatch(w.document.querySelector('#splitQuote').textContent,/900/);
  w.document.querySelector('#splitConsent').checked=true;
  await w.document.querySelector('[data-plan=split_50]').onclick();
  assert.ok(!w.document.querySelector('#splitConsent').checked);
  assert.match(w.document.querySelector('#splitQuote').textContent,/900/);
  w.document.querySelector('#splitConsent').checked=true;
  w.document
    .querySelector("#checkoutForm")
    .dispatchEvent(new w.Event("submit", { cancelable: true }));
  await new Promise((r) => setTimeout(r, 50));
  const payload = JSON.parse(
    requests.find(([u]) => u === "/api/order")[1].body,
  );
  assert.equal(payload.lookup_token.length, 64);
  assert.equal(payload.telegram_link_token,"c".repeat(64));
  assert.equal(payload.total_uzs,null);
  assert.equal(payload.payment_plan,'split_50');
  assert.equal(payload.quote_token,'signed-synthetic');
  assert.equal(payload.items[0].price_uzs,null);
  assert.match(payload.idempotency_key, /^[\da-f-]{36}$/);
  assert.equal(
    w.document.querySelector("#paymentModal").classList.contains("open"),
    true,
  );
  assert.equal(w.document.querySelector("#receiptGallery").disabled, false);
  assert.match(w.document.querySelector('.payment-uzs').textContent,/1.*777.*000/);
  assert.match(w.document.querySelector('.v7-amount').textContent.trim().replace(/\s+/g,' '),/^150[.,]00 USD$/);
  const receiptInput=w.document.querySelector('#receiptGallery');
  Object.defineProperty(receiptInput,'files',{value:[new w.File(['test'],'RECEIPT.png',{type:'image/png'})]});
  receiptInput.dispatchEvent(new w.Event('change'));
  assert.equal(w.document.querySelector('#receiptPreview').hidden,false);
  assert.equal(w.document.querySelector('#receiptFileName').textContent,'RECEIPT.png');
  assert.ok(!requests.some(([url])=>url.endsWith('/receipt')),'selection previews without automatic upload');
  w.document.querySelector('#sendReceipt').click();w.document.querySelector('#sendReceipt').click();
  await new Promise(r=>setTimeout(r,30));
  assert.equal(requests.filter(([url,options])=>url.endsWith('/receipt')&&options.method==='POST').length,1,'prevent duplicate sends');
  assert.equal(w.document.querySelector('.v7-status').dataset.status,'receipt_submitted','receipt upload never marks paid');
  assert.ok(w.document.querySelector('.payment-bank').hidden,'submitted receipts should not prompt another transfer');
  assert.ok(w.document.querySelector('#receiptPick').hidden);
  assert.match(w.document.querySelector('.payment-guidance').textContent,/Qayta to‘lamang|Не платите повторно/);
  w.document.querySelector('#replaceReceipt').click();
  assert.equal(w.document.querySelector('#receiptPick').hidden,false);
  paymentStatus='under_review';await w.V7.payment('BR-TEST');
  assert.equal(w.document.querySelector('#receiptGallery').disabled,true);
  assert.equal(w.document.querySelector('#paymentModal .v7-upload').hidden,true);
  paymentStatus='paid';await w.V7.payment('BR-TEST');
  assert.equal(w.document.querySelector('.payment-bank').hidden,true,'paid orders do not prompt another payment');
  assert.equal(w.document.querySelector('.v7-status').dataset.status,'paid');
  w.document.querySelector('#closePayment').click();
  assert.ok(!w.document.querySelector('#paymentModal').classList.contains('open'));
  assert.notEqual(w.document.querySelector('header').inert,true);
  assert.match(w.localStorage.getItem("burando_order_access"), /BR-TEST/);
  w.Telegram.WebApp.initData='signed-test';w.eval('renderOrders([])');
  const optin=w.document.querySelector('.v7-notice-optin');assert.ok(optin);optin.click();assert.equal(optin.disabled,false,'refused bot permission can be retried');
  writeAllowed=true;optin.click();assert.equal(optin.disabled,true,'permission is only granted by Telegram callback');
  assert.match(w.document.querySelector('.v7-notice-panel [role=status]').textContent,/уведомлениях|bildirishnomalari/);
  w.Telegram.WebApp.initDataUnsafe={user:{allows_write_to_pm:true}};w.eval('renderOrders([])');
  assert.equal(w.document.querySelector('.v7-notice-optin').disabled,true,'existing permission is a display hint only');
  splitPhase='deposit';paymentStatus='deposit_paid';await w.V7.payment('BR-TEST');
  assert.equal(w.document.querySelector('.v7-upload').hidden,true,'paid deposit waits for arrival');
  assert.match(w.document.querySelector('#paymentBody .split-quote').textContent,/50%/);
  assert.equal(w.document.querySelector('.payment-bank').hidden,true);
  splitPhase='balance';paymentStatus='awaiting_payment';await w.V7.payment('BR-TEST');
  assert.equal(w.document.querySelector('.v7-upload').hidden,false,'second receipt upload opens after arrival');
  assert.match(w.document.querySelector('#paymentBody .split-quote h3').textContent,/2\/2/);
  assert.ok([...w.document.querySelectorAll('#paymentBody .split-quote button')].some(b=>/Birinchi|первых/.test(b.textContent)),'first receipt remains accessible');
  assert.match(w.document.querySelector('.pay-now').textContent,/900.000/);
  assert.equal(w.document.querySelector('#copyDue').hidden,false);
  paymentStatus='rejected';await w.V7.payment('BR-TEST');
  assert.equal(w.document.querySelector('#receiptPick').hidden,false);
  assert.equal(w.document.querySelector('#copyDue').hidden,true);
  w.V7.closePayment();
  assert.equal(w.document.querySelector('#paymentBody').textContent,'');
  assert.equal(errors.length, 0, errors.map((e) => e.message).join("\n"));
  console.log(
    "Frontend: text/brand search, on-device photo search/reset, compact filters apply/cancel/reset/range, single banner, catalog, loading, SALE, favorites, RU, bottom navigation, photo pinch/zoom/gallery, detail, cart, checkout, payment PASS",
  );
  dom.window.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
