// Bootstrap the Cloudflare storefront. Public catalog and fixed BURANDO rate use the Pages API.
// Existing customer operations go straight to the production API, never via a Pages proxy.
(() => {
  'use strict';
  const api = 'https://burando-mini-app.onrender.com';
  const origin = 'https://burando-japan.pages.dev';
  const rawFetch = window.fetch.bind(window);
  const options = {cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer'};
  if (!AbortSignal.timeout) {
    AbortSignal.timeout = ms => {
      const c = new AbortController();
      setTimeout(()=>c.abort(),ms);
      return c.signal;
    };
  }
  function restoreLegacyCart() {
    const parts=location.hash.slice(1).split('&');
    const raw=new URLSearchParams(location.hash.slice(1)).get('burando_cart_handoff');
    if(raw===null) return;
    try {
      if(raw.length<=8192) {
        const imported=JSON.parse(raw), stored=JSON.parse(localStorage.getItem('burando_cart_v5')||'{}');
        if(imported && !Array.isArray(imported) && typeof imported==='object') {
          const cart=Object.create(null);
          for(const source of [imported,stored]) for(const [key,value] of Object.entries(source||{}).slice(0,100)) {
            const line=typeof value==='number'?{id:key,qty:value}:value;
            if(!line || typeof line.id!=='string' || line.id.length>100 || !Number.isInteger(line.qty) || line.qty<1 || line.qty>99) continue;
            const size=typeof line.size==='string'?line.size.slice(0,100):'',color=typeof line.color==='string'?line.color.slice(0,100):'';
            cart[line.id+'__'+(size||'-')+'__'+(color||'-')]={id:line.id,qty:line.qty,size,color};
          }
          localStorage.setItem('burando_cart_v5',JSON.stringify(cart));
        }
      }
    } catch (_) {}
    const remaining=parts.filter(part=>!part.startsWith('burando_cart_handoff=')).join('&');
    history.replaceState(null,'',location.pathname+location.search+(remaining?'#'+remaining:''));
  }
  restoreLegacyCart();
  const get = new Set(['/api/settings', '/api/banners','/api/photo-index','/api/photo-views','/api/products','/api/rate','/api/reviews','/api/boutique']);
  const post = new Set(['/api/shop/event','/api/checkout/quote','/api/order','/api/telegram/orders',
    '/api/telegram/entry','/api/search/image','/api/telegram-link/start',
    '/api/telegram-link/status','/api/telegram-link/revoke',
    '/api/telegram-link/preview','/api/telegram-link/confirm']);
  function allowed(method,path) {
    if (method==='GET') return get.has(path) || /^\/api\/(?:uniqlo|gallery)\/BD-\d{6,12}$/.test(path) || /^\/api\/orders\/[a-zA-Z0-9_-]+(?:\/receipt)?$/.test(path);
    if (method==='POST') return post.has(path) || /^\/api\/orders\/[a-zA-Z0-9_-]+\/(?:access|receipt|review)$/.test(path);
    return false;
  }
  let readyUntil = 0, pending = null;
  async function waitForServer() {
    const end=Date.now()+85000;
    while(Date.now()<end) {
      try {
        const r=await rawFetch(api+'/healthz',{...options,signal:AbortSignal.timeout(6000)});
        if(r.ok && r.headers.get('content-type')?.includes('application/json')) {
          const info=await r.json();
          if(info.ok===true && info.environment==='production') {
            readyUntil=Date.now()+45000;
            return;
          }
        }
      } catch (_) { /* Read-only wakeup. Never retry a checkout. */ }
      await new Promise(done=>setTimeout(done,1800));
    }
    throw Error('Serverga ulanib bo‘lmadi. Qayta urinib ko‘ring. / Повторите попытку.');
  }
  async function ready(signal) {
    if (signal?.aborted) throw signal.reason || Error('Cancelled');
    if (Date.now()>=readyUntil) {
      if(!pending) pending=waitForServer().finally(()=>{pending=null;});
      if (!signal) await pending;
      else {
        let cancel;
        const aborted=new Promise((_,reject)=>{
          cancel=()=>reject(signal.reason || Error('Cancelled'));
          signal.addEventListener('abort',cancel,{once:true});
        });
        try { await Promise.race([pending,aborted]); }
        finally {signal.removeEventListener('abort',cancel);}
      }
    }
    if (signal?.aborted) throw signal.reason || Error('Cancelled');
  }
  window.BurandoLiveStore = {active:true};
  window.fetch = async (input, init={}) => {
    if(typeof input!=='string' && !(input instanceof URL)) return rawFetch(input,init);
    const url=new URL(String(input),location.origin);
    if(url.origin!==location.origin || !url.pathname.startsWith('/api/')) return rawFetch(input,init);
    const method=(init.method||'GET').toUpperCase();
    if(location.origin!==origin || !allowed(method,url.pathname)) throw Error('Unsupported storefront request');
    if (method==='GET' && (url.pathname==='/api/photo-index'||url.pathname==='/api/photo-views'||url.pathname.startsWith('/api/uniqlo/')||url.pathname.startsWith('/api/gallery/'))) return rawFetch(url.pathname,{...options,signal:init.signal});
    if (url.pathname==='/api/rate' && method==='GET') {
      try {
        const r=await rawFetch('/api/rate',{...options,signal:AbortSignal.timeout(5500)});
        if(r.ok && r.headers.get('content-type')?.includes('application/json')) return r;
      } catch (_) { /* Use the same store rate as checkout via the original host. */ }
    }
    if (url.pathname==='/api/products') {
      try {
        const result=await rawFetch('/api/products',{...options,signal:init.signal});
        if(result.ok && result.headers.get('content-type')?.includes('application/json')) return result;
      } catch (_) { /* The original customer catalog remains the read-only fallback. */ }
    }
    await ready(init.signal);
    const result=await rawFetch(api+url.pathname+url.search,{...init,...options,method});
    if(result.headers.get('content-type')?.includes('text/html')) {
      readyUntil=0;
      throw Error('Server tayyorlanmoqda. Qayta urinib ko‘ring. / Повторите попытку.');
    }
    return result;
  };
})();
