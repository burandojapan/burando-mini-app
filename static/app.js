const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
}

const T = {
  uz: {
    search: "Mahsulot yoki brend qidiring...",
    All: "Barchasi", kids: "Bolalar",
    brands: "Brendlar", clearBrand: "Tozalash",
    shoes: "Oyoq kiyim",
    watches: "Soat",
    clothes: "Kiyim",
    beauty: "Kosmetika",
    accessories: "Aksessuar",
    view: "Ko‘rish",
    add: "Savatga",
    cart: "🛍 Savat",
    total: "Jami",
    checkout: "Buyurtma berish →",
    order: "Buyurtmani rasmiylashtirish",
    checkoutInfo: "Ma'lumotlaringizni kiriting. Keyin to‘lov yo‘riqnomasi ochiladi.",
    name: "Ismingiz",
    phone: "Telefon raqam",
    address: "Yetkazib berish manzili",
    comment: "Izoh",
    confirm: "Buyurtmani tasdiqlash",
    empty: "Savatcha bo‘sh",
    none: "Mahsulot topilmadi",
    remove: "Olib tashlash",
    success: "✅ Buyurtmangiz qabul qilindi!",
    sending: "Yuborilmoqda...",
    size: "O‘lcham",
    color: "Rang",
    selectSize: "O‘lchamni tanlang",
    selectColor: "Rangni tanlang",
    added: "Savatga qo‘shildi",
    detailAdd: "Savatga qo‘shish",
    productsTitle: "Katalog",
    heroLabel: "🇯🇵 DIRECT FROM JAPAN",
    heroTitle: "Yaponiya endi<br>yanada yaqin!",
    heroSubtitle: "Yaponiyadan original mahsulotlar",
    badge1: "✓ Original",
    badge2: "🇯🇵 Japan",
    badge3: "✈ Uzbekistan",
    footer: "Japan → Uzbekistan",
    myOrders: "Buyurtmalarim",
    myOrdersInfo: "Buyurtmalaringizni O‘zbekistonga yetib borguncha kuzating.",
    noOrders: "Hali buyurtma yo‘q",
    backupPhone: "Qo‘shimcha telefon (ixtiyoriy)",
    orderCode: "Buyurtma",
    payment: "To‘lov",
    pendingPayment: "Kutilmoqda",
    statuses: {awaiting_payment:"To‘lov kutilmoqda",received:"Buyurtma qabul qilindi",preparing_japan:"Yaponiyada tayyorlanmoqda",shipped_japan:"Yaponiyadan jo‘natildi",in_transit:"Yo‘lda",arrived_uz:"O‘zbekistonga yetib keldi",out_for_delivery:"Yetkazilmoqda",delivered:"Yetkazildi",cancelled:"Bekor qilindi"}
  },
  ru: {
    search: "Найти товар или бренд...",
    All: "Все", kids: "Детям",
    brands: "Бренды", clearBrand: "Сбросить",
    shoes: "Обувь",
    watches: "Часы",
    clothes: "Одежда",
    beauty: "Косметика",
    accessories: "Аксессуары",
    view: "Подробнее",
    add: "В корзину",
    cart: "🛍 Корзина",
    total: "Итого",
    checkout: "Оформить заказ →",
    order: "Оформление заказа",
    checkoutInfo: "Введите данные. Затем откроется инструкция по оплате.",
    name: "Ваше имя",
    phone: "Номер телефона",
    address: "Адрес доставки",
    comment: "Комментарий",
    confirm: "Подтвердить заказ",
    empty: "Корзина пуста",
    none: "Товар не найден",
    remove: "Удалить",
    success: "✅ Заказ принят!",
    sending: "Отправка...",
    size: "Размер",
    color: "Цвет",
    selectSize: "Выберите размер",
    selectColor: "Выберите цвет",
    added: "Добавлено в корзину",
    detailAdd: "Добавить в корзину",
    productsTitle: "Каталог",
    heroLabel: "🇯🇵 DIRECT FROM JAPAN",
    heroTitle: "Япония стала<br>ещё ближе!",
    heroSubtitle: "Оригинальные товары из Японии",
    badge1: "✓ Оригинал",
    badge2: "🇯🇵 Japan",
    badge3: "✈ Uzbekistan",
    footer: "Japan → Uzbekistan",
    myOrders: "Мои заказы",
    myOrdersInfo: "Отслеживайте заказ до его прибытия в Узбекистан.",
    noOrders: "Заказов пока нет",
    backupPhone: "Дополнительный телефон (необязательно)",
    orderCode: "Заказ",
    payment: "Оплата",
    pendingPayment: "Ожидается",
    statuses: {awaiting_payment:"Ожидается оплата",received:"Заказ принят",preparing_japan:"Готовится в Японии",shipped_japan:"Отправлен из Японии",in_transit:"В пути",arrived_uz:"Прибыл в Узбекистан",out_for_delivery:"Передан на доставку",delivered:"Доставлен",cancelled:"Отменён"}
  }
};

let lang = localStorage.getItem("burando_lang")==="ru" ? "ru" : "uz";
let products = [];
let cart = JSON.parse(localStorage.getItem("burando_cart_v5") || "{}");
let activeCategory = "All";
let detailProduct = null;
let detailSize = "";
let detailColorIndex = 0;
let detailQty = 1;
let detailImageIndex = 0;
let productPreviousFocus, productPreviousOverflow;

const $ = s => document.querySelector(s);
const money = (n,p) => p?.uniqlo && Number.isInteger(Number(n)) ? "$"+Number(n) : `$${Number(n).toFixed(2)}`;
const moneyUzs = n => new Intl.NumberFormat(lang === 'ru' ? 'ru-RU' : 'uz-UZ', {maximumFractionDigits:2}).format(Number(n)) + (lang === 'ru' ? ' сум' : ' so‘m');

