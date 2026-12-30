(function(){
  'use strict';
  const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(n));
  const root=document.querySelector('#overviewTab');
  if(!root)return;
  const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;};
  const box=el('section',null,'card');box.id='insights';
  const head=el('div',null,'sectionHead');
  const period=el('select');period.setAttribute('aria-label','Hisobot davri');
  for(const [val,label] of [['1','Bugun'],['7','7 kun'],['30','30 kun']])period.add(new Option(label,val));
  period.value='7';
  head.append(el('h2','Savdo va tashriflar'),period);
  const body=el('div'),queue=el('section',null,'card');queue.id='reviewQueue';
  body.setAttribute('aria-live','polite');
  box.append(head,body);
  root.append(box,queue);
  let controller=null;
  const watch=el('button','Realtime · ulash','secondary'),hint=el('p','','help');
  watch.type='button';box.append(watch,hint);
  function stop(){
    controller?.abort();controller=null;watch.textContent='Realtime · ulash';hint.textContent='';
  }
  document.addEventListener('burando:logout',stop);
  window.addEventListener('pagehide',stop);
  watch.onclick=async()=>{
    if(controller){stop();return}
    if(!adminKey)return;
    const handle=new AbortController(),key=adminKey;
    controller=handle;watch.textContent='Realtime · uzish';hint.textContent='Ulanmoqda…';
    try{
      const r=await fetch('/api/admin/hq-stream',{headers:{'X-Admin-Key':key},signal:handle.signal,cache:'no-store'});
      if(!r.ok)throw Error();
      const reader=r.body.getReader(),decoder=new TextDecoder();let pending='';
      while(handle===controller&&key===adminKey){
        const {done,value}=await reader.read();
        if(done||handle!==controller||key!==adminKey)break;
        const lines=(pending+decoder.decode(value,{stream:true})).split('\n');pending=lines.pop();
        for(const line of lines){
          if(line==='ready')hint.textContent='Realtime ulandi. Sahifa ochiq turganda signal keladi.';
          if(line==='order'){hint.textContent='Yangi buyurtma · '+new Date().toLocaleTimeString();toast('Yangi buyurtma');refresh()}
        }
      }
    }catch{}finally{
      if(handle===controller){stop();hint.textContent='Realtime uzildi. Oddiy yangilash ishlaydi.'}
    }
  };

  let generation=0;
  function render(d){
    body.replaceChildren();
    const counts=d.counts||[],count=(kind,source)=>counts.filter(r=>r.kind===kind&&(!source||source===r.source)).reduce((s,r)=>s+Number(r.n),0);
    const tools=el('div'),note=el('p','Xizmatlar tekshirilmoqda…','help');
    const exportButton=el('button','HQ JSON');
    exportButton.type='button';
    exportButton.onclick=()=>{
      const to=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tashkent'}).format(new Date());
      const data={from:d.from_day,to,counts:counts.map(({source,kind,n})=>({source,kind,n:Number(n)}))};
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
      a.download='BURANDO-HQ-'+to+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    };
    const hq=el('a','Sanjar Business HQ');
    hq.href='https://sanjar-business-hq.restedcorn32.chatgpt.site';hq.target='_blank';hq.rel='noopener noreferrer';
    tools.style.cssText='display:flex;gap:12px;flex-wrap:wrap;align-items:center';
    tools.append(exportButton,hq);body.append(tools,note);
    const selected=period.value;
    api('/api/admin/hq-status').then(status=>{
      const missing=[];
      for(const [key,label] of [['openai','OpenAI'],['posthog','PostHog']]){
        if(!status[key]){missing.push(label);continue}
        const btn=el('button',key==='openai'?'AI tahlili':'PostHog’ga yuborish');
        btn.type='button';tools.append(btn);
        btn.onclick=async()=>{
          if(!confirm(label+' xizmatiga '+selected+' kunlik umumiy hodisalar soni yuborilsinmi? Tarif bo‘yicha xarajat bo‘lishi mumkin.'))return;
          btn.disabled=true;note.textContent='Yuklanmoqda…';
          try{const res=await api('/api/admin/hq/'+key+'?days='+selected,{method:'POST'});note.textContent=res.text}
          catch(err){note.textContent=err.message}finally{btn.disabled=false}
        }
      }
      note.textContent=missing.length?'Sozlanmagan: '+missing.join(', '):'Faqat umumiy raqamlar yuboriladi.';
    }).catch(()=>{note.textContent='Integratsiyalar holatini tekshirib bo‘lmadi.'});

    const g=el('div',null,'metrics');
    for(const [title,value] of [['Kirishlar',count('visit')],['Mahsulot ko‘rildi',count('view')],['Savatga qo‘shildi',count('basket')],['Rasmiylashtirish boshlandi',count('checkout')],['Buyurtmalar',d.orders],['Avans to‘langan',d.deposits],['To‘liq to‘langan',d.paid],['To‘liq to‘langan summa',money(d.paid_usd)]]){
      const part=el('div',null,'metric');part.append(el('span',title),el('strong',value));g.append(part);
    }
    body.append(g,el('p',`${d.from_day} dan boshlab, Toshkent vaqti. Kirishlar va bosishlar takrorlanishi mumkin. Buyurtmalar hisobida bekor qilingan hamda admin va test akkauntlaridagi buyurtmalar chiqarib tashlangan.`,'help'));
    body.append(el('h3','Kirish manbalari'));
    for(const [src,txt] of [['instagram','Instagram'],['telegram','Telegram'],['direct','Bevosita yoki noma’lum']]){
      body.append(el('p',`${txt} · ${count('visit',src)} kirish · ${count('view',src)} ko‘rish · ${count('basket',src)} savatga qo‘shish · ${count('checkout',src)} rasmiylashtirish · ${count('order',src)} buyurtma yuborish`,'help'));
    }
    body.append(el('p',`Kursni olishda xato · ${count('quote_error')}     Yordam uchun bosish · ${count('help')}     Sevimlilarga · ${count('favorite')}`,'help'));
    body.append(el('h3','Ko‘p ko‘rilgan mahsulotlar'));
    if(!d.popular?.length)body.append(el('p','Hali ko‘rishlar qayd etilmadi.','help'));
    for(const r of d.popular||[]){
      const p=products.find(x=>x.code===r.sku);
      body.append(el('p',`${r.sku} · ${p?.name||''} · ${r.views} ko‘rish · ${r.baskets} savatga qo‘shish`,'help'));
    }
    const details=el('details');details.append(el('summary','Reklama uchun havola olish'));
    const model=el('select'),src=el('select'),url=el('input');
    model.setAttribute('aria-label','Mahsulot');src.setAttribute('aria-label','Manba');url.readOnly=true;url.setAttribute('aria-label','Mahsulot havolasi');
    const populate=()=>{
      const original=model.value; model.replaceChildren();
      for(const p of products.filter(p=>p.active!==false))model.add(new Option(p.code+' · '+p.name,p.code));
      if([...model.options].some(o=>o.value===original))model.value=original;
      copy.disabled=!model.value;
    };
    src.add(new Option('Instagram','instagram'));src.add(new Option('Telegram','telegram'));
    const makeLink=()=>{if(!model.value){url.value='';return;}const u=new URL('https://burando-japan.pages.dev/');u.searchParams.set('product',model.value);u.searchParams.set('utm_source',src.value);url.value=u.href;};
    src.onchange=model.onchange=()=>{copy.textContent='Havolani nusxalash';makeLink();};
    details.ontoggle=()=>{if(details.open){populate();makeLink();}};
    const copy=el('button','Havolani nusxalash','secondary');copy.type='button';
    copy.onclick=async()=>{makeLink();try{await navigator.clipboard.writeText(url.value);copy.textContent='Nusxalandi';}catch{url.select();}};
    details.append(model,src,url,copy);body.append(details);
    const visual=el('button','Rasmga o‘xshashlarini topish','secondary'),matches=el('div');
    visual.type='button';
    visual.onclick=async()=>{
      if(!model.value)return;
      const code=model.value;
      visual.disabled=true;matches.textContent='Qidirilmoqda…';
      try{
        const list=await api('/api/admin/hq-similar/'+encodeURIComponent(code));
        if(model.value!==code)return;
        matches.textContent=list.length?'Rang va shakl bo‘yicha taxminiy moslik':'O‘xshash mahsulot topilmadi.';
        for(const item of list){
          const link=el('a',item.code+' · '+item.name);
          link.href='https://burando-japan.pages.dev/?product='+encodeURIComponent(item.code);
          link.target='_blank';link.rel='noopener noreferrer';link.style.display='block';link.style.padding='10px 0';matches.append(link);
        }
      }catch{matches.textContent='Qidiruvni qayta sinab ko‘ring.'}finally{visual.disabled=false}
    };
    model.addEventListener('change',()=>matches.replaceChildren());
    details.append(visual,matches);

  }
  function moderate(rows){
    queue.replaceChildren(el('h2','Xaridorlar fikri'));
    queue.append(el('p','Matnni tekshiring. Shaxsiy ma’lumotlarni e’lon qilmang. Faqat to‘liq to‘langan va yetkazilgan buyurtmalar qabul qilinadi.','help'));
    if(!rows.length)queue.append(el('p','Hali fikr kelmagan.','help'));
    for(const r of rows){
      const part=el('div');part.setAttribute("data-feedback",r.id);
      part.append(el('strong',r.sku+' · '+'★'.repeat(r.stars)+' · '+({pending:'Yangi',published:'E’lon qilingan',hidden:'Yashirilgan'}[r.state]||'')),el('p',r.body));
      for(const [state,label] of [['published','E’lon qilish'],['hidden','Yashirish']]){
        if(state===r.state)continue;
        const b=el('button',label,'secondary');b.type='button';
        b.onclick=async()=>{
          if(!confirm('Fikr uchun tanlangan amal — '+label+'. Davom etasizmi?'))return;
          b.disabled=true;
          try{await api('/api/admin/feedback/'+encodeURIComponent(r.id),{method:'PATCH',body:JSON.stringify({state})});refresh();}
          catch(e){b.disabled=false;part.append(el('p',e.message));}
        };part.append(b);
      }
      queue.append(part);
    }
  }
  async function refresh(){
    const key=adminKey,version=++generation;
    if(!key)return;
    body.textContent='Yuklanmoqda…';
    const [a,b]=await Promise.allSettled([api('/api/admin/shop-report?days='+period.value),api('/api/admin/feedback')]);
    if(key!==adminKey||generation!==version)return;
    if(a.status==='fulfilled'&&Array.isArray(a.value?.counts))render(a.value);
    else body.textContent='Hisobotni yuklab bo‘lmadi. Yangilashni bosing.';
    if(b.status==='fulfilled'&&Array.isArray(b.value))moderate(b.value);
    else queue.textContent='Fikrlarni yuklab bo‘lmadi.';
  }
  document.addEventListener('burando:feedback',async e=>{
    const key=adminKey;
    if (!key) return;
    try{
      const rows=await api('/api/admin/feedback');
      if (key!==adminKey) return;
      moderate(rows);
      const found=[...queue.querySelectorAll('[data-feedback]')].find(x=>x.dataset.feedback===e.detail);
      (found||queue).scrollIntoView?.({block:'center'});
    } catch { if(key===adminKey) toast('Fikrlarni yuklab bo‘lmadi'); }
  });
  period.onchange=refresh;
  document.addEventListener('burando:overview',refresh);
  document.addEventListener('burando:logout',()=>{generation++;body.replaceChildren();queue.replaceChildren();});
  if(adminKey&&typeof orders!=='undefined'&&orders.length) refresh();
})();

