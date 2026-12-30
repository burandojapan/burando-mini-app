(() => {
  'use strict';
  const $=s=>document.querySelector(s), modal=$('#imageSearchModal'), pane=modal.querySelector('.image-search-card');
  const text=(uz,ru)=>document.documentElement.lang==='ru'?ru:uz;
  const V=window.VisualMatch, canvas=$('#imageSearchPreview'), slider=$('#photoZoom');
  const group=$('#photoCategory'), run=$('#runImageSearch'), feedback=$('#imageSearchFeedback');
  const fullHeight=window.visualViewport?.height||window.innerHeight;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  let result=null,edit=null,drag=null,overflow,isolated=[],returnTo,sequence=0,controller=null;
  const brand=$('#photoBrand'),cropToggle=$('#photoCropToggle');
  let viewCache,viewTime=0;
  let cached=null,cachedAt=0;
  const original=renderProducts;
  renderProducts=function(){
    const all=products;
    if(result){
      const order=new Map(result.ids.map((id,i)=>[id,i]));
      products=all.filter(p=>order.has(p.id)).sort((a,b)=>order.get(a.id)-order.get(b.id));
    }
    try{
      original();
      if(result)for(const card of document.querySelectorAll('#products [data-product-id]')){
        const url=result.previews.get(card.dataset.productId);
        const img=card.querySelector('.product-image-wrap img');
        if(url&&img){card.dataset.preview=url;img.src=url;}
      }
    }finally{products=all;}
  };
  function translate(){
    const labels={
      closeSearchPanel:['Bekor','Отмена'],
      imageSearchTitle:['Rasm orqali qidirish','Поиск по фото'],
      imageSearchDescription:edit?
        ['Mahsulotni kattalashtiring yoki rasmni surib, kerakli qismini tanlang.','Приблизьте товар или сдвиньте фото, чтобы выбрать нужную часть.']:
        ['Bitta mahsulot aniq ko‘ringan rasmni tanlang. Katalogdan unga o‘xshashlarini topamiz.','Выберите фото, где хорошо виден один товар. Мы найдём похожие в каталоге.'],
      imageGalleryLabel:['Galereyadan tanlash','Выбрать из галереи'],
      imageCameraLabel:['Suratga olish','Сделать снимок'],
      photoLimits:['JPG, PNG, WebP · 25 MB gacha','JPG, PNG, WebP · до 25 МБ'],
      imageSearchPrivacy:['Rasmingiz qurilmangizda qoladi','Фото остаётся на вашем устройстве'],
      photoAction:controller?['Qidirilmoqda…','Идёт поиск…']:['O‘xshashlarini topish','Найти похожие'],
      photoReplace:['Boshqa rasm tanlash','Выбрать другое фото'],
      photoBrandLabel:['Brend','Бренд'],
      photoCropToggle:edit?.auto?['To‘liq rasmni ko‘rsatish','Показать всё фото']:['Mahsulotni ajratish','Выделить товар'],
      photoReset:['Tiklash','Сбросить'],photoCategoryLabel:['Toifa','Категория']
    };
    for(const [id,value] of Object.entries(labels))$('#'+id).textContent=text(...value);
    for(const [id,values] of Object.entries({
      closeImageSearch:['Yopish','Закрыть'],clearImageSearch:['Qidiruvni tozalash','Сбросить поиск'],
      imageSearchPreview:['Rasmni surish uchun yo‘nalish tugmalaridan foydalaning','Перемещайте фото стрелками'],
      photoZoom:['Masshtab','Масштаб'],photoLess:['Kichraytirish','Уменьшить'],photoMore:['Kattalashtirish','Увеличить'],
      photoRotate:['90° burish','Повернуть на 90°']
    }))$('#'+id).setAttribute('aria-label',text(...values));
    if(brand.options[0])brand.options[0].textContent=text('Barcha brendlar','Все бренды');
    const options=[['Barcha toifalar','Все категории'],['Oyoq kiyim','Обувь'],['Kiyim','Одежда'],['Bolalar','Детям'],['Aksessuarlar','Аксессуары']];
    options.forEach((value,i)=>group.options[i].textContent=text(...value));
    $('#sortProducts').options[0].text=result?text('Eng o‘xshash','По сходству'):text('Yangi kelganlar','Новинки');
    if(result){
      $('#imageSearchSummary').textContent=result.best<.027?text('Eng yaqin moslik birinchi','Ближайшее совпадение сверху'):result.best>.15?text('Taxminiy natijalar','Примерные результаты'):text('O‘xshash mahsulotlar','Похожие товары');
      if(result.partial)$('#imageSearchSummary').textContent+=text(' · faqat asosiy rasmlar',' · только обложки');
      const coverage=result.checked<result.total?text('Tekshirildi ','Проверено ')+result.checked+'/'+result.total+' · ':'';
      $('#photoEditLabel').textContent=coverage+text('Rasm yoki toifani o‘zgartirish','Изменить фото или категорию');
    }
  }
  function clear(){
    result=null;$('#imageSearchResult').hidden=true;
    document.body.classList.remove('photo-results');
    $('#photoThumb').width=96;
    translate();renderProducts();
  }
  function showSearch(show){
    document.body.classList.toggle('search-mode',show);
    if(!show){$('#search').value='';clear();$('#search').blur();document.body.classList.remove('search-keyboard');}
  }
  $('#search').addEventListener('focus',()=>{showSearch(true);keyboard();});
  $('#search').addEventListener('blur',()=>setTimeout(()=>{
    if(!$('#searchForm').contains(document.activeElement)&&!$('#search').value&&!result)document.body.classList.remove('search-mode');
    keyboard();
  },100));
  function keyboard(){
    const v=window.visualViewport;
    document.body.classList.toggle('search-keyboard',!!(document.activeElement===$('#search')&&v&&fullHeight-v.height>120));
  }
  window.visualViewport?.addEventListener('resize',keyboard);
  $('#closeSearchPanel').onclick=()=>showSearch(false);
  $('#bottomNav').addEventListener('click',e=>{if(e.target.closest('[data-page="home"]'))showSearch(false);});
  $('#clearImageSearch').onclick=()=>{showSearch(false);$('#openImageSearch').focus({preventScroll:true});};
  $('#search').addEventListener('input',()=>{if(result)clear();});
  $('#searchForm').onsubmit=e=>{e.preventDefault();renderProducts();$('#search').blur();$('#products').scrollIntoView?.({block:'start',behavior:'auto'});};

  function busy(on){
    pane.setAttribute('aria-busy',String(on));
    for(const n of modal.querySelectorAll('input,button:not(#closeImageSearch),select'))n.disabled=on;
    run.disabled=on||!edit;
    translate();
  }
  function screen(value){
    edit=value;drag=null;feedback.textContent='';
    $('#photoEditor').hidden=$('#photoCommands').hidden=!edit;
    $('#imageSearchUpload').hidden=$('#photoLimits').hidden=!!edit;
    group.value=edit?.group||'';
    const brands=[...new Set(products.map(p=>p.brand).filter(Boolean))].sort();
    brand.replaceChildren(new Option('',''),...brands.map(b=>new Option(b,b)));
    brand.value=edit?.brand||'';
    cropToggle.hidden=!edit?.region;
    pane.scrollTop=0;
    busy(false);
    if(edit)draw();
    else canvas.width=720;
  }
  function open(previous=false){
    if(modal.classList.contains('open'))return;
    returnTo=document.activeElement;
    if(!returnTo||returnTo===document.body||returnTo===$('#search'))returnTo=$('#openImageSearch');
    overflow=document.body.style.overflow;
    modal.classList.add('open');document.body.style.overflow='hidden';
    isolated=[...document.body.children].filter(el=>el!==modal&&!['SCRIPT','STYLE'].includes(el.tagName)).map(el=>[el,el.inert]);
    isolated.forEach(([el])=>el.inert=true);
    screen(previous&&result?{...result.editor}:null);
    $('#closeImageSearch').focus({preventScroll:true});
  }
  function close(success=false){
    ++sequence;controller?.abort();controller=null;drag=null;
    modal.classList.remove('open');document.body.style.overflow=overflow||'';
    isolated.forEach(([el,was])=>el.inert=was);isolated=[];
    for(const input of modal.querySelectorAll('input[type=file]'))input.value='';
    screen(null);
    const target=success?$('#editPhoto'):returnTo?.isConnected?returnTo:$('#openImageSearch');
    target?.focus({preventScroll:true});
  }
  $('#openImageSearch').onclick=()=>open();
  $('#editPhoto').onclick=()=>open(true);
  $('#closeImageSearch').onclick=()=>close();
  modal.onclick=e=>{if(e.target===modal)close();};
  $('#photoReplace').onclick=()=>{screen(null);$('#imageSearchFile').focus({preventScroll:true});};
  function newCanvas(w,h){
    const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;
  }
  function context(c){
    const ctx=c.getContext('2d',{alpha:false});
    if(!ctx)throw Error('Canvas unavailable');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
    ctx.imageSmoothingQuality='high';return ctx;
  }
  async function choose(file){
    if(!file)return;
    const request=++sequence;
    if(!/^(?:image\/(?:jpeg|png|webp|heic|heif))$/i.test(file.type)&&
        !(!file.type&&/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name))){
      feedback.textContent=text('JPG, PNG yoki WebP rasm tanlang.','Выберите фото JPG, PNG или WebP.');return;
    }
    if(!file.size||file.size>25*1024*1024){
      feedback.textContent=text('25 MB gacha bo‘lgan rasmni tanlang.','Выберите фото до 25 МБ.');return;
    }
    const url=URL.createObjectURL(file);
    busy(true);feedback.textContent=text('Rasm tayyorlanmoqda…','Подготавливаем фото…');
    try{
      const photo=new Image();
      await new Promise((ok,fail)=>{photo.onload=ok;photo.onerror=fail;photo.src=url;});
      if(request!==sequence)return;
      if(!photo.naturalWidth||photo.naturalWidth*photo.naturalHeight>64000000)throw Error('Invalid dimensions');
      const scale=Math.min(1,1600/Math.max(photo.naturalWidth,photo.naturalHeight));
      const source=newCanvas(photo.naturalWidth*scale,photo.naturalHeight*scale);
      context(source).drawImage(photo,0,0,source.width,source.height);
      const pixels=source.getContext('2d').getImageData(0,0,source.width,source.height);
      const box=V.photoBox(pixels.data,source.width,source.height);
      let region=null;
      if(box){
        region=newCanvas(box[2],box[3]);
        context(region).drawImage(source,...box,0,0,region.width,region.height);
      }
      screen({source:region||source,initial:source,region,auto:!!region,zoom:1,x:.5,y:.5,group:'',brand:''});
    }catch{
      if(request!==sequence)return;
      screen(null);feedback.textContent=text('Rasm ochilmadi. JPG, PNG yoki WebP formatida qayta tanlang.','Не удалось открыть фото. Выберите JPG, PNG или WebP.');
    }finally{URL.revokeObjectURL(url);}
  }
  for(const input of modal.querySelectorAll('input[type=file]'))input.onchange=()=>{
    const file=input.files?.[0];input.value='';choose(file);
  };

  // The same crop is used for the preview, comparison and editable result.
  function bounds(){
    const {source:s,zoom}=edit,w=canvas.width,h=canvas.height;
    const scale=Math.min(w/s.width,h/s.height)*zoom;
    const sw=Math.min(s.width,w/scale),sh=Math.min(s.height,h/scale);
    const sx=clamp(edit.x*s.width-sw/2,0,s.width-sw),sy=clamp(edit.y*s.height-sh/2,0,s.height-sh);
    edit.x=(sx+sw/2)/s.width;edit.y=(sy+sh/2)/s.height;
    return {sx,sy,sw,sh,scale};
  }
  function draw(){
    if(!edit)return;
    const {sx,sy,sw,sh,scale}=bounds(),w=sw*scale,h=sh*scale;
    context(canvas).drawImage(edit.source,sx,sy,sw,sh,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
    slider.value=String(edit.zoom);
    slider.setAttribute('aria-valuetext',Math.round(edit.zoom*100)+'%');
    $('#photoLess').disabled=edit.zoom<=1;$('#photoMore').disabled=edit.zoom>=6;
    feedback.textContent='';
  }
  function cropped(){
    const {sx,sy,sw,sh}=bounds(),scale=Math.min(1,640/Math.max(sw,sh));
    const c=newCanvas(sw*scale,sh*scale);
    context(c).drawImage(edit.source,sx,sy,sw,sh,0,0,c.width,c.height);return c;
  }
  function zoom(value){if(edit&&!controller){edit.zoom=clamp(value,1,6);draw();}}
  slider.oninput=()=>zoom(Number(slider.value));
  $('#photoLess').onclick=()=>zoom(edit.zoom-.5);
  $('#photoMore').onclick=()=>zoom(edit.zoom+.5);
  brand.onchange=()=>{edit.brand=brand.value;feedback.textContent='';};
  cropToggle.onclick=()=>{edit.auto=!edit.auto;$('#photoReset').click();translate();};
  $('#photoReset').onclick=()=>{edit.source=edit.auto?edit.region:edit.initial;edit.x=edit.y=.5;edit.zoom=1;draw();};
  $('#photoRotate').onclick=()=>{
    const s=edit.source,c=newCanvas(s.height,s.width),ctx=context(c);
    ctx.translate(c.width,0);ctx.rotate(Math.PI/2);ctx.drawImage(s,0,0);
    edit.source=c;edit.x=edit.y=.5;edit.zoom=1;draw();
  };
  group.onchange=()=>{edit.group=group.value;feedback.textContent='';};
  canvas.onpointerdown=e=>{
    if(!edit||controller||!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!edit||controller||drag?.id!==e.pointerId)return;
    const {scale}=bounds(),r=canvas.getBoundingClientRect();
    edit.x-=(e.clientX-drag.x)*canvas.width/r.width/scale/edit.source.width;
    edit.y-=(e.clientY-drag.y)*canvas.height/r.height/scale/edit.source.height;
    drag.x=e.clientX;drag.y=e.clientY;draw();
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;};
  canvas.onkeydown=e=>{
    if(!edit||controller)return;
    const keys={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0],ArrowLeft:[-1,0]};
    if(!keys[e.key])return;
    e.preventDefault();edit.x+=keys[e.key][0]*.08/edit.zoom;edit.y+=keys[e.key][1]*.08/edit.zoom;draw();
  };
  async function galleryIndex(signal){
    if(viewCache&&Date.now()-viewTime<120000)return viewCache;
    const response=await fetch('/api/photo-views',{cache:'no-store',signal});
    if(!response.ok)throw Error('Gallery index unavailable');
    const rows=await response.json();
    if(!Array.isArray(rows)||!rows.length)throw Error('Gallery index empty');
    viewCache=new Map(rows.filter(row=>Array.isArray(row.samples)).map(row=>[row.sku,row.samples]));
    viewTime=Date.now();return viewCache;
  }
  async function index(signal){
    if(cached&&Date.now()-cachedAt<(cached.size>=products.length?300000:60000))return cached;
    const response=await fetch('/api/photo-index',{method:'GET',cache:'no-store',signal});
    if(!response.ok)throw Error('Index not available');
    const rows=await response.json();
    if(!Array.isArray(rows)||!rows.length)throw Error('Empty index');
    const next=new Map(rows.filter(row=>typeof row?.sku==='string'&&row.grid?.length===1604).map(row=>[row.sku,row.grid]));
    if(!next.size)throw Error('Invalid index');
    cached=next;cachedAt=Date.now();
    return next;
  }
  function apply(matches,picture){
    result={...matches,editor:{...edit}};
    document.body.classList.add('search-mode','photo-results');
    for(const id of ['search','brandFilter','sizeFilter','minPrice','maxPrice','uqWho','uqWhat'])$('#'+id).value='';
    $('#favoritesFilter').classList.remove('selected');$('#sortProducts').value='new';
    translate();setCat('All');
    $('#imageSearchResult').hidden=false;
    const thumb=$('#photoThumb'),scale=Math.min(thumb.width/picture.width,thumb.height/picture.height);
    const w=picture.width*scale,h=picture.height*scale;
    context(thumb).drawImage(picture,(thumb.width-w)/2,(thumb.height-h)/2,w,h);
    close(true);
    window.scrollTo?.({top:0,behavior:'instant'});
  }
  run.onclick=async()=>{
    if(!edit||controller)return;
    const current=new AbortController();controller=current;
    busy(true);drag=null;
    feedback.textContent=text('Katalog tayyorlanmoqda…','Загружаем каталог…');
    const timeout=setTimeout(()=>current.abort(),35000);
    try{
      const picture=cropped(),query=V.fromCanvas(picture);
      if(query.uniform){
        feedback.textContent=text('Mahsulot aniq ko‘rinmadi. Boshqa rasm tanlang.','Товар плохо виден. Выберите другое фото.');return;
      }
      const candidates=products.filter(p=>!brand.value||p.brand===brand.value);
      if(!candidates.some(p=>V.inCategory(p,group.value))){
        feedback.textContent=text('Bu brend uchun boshqa toifani tanlang.','Выберите другую категорию для этой марки.');return;
      }
      const extra=galleryIndex(current.signal).catch(()=>null);
      const grids=await index(current.signal).catch(()=>null);
      const views=await (grids?Promise.race([extra,new Promise(done=>setTimeout(()=>done(null),4500))]):extra);
      if(!grids&&!views)throw Error('No photo data');
      if(controller!==current||current.signal.aborted)return;
      const matches=await V.rank(query,candidates,grids||new Map(),group.value,current.signal,(n,total)=>{
        if(controller===current)feedback.textContent=text('Solishtirildi','Сравнили')+' · '+n+' / '+total;
      },views||new Map());
      matches.partial=!views||!grids;
      if(controller!==current||current.signal.aborted)return;
      if(!matches.checked){feedback.textContent=text('Bu toifada rasmlar hali tayyor emas. Barcha toifalarni tanlang.','В этой категории пока нет фото. Выберите все категории.');return;}
      if(!matches.ids.length){
        feedback.textContent=matches.checked+'/'+matches.total+' · '+text('O‘xshashi topilmadi. Mahsulotni yaqinlashtiring yoki toifani o‘zgartiring.','Похожих товаров нет. Приблизьте товар или измените категорию.');return;
      }
      apply(matches,picture);
    }catch{
      if(controller===current)feedback.textContent=text('Katalogni yuklab bo‘lmadi. Qayta urinib ko‘ring.','Не удалось загрузить каталог. Попробуйте ещё раз.');
    }finally{
      clearTimeout(timeout);
      if(controller===current){
        controller=null;busy(false);
        $('#photoLess').disabled=edit.zoom<=1;$('#photoMore').disabled=edit.zoom>=6;
        feedback.scrollIntoView?.({block:'nearest'});
      }
    }
  };
  document.addEventListener('keydown',e=>{
    if(!modal.classList.contains('open')){
      if(e.key==='Escape'&&document.body.classList.contains('search-mode')&&!document.querySelector('.modal.open,dialog[open]')){e.preventDefault();showSearch(false);}
      return;
    }
    if(e.key==='Escape'){e.preventDefault();close();}
    if(e.key==='Tab'){
      const controls=[...modal.querySelectorAll('button,input,select,canvas')].filter(el=>!el.disabled&&!el.closest('[hidden]'));
      const first=controls[0],last=controls.at(-1);
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    }
  });
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  translate();
})();