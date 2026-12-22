(() => {
  'use strict';
  const dlg=document.querySelector('.desk-inbox');
  if(!dlg || !window.AdminWorkspace) return;
  const panel=document.createElement('section');
  panel.className='phone-alerts';
  panel.innerHTML='<button type="button" id="phonePush">Telefon xabarlarini yoqish</button><p id="phoneHelp" role="status"></p>';
  dlg.querySelector('.desk-note').after(panel);
  const button=$('phonePush'),help=$('phoneHelp');
  const standalone=window.navigator.standalone || window.matchMedia?.('(display-mode: standalone)')?.matches;
  const iphone=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const disabled=iphone && !standalone;
  const supported='serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const guide='iPhone’da Safari orqali /admin sahifasini oching. Ulashish → Bosh ekranga qo‘shish. So‘ng shu belgidan kirib, xabarlarga ruxsat bering.';
  let sub=null, active=false, run=0;
  const explain=()=>{
    button.hidden=false;
    if(disabled){button.textContent='iPhone’ga o‘rnatish';help.textContent=guide;return;}
    if(!supported){button.hidden=true;help.textContent='Bu brauzerda telefon xabarlari ishlamaydi. Telegram xabarlarining ovozini yoqing.';return;}
    button.textContent=active?'Telefon xabarlarini o‘chirish':'Telefon xabarlarini yoqish';
    help.textContent=active?'Telefon xabarlari yoqilgan. Ovoz qurilma sozlamalariga bog‘liq.':'Panel yopiq bo‘lganda ham buyurtma, chek va izoh haqida xabar oling.';
  };
  const save=(where,subscription)=>api('/api/admin/alerts/'+where,{method:'POST',body:JSON.stringify(subscription.toJSON())});
  async function worker(){
    const reg=await navigator.serviceWorker.register('/admin-worker.js',{scope:'/admin'});
    if(!reg.active)await navigator.serviceWorker.ready;
    return reg;
  }
  document.addEventListener('burando:session',async()=>{
    const n=++run; explain();
    if(!supported||disabled||Notification.permission!=='granted') return;
    try{
      const reg=await worker();
      const found=await reg.pushManager.getSubscription();
      if(n!==run||!adminKey||!found)return;
      sub=found;await save('device',sub);
      if(n===run){active=true;explain();}
    }catch{help.textContent='Telefon xabarlariga qayta ulaning.';}
  });
  button.onclick=async()=>{
    if(!adminKey)return;
    if(disabled){help.textContent=guide;window.burandoShowInstallButton?.();return;}
    if(!supported)return;
    const n=++run;
    button.disabled=true;
    try{
      if(active&&sub){
        await save('remove',sub);
        await sub.unsubscribe();sub=null;active=false;explain();return;
      }
      const permission=await Notification.requestPermission();
      if(permission!=='granted'){
        help.textContent='Bildirishnomaga ruxsat berilmadi. Qurilmangizdagi BURANDO bildirishnomalarini yoqing.';return;
      }
      const [reg,config]=await Promise.all([worker(),api('/api/admin/alerts/key')]);
      const key=config.key.replace(/-/g,'+').replace(/_/g,'/');
      const bytes=Uint8Array.from(atob(key+'='.repeat((4-key.length%4)%4)),c=>c.charCodeAt(0));
      if(n!==run||!adminKey)return;
      sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
      if(n!==run||!adminKey){await sub.unsubscribe();return;}
      await save('device',sub);
      active=true;explain();
      await reg.showNotification('BURANDO',{body:'Telefon xabarlari yoqildi',tag:'burando-test',silent:false,icon:'/static/burando-admin-192.png'});
    }catch{help.textContent='Ulanib bo‘lmadi. Brauzer va telefon ruxsatlarini tekshirib, qayta urining.';}
    finally{button.disabled=false;}
  };
  document.addEventListener('burando:logout',()=>{
    run++;active=false;
    if(sub)sub.unsubscribe().catch(()=>{});
    sub=null;explain();
  });
  explain();
})();
