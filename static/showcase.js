// One home carousel. Images and destinations use the same active product list as the shop.
(() => {
  'use strict';
  const root=document.getElementById('showcase');
  if(!root)return;
  const stage=root.querySelector('#scStage'), dots=root.querySelector('.sc-dots');
  const toggle=root.querySelector('.sc-toggle'), prev=root.querySelector('.sc-prev'), next=root.querySelector('.sc-next');
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const tr=(uz,ru)=>lang==='ru'?ru:uz;
  const make=(tag,cls,text)=>{
    const n=document.createElement(tag);
    n.className=cls;if(text!=null)n.textContent=text;
    return n;
  };
  const icon=(name)=>{
    const paths={prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',pause:'M9 6v12M15 6v12',
      play:'M8 5l11 7-11 7z',arrow:'M4 12h15m-6-6 6 6-6 6',plane:'M3 13l6-3 1-7 2-1 2 7 7-3 1 2-7 5v6l-2 2-2-6-6 1z'};
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',paths[name]);svg.append(path);return svg;
  };
  const label=(node,value)=>node.setAttribute('aria-label',value);
  let slides=[],index=0,scheduled,paused=motion.matches,visible=true,drag=null,ignoreClick=false;
  let managed=[],hover=false,slotKey='';
  const imageFor=(items,id)=>items.find(p=>p.id===id&&p.image)||items.find(p=>p.image);
  function holiday(now) {
    // Customer dates in Uzbekistan.
    const local=new Date(now+5*3600000);
    return local.getUTCMonth()===11 || (local.getUTCMonth()===0&&local.getUTCDate()<=7);
  }
  function collections(all){
    const uq=all.filter(p=>p.brand==='UNIQLO');
    const winter=uq.filter(p=>/HEATTECH|PUFFTECH|fleece|\bdown\b|merino|cashmere|lambswool|warm|wool|soufflé yarn/i.test(p.title_uz));
    const gifts=[],selected=new Set();
    // Mix gift categories, with no repeated sizes or price variants of one model.
    for(const match of [/scarf|stole/i,/beanie|hat\b/i,/gloves|mittens/i,/bag|backpack/i,/blanket/i,/socks/i]){
      const picks=uq.filter(p=>match.test(p.title_uz)&&!p.uniqlo?.limited&&p.price>0)
        .sort((a,b)=>a.price-b.price);
      let n=0;
      for(const p of picks){
        const key=p.uniqlo?.ref?.split('-')[0]||p.id;
        if(selected.has(key))continue;
        selected.add(key);gifts.push(p);
        if(++n===4)break;
      }
    }
    return {winter,gifts};
  }
  function brand(category){
    for(const id of ['minPrice','maxPrice','sizeFilter','uqWho','uqWhat','search'])document.getElementById(id).value='';
    document.getElementById('sortProducts').value='new';
    document.getElementById('favoritesFilter').classList.remove('selected');
    setCat(category);
    const heading=document.querySelector('.section-title');
    heading.tabIndex=-1;heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
  }
  function compose(){
    const shop=window.Boutique, all=products;
    const on=all.filter(p=>p.brand==='On'), tiger=all.filter(p=>p.brand==='Onitsuka Tiger');
    const {winter,gifts}=collections(all), sale=shop.promotions(), week=shop.weeklyPick();
    const view=tr('Modellarni ko‘rish','Смотреть модели');
    const cards=[{
      key:'tokyo',title:tr('Yaponiya endi\nyanada yaqin!','Япония стала\nещё ближе!'),
      cta:tr('O‘zbekistonga taxminan 7–10 kunda','В Узбекистан примерно за 7–10 дней'),
      action:()=>shop.open('delivery')
    }];
    const campaigns=[
      ['gu','GU',/hoodie|sweat|cardigan/i,tr('Har kun\nuchun GU','GU на\nкаждый день')],
      ['salomon','Salomon',/xt-6|acs pro/i,tr('Shahar va\ntog‘ yo‘llari','Для города\nи троп')]
    ];
    for(const [key,name,pattern,title] of campaigns){
      const items=all.filter(p=>p.brand===name&&p.image&&p.price>0);
      const lead=items.find(p=>pattern.test(p.title_uz))||items[0];
      if(lead)cards.push({key,name,mark:key,title,photo:lead.image,cta:view,action:()=>brand(key)});
    }
    for(const [i,b] of managed.entries()){
      if(!b?.image)continue;
      const heading=b['title_'+lang]||b.title_uz||b.title_ru||'BURANDO';
      cards.push({key:'custom-'+i,style:'custom',title:heading,photo:b.image,
        cta:b.link?tr('Ko‘rish','Смотреть'):'',href:b.link});
    }
    if(holiday(Date.now())&&gifts.length)cards.push({
      key:'gifts',title:tr('Yangi yil\nsovg‘alari','Подарки из Японии\nк Новому году'),
      cta:tr('Sovg‘a tanlash','Выбрать подарок'),action:()=>shop.open('gifts',gifts)
    });
    if(winter.length&&[11,0,1].includes(new Date(Date.now()+18000000).getUTCMonth()))cards.push({
      key:'winter',mark:'uniqlo',name:'UNIQLO',
      title:tr('Qish uchun\nissiq kiyim','Зимняя\nколлекция'),
      photo:imageFor(winter,'BD-002169')?.image,cta:tr('Kolleksiyani ko‘rish','К коллекции'),
      action:()=>shop.open('winter',winter)
    });
    if(on.length)cards.push({
      key:'on',mark:'on',name:'On Running',title:tr('Yengil\nqadamlar','Комфорт на\nкаждом шагу'),
      photo:imageFor(on,'BD-000456')?.image,cta:view,action:()=>brand('oncloud')
    });
    cards.push({
      key:'payment',title:tr('50% yoki 100%\nO‘zingiz tanlang','50% или 100%\nВыбираете вы'),
      cta:tr('To‘lov shartlari','Условия оплаты'),action:()=>shop.open('payment')
    });
    if(tiger.length)cards.push({
      key:'tiger',mark:'tiger',name:'Onitsuka Tiger',title:tr('Yapon\nklassikasi','Японская\nклассика'),
      photo:imageFor(tiger,'BD-000457')?.image,cta:view,action:()=>brand('onitsuka')
    });
    const featured=sale[0]||week;
    if(featured)cards.push({
      key:'offers',style:sale.length?'sale':'weekly',name:sale.length?'SALE':featured.brand,
      title:sale.length?tr('Amaldagi\nchegirmalar','Текущие\nскидки'):tr('Hafta\ntanlovi','Выбор\nнедели'),
      photo:featured.image,cta:sale.length?tr('Aksiyalar','Все акции'):tr('Batafsil','Подробнее'),
      action:()=>shop.open('offers')
    });
    cards.push({
      key:'photo',title:tr('Rasm orqali\nqidiring','Поиск\nпо фото'),
      photo:imageFor(all,'BD-000453')?.image,
      cta:tr('Rasm tanlash','Выбрать фото'),action:()=>document.getElementById('openImageSearch').click()
    });
    return [...cards.filter(c=>c.key==='winter'),...cards.filter(c=>c.key!=='winter')];
  }
  function picture(src,cls){
    const img=make('img',cls);
    img.alt='';img.draggable=false;img.decoding='async';img.referrerPolicy='no-referrer';
    img.onerror=()=>{if(!img.dataset.uqRetry||img.complete)img.remove();};
    img.src=src;return img;
  }
  function draw(card){
    const slide=make('div','sc-slide');
    slide.dataset.theme=card.style||card.key;
    slide.setAttribute('role','group');
    slide.setAttribute('aria-roledescription',tr('banner','баннер'));
    const action=make(card.href?'a':card.action?'button':'div','sc-target');
    if(card.href)action.href=card.href;
    if(card.action)action.type='button';
    const art=make('span','sc-art');
    art.setAttribute('aria-hidden','true');
    if(card.photo)art.append(picture(card.photo,'sc-picture'));
    if(card.key==='payment'){
      art.append(make('span','sc-ticket sc-first','50%'),make('span','sc-ticket sc-last','100%'));
    }
    const copy=make('span','sc-copy');
    if(card.name){
      const byline=make('span','sc-byline');
      if(card.mark)byline.append(picture('/static/brands/'+card.mark+'.svg','sc-mark'));
      byline.append(make('span','sc-name',card.name));
      copy.append(byline);
    }
    copy.append(make('span','sc-title',card.title));
    if(card.cta){
      const cta=make('span','sc-cta',card.cta);
      if(card.key==='tokyo')cta.prepend(icon('plane'));
      cta.append(icon('arrow'));copy.append(cta);
    }
    action.append(art,copy);slide.append(action);
    action.addEventListener('click',e=>{
      if(ignoreClick){e.preventDefault();ignoreClick=false;return;}
      card.action?.();
    });
    return slide;
  }
  function schedule(){
    clearTimeout(scheduled);
    const stopped=paused||hover||document.hidden||!visible||!!drag||slides.length<2;
    stage.setAttribute('aria-live',stopped?'polite':'off');
    if(stopped)return;
    scheduled=setTimeout(()=>{
      if(document.querySelector('dialog[open],.modal.open,.drawer.open,body.search-mode')||root.inert){
        schedule();return;
      }
      if(slotKey!==String(holiday(Date.now())))refresh();
      else show(index+1);
    },5000);
  }
  function playback(stop){
    paused=stop;
    label(toggle,paused?tr('Avtomatik almashishni yoqish','Включить автопрокрутку'):tr('Avtomatik almashishni to‘xtatish','Остановить автопрокрутку'));
    toggle.replaceChildren(icon(paused?'play':'pause'));
    schedule();
  }
  function show(target){
    if(!slides.length)return;
    index=(target+slides.length)%slides.length;
    root.dataset.current=slides[index].key;
    root.dataset.theme=slides[index].style||slides[index].key;
    for(let i=0;i<slides.length;i++){
      stage.children[i].hidden=i!==index;
      dots.children[i].setAttribute('aria-pressed',String(i===index));
    }
    const pick=dots.children[index];
    if(dots.scrollWidth>dots.clientWidth)dots.scrollLeft=pick.offsetLeft-(dots.clientWidth-pick.offsetWidth)/2;
    schedule();
  }
  function move(target){
    playback(true);
    show(target);
  }
  function refresh(){
    if(!window.Boutique||!products.length)return;
    const current=slides[index]?.key;
    slotKey=String(holiday(Date.now()));
    const proposed=compose();
    const fingerprint=JSON.stringify([lang,proposed]);
    if(refresh.fingerprint===fingerprint)return;
    refresh.fingerprint=fingerprint;
    const focus=stage.contains(document.activeElement)?'stage':dots.contains(document.activeElement)?'dots':'';
    slides=proposed;
    label(root,tr('BURANDO tanlovlari','Подборки BURANDO'));
    root.setAttribute('aria-roledescription',tr('aylanma bannerlar','карусель'));
    label(prev,tr('Oldingi banner','Предыдущий баннер'));
    label(next,tr('Keyingi banner','Следующий баннер'));
    label(dots,tr('Bannerni tanlash','Выбрать баннер'));
    const panels=[],buttons=[];
    slides.forEach((card,i)=>{
      const panel=draw(card), number=(i+1)+' / '+slides.length;
      label(panel,number);
      const dot=make('button','sc-dot');
      dot.type='button';dot.dataset.slide=card.key;
      label(dot,number+' · '+[card.name,card.title.replace(/\n/g,' ')].filter(Boolean).join(' · '));
      dot.onclick=()=>move(i);
      panels.push(panel);buttons.push(dot);
    });
    stage.replaceChildren(...panels);dots.replaceChildren(...buttons);
    root.hidden=false;
    document.getElementById('v7Banner').hidden=true;
    show(Math.max(0,slides.findIndex(c=>c.key===current)));
    playback(paused);
    if(focus==='stage')stage.children[index].firstChild.focus({preventScroll:true});
    if(focus==='dots')dots.children[index].focus({preventScroll:true});
  }
  prev.append(icon('prev'));next.append(icon('next'));
  toggle.onclick=()=>playback(!paused);
  prev.onclick=()=>move(index-1);
  next.onclick=()=>move(index+1);
  root.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();move(index+(e.key==='ArrowRight'?1:-1));
    dots.children[index].focus({preventScroll:true});
  });
  root.addEventListener('focusin',e=>{
    if(e.target!==toggle && e.target.matches(':focus-visible'))playback(true);
  });
  root.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;schedule();}});
  root.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hover=false;schedule();}});
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    ignoreClick=false;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    e.target.setPointerCapture?.(e.pointerId);
    schedule();
  });
  stage.addEventListener('pointerup',e=>{
    if(e.pointerId!==drag?.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag=null;
    if(Math.max(Math.abs(dx),Math.abs(dy))>12){
      ignoreClick=true;
      setTimeout(()=>{ignoreClick=false;},350);
    }
    if(Math.abs(dx)>35&&Math.abs(dx)>1.25*Math.abs(dy))move(index+(dx<0?1:-1));
    else schedule();
  });
  stage.addEventListener('pointercancel',()=>{drag=null;schedule();});
  document.addEventListener('visibilitychange',schedule);
  motion.addEventListener?.('change',e=>{if(e.matches)playback(true);});
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule();},{threshold:.12}).observe(root);
  }
  window.StorefrontBanners={refresh,admin(rows){
    managed=Array.isArray(rows)?rows:[];
    refresh();
  }};
  if(window.Boutique&&products.length)refresh();
})();
