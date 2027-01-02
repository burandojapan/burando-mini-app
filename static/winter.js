(() => {
  const snowEnd=Date.parse('2027-01-05T00:00:00+09:00');
  const now=Date.now(), end=Date.parse('2027-01-11T00:00:00+05:00');
  if(now<Date.parse('2026-12-29T00:00:00+05:00') || now>=end || !window.HTMLDialogElement) return;
  const $=s=>document.querySelector(s), body=document.body;
  const get=k=>{try{return localStorage.getItem('winter27:'+k)}catch{return null}};
  const save=(k,v)=>{try{localStorage.setItem('winter27:'+k,v)}catch{}};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let snow=get('snow')===null?!reduced.matches:get('snow')==='true';
  let step=Math.max(0,Math.min(4,Number(get('step'))|0)), color=Math.abs(Number(get('color'))|0)%4;
  const colors=['#df2341','#12887c','#8155cc','#e97817'];
  const tree=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path fill="#143751" d="M0 0L-36 66H-21L-49 109Q0 119 49 109L21 66H36Z"/><path fill="#cbe6fa" d="M0 0L-28 51L-9 46L4 53L12 45L27 51ZM-22 69L-39 96L-11 89L6 95L15 88L39 96L22 69Q0 77 -22 69"/></g>`;
  const sky=`<circle cx="111" cy="70" r="38" fill="#ffb893"/><path fill="#739ac3" d="M0 168L115 79H144L330 178Z"/><path fill="#ecf7ff" d="M65 118L115 79H144L206 112L161 104L152 116L124 100L111 109L102 104Z"/><path fill="#376185" d="M0 155Q70 118 173 155T400 132V250H0Z"/>${tree(25,115,1.1)}${tree(76,158,.72)}${tree(357,91,1.4)}${tree(311,137,1)}<path fill="#c7e4f9" d="M0 213Q125 249 247 211T400 217V300H0Z"/><path fill="#f3faff" d="M0 231Q74 207 205 239T400 224V300H0Z"/>`;
  function figure(n){
    const c=colors[color];
    return `<ellipse cx="200" cy="257" rx="79" ry="10" fill="#87b1d5" opacity=".45"/>
    ${n>=1?'<circle cx="200" cy="203" r="58" fill="#cbe5f8"/><circle cx="195" cy="197" r="52" fill="white"/>':''}
    ${n>=2?'<path stroke="#633e30" stroke-linecap="round" stroke-width="5" fill="none" d="M170 159L118 125M132 134L130 116M230 159L282 125M268 134L270 116"/><circle cx="200" cy="149" r="45" fill="#d0eafb"/><circle cx="196" cy="145" r="41" fill="white"/><g fill="#173550"><circle cx="199" cy="151" r="5"/><circle cx="199" cy="175" r="5"/><circle cx="199" cy="201" r="5"/></g>':''}
    ${n>=3?`<circle cx="200" cy="87" r="37" fill="#fafdff"/><g fill="#142942"><circle cx="186" cy="83" r="4"/><circle cx="214" cy="83" r="4"/></g><path d="M197 88L222 93L197 97Z" fill="#ff812b"/><path d="M190 101Q199 110 209 101" stroke="#173550" stroke-width="3" fill="none" stroke-linecap="round"/><g fill="#ffadac"><circle cx="176" cy="94" r="5"/><circle cx="224" cy="94" r="5"/></g>`:''}
    ${n>=4?`<path fill="${c}" d="M166 65Q167 28 220 30L239 47L226 61Z"/><rect x="161" y="56" width="78" height="16" rx="8" fill="${c}"/><circle cx="237" cy="44" r="11" fill="white"/><path d="M170 116Q198 128 230 116M216 124L231 161" stroke="${c}" stroke-width="16" stroke-linecap="round" fill="none"/><path stroke="white" stroke-width="4" d="M220 155L235 149M217 148L232 142"/>`:''}`;
  }
  const flakes=count=>Array.from({length:count},(_,i)=>{
    const size=2+i%4;
    return `<i style="left:${Math.random()*100}%;width:${size}px;height:${size}px;opacity:${.45+i%5/9};animation-duration:${14-i%8}s;animation-delay:-${Math.random()*14}s"></i>`;
  }).join('');
  body.classList.add('nySeason');
  $('header.topbar').insertAdjacentHTML('afterend',`<div id="ny">
    <button type="button" id="nyPlay" aria-haspopup="dialog"><b></b><span></span></button>
    <svg id="nyArt" aria-hidden="true" viewBox="0 -24 530 292">${sky}<g transform="translate(190 0)">${figure(4)}</g></svg>
    <button type="button" id="nySwitch"><svg viewBox="0 0 32 32" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none" aria-hidden="true">${[0,60,120].map(a=>`<path transform="rotate(${a} 16 16)" d="M16 2V30M12 5L16 9L20 5M12 27L16 23L20 27"/>`).join('')}<path id="nySlash" d="M3 3L29 29"/></svg></button>
    <svg class="nyBank" viewBox="0 0 400 15" preserveAspectRatio="none" aria-hidden="true"><path fill="#cce6f9" d="M0 4Q30 14 90 10T215 8T300 6T400 3V15H0Z"/><path fill="#fff" d="M0 8Q35 0 84 9T233 8T337 6T400 6V15H0Z"/></svg>
  </div>`);
  body.insertAdjacentHTML('beforeend',`<div id="nySky" class="nyFlakes" aria-hidden="true">${flakes(innerWidth<600?34:60)}</div>
    <dialog id="nyGame" aria-labelledby="nyTitle"><div id="nyStage">
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${sky}</svg>
    <svg viewBox="0 0 400 300" aria-hidden="true" id="nyFigure"></svg>
    <div class="nyFlakes" aria-hidden="true">${flakes(32)}</div>
    <button id="nyClose" type="button">×</button></div>
    <div aria-live="polite"><h2 id="nyTitle"></h2><p id="nyNote"></p></div>
    <button type="button" id="nyNext"></button><button type="button" id="nyReset" hidden></button></dialog>`);
  const dialog=$('#nyGame'), toggle=$('#nySwitch');
  function draw(){
    const t=(uz,ru)=>getLanguage()==='ru'?ru:uz;
    body.classList.toggle('nyOff',!snow);
    toggle.setAttribute('aria-pressed',String(snow));
    toggle.setAttribute('aria-label',t('Qor yog‘ishi','Снегопад'));
    toggle.querySelector('#nySlash').style.display=snow?'none':'';
    $('#nyPlay b').textContent=t('Yangi yil muborak!','С Новым годом!');
    $('#nyPlay span').textContent=(step===4?t('Mening qorbolam','Мой снеговик'):step?t('Davom etish','Продолжить'):t('Qorbola yasash','Слепить снеговика'))+'  ›';
    $('#nyArt > g:last-child').innerHTML=figure(4);
    $('#nyFigure').innerHTML=figure(step);
    $('#nyClose').setAttribute('aria-label',t('Yopish','Закрыть'));
    $('#nyTitle').textContent=step===4?t('Qorbola tayyor!','Снеговик готов!'):t('Qorbola yasaymiz','Лепим снеговика');
    $('#nyNote').textContent=step===4?t('2027-yil sizga quvonch olib kelsin!','Пусть 2027 год принесёт радость!'):t('Har bosishda bir qism qo‘shiladi','Каждое нажатие добавляет деталь')+' · '+step+'/4';
    $('#nyNext').textContent=t(['Qorni dumalatish','Ikkinchi bo‘lakni qo‘yish','Boshini qo‘yish','Shapka va sharf taqish','Rangini o‘zgartirish'],['Скатать большой ком','Добавить второй ком','Добавить голову','Надеть шапку и шарф','Сменить цвет'])[step];
    $('#nyReset').hidden=!step;
    $('#nyReset').textContent=t('Qayta yasash','Слепить заново');
  }
  function getLanguage(){return $('#langBtn').textContent.trim().toLowerCase().slice(0,2)}
  $('#nyPlay').onclick=()=>dialog.showModal();
  $('#nyClose').onclick=()=>dialog.close();
  $('#nyNext').onclick=()=>{
    if(step<4) save('step',++step);
    else {color=(color+1)%colors.length;save('color',color)}
    draw();
    if(!reduced.matches) $('#nyFigure').animate?.([{transform:'translateY(-9px)'},{transform:'translateY(0)'}],{duration:250});
  };
  $('#nyReset').onclick=()=>{step=0;save('step',0);draw();$('#nyNext').focus()};
  toggle.onclick=()=>{snow=!snow;save('snow',snow);draw()};
  const watch=new MutationObserver(draw);
  watch.observe($('#langBtn'),{childList:true,characterData:true,subtree:true});
  draw();
  function stopSnow(){
    if(Date.now()<snowEnd)return;
    clearTimeout(snowTimer);
    document.removeEventListener('visibilitychange',stopSnow);
    window.removeEventListener('pageshow',stopSnow);
    snow=false;
    body.classList.add('nyOff');
    toggle.remove();
    $('#nySky')?.remove();
  }
  const snowTimer=setTimeout(stopSnow,Math.max(0,snowEnd-Date.now()));
  document.addEventListener('visibilitychange',stopSnow);
  window.addEventListener('pageshow',stopSnow);
  stopSnow();
  const timer=setInterval(()=>{
    if(Date.now()<end)return;
    clearInterval(timer);watch.disconnect();dialog.close();dialog.remove();
    $('#ny').remove();$('#nySky')?.remove();body.classList.remove('nySeason','nyOff');
  },60000);
})();
