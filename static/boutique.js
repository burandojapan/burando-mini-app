(() => {
  'use strict';
  const T=(a,b)=>lang==='ru'?b:a;
  const S=window.Stylist;
  const el=(tag,text,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
  const button=(label,fn,cls='b-action')=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b;};
  function link(label,url,cls='b-link'){
    const a=el('a',label,cls);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
  }
  function chat(label,msg){
    const a=link(label,'https://t.me/burando_admin?text='+encodeURIComponent(msg),'b-link b-contact');
    a.onclick=()=>window.BurandoShop?.event('help');return a;
  }
  const delivery=()=>T('Yaponiyadan O‘zbekistongacha yetkazish narxga kiradi. Taxminan 7–10 kun. O‘zbekiston ichidagi yetkazish alohida to‘lanadi.','Доставка из Японии до Узбекистана включена в цену и занимает около 7–10 дней. Доставка внутри Узбекистана оплачивается отдельно.');
  const py=()=>T('Buyurtmada 50% yoki 100% to‘lovni tanlang. Yarmini to‘lasangiz, qolgani O‘zbekistonga kelganda to‘lanadi.','Выберите оплату 50% или 100%. При предоплате остаток вносится по прибытии в Узбекистан.');
  const caution=()=>T('Buyurtma asosida keltirilgan mahsulotning o‘lchami mos kelmasa, almashtirilmaydi.','Товар под заказ не обменивается из-за неподходящего размера.');
  const refund=()=>config['policy_'+lang]||T('Mahsulot Yaponiyada qolmagan bo‘lsa, @burando_admin ga buyurtma kodini yozing. To‘langan summani qaytarish usuli va muddatini admin bilan yozma aniqlashtiring. PIN yoki SMS kodini yubormang.','Если товара в Японии не осталось, отправьте код заказа @burando_admin. Уточните в переписке способ и срок возврата внесённой суммы. Не отправляйте PIN и коды из SMS.');
  const askRefund=()=>chat(T('Pulni qaytarish bo‘yicha yozish ↗','Уточнить возврат ↗'),T('Assalomu alaykum! Mahsulot qolmagan. To‘langan pulni qaytarish tartibini bilmoqchiman. Buyurtma kodim — ','Здравствуйте! Товара нет в наличии. Как вернуть оплату? Мой код заказа — '));
  const pick=(list,label)=>{const s=el('select');s.setAttribute('aria-label',label);for(const [value,title] of list)s.add(new Option(title,value));return s;};
  const product=id=>products.find(p=>p.id===id);
  const catalog=()=>{
    const known=new Set(products.map(p=>S.norm(p.title_uz)));
    return window.JapanCatalog.filter(p=>!known.has(S.norm(p.brand+' '+p.name)));
  };
  let config={},feedback=[],state='loading',panel=null,ctx={},history=[];
  const names=()=>({
    delivery:T('Yaponiyadan yetkazish','Доставка из Японии'),
    payment:T('Ikki bosqichda to‘lash','Оплата в два этапа'),
    winter:T('UNIQLO qishki kolleksiyasi','Зимняя коллекция UNIQLO'),
    gifts:T('Yangi yil sovg‘alari','Подарки к Новому году'),
    collection:T('Yaponiya katalogi','Каталог Японии'),seller:T('Yordamchi','Помощник'),offers:T('Aksiyalar','Акции'),trust:T('BURANDO haqida','О BURANDO'),fit:T('Razmer tanlash','Подбор размера')});
  function home(){
    const bar=$('#boutiqueBar');bar.hidden=false;
    bar.setAttribute('aria-label',T('Xaridor uchun','Для покупателей'));
    const n=names();bar.replaceChildren();
    for(const [key,label] of [['seller',n.seller],['collection',n.collection],['offers',n.offers],['trust',T('Ishonch','О нас')]]){
      const b=button(label,()=>open(key),'b-nav b-'+key);
      if(key==='seller')b.prepend(el('span','✦'));
      if(key==='collection')b.append(el('span',catalog().length));
      if(key==='offers'&&promotions().length)b.append(el('span',promotions().length));
      bar.append(b);
    }
    const stories=button(T('To‘plamlar','Подборки'),()=>{
      const row=$('#collections');
      row.hidden=!row.hidden;
      stories.setAttribute('aria-expanded',String(!row.hidden));
    },'b-nav');
    stories.setAttribute('aria-controls','collections');
    stories.setAttribute('aria-expanded','false');
    bar.append(stories);
    if(panel?.open)panel.close();
    ctx={};history=[];
  }
  function open(key,filter=''){
    if(panel?.open)panel.close();
    const d=el('dialog',null,'b-sheet');panel=d;d.dataset.sheet=key;
    d.setAttribute('aria-label',names()[key]);
    const head=el('div',null,'b-head'),body=el('div',null,'b-body');
    const close=button('×',()=>d.close(),'b-x');close.setAttribute('aria-label',T('Yopish','Закрыть'));
    const h=el('div');h.append(el('small','BURANDO  /  JAPAN'),el('h2',names()[key]));
    head.append(h,close);d.append(head,body);document.body.append(d);
    d.onclose=()=>{d.remove();if(panel===d)panel=null;};
    d.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation();});
    d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)d.close();}});
    ({collection,seller,offers,trust,fit:fitPage,delivery:shippingPanel,payment:paymentPanel,winter:seasonal,gifts:seasonal})[key](body,filter);
    d.showModal();
  }
  function showProduct(p){panel?.close();openProduct(p.id);}
  function photo(p){
    const box=el('span',null,'b-photo');
    const fallback=()=>{box.replaceChildren(el('b',p.brand||'BURANDO'));};
    if(!p.image&&!p.img)fallback();
    else{
      const img=el('img');img.loading='lazy';img.decoding='async';img.alt='';img.referrerPolicy='no-referrer';
      img.onerror=fallback;img.src=p.image||p.img;box.append(img);
    }
    return box;
  }
  function productCard(p,old=null,filters={}){
    const b=button('',()=>showProduct(p),'b-item'),body=el('span'),price=el('strong',money(p.price,p));
    if(old>p.price)price.append(el('del',money(old)));
    const matched=filters.color&&(p.colors_uz||[]).find(c=>S.match({...p,colors_uz:[c]},{color:filters.color}));
    const notes=[matched&&BurandoShop.color(matched),filters.size&&(p.category==='oncloud'&&+filters.size>33?'EU ':'')+filters.size].filter(Boolean);
    body.append(el('small',p.brand||p.id),el('b',title(p)),price);
    if(p.is_sale)body.append(el('small',dealLabel(p),'b-deal-ends'));
    if(notes.length)body.append(el('small',notes.join(' · ')));
    b.append(photo(p),body,el('span','›','b-arrow'));return b;
  }
  function inquiry(p){
    const card=el('article',null,'b-inquiry'),a=link('',p.url,'b-source');
    a.setAttribute('aria-label',p.brand+' '+p.name);a.append(photo(p));
    const info=el('div');info.append(el('small',p.brand),el('b',p.name));
    if(p.color)info.append(el('span',p.color));
    const route=link(T('Modelni ko‘rish ↗','Посмотреть ↗'),p.url);
    const msg=p.brand+' '+p.name+(p.color?' · '+p.color:'')+'\n'+p.url;
    const request=chat(T('Narxni so‘rash ↗','Уточнить цену ↗'),T('Assalomu alaykum! Shu mahsulotning narxi va mavjudligini tekshirib bera olasizmi?\n','Здравствуйте! Уточните, пожалуйста, цену и наличие.\n')+msg);
    const actions=el('div',null,'b-actions');actions.append(route,request);info.append(actions);card.append(a,info);
    return card;
  }
  function collection(body,term){
    const rows=catalog(),search=el('input'),brands=el('div',null,'b-pills'),list=el('div'),summary=el('p',null,'b-caption');
    search.type='search';search.placeholder=T('Masalan, Samba yoki Cloud 6','Например, Samba или Cloud 6');search.setAttribute('aria-label',search.placeholder);
    search.value=term;
    let brand='',count=8;
    function render(){
      const q=S.norm(search.value),items=rows.filter(p=>(!brand||brand===p.brand)&&S.norm([p.brand,p.name,p.color,p.category==='beauty'?'kosmetika косметика':'oyoq kiyim обувь кроссовки'].join(' ')).includes(q));
      list.replaceChildren();summary.textContent=items.length+' '+T('ta model · narx va mavjudlik so‘rov asosida','моделей · цена и наличие по запросу');
      for(const p of items.slice(0,count))list.append(inquiry(p));
      if(!items.length)list.append(chat(T('Boshqa modelni so‘rash ↗','Спросить о другой модели ↗'),T('Izlayotgan mahsulotim — ','Ищу товар — ')+search.value.slice(0,100)));
      if(count<items.length)list.append(button(T('Yana ko‘rsatish','Показать ещё')+' · '+(items.length-count),()=>{count+=12;render();},'b-action b-more'));
      for(const b of brands.children)b.setAttribute('aria-pressed',String(b.dataset.brand===brand));
    }
    for(const label of ['',...new Set(rows.map(x=>x.brand))]){
      const b=button(label||T('Barchasi','Все'),()=>{brand=label;count=8;render();},'b-pill');b.dataset.brand=label;brands.append(b);
    }
    search.oninput=()=>{count=8;render();};
    body.append(search,brands,summary,list);render();
  }
  function shippingPanel(body){
    body.append(el('h3',T('Taxminan 7–10 kun','Примерно 7–10 дней')),
      el('p',delivery()),el('h3',T('Buyurtmani kuzatish','Как отследить заказ')),
      el('p',T('Holatini «Buyurtmalar» bo‘limida ko‘ring.','Статус доступен в разделе «Заказы».')),
      el('p',caution(),'b-caption'),
      button(names().payment,()=>open('payment')));
  }
  function paymentPanel(body){
    body.append(el('h3',T('To‘lov tanlovi','Варианты оплаты')),el('p',py()),
      el('p',T('Tanlovdan so‘ng summa so‘mda chiqadi. To‘lagach, «Buyurtmalar»da chekni yuboring.','После выбора появится сумма в сумах. После оплаты отправьте чек в разделе «Заказы».')),
      el('p',delivery(),'b-caption'));
    if(Object.keys(cart).length)body.append(button(T('Savatni ochish','Открыть корзину'),()=>{panel.close();openCart();}));
  }
  function seasonal(body,items){
    const list=el('div'),more=button(T('Yana ko‘rsatish','Показать ещё'),next,'b-action b-more');
    let count=0;
    function next(){
      const page=items.slice(count,count+12);
      for(const p of page)list.append(productCard(p,p.is_sale&&p.discount_percent?p.original_price:null));
      count+=page.length;more.hidden=count>=items.length;
    }
    body.append(el('p',delivery(),'b-caption'),list,more);next();
  }
  function promotions(){return products.filter(p=>p.is_sale&&(+p.original_price>+p.price||p.supplier?.deal)&&+p.price>0);}
  function weeklyPick(){
    const wk=Math.floor((Date.now()+5*3600000+3*86400000)/604800000);
    const pool=products.filter(p=>['oncloud','shoes'].includes(p.category)).sort((a,b)=>a.id.localeCompare(b.id));
    return product(config.weekly)||pool[wk%pool.length]||products[0];
  }
  function offers(body){
    const active=promotions(),chosen=weeklyPick();
    body.append(el('h3',T('Hafta tanlovi','Выбор недели')));
    if(chosen)body.append(productCard(chosen,chosen.is_sale&&chosen.discount_percent?chosen.original_price:null));
    body.append(el('h3',T('Amaldagi chegirmalar','Действующие скидки')));
    if(active.length){
      const saleItems=el('div');
      const next=()=>{
        const page=active.slice(offset,offset+16);
        for(const p of page)saleItems.append(productCard(p,p.discount_percent?p.original_price:null));
        offset+=page.length;more.hidden=offset>=active.length;
      };
      let offset=0;
      const more=button(T('Yana ko‘rsatish','Показать ещё'),next,'b-action b-more');
      body.append(saleItems,more);next();
    }
    if(!active.length)body.append(el('p',T('Hozir katalogda chegirma yo‘q.','Сейчас в каталоге нет скидок.')));
    const lower=(config.drops||[]).filter(d=>product(d.sku)&&Number(product(d.sku).price)===Number(d.current_price)&&Number(d.previous_price)>Number(d.current_price)&&!product(d.sku).is_sale);
    if(lower.length)body.append(el('h3',T('So‘nggi 14 kunda arzonlashdi','Подешевело за 14 дней')));
    for(const d of lower)body.append(productCard(product(d.sku),d.previous_price));
    body.append(el('h3',T('Promokod bormi?','Есть промокод?')),el('p',T('Buyurtmani rasmiylashtirishda kodni kiriting va «Qo‘llash»ni bosing. Tasdiqlashdan oldin chegirma va yakuniy summani ko‘rasiz.','Введите код при оформлении и нажмите «Применить». Проверьте скидку и итоговую сумму до подтверждения.')));
    if(Object.keys(cart).length)body.append(button(T('Savatga o‘tish','В корзину'),()=>{panel.close();openCart();}));
    status(body);
  }
  function status(root){
    if(state==='loading')root.append(el('p',T('Yangilanmoqda…','Обновление…'),'b-caption'));
    if(state==='error')root.append(button(T('Ma’lumotlarni yangilash','Обновить данные'),start,'b-link'));
  }
  function trust(body){
    body.append(el('h3',T('Yaponiya endi yanada yaqin!','Япония стала ещё ближе!')),
      el('p',T('BURANDO kiyim, oyoq kiyim va kosmetikani Yaponiyadan O‘zbekistonga buyurtma asosida olib keladi.','BURANDO привозит одежду, обувь и косметику из Японии в Узбекистан под заказ.')),
      el('h3',T('Yetkazish va to‘lov','Доставка и оплата')),el('p',delivery()),el('p',py()),el('p',caution()),
      el('h3',T('Mahsulot Yaponiyada qolmasa','Если товара нет в Японии')),el('p',refund()),askRefund());
    if(config.delivered>0){
      body.append(el('h3',T('To‘langan va yetkazilgan buyurtmalar','Оплаченные и доставленные заказы')+' · '+config.delivered));
      for(const id of config.products||[]){const p=product(id);if(p)body.append(productCard(p));}
    }
    body.append(el('h3',T('Xaridorlarning fikrlari','Отзывы покупателей')));
    if(!feedback.length)body.append(el('p',T('Bu yerda faqat buyurtmasini olgan va fikrini e’lon qilishga rozi bo‘lgan xaridorlarning tekshirilgan sharhlari chiqadi.','Здесь публикуются только проверенные отзывы покупателей, которые получили заказ и согласились на публикацию.')));
    for(const row of feedback.slice(0,10)){
      const box=el('blockquote');box.append(el('b','★'.repeat(Math.max(0,Math.min(5,+row.stars)))+' · '+(product(row.sku)?title(product(row.sku)):row.sku)),el('p',row.body));body.append(box);
    }
    const nav=el('div',null,'b-actions');nav.append(link('Telegram ↗','https://t.me/burando_tokyo'),link('Instagram ↗','https://www.instagram.com/burando.tokyo/'),link('@burando_admin ↗','https://t.me/burando_admin'));body.append(nav);status(body);
  }
  function seller(body){
    const log=el('div',null,'b-log');log.setAttribute('aria-live','polite');
    const tools=el('div',null,'b-pills'),input=el('input'),send=button('↑',()=>submit(),'b-send');
    input.placeholder=T('Nima izlayapsiz?','Что вы ищете?');input.maxLength=240;input.setAttribute('aria-label',input.placeholder);input.enterKeyHint='send';send.setAttribute('aria-label',T('Yuborish','Отправить'));
    const form=el('div',null,'b-chat');form.append(input,send);
    body.append(log,tools,form);
    const speech=(s,who='bot')=>log.append(el('p',s,'b-say b-'+who));
    function reset(){
      ctx={};history=[];log.replaceChildren();
      speech(T('Salom! Men BURANDO katalogidan model topaman. Rang, razmer va byudjetni so‘m yoki dollarda yozing.','Здравствуйте! Я помогу найти модель в каталоге BURANDO. Напишите цвет, размер и бюджет в сумах или долларах.'));
      for(const sample of [T('Oq krossovka, 42-razmer, $150 gacha','Белые кроссовки 42 размера до $150'),T('GU 500 ming so‘mgacha','GU до 500 тыс сум'),T('Qora kurtka XL','Чёрная куртка XL'),T('Yetkazish qancha?','Сколько стоит доставка?')]){
        log.append(button(sample,()=>submit(sample),'b-sample'));
      }
    }
    tools.append(button(T('Boshidan','Сначала'),reset,'b-pill'),button(names().fit,()=>open('fit'),'b-pill'),button(names().offers,()=>open('offers'),'b-pill'),link('Admin ↗','https://t.me/burando_admin','b-pill'));
    function submit(raw){
      const s=(raw||input.value).trim().slice(0,240);if(!s)return;
      input.value='';if(history.length>=24)reset();
      for(const n of log.querySelectorAll('.b-sample'))n.remove();
      history.push(s);speech(s,'me');const response=el('div');log.append(response);
      const say=txt=>response.append(el('p',txt,'b-say b-bot'));
      let question=s;
      const budget=S.norm(s).match(/(\d[\d\s]*(?:[.,]\d+)?)\s*(mln|million|ming|млн|тыс|som|сум|uzs)/i);
      if(budget){
        const rate=window.BurandoShop?.uzs(1);
        if(!rate){say(T('Kurs yuklanmadi. Dollar bilan yozing.','Курс недоступен. Укажите бюджет в долларах.'));return;}
        const limit=Number(budget[1].replace(/\s/g,'').replace(',','.'))*(/mln|million|млн/.test(budget[2])?1e6:/ming|тыс/.test(budget[2])?1e3:1);
        const usd=Math.floor(limit/rate*100)/100;
        if(!Number.isFinite(usd)||usd<1||usd>99999){say(T('Byudjetni tekshiring.','Проверьте бюджет.'));return}
        question=S.norm(s).replace(budget[0],()=>'$'+usd).replace(/\s+(som|сум|uzs)/g,'');
        say(T('Byudjet','Бюджет')+' · '+moneyUzs(limit)+' ≈ $'+usd);
      }
      const result=S.parse(question,ctx,[...products,...catalog()]);ctx=result.ctx;
      if(result.intent==='reset'){reset();return;}
      if(result.intent==='shipping')say(delivery());
      else if(result.intent==='payment')say(py());
      else if(result.intent==='refund'){say(caution()+' '+refund());response.append(askRefund());}
      else if(result.intent==='currency')say(T('Hozircha byudjetni dollarda kiriting, masalan $150.','Укажите бюджет в долларах, например $150.'));
      else if(result.intent==='fit'){say(T('Oyoq kiyim uchun sm, kiyim uchun ko‘krak yoki bel aylanasidan foydalanaman.','Для обуви нужна длина стопы, для одежды — обхват груди или талии.'));response.append(button(names().fit,()=>open('fit')));}
      else if(result.intent==='support')response.append(chat(T('Adminga yozish ↗','Написать администратору ↗'),s));
      else if(result.intent==='deals')response.append(button(names().offers,()=>open('offers')));
      else if(result.intent==='shop'){
        const hits=products.filter(p=>S.match(p,ctx)).sort((a,b)=>a.price-b.price);
        const extra=catalog().filter(p=>S.match(p,ctx,true));
        if(hits.length){
          if(!ctx.kind&&!ctx.size&&!ctx.color&&!ctx.max&&!ctx.code){
            const likely=S.closeNames(s,hits);
            if(likely.length){hits.unshift(...likely);const seen=new Set();for(let i=0;i<hits.length;){if(seen.has(hits[i].id))hits.splice(i,1);else seen.add(hits[i++].id)}}
          }
          say(T('Mos mahsulotlar','Подходящие товары')+' · '+hits.length);
          for(const p of hits.slice(0,6))response.append(productCard(p,null,ctx));
          if(hits.length>6)say(T('6 ta variantni ko‘rsatdim. Rang yoki razmer bilan aniqlashtiring.','Показано 6 вариантов. Уточните цвет или размер.'));
        }else{
          say(T('Sotuvdagi mahsulotlar orasida aniq mos variant topilmadi.','Точного совпадения среди товаров в продаже нет.'));
          if(ctx.color||ctx.max){
            const relaxed={...ctx};delete relaxed.color;delete relaxed.max;
            const near=products.filter(p=>S.match(p,relaxed)).sort((a,b)=>a.price-b.price).slice(0,3);
            if(near.length&&(ctx.brand||ctx.kind||ctx.model)){
              say(T('Rang yoki narxi boshqacha variantlar','Варианты с другой ценой или цветом'));
              near.forEach(p=>response.append(productCard(p,null,relaxed)));
            }
          }
          if(extra.length&&(ctx.brand||ctx.kind||ctx.model)){
            say(T('Quyidagi modellarni so‘rashingiz mumkin. Narx, rang va razmer alohida tekshiriladi.','Можно уточнить эти модели. Цена, цвет и размер требуют проверки.'));
            for(const p of extra.slice(0,3))response.append(inquiry(p));
          }
          response.append(chat(T('Admindan so‘rash ↗','Спросить у администратора ↗'),s));
        }
      }else if(S.closeNames(s,products).length){
        say(T('Shu modellarni nazarda tutdingizmi?','Возможно, вы искали эти модели?'));
        for(const p of S.closeNames(s,products))response.append(productCard(p));
      }else say(T('Brend, model yoki mahsulot turini yozing. Yetkazish va to‘lov haqida ham so‘rashingiz mumkin.','Укажите марку, модель или тип товара. Можно спросить о доставке и оплате.'));
      requestAnimationFrame(()=>{log.scrollTop=Math.max(0,response.offsetTop-log.offsetTop-65);});
    }
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submit();}};
    const recent=history.slice(-8);reset();for(const s of recent)submit(s);
  }
  function fitPage(root){
    const brand=pick([['Onitsuka Tiger','Onitsuka Tiger'],['On','On Running'],['Nike','Nike'],['adidas','adidas'],['UNIQLO','UNIQLO']],T('Brend','Бренд'));
    const place=el('div');root.append(brand,place,el('p',caution(),'b-caption'));
    brand.onchange=()=>{place.replaceChildren();fitTool(place,null,brand.value);};brand.onchange();
  }
  function fit(root,p){
    const unit=sizeSystem(p),brand=p.brand||p.title_uz,system=S.series(brand,'M');
    const birk=/birkenstock/i.test(brand),sal=/salomon/i.test(brand);
    const chartLabel=/^(on|tiger)/.test(system);
    const uniq=/uniqlo/i.test(brand)&&p.category==='clothing'&&p.sizes.every(v=>/^(XS|S|M|L|XL|XXL|[2-4]XL)$/i.test(v));
    const child=p.category==='kids'&&p.sizes.every(v=>parseInt(v)>=50&&parseInt(v)<=175);
    const sock=/sock|paypoq|носк/i.test(p.title_uz)&&p.sizes.every(v=>/^\d{2}-\d{2}/.test(v));
    const bottom=/pants|jeans|trouser|shorts|skirt|leggings|chino|jogger/i.test(p.title_uz)||p.uniqlo?.kind==='pants';
    const male=p.uniqlo?.who==='men'?'M':p.uniqlo?.who==='women'?'W':S.gender(p);
    const pane=el('section',null,'b-fit fit-box'),out=el('div',null,'b-result');
    out.setAttribute('aria-live','polite');
    const title=el('strong',T('Qaysi o‘lcham menga mos?','Какой размер мне подойдёт?'));
    pane.append(title);
    if(unit)title.append(el('span',T('Jadval','Таблица'),'fit-chip'));
    const sizes=p.sizes.map(String);
    const gender=pick([['M',T('Erkaklar','Мужчины')],['W',T('Ayollar','Женщины')]],T('Model turi','Тип модели'));
    if(male)gender.value=male;
    const measure=bottom?T('Bel aylanasi','Обхват талии'):T('Ko‘krak aylanasi','Обхват груди');
    const hint=unit&&!(chartLabel||birk||sal||system==='adidas'||system==='nike')?T('Shu brenddagi qulay poyabzalingiz yorlig‘idan '+unit+' o‘lchamini kiriting.','Введите размер '+unit+' с бирки удобной пары этой марки.'):unit?T('EU — Yevropa, JP — Yaponiya o‘lchami. Shu brenddagi qulay poyabzalingiz yorlig‘ini tekshiring.','EU — европейский размер, JP — японский. Проверьте бирку удобной пары этой марки.'):
      child?T('Bolaning bo‘yini oyoq kiyimsiz o‘lchang.','Измерьте рост ребёнка без обуви.'):
      sock?T('Tovondan eng uzun barmoqqacha o‘lchang.','Измерьте стопу от пятки до самого длинного пальца.'):
      uniq?bottom?T('Belni eng ingichka joyidan, tasmani tortmasdan o‘lchang.','Измерьте талию в самом узком месте, не затягивая ленту.'):T('Tasmani ko‘krakning eng keng joyidan gorizontal o‘tkazing.','Измерьте грудь по самой широкой части, держа ленту горизонтально.'):
      T('Shu brendda kiyadigan o‘lchamingizni yozing.','Укажите размер, который носите у этой марки.');
    pane.append(el('p',hint));
    if(chartLabel||uniq)pane.append(gender);
    // Label conversions and physical measurements are separate inputs.
    // birkenstock.com/jp (EU/JP) and salomon.jp/pages/sizing-charts
    const pairs=()=>{
      if(birk)return [22.5,23,24,24.5,25,26,26.5,27,28,28.5,29,30,30.5,31,32,32.5].map((jp,i)=>[String(35+i),String(jp)]);
      if(sal)return ['36','36 2/3','37 1/3','38','38 2/3','39 1/3','40','40 2/3','41 1/3','42','42 2/3','43 1/3','44','44 2/3'].map((eu,i)=>[eu,String(22+i*.5)]);
      const table=chartLabel&&S.shoeTables[S.series(brand,gender.value)];
      return table?table[0].map((jp,i)=>[String(table[1][i]),String(jp)]):[];
    };
    const mapSize=(value,from,to)=>from===to?value:pairs().find(row=>row[from==='EU'?0:1]===value)?.[to==='EU'?0:1];
    function showLabels(){
      if(!unit||!pairs().length)return;
      for(const b of document.querySelectorAll('#sizeOptions [data-detail-size]')){
        const value=b.dataset.detailSize,other=unit==='JP'?'EU':'JP',second=mapSize(value,unit,other);
        b.textContent=unit+' '+value;
        if(second)b.append(el('small',other+' '+second));
      }
    }
    showLabels();
    const input=el('input');input.type='text';input.autocomplete='off';input.maxLength=80;
    const label=el('label',unit?T('O‘lcham yoki savolingiz','Размер или вопрос'):child?T('Bolaning bo‘yi, sm','Рост ребёнка, см'):sock?T('Oyoq uzunligi, sm','Длина стопы, см'):uniq?measure+T(', sm',', см'):T('Odatdagi o‘lcham','Привычный размер'));
    input.placeholder=unit?(pairs().length?'EU 41 · JP 26':unit+' '+sizes[0]):child?'120':sock?'25.5':uniq?(bottom?'78':'92'):localSize(sizes[0]);
    if(child||sock||uniq)input.inputMode='decimal';
    label.append(input);pane.append(label);
    const note=t=>out.append(el('p',t));
    function offer(v){
      const size=sizes.find(x=>S.norm(x)===S.norm(v));
      if(!size){note(T('Bu o‘lcham hozir ro‘yxatda yo‘q.','Сейчас этого размера нет в списке.'));return;}
      const name=(unit?unit+' ':'')+localSize(size);
      const list=colors(p),matrix=p.supplier?.matrix;
      const eligible=list.map((c,i)=>[c,i]).filter(([c])=>Array.isArray(matrix?.[c])&&matrix[c].includes(size));
      const current=matrix?.[list[detailColorIndex]];
      if(eligible.length&&(detailColorIndex<0||Array.isArray(current)&&!current.includes(size))){
        note(name+' · '+(detailColorIndex<0?T('Rangni tanlang','Выберите цвет'):T('Tanlangan rangda yo‘q. Boshqa ranglar','В этом цвете нет. Другие цвета')));
        for(const [c,i] of eligible)out.append(button(BurandoShop.color(c),()=>{
          if(p!==detailProduct)return;
          selectColor(i);selectSize(size);
          if(detailSize===size)note(T('Tanlandi','Выбрано')+' · '+name+' · '+BurandoShop.color(c));
        }));
      }else offerSize(p,size,out);
    }
    const uncertain=()=>note(T('Aniq moslik topilmadi. O‘lchamni tekshiring yoki quyidagi tugma orqali admindan so‘rang.','Точного совпадения нет. Проверьте размер или уточните у администратора ниже.'));
    function check(){
      out.replaceChildren();
      const raw=S.norm(input.value),intent=S.intent(raw);
      if(!raw)return note(T('Avval o‘lchamni kiriting.','Сначала укажите размер.'));
      if(intent==='refund'&&/almashtir|qaytar|обмен|возврат/.test(raw))return note(caution());
      if(intent==='shipping'&&/yetkaz|keladi|достав|приед/.test(raw))return note(delivery());
      if(intent==='payment'&&/tolov|tolay|оплат/.test(raw))return note(py());
      if(unit){
        if(/\bus\b|\buk\b|кг|\bkg\b/.test(raw))return uncertain();
        const nums=raw.match(/\d+(?:\.\d+)?(?: [12]\/3)?/g)||[];
        if(!nums.length&&intent==='fit')return note(T('Ikkala oyoqni tik turib, tovondan eng uzun barmoqqacha o‘lchang. Uzunroq natijani «26 sm» kabi yozing.','Стоя измерьте обе стопы от пятки до самого длинного пальца. Введите большее значение, например «26 см».'));
        if(nums.length!==1||/-\s*\d/.test(raw))return uncertain();
        const v=nums[0],n=Number(v);
        let from=/jp|япон/.test(raw)?'JP':/eu|евро/.test(raw)?'EU':parseFloat(v)>=34?'EU':'JP';
        if(!/jp|eu/.test(raw)&&/sm|cm|см|oyoq|oyog|стоп/.test(raw)){
          if(sal&&n>=21.5&&n<=28){from='JP';const jp=String(Math.ceil(n*2)/2+.5);note(T('Salomon jadvali bo‘yicha taxminiy o‘lcham','Ориентир по таблице Salomon')+' · JP '+jp);return offer(jp);}
          if(['nike','adidas'].includes(system)&&unit==='EU'){
            const r=S.shoe(brand,gender.value,n);if(!r)return uncertain();
            note(T('Oyoq uzunligi bo‘yicha taxminiy o‘lcham','Ориентир по длине стопы')+' · EU '+r.eu);return offer(r.eu);
          }
          if(!birk)return note(T('Oyoq uzunligi va JP yorlig‘i farq qilishi mumkin. Yorliqdagi o‘lchamni yozing yoki admindan so‘rang.','Длина стопы и маркировка JP могут отличаться. Введите размер с бирки или уточните у администратора.'));
          if(!pairs().some(row=>row[1]===v))return uncertain();
          note(T('Taxminiy moslik. Oyoq kengligini ham tekshiring.','Ориентир. Учитывайте также ширину стопы.'));
        }
        const value=mapSize(v,from,unit);
        if(!value)return uncertain();
        const eu=mapSize(v,from,'EU'),jp=mapSize(v,from,'JP');
        if(eu&&jp)out.append(el('b','EU '+eu+' · JP '+jp));
        return offer(value);
      }
      if(sizes.some(x=>S.norm(x)===raw)&&!child)return offer(raw);
      if(!/^\d{1,3}(?:\.\d)?(?:\s*(?:sm|cm|см))?$/.test(raw))return uncertain();
      const n=parseFloat(raw);
      if(uniq){
        const matches=S.clothes(gender.value,bottom?'waist':'chest',n);
        if(!matches.length)return uncertain();
        note(T('UNIQLO Japan umumiy jadvali bo‘yicha taxmin','Ориентир по общей таблице UNIQLO Japan'));
        matches.forEach(r=>{note(r.size+' · '+r.min+'–'+r.max+T(' sm',' см'));offer(r.size)});return;
      }
      const results=sizes.filter(v=>child?Math.abs(parseInt(v)-n)<=5:sock&&n>=parseFloat(v)&&n<=parseFloat(v.split('-')[1]));
      if(!results.length)return uncertain();
      if(child)note(T('Bo‘yga yaqin o‘lchamlar (±5 sm).','Ближайшие размеры по росту (±5 см).'));
      results.forEach(offer);
    }
    if(unit&&pairs().length){
      const quick=el('div',null,'c36-size');
      const fill=()=>{
        quick.replaceChildren();
        for(const [eu,jp] of pairs()){
          if(!sizes.includes(unit==='EU'?eu:jp))continue;
          const b=button('EU '+eu+' · JP '+jp,()=>{input.value='EU '+eu;check();out.scrollIntoView({block:'nearest'})},'c36-btn');
          quick.append(b)
        }
      };
      const pickSize=el('details',null,'fit-help');pickSize.append(el('summary',T('Mavjud EU va JP o‘lchamlari','Доступные размеры EU и JP')),quick);
      pickSize.ontoggle=()=>{if(pickSize.open)fill()};gender.addEventListener('change',fill);pane.append(pickSize)
    }
    const clear=()=>out.replaceChildren();
    if(unit||child||sock||uniq){
      const how=el('details',null,'fit-help');
      how.append(el('summary',T('Qanday o‘lchayman?','Как измерить?')),el('p',unit||sock?
        T('Qog‘ozni devorga tirab qo‘ying. Tovoningizni devorga tekkizib, eng uzun barmoq uchini belgilang. Ikkala oyoqni o‘lchang va kattaroq natijani oling. JP belgisi har doim ham oyoq uzunligiga teng emas.','Положите лист у стены, прижмите пятку к стене и отметьте кончик самого длинного пальца. Измерьте обе стопы и возьмите большее значение. Оно не всегда совпадает с маркировкой JP.'):
        child?T('Bolani devor yoniga tik turg‘izing. Boshining eng yuqori nuqtasini belgilang va poldan belgigacha o‘lchang.','Поставьте ребёнка у стены. Отметьте макушку и измерьте расстояние от пола до отметки.'):
        T('O‘lchov tasmasini kiyim ustidan emas, bevosita tana atrofidan o‘tkazing. Natijani santimetrda kiriting.','Снимите мерку по телу без верхней одежды. Введите результат в сантиметрах.')));
      pane.append(how);
    }
    input.oninput=clear;gender.onchange=()=>{clear();showLabels()};
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();check()}};
    pane.append(button(T('O‘lchamni tekshirish','Проверить размер'),check),out);
    root.append(pane);
  }
  function offerSize(p,value,out){
    const list=p.supplier?.matrix?.[colors(p)[detailColorIndex]];
    const available=p.sizes.find(s=>String(s).toUpperCase()===String(value).toUpperCase()||(+s>0&&+s===+value));
    if(!available||Array.isArray(list)&&!list.includes(available)){
      out.append(el('p',value+' · '+T('Bu variant mavjud emas.','Этот вариант недоступен.')));return;
    }
    out.append(button(T('Tanlash · ','Выбрать · ')+localSize(available),()=>{
      if(detailProduct!==p)return;
      selectSize(available);
      if(detailSize===available)showToast(T('Tanlandi · ','Выбрано · ')+localSize(available));
    }));
  }
  function fitTool(root,p,brand){
    const isShoe=!/uniqlo/i.test(brand);
    const system=S.series(brand,'M');
    const isLabel=/^(on|tiger)/.test(system),on=system==='onM',tiger=system==='tigerM';
    const pane=el('div',null,'b-fit'),out=el('div',null,'b-result'),detail=el('div',null,'b-fields');
    const sex=pick([['M',T('Erkaklar','Мужчины')],['W',T('Ayollar','Женщины')]],T('O‘lcham jadvali','Размерная сетка'));
    if(p&&S.gender(p))sex.value=S.gender(p);
    if(tiger)sex.options[0].text=T('Uniseks / erkaklar','Унисекс / мужчины');
    const part=pick([['chest',T('Ustki kiyim','Верх')],['waist',T('Shim va yubka','Брюки и юбки')]],T('Kiyim turi','Вид одежды'));
    if(p&&/pants|jeans|chinos|culottes|skirt/i.test(p.title_uz))part.value='waist';
    if(system!=='nike'&&system!=='adidas')detail.append(sex);
    if(!isShoe)detail.append(part);
    const field=(label,ph)=>{
      const wrap=el('label',label),i=el('input');i.type='text';i.inputMode='decimal';i.maxLength=6;i.autocomplete='off';i.placeholder=ph;wrap.append(i);detail.append(wrap);return i;
    };
    let foot,height,weight,body;
    if(isShoe){
      foot=field(T('Oyoq uzunligi, sm','Длина стопы, см'),'26.5');
      pane.append(el('p',T('Tik turib, tovondan eng uzun barmoqqacha o‘lchang. Kattaroq oyoq natijasini yozing.','Стоя измерьте обе стопы от пятки до самого длинного пальца. Введите большее значение.')));
    }else{
      height=field(T('Bo‘y, sm','Рост, см'),'175');weight=field(T('Vazn, kg','Вес, кг'),'72');
      body=field('','92');
      const label=()=>{body.parentNode.firstChild.textContent=part.value==='waist'?T('Bel aylanasi, sm','Талия, см'):T('Ko‘krak aylanasi, sm','Грудь, см');};
      // Use a separate text node so the localized label survives changing the section.
      body.parentNode.prepend(document.createTextNode(''));label();part.onchange=label;
      pane.append(el('p',T('Bo‘y va vazn ixtiyoriy. UNIQLO jadvali uchun tana aylanasini kiriting.','Рост и вес необязательны. Для таблицы UNIQLO нужен обхват тела.')));
    }
    const sources={onM:'https://www.on.com/en-jp/products/cloud-6-m-3mf1007/mens/black-black-shoes-3MF10071043',
      onW:'https://www.on.com/en-jp/products/cloud-6-3wf1006/womens/black-black-shoes-3WF10061043',
      tiger:'https://www.onitsukatiger.com/gb/en-gb/size-guide',nike:'https://www.nike.com/jp/size-fit/mens-footwear',
      adidas:'https://support.dtb.adidas.com/static-content/size-charts/en_US/footwear/size-shoes.html',
      chestM:'https://www.uniqlo.com/jp/ja/size/402256_size.html',chestW:'https://www.uniqlo.com/jp/ja/size/419530_size.html',
      waistM:'https://www.uniqlo.com/jp/ja/size/415508_size.html',waistW:'https://www.uniqlo.com/jp/ja/size/447516_size.html'};
    const source=link(T('Brend jadvali ↗','Таблица бренда ↗'),sources.tiger);
    function refresh(){
      out.replaceChildren();
      source.href=sources[tiger?'tiger':on?'on'+sex.value:isShoe?system:part.value+sex.value];
    }
    detail.addEventListener('input',refresh);detail.addEventListener('change',refresh);refresh();
    const number=i=>/^\d{1,3}(?:[.,]\d{1,2})?$/.test(i.value.trim())?Number(i.value.trim().replace(',','.')):NaN;
    function propose(value){if(p)offerSize(p,value,out);}
    function calculate(){
      out.replaceChildren();
      const unsure=()=>out.append(el('p',T('Bu qiymat jadval chegarasidan tashqarida. O‘lchovni tekshiring yoki adminga yozing.','Значение вне диапазона таблицы. Проверьте мерку или уточните у администратора.')));
      if(isShoe){
        const r=S.shoe(brand,sex.value,number(foot));if(!r)return unsure();
        out.append(el('b',(isLabel?(on?'JP ':'CM ')+r.cm+' · ':'')+'EU '+r.eu),
          el('p',isLabel?T('Taxminiy moslik. Jadvaldagi sm yoki JP belgisi oyoq uzunligidan farq qilishi mumkin. Buyurtmadan oldin shu brenddagi mos poyabzal yorlig‘i bilan solishtiring.','Ориентир. Маркировка CM или JP может отличаться от длины стопы. Сверьте с ярлыком подходящей обуви этого бренда.'):T('Ikki qiymat orasida kattaroq razmer olindi.','Между двумя значениями выбран больший размер.')));
        propose(p?.sizes?.every(v=>+v>=15&&+v<=33)?r.cm:r.eu);
      }else{
        if((height.value&&!(number(height)>=125&&number(height)<=225))||(weight.value&&!(number(weight)>0&&number(weight)<350)))return unsure();
        const note=[height.value&&number(height)+T(' sm',' см'),weight.value&&number(weight)+T(' kg',' кг')].filter(Boolean).join(' · ');
        if(note)out.append(el('b',note));
        if(!body.value){out.append(el('p',T('Aniqroq tanlash uchun yuqorida so‘ralgan tana aylanasini kiriting. Bir xil bo‘y va vaznda o‘lchamlar farq qiladi.','Укажите обхват. При одинаковом росте и весе размеры могут различаться.')));return;}
        const rows=S.clothes(sex.value,part.value,number(body));if(!rows.length)return unsure();
        for(const row of rows){
          out.append(el('p',row.size+' · '+row.min+'–'+row.max+T(' sm',' см')));propose(row.size);
        }
        out.append(el('p',T('UNIQLO Japan umumiy jadvali. Fason, yeng va kiyim uzunligini model sahifasida tekshiring.','Общая сетка UNIQLO Japan. Сверьте крой, длину изделия и рукав на странице модели.')));
      }
    }
    out.setAttribute('aria-live','polite');detail.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();calculate();}};
    pane.append(detail,button(T('Razmerni topish','Подобрать размер'),calculate),out,source);root.append(pane);
  }
  function stop(){
    for(const v of document.querySelectorAll('#productStory video'))v.pause();
    $('#productStory')?.replaceChildren();
  }
  function media(){
    const host=$('#productStory');if(!host)return;
    stop();const rows=(config.media||[]).filter(x=>x.sku===detailProduct?.id);
    host.hidden=!rows.length;if(!rows.length)return;
    const labels={product:T('Mahsulot yaqindan','Товар вблизи'),store:T('Yaponiyadagi do‘konda','В магазине в Японии'),packing:T('Qadoqlash jarayoni','Как упаковываем')};
    for(const x of rows){
      const video=x.url.endsWith('.mp4'),node=el(video?'video':'img'),d=el('details');
      d.append(el('summary',(video?'▷  ':'')+labels[x.kind]),node);
      if(video){node.preload='none';node.controls=true;node.playsInline=true;}
      else{node.loading='lazy';node.alt=labels[x.kind];}
      node.onerror=()=>node.replaceWith(el('p',T('Yuklanmadi. Admindan so‘rang.','Не загрузилось. Уточните у администратора.')));
      d.ontoggle=()=>{if(d.open&&!node.src)node.src=x.url;else if(!d.open&&video)node.pause();};host.append(d);
    }
  }
  function updateOpen(){
    if(!panel?.open)return;
    const key=panel.dataset.sheet;if(!['trust','offers'].includes(key))return;
    const body=panel.querySelector('.b-body'),at=body.scrollTop;
    body.replaceChildren();(key==='trust'?trust:offers)(body);body.scrollTop=at;
  }
  async function start(){
    state='loading';
    try{
      config=await V7.request('/api/boutique');
      state='ready';if(detailProduct)media();
    }catch{state='error';}
    updateOpen();
    window.StorefrontBanners?.refresh();
  }
  function showSearch(){
    const root=$('#japanResults'),s=$('#search')?.value?.trim()||'';
    if(!root)return;root.replaceChildren();root.hidden=true;if(s.length<2)return;
    const matches=catalog().filter(p=>S.norm(p.brand+' '+p.name).includes(S.norm(s)));
    if(!matches.length)return;
    root.hidden=false;root.append(button(T('Yaponiya katalogida ko‘rish','В каталоге Японии')+' · '+matches.length+' →',()=>open('collection',s),'b-link'));
  }
  document.querySelector('#search')?.addEventListener('input',showSearch);
  window.Boutique={home,start,fit,media,stop,open,weeklyPick,promotions,reviews(rows){feedback=rows;updateOpen();}};
  document.addEventListener('DOMContentLoaded',()=>{
    const destination=new URLSearchParams(location.search).get('shop');
    if(!['collection','seller','offers','trust','fit'].includes(destination))return;
    const bar=$('#boutiqueBar');
    const observer=new MutationObserver(()=>{if(!bar.hidden){observer.disconnect();if(!detailProduct)open(destination);}});
    if(bar.hidden)observer.observe(bar,{attributes:true,attributeFilter:['hidden']});else if(!detailProduct)open(destination);
  },{once:true});
})();