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
    collection:T('Yaponiya katalogi','Каталог Японии'),seller:T('AI sotuvchi','AI-помощник'),offers:T('Aksiyalar','Акции'),trust:T('BURANDO haqida','О BURANDO'),fit:T('Razmer tanlash','Подбор размера')});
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
      speech(T('Salom! Men BURANDO katalogidan model topaman. Rang, razmer va dollar hisobidagi byudjetni yozing.','Здравствуйте! Я помогу найти модель в каталоге BURANDO. Напишите цвет, размер и бюджет в долларах.'));
      for(const sample of [T('Oq krossovka, 42-razmer, $150 gacha','Белые кроссовки 42 размера до $150'),T('Qora kurtka XL','Чёрная куртка XL'),T('Yetkazish qancha?','Сколько стоит доставка?')]){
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
      const result=S.parse(s,ctx,[...products,...catalog()]);ctx=result.ctx;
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
          say(T('Mos mahsulotlar','Подходящие товары')+' · '+hits.length);
          for(const p of hits.slice(0,6))response.append(productCard(p,null,ctx));
          if(hits.length>6)say(T('Eng arzon 6 tasini ko‘rsatdim. Rang yoki razmer bilan aniqlashtiring.','Показаны 6 самых доступных. Уточните цвет или размер.'));
        }else{
          say(T('Sotuvdagi mahsulotlar orasida aniq mos variant topilmadi.','Точного совпадения среди товаров в продаже нет.'));
          if(extra.length&&(ctx.brand||ctx.kind||ctx.model)){
            say(T('Quyidagi modellarni so‘rashingiz mumkin. Narx, rang va razmer alohida tekshiriladi.','Можно уточнить эти модели. Цена, цвет и размер требуют проверки.'));
            for(const p of extra.slice(0,3))response.append(inquiry(p));
          }
          response.append(chat(T('Admindan so‘rash ↗','Спросить у администратора ↗'),s));
        }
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
    const shoe=['oncloud','shoes'].includes(p.category);
    const brand=p.brand||p.title_uz;
    const supported=shoe?S.series(brand,'M'):['clothes','clothing','uniqlo'].includes(p.category)&&/uniqlo/i.test(brand);
    if(!p.sizes?.length)return;
    const d=el('details',null,'b-fitting');
    d.append(el('summary',T('Menga qaysi razmer mos?','Какой размер мне подойдёт?')));
    root.prepend(d);
    if(supported&&(shoe||p.sizes.some(v=>/^(XS|S|M|L|XL|[2-4]XL)$/i.test(v)))){
      fitTool(d,p,brand);return;
    }
    const pane=el('div',null,'b-fit'),out=el('div',null,'b-result');
    out.setAttribute('aria-live','polite');d.append(pane);
    if(p.sizes.every(v=>/^(one size|free|f|os|osfa|универсальный)$/i.test(v))){
      pane.append(el('p',T('Yagona o‘lcham. Buyurtmadan oldin model o‘lchamlarini aniqlashtiring.','Единый размер. Уточните мерки модели до заказа.')));return;
    }
    const child=p.category==='kids'&&p.sizes.every(v=>/^\d{2,3}(?:\(|$)/.test(v)&&parseInt(v)>=50);
    const jp=shoe&&p.sizes.every(v=>+v>=15&&+v<=33);
    const range=p.sizes.every(v=>/^\d{1,2}-\d{1,2}(?:cm)?$/.test(v))&&/sock|paypoq|носк/i.test(p.title_uz);
    const field=el('label',child?T('Bolaning bo‘yi, sm','Рост ребёнка, см'):jp?T('Poyabzalingiz yorlig‘idagi JP, sm','JP на этикетке вашей обуви, см'):range?T('Oyoq uzunligi, sm','Длина стопы, см'):T('Shu brendda kiyadigan razmeringiz','Ваш размер у этой марки'));
    const input=el('input');input.maxLength=24;input.placeholder=child?'120':jp||range?'25.5':p.sizes[0];
    if(child||jp||range)input.inputMode='decimal';
    field.append(input);
    const fields=el('div',null,'b-fields');fields.append(field);
    const check=()=>{
      const raw=input.value.trim().toUpperCase().replace(',','.'),n=Number(raw);
      out.replaceChildren();
      const matched=p.sizes.filter(v=>{
        if(!raw)return false;
        if(jp)return n===+v;
        if(child)return n>=parseInt(v)-5&&n<=parseInt(v)+5;
        if(range){const [a,b]=v.split('-').map(parseFloat);return a<=n&&n<=b;}
        return v.toUpperCase()===raw;
      });
      if(!matched.length)out.append(el('p',T('Mos belgi topilmadi. O‘lchamni admin bilan tekshiring.','Совпадений нет. Уточните размер у администратора.')));
      for(const v of matched)offerSize(p,v,out);
    };
    input.oninput=()=>out.replaceChildren();
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();check();}};
    pane.append(fields,button(T('Tekshirish','Проверить'),check),out,
      el('p',child?T('Bo‘yga yaqin yorliqlar ko‘rsatiladi (±5 sm). Model jadvali bilan tekshiring.','Показаны ближайшие отметки роста (±5 см). Сверьте с таблицей модели.'):T('Yorliq bo‘yicha solishtirish. Fason va qolip farq qilishi mumkin.','Сравнение по маркировке. Посадка может отличаться.')));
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
