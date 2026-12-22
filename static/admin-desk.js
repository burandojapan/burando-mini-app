/* The activity log comes from the authenticated server. Never persist order content. */
(() => {
  "use strict";
  const overview = $("overviewTab"), desk = window.AdminWorkspace;
  if (!overview || !desk) return;
  const node = (tag, cls, txt) => {
    const el = document.createElement(tag);
    if (cls) el.className=cls;
    if (txt != null) el.textContent=txt;
    return el;
  };
  const icon = d => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="'+d+'"/></svg>';
  const icons = {
    bell:'M18 9a6 6 0 1 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8M10 20q2 2 4 0',
    order:'M4 7h16l1 14H3L4 7ZM9 9V6a3 3 0 1 1 6 0v3',
    receipt:'M5 3h14v18l-3-2-4 2-4-2-3 2V3ZM9 8h6m-6 4h6',
    update:'M4 10a8 8 0 1 1 2 8M4 4v6h6',
    feedback:'M4 4h16v13H9l-5 4V4ZM8 9h8m-8 4h4',
    sound:'M3 9h4l5-5v16l-5-5H3ZM16 9q3 3 0 6M19 6q6 6 0 12',
    muted:'M3 9h4l5-5v16l-5-5H3ZM16 10l5 5m0-5-5 5',
  };
  const initialTitle=document.title;
  const bell=node('button','desk-bell');bell.id='deskBell';bell.type='button';
  bell.innerHTML=icon(icons.bell)+'<span id="deskCount" hidden></span>';bell.hidden=true;
  bell.setAttribute('aria-haspopup','dialog');bell.setAttribute('aria-label','Xabarlar');
  document.querySelector('.top').insertBefore(bell,$('logoutBtn'));
  const bar=node('div','desk-bar');
  bar.innerHTML='<span id="deskConnection" role="status">Ulanmoqda…</span><button id="deskSound" type="button"></button>';
  overview.querySelector('.sectionHead').after(bar);
  const alert=node('button','desk-alert');alert.id='deskAlert';alert.type='button';
  alert.hidden=true;alert.setAttribute('aria-live','polite');
  $('adminApp').prepend(alert);
  const inbox=node('dialog','desk-inbox');inbox.setAttribute('aria-label','Xabarlar');
  inbox.innerHTML='<header><h2>Xabarlar</h2><button type="button" aria-label="Yopish" id="deskClose">×</button></header>'+
    '<div class="desk-tools"><button id="deskToggle" type="button"></button><button id="testTone" type="button">Ovozni sinash</button></div>'+
    '<p class="desk-note">Panel ochiq bo‘lsa, yangi xabarda signal chalinadi. Telegram botida ham xabarlar ovozini yoqing.</p>'+
    '<div id="deskSoundNote" role="status"></div><div class="desk-tools"><b id="deskUnread"></b><button id="deskMark" type="button">Hammasini o‘qidim</button></div>'+
    '<div id="deskFeed"></div>';
  document.body.append(inbox);
  for (const [id, title] of [['insights','Savdo va tashriflar'],['reviewQueue','Xaridorlar fikri'],['boutiqueEditor','Savdo vositalari']]) {
    const box=$(id);
    if (!box) continue;
    const wrap=node('details','desk-fold'),summary=node('summary',null,title);
    wrap.id=id+'Fold';
    wrap.append(summary,box);
    overview.append(wrap);
  }
  const readStore=(k,def)=>{try{return JSON.parse(localStorage.getItem('bd.desk.'+k)??'null')??def;}catch{return def;}};
  const writeStore=(k,v)=>{try{localStorage.setItem('bd.desk.'+k,JSON.stringify(v));}catch{}};
  let muted=readStore('mute',false);
  let ctx=null,session=0,live=false,pending=false,timer,hideTimer,failures=0;
  let feed=[],seen=new Set(),read=new Set(),ready=false,reviewsReady=false,needsRefresh=false;
  const unread=()=>feed.filter(e=>!read.has(e.id));
  const canSound=()=>!muted&&ctx?.state==='running';
  function soundButtons() {
    for(const id of ['deskSound','deskToggle']){
      const b=$(id),active=canSound();
      b.innerHTML=icon(active?icons.sound:icons.muted);
      b.append(active?(id==='deskSound'?'Ovoz yoqilgan':'Ovozni o‘chirish'):'Ovozni yoqish');
      b.setAttribute('aria-pressed',String(active));
    }
  }
  function tone(kind) {
    if (!canSound()) return;
    try {
      const now=ctx.currentTime;
      (kind==='feedback'?[1046.5,783.99]:[783.99,1046.5]).forEach((hz,i)=>{
        const wave=ctx.createOscillator(), vol=ctx.createGain(), at=now+0.27*i;
        wave.type='sine';wave.frequency.value=hz;
        vol.gain.setValueAtTime(0.0001,at);
        vol.gain.exponentialRampToValueAtTime(0.31,at+0.02);
        vol.gain.exponentialRampToValueAtTime(0.0001,at+0.78);
        wave.connect(vol);vol.connect(ctx.destination);wave.start(at);wave.stop(at+0.8);
      });
    } catch { $('deskSoundNote').textContent='Signalni ijro etib bo‘lmadi.'; }
  }
  // Resume from an actual tap. A restored session on iOS may need another tap.
  async function unlock(test=false) {
    if(muted)return;
    try {
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)throw Error();
      if(!ctx||ctx.state==='closed'){ctx=new Audio();ctx.onstatechange=soundButtons;}
      if(ctx.state!=='running')await ctx.resume();
      if(!canSound())throw Error();
      if(test)tone();
      if(test)$('deskSoundNote').textContent='Signal chalindi. Eshitilmasa, qurilma ovozini tekshiring.';
    }catch{
      if(test){$('deskSoundNote').textContent='Ovozga ruxsat berilmadi. Qurilma va brauzer sozlamalarini tekshiring.';toast('Ovoz ishlamadi. Brauzer ruxsatini tekshiring.');}
    } finally {soundButtons();}
  }
  function setSound(enabled) {
    muted=!enabled;writeStore('mute',muted);
    if(muted){$('deskSoundNote').textContent='Signal o‘chirildi.';soundButtons();}
    else unlock(true);
  }
  $('deskSound').onclick=$('deskToggle').onclick=()=>setSound(!canSound());
  $('testTone').onclick=()=>setSound(true);
  $('loginBtn').addEventListener('click',()=>{if($('adminKey').value.trim())unlock();},true);
  soundButtons();
  // A restored session has no login tap. Re-enable a previously chosen
  // audible setting on the first interaction without playing any old events.
  function recoverAudio(event) {
    if (!live || muted || canSound() || event.target.closest?.('#deskSound,#deskToggle,#testTone,#logoutBtn')) return;
    unlock();
  }
  document.addEventListener('click',recoverAudio,true);
  const storeRead=()=>writeStore('read',[...read].slice(-180));
  const stamp=iso=>new Intl.DateTimeFormat('uz-UZ',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(iso));
  function badge(){
    const n=unread().length;
    $('deskCount').hidden=!n;$('deskCount').textContent=String(n);
    $('deskUnread').textContent=n? n+' ta o‘qilmagan':'Hammasi o‘qilgan';
    $('deskMark').disabled=!n;
    bell.setAttribute('aria-label','Xabarlar · '+n+' ta o‘qilmagan');
    document.title=(n?'('+n+') ':'')+initialTitle;
  }
  function closeInbox(){ if(inbox.open) {if(inbox.close)inbox.close();else inbox.removeAttribute('open');} }
  $('deskClose').onclick=closeInbox;
  function openEvent(item){
    if (!live||!adminKey) return;
    closeInbox();
    if(item.kind==='feedback'){
      if (!switchTab('overview')) return;
      if($('reviewQueueFold'))$('reviewQueueFold').open=true;
      document.dispatchEvent(new CustomEvent('burando:feedback',{detail:item.id.slice(1)}));
    }else if(item.code) {
      if(!desk.openOrder(item.code))return;
    }else desk.openQueue('');
    read.add(item.id);storeRead();badge();alert.hidden=true;
  }
  function renderFeed(){
    const root=$('deskFeed');root.replaceChildren();
    if(!feed.length)root.append(node('p','desk-note',ready?'Hozircha xabar yo‘q.':failures?'Ulanish tiklanishi kutilmoqda.':'Xabarlar yuklanmoqda…'));
    for(const item of feed){
      const b=node('button','desk-event');b.type='button';
      const symbol=node('span','desk-event-icon');symbol.innerHTML=icon(icons[item.kind]||icons.update);
      const lines=node('span');
      lines.append(node('strong',null,item.title),node('small',null,[item.code,stamp(item.at)].filter(Boolean).join(' · ')));
      b.append(symbol,lines);b.classList.toggle('unread',!read.has(item.id));
      b.onclick=()=>openEvent(item);root.append(b);
    }
  }
  bell.onclick=()=>{renderFeed();if(inbox.showModal)inbox.showModal();else inbox.setAttribute('open','');};
  $('deskMark').onclick=()=>{feed.forEach(e=>read.add(e.id));storeRead();badge();renderFeed();alert.hidden=true;};
  function announce(batch){
    const latest=batch[0];
    clearTimeout(hideTimer);
    alert.replaceChildren(node('strong',null,latest.title),node('span',null,latest.code+(batch.length>1?' · +'+(batch.length-1):'')),node('b',null,'→'));
    alert.onclick=()=>openEvent(latest);alert.hidden=false;
    hideTimer=setTimeout(()=>{alert.hidden=true;},10500);
    tone(latest.kind);
    if(canSound() && window.speechSynthesis && window.SpeechSynthesisUtterance) {
      const text={order:'Yangi buyurtma',feedback:'Yangi izoh',receipt:'Yangi chek'}[latest.kind];
      const voice=window.speechSynthesis.getVoices().find(v=>v.localService && /^uz[-_]/i.test(v.lang));
      if(text && voice){
        const say=new SpeechSynthesisUtterance(text);say.lang=voice.lang;say.voice=voice;
        window.speechSynthesis.speak(say);
      }
    }
  }
  function connection(label,ok) {
    $('deskConnection').textContent=label;
    $('deskConnection').classList.toggle('online',ok);
  }
  async function poll(){
    if(!live||!adminKey||pending||document.hidden)return;
    const run=session;
    clearTimeout(timer);pending=true;
    try{
      const data=await api('/api/admin/activity');
      if(!live||run!==session||document.hidden)return;
      if(!Array.isArray(data.events))throw Error();
      const fresh=data.events.filter(e=>e.id&&e.title&&Number.isFinite(Date.parse(e.at)));
      if(data.reviews_ready===false) fresh.push(...feed.filter(e=>e.kind==='feedback'));
      const added=fresh.filter(e=>!seen.has(e.id)&&!read.has(e.id)&&ready&&(e.kind!=='feedback'||reviewsReady));
      if(!ready){
        const saved=readStore('read',null);
        read=new Set(Array.isArray(saved)?saved:[]);
        if(!Array.isArray(saved)){
          fresh.filter(e=>Date.now()-Date.parse(e.at)>86400000).forEach(e=>read.add(e.id));
          storeRead();
        }
        // Catch up if the first poll overlaps loading the orders list.
        if (desk.isReady() && fresh.some(e=>e.kind==='order'&&!orders.some(o=>o.order_code===e.code)))needsRefresh=true;
      }
      const changed=!ready||feed.length!==fresh.length||fresh.some((e,i)=>e.id!==feed[i]?.id);
      feed=fresh;seen=new Set(feed.map(e=>e.id));ready=true;failures=0;
      if(data.reviews_ready!==false)reviewsReady=true;
      if(changed){badge();if(inbox.open)renderFeed();}
      connection(data.reviews_ready===false?'Fikrlar kechikmoqda':'Xabarlar faol',true);
      if(added.length) {
        if(!document.hidden)announce(added);
        needsRefresh=true;
      }
      if(needsRefresh){
        const done=await desk.syncOrders();
        if(run===session&&done)needsRefresh=false;
      }
    }catch{
      if(run!==session)return;
      failures++;connection('Qayta ulanmoqda…',false);
      if(inbox.open&&!ready)renderFeed();
    }finally{
      if(run===session){
        pending=false;
        if(!document.hidden)timer=setTimeout(poll,Math.min(60000,6000*2**Math.min(3,failures)));
      }
    }
  }
  document.addEventListener('visibilitychange',()=>{clearTimeout(timer);if(!document.hidden)poll();});
  window.addEventListener('online',poll);
  window.addEventListener('storage',e=>{
    if(!live)return;
    if(e.key==='bd.desk.read'){
      const arr=readStore('read',[]);if(Array.isArray(arr)){arr.forEach(id=>read.add(id));badge();if(inbox.open)renderFeed();}
    }
    if(e.key==='bd.desk.mute'){muted=readStore('mute',false);soundButtons();}
  });
  const followLink=()=>{
    if (!live) return;
    if(['#inbox','#feedback'].includes(location.hash)){
      if(location.hash==='#feedback' && $('reviewQueueFold')){
        if(!switchTab('overview'))return;
        $('reviewQueueFold').open=true;
        document.dispatchEvent(new CustomEvent('burando:feedback',{detail:''}));
      }else if(!inbox.open)bell.click();
      history.replaceState(null,'',location.pathname);
      return;
    }
    const code=new URLSearchParams(location.hash.slice(1)).get('order');
    if (code && /^BR-[a-z0-9_-]{1,57}$/i.test(code) && desk.openOrder(code))history.replaceState(null,'',location.pathname);
  };
  window.addEventListener('hashchange',followLink);
  navigator.serviceWorker?.addEventListener('message',evt=>{
    if(live && ['#inbox','#feedback'].includes(evt.data?.burandoInbox)){
      location.hash=evt.data.burandoInbox;
    }
  });
  document.addEventListener('burando:session',()=>{
    ++session;live=true;pending=false;bell.hidden=false;
    soundButtons();followLink();poll();
  });
  document.addEventListener('burando:logout',()=>{
    session++;live=false;ready=false;pending=false;needsRefresh=false;reviewsReady=false;failures=0;
    clearTimeout(timer);clearTimeout(hideTimer);closeInbox();
    alert.hidden=bell.hidden=true;alert.replaceChildren();alert.onclick=null;
    feed=[];seen.clear();read.clear();badge();$('deskFeed').replaceChildren();
    $('deskSoundNote').textContent='';connection('Ulanmoqda…',false);
    if(ctx){ctx.onstatechange=null;ctx.close?.().catch(()=>{});ctx=null;}
  });
})();
