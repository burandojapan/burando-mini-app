(() => {
  'use strict';
  const target=document.getElementById('overviewTab');
  if(!target)return;
  const el=(tag,text,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
  const btn=(label,click,cls='secondary')=>{const b=el('button',label,cls);b.type='button';b.onclick=click;return b;};
  const input=(ph,type='text')=>{const e=el('input');e.type=type;e.placeholder=ph;e.setAttribute('aria-label',ph);return e;};
  const label=(title,node)=>{const l=el('label',title);l.append(node);return l;};
  const link=(text,url)=>{const a=el('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
  const pane=el('section',null,'card');pane.id='boutiqueEditor';
  const style=el('style');style.textContent='#boutiqueEditor details{padding:13px 0;border-top:1px solid #d6e2e8}#boutiqueEditor summary{font-weight:700;cursor:pointer;padding:7px 0}#boutiqueEditor .b-line{display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin:10px 0}#boutiqueEditor .b-line label{min-width:120px;flex:1}#boutiqueEditor .b-line>*{max-width:100%;overflow-wrap:anywhere}#boutiqueEditor button,#boutiqueEditor a{margin:6px 0}#boutiqueEditor label{display:block;font-size:13px;margin:9px 0}#boutiqueEditor select,#boutiqueEditor input:not([type=checkbox]),#boutiqueEditor textarea{display:block;width:100%;max-width:100%;margin-top:5px}#boutiqueEditor input[type=checkbox]{width:auto;margin-right:8px}#boutiqueEditor a{color:#075b77;text-decoration:underline}#boutiqueEditor p{line-height:1.55;overflow-wrap:anywhere}#boutiqueEditor [role=status]{color:#065948;font-weight:650}#boutiqueEditor .b-list{padding:12px;border-radius:12px;background:#eff5f7;margin:10px 0}';
  document.head.append(style);
  const main=el('div'),report=el('p'),top=el('div',null,'sectionHead');
  top.append(el('h2','Mini App · Savdo vositalari'),btn('Yangilash',()=>load()));
  report.setAttribute('role','status');pane.append(top,report,main);
  const before=document.querySelector('#insights');if(before&&before.parentNode===target)before.before(pane);else target.append(pane);
  const items=()=>typeof products==='undefined'?[]:products;
  const line=(...nodes)=>{const r=el('div',null,'b-line');r.append(...nodes);return r;};
  const choices=(arr,title)=>{const s=el('select');s.setAttribute('aria-label',title);for(const [k,v] of arr)s.add(new Option(v,k));return s;};
  function sku(all=false){
    const s=choices([['',all?'Avtomatik · har hafta':'Mahsulotni tanlang']],'Mahsulot');const fill=()=>{
      const v=s.value;s.length=1;
      for(const p of items().filter(p=>p.active!==false))s.add(new Option(p.code+' · '+p.name+' · $'+p.price,p.code));
      if(v)s.value=v;
    };
    fill();s.addEventListener('focus',fill);return s;
  }
  let current,request=0,working=false;
  async function load(keep=''){
    if(!adminKey||working)return;
    const key=adminKey,id=++request;report.textContent='Yuklanmoqda…';
    try{
      const doc=await api('/api/admin/boutique');if(id!==request||key!==adminKey)return;
      current=doc;render(keep);report.textContent='';
    }catch(e){if(id===request){main.replaceChildren();report.textContent=e.message;}}
  }
  async function save(key,fn){
    if(working||!current||!adminKey)return;working=true;
    const who=adminKey,id=request;
    const draft=JSON.parse(JSON.stringify(current));report.textContent='Saqlanmoqda…';
    try{
      await fn(draft.settings);
      if(id!==request||who!==adminKey)return;
      const saved=await api('/api/admin/boutique',{method:'PUT',body:JSON.stringify(draft)});
      if(id!==request||who!==adminKey)return;
      current=saved;render(key);report.textContent='Saqlandi';toast('Saqlandi');
    }catch(e){if(id===request){report.textContent=e.message;toast(e.message);}}
    finally{working=false;}
  }
  function render(keep=''){
    main.replaceChildren();
    const cfg=current.settings;
    function section(key,title){
      const d=el('details');d.append(el('summary',title));d.open=keep===key;main.append(d);return d;
    }
    function validProduct(s){
      const p=items().find(x=>x.code===s.value&&x.active!==false);
      if(!p)throw Error('Faol mahsulotni tanlang');return p;
    }
    const directory=section('catalog','Yaponiya katalogi · '+JapanCatalog.length+' ta model');
    const query=input('Brend yoki model','search'),list=choices([],'Model'),stage=el('div');
    const jpy=input('JPY','number'),fx=input('JPY / USD','number'),usd=input('USD','number');
    for(const i of [jpy,fx,usd]){i.step='any';i.min='0';}
    const summary=el('p',null,'help'),img=el('img');img.width=124;img.height=100;img.style.objectFit='contain';img.onerror=()=>img.hidden=true;
    const picked=()=>JapanCatalog.find(p=>p.id===list.value);
    function calc(){
      const p=picked();
      usd.value=p&&p.category!=='beauty'&&+fx.value>0&&+jpy.value>0?(+jpy.value/+fx.value+50).toFixed(2):'';
    }
    const rate=el('p',null,'help');
    async function loadRate(){
      try{
        const data=await api('/api/admin/boutique/rate');
        if(!adminKey)return;fx.value=data.jpy_per_usd;calc();rate.textContent='CBU · '+data.date;
      }catch{rate.textContent='Kurs olinmadi. 1 dollar necha yen ekanini kiriting.';}
    }
    function select(){
      const p=picked();stage.hidden=!p;if(!p)return;
      img.hidden=!p.img;if(p.img)img.src=p.img;
      jpy.value=JapanJPY[p.id]||'';calc();
      summary.replaceChildren(link('Yaponiyadagi manbani ochish ↗',p.url),el('p',[p.color,p.sizes?.join(' · ')].filter(Boolean).join(' / ')||'Rang va mavjud variantlarni tekshiring.'));
    }
    function search(){
      list.replaceChildren();
      for(const p of JapanCatalog.filter(x=>(x.brand+' '+x.name).toLowerCase().includes(query.value.trim().toLowerCase())))list.add(new Option(p.brand+' · '+p.name,p.id));
      select();
    }
    jpy.oninput=fx.oninput=calc;query.oninput=search;list.onchange=select;
    const create=btn('Tahrirlashga o‘tkazish',()=>{
      const p=picked();if(!p)return;
      const name=p.brand+' '+p.name;
      if(items().some(v=>v.name.toLowerCase()===name.toLowerCase()))return toast('Katalogda shu nomdagi model bor');
      if(!$('productForm').classList.contains('hidden'))return toast('Avval ochiq mahsulot kartasini saqlang yoki yoping');
      switchTab('products');openNewProduct();
      if($('productForm').classList.contains('hidden')||$('editingCode').value)return;
      $('pName').value=name;$('pCategory').value=p.category;$('pPrice').value=usd.value;
      $('pActive').checked=false;$('pImages').value=p.img||'';$('pColors').value=p.color||'';$('pSizes').value=(p.sizes||[]).join('\n');
      const prefix=p.category==='oncloud'?['Erkaklar uchun. ','Мужская модель. ']:['',''];
      $('pDescription').value=prefix[0]+name+' · Yaponiyadan buyurtma asosida.';
      $('pDescriptionRu').value=prefix[1]+name+' · Под заказ из Японии.';
      $('pName').dispatchEvent(new Event('input',{bubbles:true}));
      $('pImages').dispatchEvent(new Event('input',{bubbles:true}));renderImagePreview();
      toast('Narx, rang, rasm va mavjud razmerlarni tekshirib, faol qiling.');
    });
    stage.append(img,summary,el('p','Yen narxlari 20.12.2026 kungi manbalardan olingan mo‘ljal. Sotuvdan oldin aniq variantni va chegirmali narxni tasdiqlang. Oyoq kiyimga $50 qo‘shiladi. Kosmetika narxini qo‘lda belgilang.','help'),
      line(label('Yaponiyadagi narx, ¥',jpy),label('1 USD necha ¥',fx),label('Sotuv narxi, $',usd)),line(btn('CBU kursini olish',loadRate),rate),create);
    directory.append(query,list,stage);search();
    const edit=section('weekly','Hafta tanlovi va chegirmalar'),choice=sku(true);
    choice.value=cfg.weekly;
    edit.append(label('Hafta tanlovi',choice),el('p','Amaldagi chegirmani mahsulot kartasidan belgilang. Oddiy narx tushganida model 14 kun davomida arzonlashganlar ro‘yxatida ko‘rinadi.','help'),
      btn('Tanlovni saqlash',()=>save('weekly',draft=>{draft.weekly=choice.value;})));
    const promos=section('promos','Promokodlar · '+cfg.promos.length),model=sku(),promo=input('Masalan, TOKYO','text'),price=input('Bir dona uchun yakuniy USD','number'),from=input('Boshlanish','datetime-local'),until=input('Tugash','datetime-local');
    price.step='.01';promo.maxLength=32;
    const now=Date.now();from.value=new Date(now+5*3600000).toISOString().slice(0,16);until.value=new Date(now+5*3600000+604800000).toISOString().slice(0,16);
    const toUTC=x=>new Date(x.value+':00+05:00').toISOString();
    for(const p of cfg.promos){
      const r=el('div',null,'b-list');
      const toggle=btn(p.active?'O‘chirish':'Faollashtirish',()=>save('promos',d=>{
        if(!p.active&&Date.parse(p.ends)<=Date.now())throw Error('Muddati tugagan. Yangi kod yarating.');
        if(!p.active&&!confirm(p.code+' · '+p.sku+' uchun bir dona $'+p.unit_usd+'. Faollashtirilsinmi?'))throw Error('Bekor qilindi');
        d.promos.find(x=>x.code===p.code).active=!p.active;
      }));
      const time=x=>new Date(Date.parse(x)+5*3600000).toISOString().slice(0,16).replace('T',' ');
      r.append(el('b',p.code+' · '+p.sku+' · $'+p.unit_usd),el('p',time(p.starts)+' – '+time(p.ends)+' · '+(!p.active?'O‘chiq':Date.parse(p.ends)<=Date.now()?'Tugagan':Date.parse(p.starts)>Date.now()?'Rejada':'Faol')),toggle);
      if(!p.active)r.append(btn('Ro‘yxatdan olib tashlash',()=>{if(confirm(p.code+' olib tashlansinmi?'))save('promos',d=>{d.promos=d.promos.filter(x=>x.code!==p.code);});}));
      promos.append(r);
    }
    promos.append(el('p','Toshkent vaqti. Kod bitta modelning har bir donasi uchun amal qiladi. Narx amaldagi narxdan past bo‘lishi kerak. Yangi kod avval o‘chiq saqlanadi.','help'),
      model,line(label('Kod',promo),label('Yakuniy narx, $',price)),line(label('Boshlanish',from),label('Tugash',until)),btn('Kodni saqlash',()=>save('promos',d=>{
        const p=validProduct(model),code=promo.value.trim().toUpperCase();
        if(!/^[A-Z0-9_-]{4,32}$/.test(code)||d.promos.some(v=>v.code===code))throw Error('Yangi kod kiriting. 4–32 ta lotin harfi yoki raqam.');
        if(!(Number(price.value)>0&&Number(price.value)<p.price)||!price.validity.valid)throw Error('Chegirma narxini tekshiring');
        if(!from.value||!until.value||toUTC(until)<=toUTC(from))throw Error('Vaqtni tekshiring');
        d.promos.push({code,sku:p.code,unit_usd:price.value,starts:toUTC(from),ends:toUTC(until),active:false});
      })));
    const gallery=section('media','Mahsulot videosi va suratlari · '+cfg.media.length),goods=sku(),type=choices([['product','Mahsulot'],['store','Do‘kon'],['packing','Qadoqlash']],'Mavzu');
    const file=input('Fayl','file'),consent=input('Ommaviy nashr','checkbox');file.accept='video/mp4,image/jpeg,image/png,image/webp';
    for(const x of cfg.media){
      const r=line(el('span',x.sku+' · '+[...type.options].find(o=>o.value===x.kind).text+' · '+(x.file.endsWith('.mp4')?'Video':'Surat')),
        btn('Kartadan olib tashlash',()=>{if(confirm('Kartadan olib tashlanadi. Ommaviy saqlash joyidagi fayl qoladi.'))save('media',d=>{d.media=d.media.filter(y=>y.file!==x.file);});}));
      gallery.append(r);
    }
    const ack=el('label','Ommaga e’lon qilish huquqim bor. Kadrlarda mijoz ma’lumotlari ko‘rinmaydi.');ack.prepend(consent);
    const sample=el('div');let preview;
    function cleanup(){if(preview)URL.revokeObjectURL(preview);preview=null;sample.replaceChildren();}
    file.onchange=()=>{cleanup();const f=file.files[0];if(!f)return;preview=URL.createObjectURL(f);const v=el(f.type==='video/mp4'?'video':'img');v.style.cssText='max-width:100%;max-height:260px';v.controls=true;v.src=preview;sample.append(v);consent.checked=false;};
    gallery.append(el('p','MP4, JPG, PNG yoki WebP · 5 MB gacha. «E’lon qilish» bosilganda fayl ochiq saqlash joyiga yuklanadi.','help'),goods,type,file,sample,ack,
      btn('E’lon qilish',()=>save('media',async d=>{
        const p=validProduct(goods),f=file.files[0],kind=type.value;
        if(!consent.checked||!f||f.size>5*1024*1024)throw Error('Fayl va nashr roziligini tekshiring');
        const fd=new FormData();fd.append('file',f);const film=f.type==='video/mp4';
        const r=await fetch(film?'/api/admin/boutique/film':'/api/admin/upload',{method:'POST',headers:{'X-Admin-Key':adminKey},body:fd});
        if(!r.ok)throw Error('Fayl yuklanmadi');
        const x=await r.json();d.media.push({sku:p.code,kind,file:film?x.file:x.path.slice('admin/'.length)});cleanup();
      })));
    const policy=section('policy','Mahsulot qolmaganda pulni qaytarish'),uz=el('textarea'),ru=el('textarea');
    for(const n of [uz,ru]){n.maxLength=600;n.rows=4;}
    uz.value=cfg.policy_uz;ru.value=cfg.policy_ru;
    policy.append(el('p','Maydonlar bo‘sh bo‘lsa, xaridorga buyurtma kodi bilan @burando_admin ga yozish taklif qilinadi. Tasdiqlangan tartibni ikki tilda kiriting.','help'),
      label('O‘zbekcha',uz),label('Русский',ru),btn('Saqlash',()=>save('policy',d=>{
        if(Boolean(uz.value.trim())!==Boolean(ru.value.trim()))throw Error('Ikkala tilda kiriting');
        d.policy_uz=uz.value.trim();d.policy_ru=ru.value.trim();
      })));
  }
  document.addEventListener('burando:overview',()=>{if(!current&&!working)load();});
  document.addEventListener('burando:logout',()=>{request++;current=null;main.replaceChildren();report.textContent='';});
  if(adminKey)load();
})();