async function load() {
  try {
    const response = (await window.b36Start) || await fetch("/api/products", { cache: "no-store", signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error("Products load error");
    window.b36Start=null;
    products = await response.json();
    window.BurandoShop?.prepare(products);
    indexUniqlo(products);
    initBrands();
    bind();
    translate();
    renderProducts();
    renderCart();
    document.querySelector('#v7Loading').hidden = true;
    for (const size of [...new Set(products.flatMap(p => p.sizes || []))]) { const option = document.createElement('option'); option.value = size; option.textContent = localSize(size); document.querySelector('#sizeFilter').append(option); }
    const params = new URLSearchParams(location.search);
    const launch=params.get('tgWebAppStartParam') || tg?.initDataUnsafe?.start_param || '';
    const item=params.get('product') || (/^BD-[0-9]{1,12}$/.test(launch) ? launch : '');
    if (item && products.some(p=>p.id===item)) openProduct(item);
    window.BurandoShop?.start();
    if (params.get('category')) setCat(params.get('category'));
  } catch (err) {
    document.querySelector("#v7LoadMessage").textContent = "Ulanib bo‘lmadi. / Не удалось подключиться.";
    document.querySelector("#v7Retry").hidden = false;
    console.error(err);
    $("#products").innerHTML = `<div class="empty">Mahsulotlarni yuklashda xatolik.</div>`;
  }
}

function bind() {
  // Japan catalog pictures can live on either of the two official image paths.
  document.addEventListener('error',e=>{
    const img=e.target;
    if(img?.tagName!=='IMG'||!['GU','UQ'].some(x=>img.src.startsWith('https://image.uniqlo.com/'+x+'/ST3/')))return;
    const match=img.src.match(/\/(jp|AsianCommon)\/imagesgoods\/(\d+)\/item\/(?:jp)?goods_(\d{2})_\2_3x4\.jpg(?:\?.*)?$/);
    if(!match||img.dataset.uqRetry===img.src)return;
    const [,folder,id,c]=match;
    const fallback='https://image.uniqlo.com/'+img.src.split('/')[3]+'/ST3/'+(folder==='jp'?'AsianCommon':'jp')+'/imagesgoods/'+id+'/item/'+(folder==='jp'?'':'jp')+'goods_'+c+'_'+id+'_3x4.jpg?width=600';
    img.dataset.uqRetry=fallback;
    img.src=fallback;
  },true);

  document.addEventListener('click', catalogAction);
  $("#clearBrand").onclick = () => {
    const current = brandButtons.find(b => b.dataset.catalogBrand === $("#brandFilter").value);
    $("#brandFilter").value = "";
    renderProducts();
    current?.focus({preventScroll:true});
  };
  $("#langBtn").onclick = () => {
    lang = lang === "uz" ? "ru" : "uz";
    localStorage.setItem("burando_lang", lang);
    translate();
    window.BurandoShop?.home();
    renderProducts();
    renderCart();
    if (detailProduct) renderProductDetail();
  };

   $("#search").oninput = searchInput;
  $("#search").onblur = saveBrand;
  $("#cartBtn").onclick = openCart;
  $("#ordersBtn").onclick = openOrders;
  $("#closeOrders").onclick = closeOrders;
  $("#ordersModal").onclick = e => { if (e.target.id === "ordersModal") closeOrders(); };
  $("#closeCart").onclick = closeCart;
  $("#drawerBackdrop").onclick = closeCart;

  $("#checkoutBtn").onclick = () => {
    if (!cartData().length) return;
    closeCart();
    $("#checkoutModal").classList.add("open");
    document.body.style.overflow = "hidden";
    window.BurandoShop?.event('checkout');
    V7.choosePayment();
  };

  $("#closeCheckout").onclick = closeCheckout;
  $("#checkoutModal").onclick = e => {
    if (e.target.id === "checkoutModal") closeCheckout();
  };

  $("#closeProduct").onclick = closeProduct;
  $("#productModal").onclick = e => {
    if (e.target.id === "productModal") closeProduct();
  };

  $("#detailQtyMinus").onclick = () => {
    detailQty = Math.max(1, detailQty - 1);
    $("#detailQty").textContent = detailQty;
  };
  $("#detailQtyPlus").onclick = () => {
    detailQty = Math.min(99, detailQty + 1);
    $("#detailQty").textContent = detailQty;
  };
  $("#detailAddBtn").onclick = addDetailToCart;
  $("#customerSocial").oninput = $("#socialNetwork").onchange = validateSocial;
  $("#checkoutForm").onsubmit = submitOrder;
}

function translate() {
  const t = T[lang];
  document.documentElement.lang = lang;
  for(const opt of $('#sizeFilter').options)if(opt.value)opt.textContent=localSize(opt.value);
  $("#langBtn").textContent = lang === "uz" ? "UZ / RU" : "RU / UZ";
  $("#cartBtn").setAttribute('aria-label',t.cart+' · '+$("#cartCount").textContent);
  $("#search").placeholder = t.search;
  $("#cartTitle").textContent = t.cart;
  $("#totalLabel").textContent = t.total;
  $("#checkoutBtn").textContent = t.checkout;
  $("#checkoutTitle").textContent = t.order;
  $("#checkoutInfo").textContent = t.checkoutInfo;
  $("#nameLabel").textContent = t.name;
  $("#phoneLabel").textContent = t.phone;
  $("#addressLabel").textContent = t.address;
  $("#commentLabel").textContent = t.comment;
  $("#confirmOrder").textContent = t.confirm;
  $("#sizeLabel").textContent = t.size;
  $("#colorLabel").textContent = t.color;
  $("#detailAddBtn").textContent = t.detailAdd;
  $("#sectionProductsTitle").textContent = t.productsTitle;
  $("#brandHeading").textContent = t.brands;
  $("#clearBrandLabel").textContent = t.clearBrand;
  $("#heroLabel").textContent = t.heroLabel;
  $("#heroTitle").innerHTML = t.heroTitle;
  $("#heroSubtitle").textContent = t.heroSubtitle;
  $("#heroBadge1").textContent = t.badge1;
  $("#heroBadge2").textContent = t.badge2;
  $("#heroBadge3").textContent = t.badge3;
  $("#footerText").textContent = t.footer;
  $("#ordersBtnText").textContent = t.myOrders;
  $("#ordersTitle").textContent = t.myOrders;
  $("#ordersInfo").textContent = t.myOrdersInfo;
  $("#socialLabel").textContent = lang==="uz" ? "Aloqa uchun profil (ixtiyoriy)" : "Профиль для связи (необязательно)";
  $("#socialNetwork").setAttribute("aria-label",lang==="uz"?"Ijtimoiy tarmoq":"Социальная сеть");
  $("#socialHint").textContent = lang==="uz" ? "Siz bilan bog‘lanishimiz uchun @username yoki profil havolasini kiriting." : "Укажите @username или ссылку на профиль, чтобы мы могли связаться с вами.";
  validateSocial();
  $("#backupPhoneLabel").textContent = t.backupPhone;
  $("#customerName").placeholder = t.name;
  $("#customerPhone").placeholder = "+998";
  $("#customerAddress").placeholder = lang === "uz" ? "Shahar, tuman, manzil" : "Город, район, адрес";
  $("#customerComment").placeholder = lang === "uz" ? "Qo‘shimcha izoh..." : "Дополнительный комментарий...";
  buildCategories();
}

// The logo row and filter sheet share the same brand selection.
const brandButtons = [...document.querySelectorAll("#brandChoices [data-catalog-brand]")];
function initBrands() {
  const brands = new Set(products.map(p => p.brand).filter(Boolean));
  for (const button of brandButtons) button.hidden = !brands.has(button.dataset.catalogBrand);
  $("#brandNav").hidden = !brandButtons.some(b => !b.hidden);
  for (const brand of brands) {
    const button = brandButtons.find(b => b.dataset.catalogBrand === brand);
    $("#brandFilter").append(new Option(button?.getAttribute("aria-label") || brand, brand));
  }
}

function syncBrandNav() {
  const brand = $("#brandFilter").value;
  const selected = brandButtons.find(b => b.dataset.catalogBrand === brand && !b.hidden);
  for (const button of brandButtons) button.setAttribute("aria-pressed", String(button === selected));
  $("#clearBrand").hidden = !brand;
  document.body.classList.toggle("brand-picked", !!brand);
  const name = selected?.getAttribute("aria-label") || brand;
  const type = activeCategory === "sale" ? "SALE" : T[lang][activeCategory];
  $("#sectionProductsTitle").textContent = name || (activeCategory === "All" ? T[lang].productsTitle : type);
  for (const button of $("#categories").children) {
    const active = (button.dataset.category || "sale") === activeCategory && !(brand && activeCategory === "All");
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
}

function buildCategories() {
  const cats = ["All", "shoes", "clothes", "kids", "watches", "beauty", "accessories"].filter(c=>c==="All"||products.some(p=>matchesCatalogCategory(p,c)));
  const t = T[lang];
  $("#categories").innerHTML = cats.map(c => `
    <button class="category-btn ${c === activeCategory ? "active" : ""}" data-category="${escAttr(c)}">
      ${t[c]}
    </button>
  `).join("");
}

function setCat(category) {
  const button = brandButtons.find(b => b.dataset.category === category && !b.hidden);
  $("#brandFilter").value = button?.dataset.catalogBrand || "";
  if (button) {
    category = "All";
    $("#favoritesFilter").classList.remove("selected");
    $("#categories").scrollLeft = 0;
  }
  if (!button && (category === "oncloud" || category === "uniqlo")) category = "All";
  const found = products.some(p=>category==='sale'?p.is_sale:matchesCatalogCategory(p,category));
  activeCategory = found ? category : 'All';
  buildCategories();
  renderProducts();
}

function title(p) {
  const localized=p?.uniqlo?.[lang];
  if(localized&&p.title_uz===p.uniqlo.name)return localized;
  return window.BurandoShop?.title(p) || p?.["title_" + lang] || p?.title || "";
}

function desc(p) {
  return p?.["desc_" + lang] || p?.description || "";
}

function colors(p) {
  return p?.["colors_" + lang] || p?.colors || [];
}

function badge(p) {
  return p?.["badge_" + lang] || "Japan";
}

function matchesCatalogCategory(p, category) {
  if (category === "All" || p.category === category) return true;
  if (category === "uniqlo") return String(p.brand || "").trim().toUpperCase() === "UNIQLO";
  if (category === "clothes") return p.category === "clothing";
  return category === "shoes" && p.category === "oncloud";
}

function singleSize(p){
  return p?.sizes?.length===1 && /^(one[ -]?size|free(?: size)?|osfa|os|универсальный)$/i.test(p.sizes[0].trim());
}
function sizeSystem(p){
  if(!['shoes','oncloud'].includes(p.category)||!p.sizes?.length)return '';
  if(p.sizes.every(v=>Number(v)>=15&&Number(v)<=33))return 'JP';
  if(p.sizes.every(v=>parseFloat(v)>=34&&parseFloat(v)<55))return 'EU';
  return '';
}
function localSize(value){
  if(/^(one[ -]?size|free(?: size)?|osfa|os|универсальный)$/i.test(value))return lang==='ru'?'Единый размер':'Yagona o‘lcham';
  const ru=lang==='ru';
  return String(value).replace('首周り',ru?'Ворот ':'Yoqa ').replace('着丈',ru?'Длина ':'Uzunlik ')
    .replace(/ヶ月/g,ru?' мес.':' oy').replace(/歳/g,ru?' лет':' yosh').replace(/cm/g,ru?' см':' sm');
}
function catalogText(value) {
  return String(value).normalize('NFKC').toLowerCase().replace(/[‘’ʻʼ`'´]/g,'').replace(/ё/g,'е').replace(/(\d),(\d)/g,'$1.$2').replace(/[^\p{L}\p{N}.]+/gu,' ').trim();
}
const searchIndex=new WeakMap();
const aliasesForSearch=new Map([
  ['найки','nike'],['nayk','nike'],['nikey','nike'],['asiks','asics'],['оницука','onitsuka'],['onitska','onitsuka'],['onitsuko','onitsuka'],['онклауд','oncloud'],['klaud','cloud'],['saloman','salomon'],['uniklo','uniqlo'],['yuniklo','uniqlo'],['berkenstok','birkenstock'],['найк','nike'],['адидас','adidas'],['асикс','asics'],['юникло','uniqlo'],['уникло','uniqlo'],
  ['саломон','salomon'],['оницука','onitsuka'],['тайгер','tiger'],['кроссовки','sneakers'],
  ['кроссовка','sneakers'],['krossovka','sneakers'],['krasovka','sneakers'],['krossovkalar','sneakers'],
  ['футболка','t shirt'],['futbolka','t shirt'],['kurtka','jacket'],['куртка','jacket'],
  ['черный','black'],['черная','black'],['черные','black'],['qora','black'],
  ['oq','white'],['белая','white'],['белый','white'],['белые','white']
]);
function matchesSearch(p,terms){
  let entry=searchIndex.get(p);
  if(!entry){
    const shoes=['shoes','oncloud'].includes(p.category);
    const name=catalogText([p.title_uz,p.title_ru,p.brand,p.id].join(' '));
    const text=catalogText([name,p.desc_uz,p.desc_ru,p.searchExtras,...(p.colors_uz||[]),...(p.colors_ru||[]),
      shoes?'oyoq kiyim обувь':'',shoes&&!/boot|loafer|sandal|slipper|brogue/i.test(name)?'sneakers':''].join(' '));
    entry={text,compact:name.replace(/\s/g,''),words:new Set(text.split(' ')),brand:catalogText(p.brand||'')};
    searchIndex.set(p,entry);
  }
  if(terms.length===2&&terms[0]==='bd')return p.id.toLowerCase()==='bd-'+terms[1];
  return terms.every(t=>{
    if(t==='gu'||t==='on')return entry.brand===t;
    if(/^(?:xs|s|m|l|xl|xxl|[2-5]xl)$/.test(t))return p.sizes?.some(v=>v.toLowerCase()===t);
    if(/^\d+(?:\.\d+)?$/.test(t))return entry.words.has(t)||p.sizes?.some(v=>Number(v)===Number(t))||entry.compact.endsWith('bd'+t);
    const alt=aliasesForSearch.get(t);
    return (t.length<=2?entry.words.has(t):entry.text.includes(t)||entry.compact.includes(t))||
      !!alt&&(entry.text.includes(alt)||entry.compact.includes(alt.replace(/\s/g,'')));
  });
}
const uqAudience = {
  men:['Erkaklar','Мужчины'],women:['Ayollar','Женщины'],unisex:['Uniseks','Унисекс'],
  kids:['Bolalar','Дети'],baby:['Chaqaloqlar','Малыши']
};
const uqKinds = {
  outer:['Ustki kiyim','Верхняя одежда'],tees:['Futbolkalar','Футболки'],shirts:['Ko‘ylak va polo','Рубашки и поло'],
  knit:['Trikotaj','Трикотаж'],sweat:['Hudi va svitshot','Худи и свитшоты'],pants:['Shim va jinsi','Брюки и джинсы'],
  dress:['Ko‘ylak va yubka','Платья и юбки'],inner:['Ichki kiyim','Бельё'],socks:['Paypoqlar','Носки'],
  home:['Uy kiyimi','Для дома'],goods:['Aksessuarlar','Аксессуары'],footwear:['Oyoq kiyim','Обувь']
};
function uqLabel(pair){return pair?.[lang==='ru'?1:0]||'';}
function uqFilters(){
  const visible=$("#brandFilter").value==='UNIQLO';
  $("#uniqloFilters").hidden=!visible;
  const who=$("#uqWho"), what=$("#uqWhat");
  if(!visible){who.value=what.value='';return;}
  function options(el, labels, heading, values) {
    const value=el.value;
    el.innerHTML='<option value="">'+heading+'</option>'+Object.entries(labels)
      .filter(([key])=>values.has(key))
      .map(([key,pair])=>'<option value="'+key+'">'+uqLabel(pair)+'</option>').join('');
    el.value=values.has(value)?value:'';
    el.setAttribute('aria-label',heading);
    el.onchange=()=>renderProducts();
  }
  // Facet choices come from the full catalog, independent of the current price/size filter.
  options(who,uqAudience,uqLabel(['Kim uchun','Для кого']),uqAvailable.who);
  options(what,uqKinds,uqLabel(['Barcha turlar','Все виды']),uqAvailable.kinds[who.value]||uqAvailable.all);
}
const uqAvailable={who:new Set(),all:new Set(),kinds:{}};
function indexUniqlo(rows){
  for(const p of rows){
    const item=p.uniqlo;
    if(!item)continue;
    const {who,kind,ref}=item;
    uqAvailable.who.add(who);
    uqAvailable.all.add(kind);
    (uqAvailable.kinds[who]??=new Set()).add(kind);
    if(who==='unisex')for(const w of ['men','women'])(uqAvailable.kinds[w]??=new Set()).add(kind);
    p.searchExtras=[p.searchExtras,ref,item.uz,item.ru,who,kind,...(uqKinds[kind]||[]),...(uqAudience[who]||[])].join(' ');
  }
}
let catalogPageIndex=0, catalogFilterKey='', catalogResultCount=0;
function catalogWindow(list,terms){
  const size=36;
  const key=JSON.stringify([activeCategory,terms,$('#favoritesFilter').classList.contains('selected'),
    ...['brandFilter','sizeFilter','minPrice','maxPrice','sortProducts','uqWho','uqWhat'].map(k=>$('#'+k).value)]);
  if(key!==catalogFilterKey){catalogPageIndex=0;catalogFilterKey=key;}
  catalogResultCount=list.length;
  const pages=Math.ceil(list.length/size), pager=$('#catalogPager');
  catalogPageIndex=Math.min(catalogPageIndex,Math.max(0,pages-1));
  pager.hidden=pages<=1;
  if(pages>1){
    const move=i=>{
      catalogPageIndex=Math.max(0,Math.min(pages-1,i));
      renderProducts();
      $('#products').scrollIntoView?.({block:'start'});
    };
    const prev=$('#catalogPrev'),next=$('#catalogNext'),select=$('#catalogPage');
    prev.disabled=catalogPageIndex===0;next.disabled=catalogPageIndex===pages-1;
    prev.setAttribute('aria-label',uqLabel(['Oldingi sahifa','Предыдущая страница']));
    next.setAttribute('aria-label',uqLabel(['Keyingi sahifa','Следующая страница']));
    select.setAttribute('aria-label',uqLabel(['Sahifa','Страница']));
    select.innerHTML=Array.from({length:pages},(_,i)=>'<option value="'+i+'">'+(i*size+1)+'–'+Math.min(list.length,(i+1)*size)+' / '+list.length+'</option>').join('');
    select.value=String(catalogPageIndex);
    prev.onclick=()=>move(catalogPageIndex-1);
    next.onclick=()=>move(catalogPageIndex+1);
    select.onchange=()=>move(Number(select.value));
  }
  return list.slice(catalogPageIndex*size,(catalogPageIndex+1)*size);
}
// Keep each 10-minute order stable while paging. Never persist raw search text.
const homePeriod=600000;
const homeAccount=globalThis.Telegram?.WebApp?.initDataUnsafe?.user?.id || 'browser';
const recentKey=homeAccount==='browser'?'br_recent':'br_recent:'+homeAccount;
const interestsKey='br_interests:'+homeAccount;
function readHomeArray(key){
  try{
    const value=JSON.parse(localStorage.getItem(key)||'[]');
    if(Array.isArray(value))return value.slice(0,24);
  }catch{}
  return [];
}
function recentViews(){return readHomeArray(recentKey);}
const homeInterests=readHomeArray(interestsKey).filter(x=>typeof x?.brand==='string' && Number.isFinite(x.at));
let homeOrder, pendingBrand, searchDelay;
function saveBrand(){
  clearTimeout(searchDelay);
  if(!pendingBrand)return;
  const brand=pendingBrand;
  pendingBrand=null;
  const previous=homeInterests.findIndex(x=>x.brand===brand);
  if(previous>=0)homeInterests.splice(previous,1);
  homeInterests.unshift({brand,at:Date.now()});
  homeInterests.splice(5);
  try{localStorage.setItem(interestsKey,JSON.stringify(homeInterests));}catch{}
  homeOrder=null;
}
function searchInput(){
  const terms=catalogText($('#search').value).split(/\s+/).filter(Boolean);
  if(!terms.length)saveBrand();
  clearTimeout(searchDelay);
  pendingBrand=null;
  if(terms.some(t=>t==='on'||t==='gu'||/\p{L}{3}/u.test(t))){
    const counts=new Map();
    let total=0;
    for(const p of products){
      if(!p.brand||!matchesSearch(p,terms))continue;
      counts.set(p.brand,(counts.get(p.brand)||0)+1);
      total++;
    }
    for(const [brand,n] of counts){
      if(n>=total*0.8){pendingBrand=brand;break;}
    }
    if(pendingBrand)searchDelay=setTimeout(saveBrand,550);
  }
  renderProducts();
}
function homeSlot(){return Math.floor(Date.now()/homePeriod);}
function homeShuffle(items,slot){
  let seed=(slot^0x93ac8f35)>>>0;
  for(let i=items.length-1;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const j=Math.floor(seed/4294967296*(i+1));
    [items[i],items[j]]=[items[j],items[i]];
  }
}
function forYou(list){
  const slot=homeSlot();
  const paging=catalogPageIndex>0 && catalogResultCount===list.length;
  if(!homeOrder||homeOrder.ids.size!==list.length||(!paging&&slot!==homeOrder.slot)){
    const recent=recentViews(), weights=new Map();
    for(const p of list){
      const i=recent.indexOf(p.id);
      const signal=(V7.favorites.has(p.id)?2:0)+(i<0?0:3/(1+i));
      if(signal&&p.brand)weights.set(p.brand,(weights.get(p.brand)||0)+signal);
    }
    const preferred=homeInterests.filter(x=>Date.now()-x.at<14*86400000).map(x=>x.brand);
    const viewed=[...weights.keys()].sort((a,b)=>weights.get(b)-weights.get(a));
    homeShuffle(list,slot);
    const groups=new Map();
    for(const p of list){
      if(!groups.has(p.brand))groups.set(p.brand,[]);
      groups.get(p.brand).push(p);
    }
    const likes=[...new Set([...preferred,...viewed])].filter(b=>groups.has(b)).slice(0,3);
    const discovery=[...groups.keys()].filter(b=>!likes.includes(b));
    homeShuffle(discovery,slot+17);
    const first=[], used=new Set();
    // Alternate interest and discovery slots. Give the latest search priority.
    let turn=0;
    for(let i=0;i<Math.min(36,list.length);i++){
      let pick;
      if(likes.length && i%2===0){
        const brand=i%4===0?likes[0]:likes[(i>>2)%likes.length];
        pick=groups.get(brand).pop();
      }
      while(!pick && discovery.length){
        const brand=discovery.shift(), pool=groups.get(brand);
        pick=pool.pop();
        if(pool.length)discovery.push(brand);
      }
      for(let j=0;!pick&&j<likes.length;j++)pick=groups.get(likes[turn++%likes.length]).pop();
      if(!pick)break;
      first.push(pick);used.add(pick.id);
    }
    const ordered=first.concat(list.filter(p=>!used.has(p.id)));
    homeOrder={slot,ids:new Map(ordered.map((p,i)=>[p.id,i]))};
  }
  list.sort((a,b)=>homeOrder.ids.get(a.id)-homeOrder.ids.get(b.id));
}
function personalHome(){
  return $('#sortProducts').value==='personal' && activeCategory==='All' && !$('#search').value.trim() &&
    !$('#favoritesFilter').classList.contains('selected') &&
    !['brandFilter','sizeFilter','minPrice','maxPrice','uqWho','uqWhat'].some(id=>$('#'+id).value);
}
let homeRetry;
function refreshHomeOrder(){
  clearTimeout(homeRetry);
  if(document.hidden||!homeOrder||homeOrder.slot===homeSlot()||catalogPageIndex||!personalHome())return;
  if(document.querySelector('.modal.open,dialog[open],.search-mode,.photo-results,#products :focus-within')||
     document.body.style.overflow==='hidden'||window.scrollY>100){
    homeRetry=setTimeout(refreshHomeOrder,5000);
    return;
  }
  renderProducts();
}
function scheduleHome(){
  setTimeout(()=>{scheduleHome();refreshHomeOrder();},homePeriod-Date.now()%homePeriod+20);
}
if(typeof window!=='undefined'){
scheduleHome();
window.addEventListener('pageshow',refreshHomeOrder);
window.addEventListener('pagehide',saveBrand);
document.addEventListener('visibilitychange',()=>document.hidden?saveBrand():refreshHomeOrder());
}
function renderProducts() {
  uqFilters();
  const who=$('#uqWho').value, what=$('#uqWhat').value;
  const terms = catalogText($("#search").value).replace(/\b(mexico|gel|airmax)(\d+)/g,'$1 $2').replace(/\bairmax\b/g,'air max').split(/\s+/).filter(Boolean);
  const t = T[lang];

  const list = products.filter(p => {
    if(who && p.uniqlo?.who!==who && !(p.uniqlo?.who==='unisex' && ['men','women'].includes(who)))return false;
    if(what && p.uniqlo?.kind!==what)return false;
    if(!matchesCatalogCategory(p, activeCategory))return false;
    if(!terms.length)return true;
    return matchesSearch(p,terms);
  });

  if(personalHome())forYou(list);
  const page=catalogWindow(list,terms);
  $("#products").innerHTML = list.length ? page.map((p,i) => `
    <article class="product-card" data-product-id="${escAttr(p.id)}" data-open-product="${escAttr(p.id)}">
      <div class="product-image-wrap">
        <img src="${escAttr(p.image)}" alt="${escAttr(title(p))}" loading="${i<2?'eager':'lazy'}" decoding="async">
      </div>
      <div class="product-info">
        <h3><button type="button" class="card-link" data-open-product="${escAttr(p.id)}">${esc(title(p))}</button></h3>
        <span class="product-price">${money(p.price,p)}</span>
      </div>
    </article>
  `).join("") : `<div class="empty">${t.none}</div>`;
  if(!list.length&&terms.length&&window.Stylist?.closeNames){
    const near=Stylist.closeNames(terms.join(' '),products.filter(p=>matchesCatalogCategory(p,activeCategory)&&(!who||p.uniqlo?.who===who)&&(!what||p.uniqlo?.kind===what)));
    if(near.length){
      const root=$("#products .empty"),label=document.createElement('p');
      label.textContent=lang==='ru'?'Возможно, вы искали':'O‘xshash nomlar';root.append(label);
      for(const p of near){
        const b=document.createElement('button');b.type='button';b.className='c36-btn';b.dataset.openProduct=p.id;
        b.textContent=title(p)+' · '+money(p.price,p);root.append(b);
      }
    }
  }
}

function openProduct(id, preview) {
  if (!$("#productModal").classList.contains("open")) {
    productPreviousFocus = document.activeElement;
    productPreviousOverflow = document.body.style.overflow;
  }
  detailProduct = products.find(p => p.id === id);
  if (!detailProduct) return;
  detailSize = "";
  detailColorIndex = detailProduct.colors_uz?.length===1 ? 0 : -1;
  try{localStorage.setItem(recentKey,JSON.stringify([id,...recentViews().filter(x=>x!==id)].slice(0,24)));}catch{}
  window.BurandoShop?.event('view',detailProduct.id);
  detailQty = 1;
  detailImageIndex = 0;
  const initialPhoto = detailProduct.color_images?.[colors(detailProduct)[detailColorIndex]];
  if(initialPhoto) detailImageIndex = Math.max(0,detailProduct.images.indexOf(initialPhoto));
  if(preview && detailProduct.images?.includes(preview)){
    detailImageIndex=detailProduct.images.indexOf(preview);
    const match=colors(detailProduct).findIndex(c=>detailProduct.color_images?.[c]===preview);
    if(match>=0)detailColorIndex=match;
  }
  const hint=$("#photoLoading");
  if(hint)hint.hidden=true;
  renderProductDetail();
  $("#productModal").classList.add("open");
  document.body.style.overflow = "hidden";
  $(".product-detail-body").scrollTop = 0;
  $("#closeProduct").focus({preventScroll:true});
  tg?.HapticFeedback?.impactOccurred("light");
}

// Only the open item needs its supplier gallery. No extra calls for the catalog grid.
const galleryRequests = new WeakMap();
function updatePhotoCount() {
  const label = $("#detailPhotoCount");
  if (!label) return;
  const n=detailProduct?.images?.length||0;
  label.hidden=n<2;
  label.textContent=label.hidden?"":(detailImageIndex+1)+" / "+n;
  const strip=$("#detailThumbs"), chosen=strip?.querySelector?.(".active");
  if(chosen && strip.clientWidth)strip.scrollLeft=chosen.offsetLeft-strip.offsetLeft-(strip.clientWidth-chosen.offsetWidth)/2;
}
function renderSourceDetails(){
  const p=detailProduct, box=$("#sourceDetails");
  if(!p||!box)return;
  const info=p.supplierInfo?.[lang]||[];
  box.hidden=!info.length;
  box.textContent=info.join("\n");
}
function showSupplierLink(p) {
  const a=$("#supplierGallery");
  if(!a)return;
  a.hidden=true;
  if(!/^E\d{6}-\d{3}\/\d{2}$/.test(p.uniqlo?.ref))return;
  const color=p.image?.match(/\/item\/(?:jp)?goods_(\d{2})_/)?.[1];
  a.href='https://www.uniqlo.com/jp/ja/products/'+p.uniqlo.ref+(color?'?colorDisplayCode='+color:'');
  a.textContent=lang==='ru'?'Фото и характеристики на сайте UNIQLO ↗':'UNIQLO’da rasmlar va xususiyatlarni ko‘rish ↗';
  a.hidden=false;
}
function addSupplierImages(p, info) {
  if(!p.uniqlo || info?.ref!==p.uniqlo.ref || !Array.isArray(info.images))return false;
  const known=new Set(p.images.map(u=>u.split('?')[0]));
  const extra=info.images.slice(0,40).filter(u=>{
    if(!/^https:\/\/image\.uniqlo\.com\/UQ\/ST3\/(?:jp|AsianCommon)\/imagesgoods\/\d{6,9}\/(?:sub|feature)\/(?:jp)?goods_\d{6,9}_(?:sub|feature)\d+(?:_3x4)?\.jpg\?width=900$/.test(u))return false;
    const key=u.split('?')[0];if(known.has(key))return false;
    known.add(key);return true;
  });
  const current=p===detailProduct?p.images[detailImageIndex]:null;
  p.images.splice(1,0,...extra);
  p.supplierInfo=info.facts;
  if(p===detailProduct){
    if(current)detailImageIndex=Math.max(0,p.images.indexOf(current));
    renderSourceDetails();
    if(extra.length)renderProductPhotos();
  }
  return true;
}
// Some regional listings provide only a colour cover in their public HTML.
// Use the same product number as the displayed cover and the standard UNIQLO
// image slots. Never put a missing resource or a swatch into the gallery.
function officialPhoto(p,slot) {
  const ref=/^E(\d{6})-(\d{3})\/\d{2}$/.exec(p.uniqlo?.ref);
  const cover=/^https:\/\/image\.uniqlo\.com\/UQ\/ST3\/(?:jp|AsianCommon)\/imagesgoods\/(\d{6}(?:\d{3})?)\/item\/(?:jp)?goods_\d{2}_\1_3x4\.jpg(?:\?.*)?$/.exec(p.image);
  if(!ref||!cover||ref[1]+(ref[2]==='000'?'':ref[2])!==cover[1])return '';
  if(!/^(?:j|a|f)[1-9]\d?$/.test(slot))return '';
  const id=cover[1], jp=slot[0]!=='a', feature=slot[0]==='f';
  const folder=feature?'feature':'sub';
  return 'https://image.uniqlo.com/UQ/ST3/'+(jp?'jp':'AsianCommon')+'/imagesgoods/'+id+'/'+folder+'/'+(jp?'jp':'')+'goods_'+id+'_'+folder+slot.slice(1)+(feature?'':'_3x4')+'.jpg?width=900';
}
function photoReady(url) {
  if(!url)return Promise.resolve(false);
  return new Promise(resolve=>{
    const img=new Image();
    const finish=ok=>{clearTimeout(clock);img.onload=img.onerror=null;resolve(ok);};
    const clock=setTimeout(()=>finish(false),5200);
    img.referrerPolicy='no-referrer';
    img.decoding='async';
    img.onload=()=>finish(img.naturalWidth>=240&&img.naturalHeight>=200);
    img.onerror=()=>finish(false);
    img.src=url;
  });
}
async function supplementGallery(p){
  const slots=['j3','a11','f1','a14','a17','j6'];
  const following={j3:'j4',j4:'j5',j6:'j7',a11:'a12',a14:'a15',a17:'a18',f1:'f2',f2:'f3',f3:'f4',f4:'f5'};
  const found=[];
  const lane=async()=>{
    while(slots.length&&p===detailProduct){
      const slot=slots.shift();
      const url=officialPhoto(p,slot);
      if(!url||!await photoReady(url))continue;
      found.push(url);
      if(following[slot])slots.push(following[slot]);
    }
  };
  await Promise.all([lane(),lane(),lane()]);
  if(p!==detailProduct||!found.length)return false;
  return addSupplierImages(p,{ref:p.uniqlo.ref,images:found.sort(),facts:p.supplierInfo});
}
async function loadProductGallery(p){
  if(!p.uniqlo||!/^BD-\d{6}$/.test(p.id)||!p.images?.length||galleryRequests.has(p))return;
  if(p.images.some(u=>/\/(sub|feature)\//.test(u)))return;
  galleryRequests.set(p,true);
  const hint=$("#photoLoading");
  if(hint){
    hint.hidden=false;
    hint.textContent=lang==='ru'?'Загружаем дополнительные фото…':'Qo‘shimcha rasmlar yuklanmoqda…';
  }
  try{
    if(window.BurandoLiveStore?.active){
      try{
        const response=await fetch('/api/uniqlo/'+p.id,{signal:AbortSignal.timeout(3800)});
        if(response.ok) addSupplierImages(p,await response.json());
      }catch{ /* Colour thumbnails remain available while loading detail shots. */ }
    }
    if(!p.images.some(u=>/\/(sub|feature)\//.test(u)) && !await supplementGallery(p))galleryRequests.delete(p);
  }catch{galleryRequests.delete(p);}
  finally{if(hint&&detailProduct===p)hint.hidden=true;}
}
function renderProductPhotos() {
  const imgs = detailProduct.images?.length ? detailProduct.images : [detailProduct.image];
  $("#detailThumbs").innerHTML = imgs.map((img, i) => `
    <button type="button" class="detail-thumb ${i === detailImageIndex ? "active" : ""}" data-detail-image="${i}" aria-label="${lang==='ru'?'Фото':'Rasm'} ${i+1}" aria-pressed="${i === detailImageIndex}">
      <img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${escAttr(img)}" alt="">
    </button>
  `).join("");

  updatePhotoCount();
  document.dispatchEvent?.(new Event("burando:gallery"));
}

function renderProductDetail() {
  if (!detailProduct) return;
  const t = T[lang];
  const imgs = detailProduct.images?.length ? detailProduct.images : [detailProduct.image];
  const colorList = colors(detailProduct);

  $("#detailCode").textContent = detailProduct.id;
  $("#detailTitle").textContent = title(detailProduct);
  $("#detailPrice").textContent = money(detailProduct.price,detailProduct);
  $("#detailDesc").textContent = desc(detailProduct);
  $("#detailBadge").textContent = `🇯🇵 ${badge(detailProduct)}`;
  $("#detailMainImage").src = imgs[detailImageIndex] || imgs[0];
  $("#detailMainImage").alt = title(detailProduct);
  $("#detailQty").textContent = detailQty;
  $("#detailAddBtn").textContent = t.detailAdd;

  renderProductPhotos();
  showSupplierLink(detailProduct);
  renderSourceDetails();
  const offer=$('#sourceDeal');
  if(offer){
    offer.hidden=!detailProduct.is_sale;
    offer.textContent=dealLabel(detailProduct)+(detailProduct.is_sale&&!detailProduct.discount_percent?(lang==='ru'?' · Прежняя цена не указана':' · Eski narx ko‘rsatilmagan'):'');
  }
  $('#sourceChoices').hidden=true;
  refreshOfficialPhotos(detailProduct);
  loadProductGallery(detailProduct);

  const sizes = detailProduct.sizes || [];
  $("#sizeBlock").style.display = sizes.length ? "block" : "none";
  $("#selectedSizeText").textContent = localSize(detailSize) || t.selectSize;
  $("#sizeOptions").innerHTML = sizes.map(size => `
    <button class="variant-btn ${size === detailSize ? "active" : ""}" type="button" aria-pressed="${size === detailSize}" data-detail-size="${escAttr(size)}">
      ${esc(localSize(size))}
    </button>
  `).join("");

  $("#colorBlock").style.display = colorList.length ? "block" : "none";
  $("#selectedColorText").textContent = colorList[detailColorIndex] || t.selectColor;
  $("#colorOptions").innerHTML = colorList.map((color, index) => `
    <button type="button" class="variant-btn ${index === detailColorIndex ? "active" : ""}" data-detail-color="${index}" aria-pressed="${index === detailColorIndex}">
      ${esc(window.BurandoShop?.color(color) || color)}
    </button>
  `).join("");
  variantState();
  updateColorPhotoNote();
}

function updateColorPhotoNote() {
  const note = $("#detailColorPhotoNote"), color = colors(detailProduct)[detailColorIndex];
  window.BurandoShop?.selection();
  note.hidden = !color || !!detailProduct?.color_images?.[color];
  note.textContent = lang === 'ru' ? 'Фото выбранного цвета пока не добавлено. В галерее — общие фото товара.' : 'Tanlangan rang rasmi hali biriktirilmagan. Galereyada mahsulotning umumiy rasmlari.';
}

function selectDetailImage(index) {
  const imgs = detailProduct?.images?.length ? detailProduct.images : [detailProduct?.image];
  if (!imgs[index]) return;
  detailImageIndex = index;
  $("#detailMainImage").src = imgs[index];
  document.querySelectorAll(".detail-thumb").forEach((el, i) => { el.classList.toggle("active", i === index); el.setAttribute('aria-pressed',String(i===index)); });
  updatePhotoCount();
  // Browsing the photo gallery must not overwrite a deliberate choice.
  updateColorPhotoNote();
}

function selectSize(size) {
  if(!detailProduct?.sizes?.includes(size))return;
  const valid=detailProduct.supplier?.matrix?.[colors(detailProduct)[detailColorIndex]];
  if(Array.isArray(valid)&&!valid.includes(size))return;
  detailSize = size;
  $("#selectedSizeText").textContent = localSize(size);
  document.querySelectorAll("#sizeOptions .variant-btn").forEach(el => {
    el.classList.toggle("active", el.dataset.detailSize===size);
    el.setAttribute('aria-pressed',String(el.dataset.detailSize===size));
  });
  window.BurandoShop?.selection();
}

function selectColor(index) {
  const list = colors(detailProduct);
  if (!list[index]) return;
  detailColorIndex = index;
  $("#sizeGuide .b-result")?.replaceChildren();
  variantState();
  presentAlternatives(detailProduct);
  $("#selectedColorText").textContent = list[index] || "";
  document.querySelectorAll("#colorOptions .variant-btn").forEach((el, i) => {el.classList.toggle("active", i === index);el.setAttribute('aria-pressed',String(i===index));});
  const photo = detailProduct.color_images?.[list[index]];
  if (photo) selectDetailImage(detailProduct.images.indexOf(photo));
  else if(detailProduct.images?.length) selectDetailImage(0);
  updateColorPhotoNote();
}

function closeProduct() {
  if (!$("#imageViewer").hidden) return;
  $("#productModal").classList.remove("open");
  window.Boutique?.stop();
  detailProduct = null;
  document.body.style.overflow = productPreviousOverflow || "";
  productPreviousFocus?.focus({preventScroll:true});
}

function addDetailToCart() {
  if (!detailProduct) return;
  if (window.BurandoShop && !window.BurandoShop.check()) return;
  const chosen=colors(detailProduct)[detailColorIndex];
  const valid=detailProduct.supplier?.matrix?.[chosen];
  if(Array.isArray(valid)&&!valid.includes(detailSize))return showToast(T[lang].selectSize);
  if (!window.BurandoShop && detailProduct.sizes?.length && !detailSize) return showToast(T[lang].selectSize);
  if (!window.BurandoShop && colors(detailProduct).length && !colors(detailProduct)[detailColorIndex]) return showToast(T[lang].selectColor);
  const color = colors(detailProduct)[detailColorIndex] || "";
  const key = lineKey(detailProduct.id, detailSize, color);

  if (!cart[key]) {
    cart[key] = {
      id: detailProduct.id,
      qty: 0,
      size: detailSize,
      color
    };
  }
  cart[key].qty = Math.min(99, cart[key].qty + detailQty);
  save();
  renderCart();
  window.BurandoShop?.event('basket',detailProduct.id);
  showToast(T[lang].added);
  tg?.HapticFeedback?.notificationOccurred("success");
  closeProduct();
}

function lineKey(id, size, color) {
  return `${id}__${size || "-"}__${color || "-"}`;
}

function save() {
  localStorage.setItem("burando_cart_v5", JSON.stringify(cart));
}

function cartData() {
  return Object.entries(cart).map(([key, line]) => {
    if (typeof line === "number") line = { id: key, qty: line, size: "", color: "" };
    const p = products.find(x => x.id === line.id);
    return p ? { ...p, ...line, image:p.color_images?.[line.color] || p.image, key } : null;
  }).filter(Boolean);
}

function changeQty(key, delta) {
  if (!cart[key]) return;
  cart[key].qty = (cart[key].qty || 0) + delta;
  if (cart[key].qty <= 0) delete cart[key];
  save();
  renderCart();
}

function removeItem(key) {
  delete cart[key];
  save();
  renderCart();
}

function renderCart() {
  const list = cartData();
  const t = T[lang];
  const count = list.reduce((sum, x) => sum + x.qty, 0);
  const total = list.reduce((sum, x) => sum + x.price * x.qty, 0);

  $("#cartCount").textContent = count;
  $("#cartBtn").setAttribute("aria-label",T[lang].cart+" · "+count);
  const totalUzs=window.BurandoShop?.uzs(total);
  $("#cartTotal").innerHTML = `${money(total,list.every(x=>x.uniqlo)?list[0]:null)}${totalUzs!=null?`<small class="cart-uzs">≈ ${esc(moneyUzs(totalUzs))}</small>`:''}`;
  $("#checkoutBtn").disabled = !count;
  window.BurandoShop?.cart(count);

  $("#cartItems").innerHTML = list.length ? list.map(x => `
    <div class="cart-item">
      <img class="cart-item-image" src="${escAttr(x.image)}" alt="">
      <div class="cart-item-body">
        <h4>${esc(title(x))}</h4>
        <div class="cart-meta">
          ${x.size ? `<span>${esc(t.size)}: <b>${esc(x.size)}</b></span>` : ""}
          ${x.color ? `<span>${esc(t.color)}: <b>${esc(window.BurandoShop?.color(x.color)||x.color)}</b></span>` : ""}
        </div>
        <div class="qty">
          <button data-cart-key="${escAttr(x.key)}" data-cart-delta="-1">−</button>
          <b>${x.qty}</b>
          <button data-cart-key="${escAttr(x.key)}" data-cart-delta="1">+</button>
        </div>
        <button class="remove" data-remove-item="${escAttr(x.key)}">${t.remove}</button>
      </div>
      <b class="cart-line-total">${money(x.price * x.qty,x)}</b>
    </div>
  `).join("") : `<div class="empty">${t.empty}</div>`;
}

function openCart() {
  $("#cartDrawer").classList.add("open");
  $("#drawerBackdrop").classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeCart() {
  $("#cartDrawer").classList.remove("open");
  $("#drawerBackdrop").classList.remove("open");
  document.body.style.overflow = "";
}

function closeCheckout() {
  $("#checkoutModal").classList.remove("open");
  document.body.style.overflow = "";
}

function validateSocial() {
  const field = $("#customerSocial"), network = $("#socialNetwork");
  const raw = field.value.trim();
  field.setCustomValidity("");
  if (!raw) return "";
  const link = raw.match(/^(?:https?:\/\/)?(?:www\.)?(instagram\.com|t\.me|telegram\.me)\/@?([\w.]+)\/?(?:[?#]\S*)?$/i);
  if (link) network.value = link[1].toLowerCase()==="instagram.com" ? "Instagram" : "Telegram";
  const handle = link ? link[2] : raw.replace(/^@/,"");
  const ig = network.value==="Instagram";
  if (!(ig ? /^(?!\.)(?!.*\.\.)(?!.*\.$)[\w.]{1,30}$/ : /^[a-zA-Z][\w]{0,31}$/).test(handle)
      || (ig ? /^(p|reel|reels|stories|explore|accounts|direct)$/i : /^(joinchat|share|addstickers|proxy|s)$/i).test(handle)) {
    field.setCustomValidity(lang==="uz" ? "Tanlangan tarmoq uchun @username yoki profil havolasini tekshiring." : "Проверьте @username или ссылку на профиль выбранной сети.");
    return "";
  }
  return network.value + ": https://" + (ig ? "www.instagram.com/" : "t.me/") + handle;
}

async function submitOrder(e) {
  e.preventDefault();
  const t = T[lang];
  const contact = validateSocial();
  if (!$("#customerSocial").reportValidity()) return;
  const comment = [contact, $("#customerComment").value.trim()].filter(Boolean).join("\n");
  if (comment.length > 500) {
    showToast(lang==="uz" ? "Izohni qisqartiring. Profil bilan birga 500 belgigacha." : "Сократите комментарий до 500 символов вместе с профилем.");
    $("#customerComment").focus();
    return;
  }
  const btn = $("#confirmOrder");
  btn.disabled = true;
  btn.textContent = t.sending;

  const items = cartData().map(x => ({
    id: x.id,
    title: title(x),
    qty: x.qty,
    price: x.price,
    price_uzs: null,
    size: x.size || "",
    color: x.color || ""
  }));

  const total = items.reduce((sum, x) => sum + x.price * x.qty, 0);
  const payload = {
    customer_name: $("#customerName").value.trim(),
    phone: $("#customerPhone").value.trim(),
    backup_phone: $("#customerBackupPhone").value.trim(),
    address: $("#customerAddress").value.trim(),
    comment,
    items,
    total,
    total_uzs:null,
    language: lang,
    init_data: tg?.initData || ""
  };

  try {
    if (!document.querySelector('#splitConsent')?.checked) throw Error(V7.text('To‘lov shartlarini tasdiqlang','Подтвердите условия оплаты'));
    const quote = await V7.ensureSplitQuote(items, total);
    payload.quote_token = quote.quote_token;
    payload.payment_plan = quote.payment_plan;
    if (quote.promo_code) payload.promo_code=quote.promo_code;
    payload.telegram_link_token = await window.BurandoTelegramLink?.checkoutToken() || "";
  } catch (err) {
    showToast(err.message); btn.disabled = false; btn.textContent = T[lang].confirm || "Buyurtmani tasdiqlash"; return;
  }
  const pending = await V7.pending({...payload, init_data: '', quote_token: undefined});
  const freshQuoteToken = payload.quote_token;
  if (!pending.quote_token) { pending.quote_token = payload.quote_token; localStorage.setItem('burando_pending_checkout',JSON.stringify(pending)); }
  payload.quote_token = pending.quote_token;
  payload.lookup_token = pending.lookup_token;
  payload.idempotency_key = pending.idempotency_key;
  try {
    const response = await fetch("/api/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok) {
      if(response.status===409 && String(data.detail).includes('Hisob muddati')) {
        pending.quote_token=freshQuoteToken;localStorage.setItem('burando_pending_checkout',JSON.stringify(pending));
      }
      throw new Error(data.detail || "Error");
    }

    V7.remember(data.order_code, pending.lookup_token);
    if ($("#promoCode")) $("#promoCode").value="";
    window.BurandoShop?.event('order');
    localStorage.removeItem('burando_pending_checkout');
    window.BurandoTelegramLink?.checkoutDone();
    showToast(`${t.success} ${data.order_code || ""}`);
    cart = {};
    save();
    renderCart();
    e.target.reset();
    closeCheckout();
    await V7.payment(data.order_code);
    tg?.HapticFeedback?.notificationOccurred("success");
  } catch (err) {
    alert("❌ " + err.message);
    tg?.HapticFeedback?.notificationOccurred("error");
  } finally {
    btn.disabled = false;
    btn.textContent = t.confirm;
  }
}


function closeOrders() {
  $("#ordersModal").classList.remove("open");
  document.body.style.overflow = "";
}

async function openOrders() {
  const t = T[lang];
  $("#ordersModal").classList.add("open");
  document.body.style.overflow = "hidden";
  $("#ordersList").innerHTML = `<div class="orders-loading">...</div>`;
  try {
    const response = await fetch("/api/telegram/orders", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({init_data:tg?.initData || ""}),cache:"no-store"});
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Error");
    renderOrders(data);
  } catch (err) {
    $("#ordersList").innerHTML = `<div class="empty">❌ ${esc(err.message)}</div>`;
  }
}

function renderOrders(orders) {
  const t = T[lang];
  if (!orders.length) { $("#ordersList").innerHTML = `<div class="empty">${t.noOrders}</div>`; return; }
  $("#ordersList").innerHTML = orders.map(o => {
    const items = (o.items || []).map(i => `
      <div class="order-item">
        ${i.image ? `<img src="${escAttr(i.image)}" alt="">` : ""}
        <div><b>${esc(i.product_code)}</b><span>${esc(i.title)}</span><small>${i.size ? `${t.size}: ${esc(i.size)} · ` : ""}${i.color ? `${t.color}: ${esc(window.BurandoShop?.color(i.color)||i.color)} · ` : ""}× ${i.qty}</small></div>
      </div>`).join("");
    const status = t.statuses[o.order_status] || o.order_status;
    return `<section class="order-card">
      <div class="order-head"><div><small>${t.orderCode}</small><b>${esc(o.order_code)}</b></div><strong>$${Number(o.total).toFixed(2)}${o.total_uzs!=null?`<small class="cart-uzs">${esc(moneyUzs(o.total_uzs))}</small>`:''}</strong></div>
      <div class="order-status ${o.order_status === "delivered" ? "done" : ""}">📍 ${esc(status)}</div>
      <div class="order-progress"><span class="active"></span><span class="${["preparing_japan","shipped_japan","in_transit","arrived_uz","out_for_delivery","delivered"].includes(o.order_status)?"active":""}"></span><span class="${["shipped_japan","in_transit","arrived_uz","out_for_delivery","delivered"].includes(o.order_status)?"active":""}"></span><span class="${["arrived_uz","out_for_delivery","delivered"].includes(o.order_status)?"active":""}"></span><span class="${o.order_status==="delivered"?"active":""}"></span></div>
      <div class="order-items">${items}</div>
      <div class="order-foot"><span>${t.payment}: ${o.payment_status === "paid" ? "✅ PAID" : "⏳ " + t.pendingPayment}</span></div>
    </section>`;
  }).join("");
}

let toastTimer;
function showToast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[c]));
}

function escAttr(value = "") {
  return esc(value);
}

function escJs(value = "") {
  return String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, " ");
}

function catalogAction(event) {
  const el=event.target.closest?.('[data-category],[data-open-product],[data-detail-image],[data-detail-size],[data-detail-color],[data-cart-delta],[data-remove-item]');
  if(!el) return;
  const data=el.dataset;
  if(data.catalogBrand && data.catalogBrand === $("#brandFilter").value) $("#clearBrand").click();
  else if(data.category!==undefined) setCat(data.category);
  else if(data.openProduct!==undefined) openProduct(data.openProduct,el.closest('.product-card')?.dataset.preview);
  else if(data.detailImage!==undefined) selectDetailImage(Number(data.detailImage));
  else if(data.detailSize!==undefined) selectSize(data.detailSize);
  else if(data.detailColor!==undefined) selectColor(Number(data.detailColor));
  else if(data.cartDelta!==undefined && ['-1','1'].includes(data.cartDelta)) changeQty(data.cartKey,Number(data.cartDelta));
  else if(data.removeItem!==undefined) removeItem(data.removeItem);
}
document.querySelector('#v7Retry').onclick=()=>location.reload();

window.setCat = setCat;
window.openProduct = openProduct;
window.selectDetailImage = selectDetailImage;
window.selectSize = selectSize;
window.selectColor = selectColor;
window.changeQty = changeQty;
window.removeItem = removeItem;

// Defer scripts may finish downloading after a very fast cached catalog response.
if (document.currentScript?.defer && document.readyState !== 'complete') {
  document.addEventListener('DOMContentLoaded', load, {once:true});
} else {
  load();
}

// Galleries stay out of the grid JSON. Changing the photo must not change the basket variant.
const officialLoads=new WeakMap();
const trustedMedia=/^https:\/\/(?:images\.ctfassets\.net|asics\.scene7\.com|static\.nike\.com|assets\.adidas\.com|image\.uniqlo\.com|images\.asics\.com|nb\.scene7\.com|dms\.deckers\.com|salomon\.jp)\//;
function imageKey(url) {
  const path=String(url).split('?')[0];
  if(path.includes('assets.adidas.com/'))return path.split('/').slice(-2).join('/');
  if(path.includes('static.nike.com/'))return path.split('/').slice(-2).join('/');
  return path;
}
function dealLabel(p) {
  if(!p?.is_sale)return '';
  const end=p.supplier?.until||p.sale_end;
  if(!end||!Number.isFinite(Date.parse(end)))return lang==='ru'?'Срок акции не указан':'Aksiya muddati ko‘rsatilmagan';
  const fmt=new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'});
  return (lang==='ru'?'До ':'')+fmt.format(new Date(end))+(lang==='ru'?' по Токио':' gacha · Tokio');
}
function variantState() {
  const p=detailProduct;if(!p)return;
  const selected=colors(p)[detailColorIndex],list=p.supplier?.matrix?.[selected];
  const sizes=Array.isArray(list)?list:p.sizes||[];
  if(singleSize(p)&&sizes.includes(p.sizes[0])){
    detailSize=p.sizes[0];
    $('#selectedSizeText').textContent=localSize(detailSize);
  }
  if(detailSize&&!sizes.includes(detailSize)){
    detailSize='';$('#selectedSizeText').textContent=T[lang].selectSize;
  }
  for(const b of document.querySelectorAll('#sizeOptions [data-detail-size]')){
    b.disabled=!sizes.includes(b.dataset.detailSize);
    const on=b.dataset.detailSize===detailSize;
    b.classList.toggle('active',on);
    b.setAttribute('aria-pressed',String(on));
  }
}
function presentAlternatives(p) {
  const block=$('#sourceChoices');if(!block || detailProduct!==p)return;
  block.replaceChildren();block.hidden=true;
  if(!p.variants?.length)return;
  const ru=lang==='ru';
  const title=document.createElement('h4');
  title.textContent=ru?'Другие цвета в Японии':'Yaponiyadagi boshqa ranglar';
  const row=document.createElement('div');row.className='source-strip';
  const info=document.createElement('div');info.className='source-choice-info';info.setAttribute('role','status');
  info.textContent=ru?'Нажмите на цвет, чтобы посмотреть фото и наличие.':'Rasm va mavjudligini ko‘rish uchun rangni bosing.';
  for(const choice of p.variants){
    const b=document.createElement('button');b.type='button';b.className='source-chip';
    const photo=document.createElement('img');photo.src=choice.image;photo.loading='lazy';photo.alt='';photo.referrerPolicy='no-referrer';
    const label=document.createElement('span');label.textContent=choice.name;
    b.title=choice.name;
    b.append(photo,label);b.setAttribute('aria-pressed','false');
    b.onclick=()=>{
      for(const chip of row.children)chip.setAttribute('aria-pressed',String(chip===b));
      info.replaceChildren();
      const label=document.createElement('b');label.textContent=choice.name+(choice.sku?' · '+choice.sku:'');
      const msg=document.createElement('span');
      msg.textContent=choice.out?(ru?'Этого цвета сейчас нет в наличии.':'Bu rang hozir sotuvda yo‘q.'):(ru?'Цену и размер этого цвета нужно уточнить.':'Bu rangning narxi va razmerini aniqlashtirish kerak.');
      const show=document.createElement('button');show.type='button';show.textContent=ru?'Увеличить фото':'Rasmni kattalashtirish';
      show.onclick=()=>{const i=p.images.indexOf(choice.image);if(i>=0){selectDetailImage(i);$('#detailMainImage').click();}};
      info.append(label,msg,show);
      if(!choice.out){
        const ask=document.createElement('a');
        const text=(ru?'Здравствуйте! Уточните, пожалуйста, цену и размеры.':'Salom! Shu rangning narxi va razmerlarini bilmoqchiman.')+'\n'+p.id+' · '+p.title_uz+' · '+choice.name+' '+(choice.sku||'')+'\nhttps://burando-japan.pages.dev/?product='+p.id;
        ask.href='https://t.me/burando_admin?text='+encodeURIComponent(text);
        ask.rel='noopener noreferrer';ask.target='_blank';ask.textContent=ru?'Спросить в Telegram':'Telegram’da so‘rash';info.append(ask);
      }
      const i=p.images.indexOf(choice.image);if(i>=0)selectDetailImage(i);
      // Preview-only variants cannot silently inherit a different colour's price or sizes.
      if(colors(p).length){
        detailColorIndex=-1;$('#selectedColorText').textContent=T[lang].selectColor;
        for(const c of document.querySelectorAll('#colorOptions [data-detail-color]')){c.classList.remove('active');c.setAttribute('aria-pressed','false');}
        variantState();updateColorPhotoNote();
      }
    };
    row.append(b);
  }
  block.append(title,row,info);block.hidden=false;
}
async function refreshOfficialPhotos(p) {
  if(!p?.supplier||!/^BD-\d{6,12}$/.test(p.id))return;
  if(officialLoads.has(p)){presentAlternatives(p);return;}
  officialLoads.set(p,true);
  try{
    const res=await fetch('/api/gallery/'+p.id,{credentials:'omit',signal:AbortSignal.timeout(10000)});
    if(!res.ok)throw Error();
    const obj=await res.json();
    if(!Array.isArray(obj.photos)||!Array.isArray(obj.choices))throw Error();
    const unique=new Map(p.images.map(image=>[imageKey(image),image]));
    const add=url=>{
      if(typeof url!=='string'||!trustedMedia.test(url))return '';
      const key=imageKey(url);
      if(!unique.has(key)){unique.set(key,url);p.images.push(url);}
      return unique.get(key);
    };
    for(const src of obj.photos)add(src);
    const included=new Set(colors(p).map(c=>c.toLowerCase().replace(/\s+/g,'')));
    p.variants=[];
    for(const item of obj.choices){
      if(!item||!item.name||!trustedMedia.test(item.image))continue;
      const image=add(item.image), key=item.name.toLowerCase().replace(/\s+/g,'');
      if(image&&!included.has(key)){p.variants.push({...item,image});included.add(key);}
    }
    if(detailProduct===p){renderProductPhotos();presentAlternatives(p);}
  }catch{
    officialLoads.delete(p);
    if(detailProduct===p){
      const note=$('#photoLoading');if(!note)return;
      note.hidden=false;
      note.textContent=lang==='ru'?'Не все фото загрузились. Откройте товар ещё раз.':'Hamma rasm yuklanmadi. Mahsulotni qayta ochib ko‘ring.';
    }
  }
}