window.BurandoShop = (()=>{
  'use strict';
  const tr=(uz,ru)=>lang==='ru'?ru:uz;
  const el=(tag,cls,txt)=>{const n=document.createElement(tag); if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;};
  const button=(cls,txt,fn)=>{const b=el('button',cls,txt);b.type='button';b.onclick=fn;return b;};
  const link=(url,txt)=>{const a=el('a','shop-link',txt);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
  const productLabel=p=>{ const n=modelNames[p?.id];return n?.[0]===p?.title_uz&&n?n:null; };
  const names={
    'OFF WHITE':['Sutrang','Молочный'],'DARK GREEN':['To‘q yashil','Тёмно-зелёный'],'DARK BROWN':['To‘q jigarrang','Тёмно-коричневый'],
    'DARK GRAY':['To‘q kulrang','Тёмно-серый'],'LIGHT GRAY':['Och kulrang','Светло-серый'],'LIGHT BLUE':['Havorang','Голубой'],
    'LIGHT GREEN':['Och yashil','Светло-зелёный'],BLUE:['Ko‘k','Синий'],GRAY:['Kulrang','Серый'],NAVY:['To‘q ko‘k','Тёмно-синий'],
    BLACK:['Qora','Чёрный'],OLIVE:['Zaytunrang','Оливковый'],RED:['Qizil','Красный'],BEIGE:['Bej','Бежевый'],KHAKI:['Xaki','Хаки'],
    WHITE:['Oq','Белый'],BROWN:['Jigarrang','Коричневый'],NATURAL:['Tabiiy','Натуральный'],WINE:['Bordo','Бордовый'],
    PINK:['Pushti','Розовый'],PURPLE:['Binafsha','Фиолетовый'],GREEN:['Yashil','Зелёный'],ORANGE:['To‘q sariq','Оранжевый'],
    YELLOW:['Sariq','Жёлтый'],'Oq/Qizil':['Oq / qizil','Белый / красный'],'Qora/Oq':['Qora / oq','Чёрный / белый'],Bej:['Bej','Бежевый']
  };
  const color=c=>Object.hasOwn(names,c)?tr(...names[c]):c;
  const shipping=()=>tr('Yaponiyadan O‘zbekistongacha yetkazish narx ichida. Taxminan 7–10 kun. O‘zbekiston ichida yetkazish alohida to‘lanadi.','Доставка из Японии до Узбекистана включена, ориентировочно 7–10 дней. Доставка по Узбекистану оплачивается отдельно.');
  const sizeRule=()=>tr('Buyurtma asosida keltirilgan mahsulot o‘lchami mos kelmasa, almashtirilmaydi.','Товар под заказ не обменивается из-за неподходящего размера.');
  const sessionParams=new URLSearchParams(location.search);
  const ref=(sessionParams.get('utm_source')||sessionParams.get('src')||'').toLowerCase();
  const source=(['instagram','ig'].includes(ref)||/^(https:\/\/)?([a-z]+\.)?instagram\.com\//i.test(document.referrer))?'instagram':
    tg?.initData||['telegram','tg'].includes(ref)?'telegram':'direct';
  let rate,feedbackRows=[],ready=false;
  const event=(kind,sku='')=>{
    if (!['burando-japan.pages.dev','burando-mini-app.onrender.com','burando-live-entry.onrender.com'].includes(location.hostname)
        || sessionParams.get('audit')==='1'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl||sku&&!/^BD-\d{1,12}$/.test(sku)) return;
    fetch('/api/shop/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source,kind,sku}),
      keepalive:true,signal:AbortSignal.timeout(90000)}).catch(()=>{});
  };
  function inquiryUrl(p,photo=false) {
    // Build a public link from the SKU only. The launch URL can contain private Telegram data.
    const shop='https://burando-japan.pages.dev/';
    const lines=[tr('Assalomu alaykum!','Здравствуйте!')];
    if(p){
      lines.push(photo
        ? tr('Shu rangdagi mahsulotning suratini yubora olasizmi?','Пришлите, пожалуйста, фото модели в этом цвете.')
        : tr('Shu modelning o‘lchami va mavjudligini tekshirib bera olasizmi?','Поможете уточнить размер и наличие этой модели?'));
      lines.push('',title(p)+' · '+p.id);
      if(p===detailProduct){
        const chosen=colors(p)[detailColorIndex];
        if(chosen)lines.push(tr('Rang','Цвет')+' · '+color(chosen));
        if(detailSize)lines.push(tr('O‘lcham','Размер')+' · '+detailSize+(p.category==='oncloud'?' JP':''));
      }
      lines.push(shop+'?product='+encodeURIComponent(p.id));
    }else{
      lines.push(tr('Mahsulotning narxi va mavjudligini bilmoqchiman.','Хочу уточнить цену и наличие товара.'),shop);
    }
    // Telegram on iOS can display form-encoded spaces as literal plus signs.
    return 'https://t.me/burando_admin?text='+encodeURIComponent(lines.join('\n'));
  }
  function help(p,label,photo=false) {
    const a=link(inquiryUrl(p,photo),label);
    a.onclick=()=>event('help');return a;
  }
  function prepare(list){
    for(const p of list){
      const n=productLabel(p);
      const brand=String(p.brand||'').trim(), name=String(p.title_uz||'').trim();
      const added=['ASICS','New Balance','UGG','GU','Salomon'].find(b=>name.toLowerCase().startsWith(b.toLowerCase()+' '));
      if (added) p.brand=added;
      else if (/^Onitsuka Tiger\b/i.test(name)) p.brand='Onitsuka Tiger';
      else if (p.category==='oncloud'||/^on(?:[ -]?(?:cloud|running))?$/i.test(brand)||/^On (?:Running|Cloud)/i.test(name)) p.brand='On';
      else p.brand=['Nike','adidas','UNIQLO','Onitsuka Tiger','CANMAKE'].find(x=>x.toLowerCase()===brand.toLowerCase()||name.toLowerCase().startsWith(x.toLowerCase()+' '))||brand;
      p.searchExtras=[...(n||[]),p.brand==='On'?'On Cloud OnCloud On Running':'',...(p.colors_uz||[]).flatMap(c=>[c,...(Object.hasOwn(names,c)?names[c]:[])])].join(' ');
      // Keep only product-sized pictures in the gallery, never swatch chips.
      const seen=new Set();
      const images=(p.images||[]).filter(url=>{
        if(Object.values(p.color_images||{}).includes(url)){seen.add(url.split('?')[0]);return true;}
        const key=url.split('?')[0];
        if(/_chip\.jpg$/i.test(key)||seen.has(key))return false;
        seen.add(key);return true;
      });
      if(images.length)p.images=images;
    }
  }
  function uzs(value){
    if(!rate||!Number.isFinite(Number(value)))return null;
    const cents=BigInt(Math.round(Number(value)*100));
    if(cents<=0n)return 0;
    const [base,frac='']=String(rate.rate).split('.');
    const div=100n*10n**BigInt(frac.length);
    return Number((cents*BigInt(base+frac)+div/2n)/div);
  }
  function updatePrices(){
    if(detailProduct)terms();
  }
  function terms(){
    const p=detailProduct;
    if(!p)return;
    const root=$('#termsSummary'), total=p.price*detailQty;
    const sum=uzs(total);
    root.replaceChildren();
    const plan=el('div','shop-plan');
    if(rate){
      root.append(el('b','detail-estimate',(detailQty>1?detailQty+' × '+money(p.price,p)+' · ':'')+'≈ '+moneyUzs(sum)));
      plan.append(el('small','',`BURANDO · ${rate.date} · `+tr('Aniq summa buyurtmada','Точная сумма при оформлении')));
    }else plan.append(el('small','',tr('So‘mdagi aniq summa buyurtmada hisoblanadi.','Точная сумма в сумах будет рассчитана при оформлении.')));
    root.append(plan,el('p','shop-shipping',shipping()));
  }
  function selection(){
    const p=detailProduct;if(!p)return;
    variantFacts(p);
    const c=colors(p)[detailColorIndex],warning=$('#photoWarning');
    const sz=p.sizes?.length&&!detailSize;
    const co=colors(p).length&&!c;
    $('#detailAddBtn').textContent=sz?T[lang].selectSize:co?T[lang].selectColor:T[lang].detailAdd;
    $('#selectedColorText').textContent=c?color(c):T[lang].selectColor;
    warning.hidden=!c||!!p.color_images?.[c];
    warning.replaceChildren();
    if(!warning.hidden)warning.append(el('span','',tr('Bu rangning alohida surati yo‘q. Galereyadagi surat namunadir.','У этого цвета нет отдельного фото. В галерее показан образец.')),help(p,tr('Rasmni so‘rash ↗','Запросить фото ↗'),true));
    $('.detail-main-img-wrap').classList.toggle('shop-sample',!warning.hidden);
    const different=c&&p.color_images?.[c]&&p.images[detailImageIndex]!==p.color_images[c];
    $('#detailBadge').textContent=!warning.hidden?tr('Namuna','Образец'):different?tr('Tanlov · ','Выбрано · ')+color(c):'🇯🇵 '+badge(p);
    $('#productSupport').replaceChildren(help(p,tr('O‘lcham va mavjudligini so‘rash ↗','Уточнить размер и наличие ↗')));
    const guideHelp=$('#sizeGuideHelp');
    if(guideHelp)guideHelp.href=inquiryUrl(p);
  }
  function check(){
    const p=detailProduct;
    const id=p.sizes?.length&&!p.sizes.includes(detailSize)?'size':colors(p).length&&!colors(p)[detailColorIndex]?'color':null;
    if(!id)return true;
    const box=$('#'+id+'Block');
    box.scrollIntoView?.({block:'center'});box.querySelector('button')?.focus({preventScroll:true});
    showToast(id==='size'?T[lang].selectSize:T[lang].selectColor);return false;
  }
  function guide(){
    const p=detailProduct,n=productLabel(p),shoe=['shoes','oncloud'].includes(p.category);
    const root=$('#sizeGuide');root.replaceChildren();
    const d=el('details','measure');
    d.append(el('summary','',tr('O‘lchamni qanday tanlayman?','Как выбрать размер?')));
    d.append(el('p','',shoe?tr('Tik turgan holda ikkala oyoqni tovondan eng uzun barmoqqacha o‘lchang. Kattaroq natijani tanlang. Brend va modelga qarab o‘lcham farq qiladi.','Стоя измерьте обе стопы от пятки до самого длинного пальца. Ориентируйтесь на большую стопу. Размеры отличаются у разных марок и моделей.'):
       p.category==='accessories'?tr('Paypoq uchun oyoq uzunligini santimetrda o‘lchab, mos oraliqni tanlang.','Для носков измерьте длину стопы в сантиметрах и выберите подходящий диапазон.'):
       tr('O‘zingizga mos kiyimni tekis yoying. Ustki kiyim uchun ko‘krak kengligi va uzunligini, shim uchun bel va ichki pocha uzunligini o‘lchang. Model o‘lchamlari bilan solishtiring.','Разложите подходящую вещь. Для верха измерьте ширину по груди и длину, для брюк — пояс и внутренний шов. Сравните с мерками модели.')));
    if(n)d.append(link(`https://www.uniqlo.com/jp/ja/products/E${n[3]}-000/00`,tr('UNIQLO’da modelni ko‘rish ↗','Модель на сайте UNIQLO ↗')));
    const guideHelp=help(p,tr('Tanlashda yordam ↗','Помощь с выбором ↗'));
    guideHelp.id='sizeGuideHelp';
    d.append(guideHelp);
    root.append(d,el('p','size-rule',sizeRule()));
    window.Boutique?.fit(root,p);
    $('#sizeLabel').textContent=T[lang].size+(p.category==='oncloud'?' · JP (cm)':p.id==='BD-000001'?' · EU':'');
  }
  function reviewSection(root,rows,home=false){
    root.replaceChildren();
    root.hidden=rows.length===0;
    if(!rows.length)return;
    const d=el('details','review-box');
    const score=(rows.reduce((acc,v)=>acc+v.stars,0)/rows.length).toFixed(1);
    d.append(el('summary','',`★ ${score} · `+tr('Xaridorlar fikri','Отзывы покупателей')+` (${rows.length})`));
    for(const r of rows.slice(0,10)){
      const part=el('div','feedback-item');
      const p=products.find(x=>x.id===r.sku);
      if(home&&p)part.append(button('shop-link',title(p),()=>openProduct(p.id)));
      part.append(el('strong','', '★'.repeat(r.stars)),el('p','',r.body));
      d.append(part);
    }
    root.append(d);
  }
  // Only combine exact XT-6 EXPANSE listings, excluding GTX and other XT-6 builds.
  const expanse=p=>p.brand==='Salomon'&&/^Salomon XT-6 EXPANSE · /i.test(p.title_uz);
  // Fetch once per session, and only when a product is opened.
  let specIndex;
  const fields={
    material:['Material va tarkib','Материал и состав'],upper:['Ustki qism','Верх'],
    design:['Xususiyatlari','Особенности'],fit:['Bichim','Посадка'],shape:['Siluet','Силуэт'],
    thickness:['Mato qalinligi','Плотность ткани'],opacity:['Shaffoflik','Прозрачность'],
    pockets:['Cho‘ntaklar','Карманы'],waist:['Bel qismi','Пояс'],lining:['Astar','Подкладка'],
    mid:['Amortizatsiya','Амортизация'],sole:['Taglik','Подошва'],laces:['Bog‘ich','Шнуровка'],
    water:['Suvdan himoya','Защита от воды'],weight:['Vazni','Вес'],drop:['Tovon va old qism farqi','Перепад высоты'],
    dimensions:['O‘lchamlari','Габариты'],volume:['Sig‘imi','Объём'],origin:['Ishlab chiqarilgan joy','Страна производства'],
    care:['Parvarish','Уход']
  };
  async function loadFacts(p,host) {
    try {
      specIndex ||= fetch('/static/specs.json?v=31').then(r=>{
        if(!r.ok)throw Error('Product details unavailable');
        return r.json();
      });
      const {items,values}=await specIndex;
      if(detailProduct!==p||!host.isConnected)return;
      const item=items[p.id];
      if(!item||item[1] !== (p.uniqlo?.ref||p.title_uz))return;
      const [sku,,facts]=item;
      host.dataset.ref=sku;
      variantFacts(p);
      if(facts.material!==undefined)host.closest('#useGuide').classList.add('has-composition');
      for(const [key,labels] of Object.entries(fields)){
        const pair=values[facts[key]];
        if(!pair)continue;
        const value=tr(...pair);
        const dt=el('dt','',tr(...labels)),dd=el('dd');
        if(value.length>240){
          const more=el('details');
          more.append(el('summary','',tr('Tarkibni to‘liq ko‘rish','Полный состав')),el('div','',value));
          dd.append(more);
        }else dd.textContent=value;
        host.append(dt,dd);
      }
    }catch{specIndex=null;}
  }
  function variantFacts(p) {
    const host=$('#variantFacts');
    if(!host||host.dataset.sku!==p.id)return;
    const list=colors(p),chosen=list[detailColorIndex]||'',matrix=p.supplier?.matrix;
    const sizes=(chosen&&Array.isArray(matrix?.[chosen]))?matrix[chosen]:p.sizes||[];
    const jp=/\bJP\b/i.test(p.desc_uz||'')&&['shoes','oncloud'].includes(p.category);
    host.replaceChildren();
    const row=(label,value)=>{
      if(value)host.append(el('dt','',label),el('dd','',value));
    };
    const ref=p.uniqlo?.ref||$('#modelFacts')?.dataset.ref||p.desc_uz?.match(/\bE\d{6}-\d{3}(?:\/\d{2})?|\bL\d{6,8}\b|\b\d{4}[A-Z]\d{3}-\d{3}\b/)?.[0];
    row(tr('Brend','Бренд'),p.brand||(/^BIRKENSTOCK /i.test(p.title_uz)?'BIRKENSTOCK':''));
    const audience={men:['Erkaklar','Мужчины'],women:['Ayollar','Женщины'],kids:['Bolalar','Дети'],baby:['Chaqaloqlar','Малыши'],unisex:['Uniseks','Унисекс']};
    const who=p.uniqlo?.who;
    if(Object.hasOwn(audience,who))row(tr('Kim uchun','Для кого'),tr(...audience[who]));
    row(tr('Artikul','Артикул'),ref==='L477242'&&expanse(p)?'L47724200':ref);
    row(tr('Rang','Цвет'),chosen?color(chosen):list.length<=6?list.map(color).join(' · '):list.length+tr(' xil rang',' • варианты ниже'));
    if(sizes.length||chosen&&matrix){
      row(tr('O‘lchamlar','Размеры')+(jp?tr(' · JP (sm)',' · JP (см)'):''),
        sizes.length?sizes.map(localSize).join(' · '):tr('Bu rangda qolmagan','В этом цвете нет в наличии'));
      if(!chosen&&list.length>1&&matrix)row(tr('Mavjudlik','Наличие'),tr('Aniq o‘lchamlarni ko‘rish uchun rang tanlang.','Выберите цвет, чтобы увидеть доступные размеры.'));
    }
  }
  function specifications(p,guide,description){
    const facts=el('dl','product-facts');
    facts.id='variantFacts';facts.dataset.sku=p.id;
    if(p.sizes?.length){
      const skip=button('jump-sizes',tr('O‘lcham tanlash ↓','К выбору размера ↓'),()=>{
        const block=$('#sizeBlock');
        block.scrollIntoView({block:'center'});
        block.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
      });
      guide.prepend(skip);
    }
    const model=el('dl','product-facts');model.id='modelFacts';
    guide.append(facts,model);variantFacts(p);
    loadFacts(p,model);
    if(!expanse(p))return;
    // Salomon XT-6 EXPANSE, LG9334. Weight is article-specific.
    // https://www.salomon.com/en-gb/product/xt-6-expanse-lg9334/L47724200
    description.textContent=tr(
      'XT-6 EXPANSE — shahar uchun moslashtirilgan, qatlamlari tikuv bilan biriktirilgan krossovka. SensiFIT™ va ichki EndoFit™ oyoqni ikki yonidan ushlab turadi. Zich to‘r mayda tosh va qumning ichkariga kirishini kamaytiradi.',
      'XT-6 EXPANSE — городские кроссовки с многослойным прошитым верхом. Боковые панели SensiFIT™ и внутренний рукав EndoFit™ фиксируют стопу. Плотная сетка помогает защитить её от песка и мелких камней.');
    const tech=el('dl','product-facts');
    const add=(uz,ru,a,b)=>tech.append(el('dt','',tr(uz,ru)),el('dd','',tr(a,b)));
    add('Ustki qism','Верх','Sintetik material va to‘qima mato. Burun qismi himoyalangan.','Синтетика и текстиль. Носок усилен.');
    add('Astar','Подкладка','Havo o‘tkazuvchi mato','Дышащий текстиль');
    add('Patak','Стелька','Oyoq shakliga mos OrthoLite®','Анатомическая OrthoLite®');
    add('Amortizatsiya','Амортизация','EnergyCell va Agile Chassis™ qadamlardagi zarbani yumshatib, barqarorlikni oshiradi.','EnergyCell и Agile Chassis™ смягчают удары и стабилизируют стопу.');
    add('Taglik','Подошва','Mud Contagrip® rezinasi. Chuqur bo‘rtmalari yumshoq va notekis yerda ilashishni yaxshilaydi.','Резина Mud Contagrip®. Глубокий протектор улучшает сцепление на рыхлом и неровном грунте.');
    add('Bog‘ich','Шнуровка','Oddiy bog‘ich','Классическая');
    add('Balandlik farqi','Перепад','Tovon old qismdan 10 mm balandroq','Пятка выше носка на 10 мм');
    if(/\bL(?:477242|417413)(?:00)?\b/.test(p.desc_uz))
      add('Vazni','Вес','Bir dona 325 g. O‘lchamga qarab farq qilishi mumkin.','325 г за один кроссовок. Зависит от размера.');
    guide.append(el('strong','',tr('Material va texnologiyalar','Материалы и технологии')),tech);
    const other=products.filter(x=>x.id!==p.id&&expanse(x)&&x.active!==false);
    if(other.length){
      const rail=el('div','model-colors');
      for(const x of other){
        const b=button('',colors(x).map(color).join(' / ')||title(x),()=>openProduct(x.id));
        if(x.image){
          const pic=el('img');pic.alt='';pic.loading='lazy';pic.referrerPolicy='no-referrer';pic.src=x.image;
          pic.onerror=()=>pic.remove();b.prepend(pic);
        }
        rail.append(b);
      }
      guide.append(el('strong','',tr('Boshqa ranglar','Другие цвета')),rail);
    }
  }
  function productGuide(p){
    const description=$('#detailDesc');
    const old=$('#useGuide');if(old)old.replaceWith(description);
    const guide=el('section','use-guide');guide.id='useGuide';
    const shoe=['shoes','oncloud'].includes(p.category);
    const kind=p.uniqlo?.kind;
    const name=title(p)+' '+desc(p);
    const advice={
      tees:tr('Alohida yoki ustki kiyim ostidan kiying. Kengroq turishini istasangiz, ko‘krak kengligini sevimli futbolkangiz bilan solishtiring.','Носите отдельно или под верхней одеждой. Для свободной посадки сравните ширину по груди с любимой футболкой.'),
      outer:tr('Ichidan sviter kiysangiz, yelka va ko‘krakda harakat uchun joy qoldiring.','Если носите поверх свитера, оставьте запас в плечах и груди для свободы движений.'),
      pants:tr('Bel, bo‘ksa va ichki chok uzunligini mos shimingiz bilan solishtiring. O‘tirganda belni siqmasligi muhim.','Сравните талию, бёдра и шаговый шов с удобными брюками. Пояс не должен давить, когда вы сидите.'),
      shirts:tr('To‘g‘ri turishi uchun yelka choklari va yeng uzunligini mos ko‘ylagingiz bilan solishtiring.','Для хорошей посадки сравните плечевые швы и длину рукава со своей рубашкой.'),
      inner:tr('Birinchi qatlam sifatida kiyilganda tanaga yaqin turishi, lekin siqmasligi kerak.','В качестве первого слоя вещь должна прилегать к телу без сдавливания.'),
      socks:tr('Oyoq uzunligingizga mos oraliqni tanlang. Qalin paypoq uchun poyabzalda qo‘shimcha joy kerak.','Подберите диапазон по длине стопы. Для плотных носков нужно больше места в обуви.'),
      knit:tr('Ko‘ylak ustidan kiyish uchun ko‘krak va yelkada qo‘shimcha joy qoldiring.','Для ношения поверх рубашки оставьте запас в груди и плечах.'),
      dress:tr('Uzunlikni o‘zingizga mos kiyim bilan solishtiring. Qadam tashlaganda va o‘tirganda erkin bo‘lishi kerak.','Сравните длину с вашей одеждой. Проверьте, удобно ли будет ходить и сидеть.'),
      sweat:tr('Ustma-ust kiyish uchun yelka kengligi va yeng uzunligini tekshiring.','Для многослойного образа проверьте ширину плеч и длину рукава.'),
      home:tr('Uyda erkin harakatlanish uchun bel va bo‘ksada yetarlicha joy qoldiring.','Оставьте запас в талии и бёдрах, чтобы дома было удобно двигаться.')
    };
    const hint=shoe?tr('Kechga yaqin ikkala oyoqni ham tik turgan holda o‘lchang. Kattaroq oyoq bo‘yicha brend jadvalidan razmer tanlang.','Вечером измерьте обе стопы стоя. Подбирайте размер по большей стопе по таблице бренда.'):advice[kind];
    guide.append(el('strong','',tr('Mahsulot haqida','О товаре')));
    description.before(guide);guide.append(description);
    specifications(p,guide,description);
    if(/AIRism/i.test(name))guide.append(el('p','',tr('AIRism issiq kunlarda teridan namlikni uzoqlashtirishga yordam beradi.','AIRism помогает отводить влагу от кожи в жару.')));
    else if(/HEATTECH/i.test(name))guide.append(el('p','',tr('HEATTECH tana ajratgan namlikdan foydalanib issiqlik hosil qiladi. Salqin havoda qo‘shimcha qatlam sifatida qulay.','HEATTECH преобразует влагу тела в тепло. Подходит как дополнительный слой в прохладную погоду.')));
    if(!hint && kind==='goods')guide.append(el('p','',tr('Kundalik foydalanish uchun tanlayotganda o‘lchami va materialini tekshiring. Ma’lumot yetishmasa, quyidagi tugma orqali model kodi bilan so‘rashingiz mumkin.','Перед покупкой проверьте размеры и материал. Если данных не хватает, задайте вопрос с кодом модели кнопкой ниже.')));
    if(hint)guide.append(el('strong','',tr('Tanlash bo‘yicha maslahat','Как выбрать')),el('p','',hint));
  }
  function detail(){
    const p=detailProduct;if(!p)return;
    productGuide(p);
    terms();guide();selection();
    window.Boutique?.media();
    // A phone may show only the options when the main photo changes above the fold.
    for(const btn of document.querySelectorAll('#colorOptions [data-detail-color]')){
      const c=colors(p)[Number(btn.dataset.detailColor)],src=p.color_images?.[c];
      if(!src)continue;
      const photo=el('img');
      photo.alt='';photo.decoding='async';photo.referrerPolicy='no-referrer';
      photo.onerror=()=>photo.remove();
      photo.src=src;btn.prepend(photo);
    }
    reviewSection($('#productReviews'),feedbackRows.filter(r=>r.sku===p.id));
    const related=$('#relatedPicks');related.replaceChildren();
    const group=q=>['oncloud','shoes'].includes(q.category)?'shoes':q.category;
    const picks=products.filter(q=>q.id!==p.id&&group(p)===group(q))
      .sort((a,b)=>Math.abs(a.price-p.price)-Math.abs(b.price-p.price)).slice(0,4);
    related.hidden=!picks.length;
    if(picks.length){
      related.append(el('strong','',tr('O‘xshash mahsulotlar','Похожие товары')));
      const strip=el('div','picks-row');
      for(const q of picks){
        const btn=button('pick','',()=>openProduct(q.id)), img=el('img');
        img.src=q.image;img.loading='lazy';img.alt='';
        btn.append(img,el('span','',title(q)),el('b','',money(q.price,q)));strip.append(btn);
      }
      related.append(strip);
    }
  }
  function feedback(card,order){
    if(order.order_status!=='delivered'||order.payment_status!=='paid'||(!tg?.initData&&!V7.access(order.order_code)))return;
    const seen=new Set();
    for(const i of order.items||[]){
      const sku=i.product_code;
      if(seen.has(sku)||!/^BD-\d{1,12}$/.test(sku))continue;
      seen.add(sku);
      const box=el('details','review-box');
      box.append(el('summary','',tr('Fikr bildirish','Оценить товар')+' · '+(i.title||sku)));
      const form=el('form','review-form'),stars=el('select'),body=el('textarea'),agree=el('label'),tick=el('input'),status=el('p');
      stars.required=true;stars.setAttribute('aria-label',tr('Baho','Оценка'));
      stars.add(new Option(tr('Bahoni tanlang','Выберите оценку'),''));
      for(let n=5;n>0;n--)stars.add(new Option('★'.repeat(n),String(n)));
      body.minLength=3;body.maxLength=500;body.required=true;body.placeholder=tr('Fikringiz. Shaxsiy ma’lumot yozmang.','Ваш отзыв без личных данных.');
      tick.type='checkbox';tick.required=true;
      agree.append(tick,document.createTextNode(tr('Fikrimni ismsiz chop etishga roziman','Разрешаю опубликовать мой отзыв без имени')));
      const send=button('shop-link',tr('Yuborish','Отправить'),null);send.type='submit';
      status.setAttribute('role','status');form.append(stars,body,agree,send,status);box.append(form);card.append(box);
      form.onsubmit=async e=>{
        e.preventDefault();send.disabled=true;
        const headers={'Content-Type':'application/json'};
        if(!tg?.initData)headers['X-Order-Token']=V7.access(order.order_code)?.token||'';
        try{
          await V7.request(`/api/orders/${encodeURIComponent(order.order_code)}/review`,{method:'POST',headers,body:JSON.stringify({sku,stars:Number(stars.value),body:body.value.trim(),init_data:tg?.initData||'',publish_consent:tick.checked})});
          form.replaceChildren(el('p','',tr('Rahmat! Fikringiz tekshiruvga yuborildi.','Спасибо! Отзыв отправлен на проверку.')));
        }catch{
          send.disabled=false;status.textContent=tr('Yuborilmadi. Aloqa ma’lumotlarini olib tashlang. Har bir mahsulotga bitta fikr yuboriladi.','Не удалось отправить. Уберите контактные данные. На каждый товар можно оставить один отзыв.');
        }
      };
    }
  }
  function cart(count){
    const saved=$('#savedBasket');saved.hidden=!count;saved.replaceChildren();
    if(count)saved.append(el('span','',tr('Savatda mahsulot bor','В корзине есть товары')+` · ${count}`),
      button('shop-link',tr('Savatni ochish →','В корзину →'),openCart));
  }
  function home(){
    if(!products.length)return;
    const benefits=$('#benefits');
    benefits.hidden=false;benefits.replaceChildren();
    const summary=el('details','why');
    summary.append(el('summary','',tr('O‘zbekistonga taxminan 7–10 kunda','В Узбекистан примерно за 7–10 дней')),
      el('p','',shipping()+' '+tr('To‘lov turini buyurtma paytida tanlaysiz.','Вариант оплаты выбираете при оформлении.')),
      el('p','',sizeRule()));
    benefits.append(summary);
    window.Boutique?.home();
    window.StorefrontBanners?.refresh();
    $('#checkoutTerms').textContent=shipping();
    const row=$('#collections');row.replaceChildren();row.hidden=!!window.Boutique;
    const seen=new Set();
    for(const [label,choose] of [
      [tr('Yangi','Новинки'),p=>true],
      ['On',p=>p.category==='oncloud'],
      ['Onitsuka',p=>/^Onitsuka/.test(p.title_uz)],
      [tr('Qishki','Зима'),p=>/Down Parka|Down Volume/.test(p.title_uz)],
      [tr('Trikotaj','Трикотаж'),p=>/Sweater|Cardigan/i.test(p.title_uz)],
      [tr('Shimlar','Брюки'),p=>/Pants|Jeans/.test(p.title_uz)],
      ['HEATTECH',p=>/HEATTECH/.test(p.title_uz)]]){
      const picks=products.filter(choose).slice(0,8);
      if(!picks.length)continue;
      if(seen.has(picks[0].id)) {const i=picks.findIndex(p=>!seen.has(p.id));if(i>0)picks.unshift(...picks.splice(i,1));}
      seen.add(picks[0].id);
      const btn=button('story','',()=>story(label,picks));
      const img=el('img');img.src=picks[0].image;img.alt='';
      btn.append(img,el('span','',label));row.append(btn);
    }
    reviewSection($('#shopReviews'),feedbackRows,true);
    const missing=$('#shopRequest');missing.replaceChildren(el('h3','',tr('Izlaganingiz topilmadimi?','Не нашли нужный товар?')),
      el('p','',tr('Model nomi, rasmi yoki havolasini yuboring. Yaponiyadagi narxi va mavjudligini tekshiramiz.','Отправьте модель, фото или ссылку. Уточним наличие в Японии и стоимость.')),
      help(null,tr('Adminga yozish ↗','Написать администратору ↗')));
  }
  function story(label,items){
    let at=0;
    const dlg=el('dialog','story-dialog'),image=el('img'),name=el('h3'),price=el('p'),step=el('strong');
    const close=button('story-close','×',()=>dlg.close()); close.setAttribute('aria-label',tr('Yopish','Закрыть'));
    const update=n=>{
      at=(at+n+items.length)%items.length;
      const p=items[at];step.textContent=`${label}   ${at+1} / ${items.length}`;
      image.src=p.image;image.alt=title(p);name.textContent=title(p);
      price.textContent=money(p.price,p)+(rate?'  ·  ≈ '+moneyUzs(uzs(p.price)):'');
    };
    const bar=el('div','story-bar');
    const next=button('step','›',()=>update(1)),prev=button('step','‹',()=>update(-1));
    next.setAttribute('aria-label',tr('Keyingi','Далее'));prev.setAttribute('aria-label',tr('Oldingi','Назад'));
    next.hidden=prev.hidden=items.length===1;
    bar.append(prev,button('visit-product',tr('Mahsulotni ko‘rish','К товару'),()=>{dlg.close();openProduct(items[at].id);}),next);
    dlg.append(step,close,image,name,price,bar);document.body.append(dlg);
    dlg.onclose=()=>dlg.remove();
    dlg.onkeydown=e=>{if(e.key==='ArrowLeft')update(-1);if(e.key==='ArrowRight')update(1);};
    let x;image.onpointerdown=e=>{x=e.clientX;};image.onpointerup=e=>{if(Math.abs(e.clientX-x)>45)update(e.clientX<x?1:-1);};
    update(0);dlg.showModal();
  }
  function start(){
    if(ready)return;ready=true;
    home();event('visit');
    window.Boutique?.start();
    for(const id of ['#detailQtyPlus','#detailQtyMinus'])$(id).addEventListener('click',terms);
    const getRate=async()=>{
      try{
        const res=await fetch('/api/rate',{signal:AbortSignal.timeout(95000)});if(!res.ok)throw Error();
        const fx=await res.json();
        const age=Date.now()+5*3600000-Date.parse(fx.date+'T00:00:00Z');
        if(fx.source!=='BURANDO'||!/^\d+(\.\d{1,8})?$/.test(fx.rate)||Number(fx.rate)<1000||Number(fx.rate)>100000||!(age>=0&&age<8*86400000))throw Error();
        rate=fx;updatePrices();renderCart();
      }catch { /* The signed server quote remains mandatory. */ }
    };
    getRate();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden && (!rate||rate.date!==new Date(Date.now()+5*3600000).toISOString().slice(0,10)))getRate();});
    V7.request('/api/reviews').then(rows=>{
      if(!Array.isArray(rows)||!rows.length)return;feedbackRows=rows;
      window.Boutique?.reviews(rows);
      reviewSection($('#shopReviews'),rows,true);
      if(detailProduct)reviewSection($('#productReviews'),rows.filter(x=>x.sku===detailProduct.id));
    }).catch(()=>{});
  }
  return {event,prepare,check,selection,feedback,cart,detail,home,start,uzs,updatePrices,color,
    title(p){const n=productLabel(p);return n?tr(n[1],n[2]):null;}};
})();
