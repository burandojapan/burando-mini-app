// Production static entry only. Avoid the old server wait on new launches.
// Keep guests with order links, saved orders or unfinished checkouts on their own origin.
function handoffToPages() {
  if (location.origin !== 'https://burando-live-entry.onrender.com') return false;
  const fragment = new URLSearchParams(location.hash.slice(1));
  if ([...fragment.keys()].some(k => !k.startsWith('tgWebApp'))) return false;
  const telegram = !!fragment.get('tgWebAppData');
  const next = new URL('https://burando-japan.pages.dev/');
  for (const [key,value] of new URLSearchParams(location.search)) {
    if (key === 'product' || key === 'category' || key.startsWith('tgWebApp')) next.searchParams.set(key,value);
  }
  let hash=location.hash;
  try {
    if (localStorage.getItem('burando_pending_checkout') || sessionStorage.getItem('burando_checkout_draft')
        || sessionStorage.getItem('burando_telegram_link')) return false;
    if (!telegram && (localStorage.getItem('burando_order_access') || localStorage.getItem('burando_favorites'))) return false;
    const current = localStorage.getItem('burando_cart_v5');
    if (current && current !== '{}') {
      if (!telegram || current.length>8192) return false;
      const lines = [];
      for (const [key,item] of Object.entries(JSON.parse(current)).slice(0,100)) {
        const line = typeof item === 'number' ? {id:key,qty:item} : item;
        if (!line || typeof line.id !== 'string' || line.id.length>100 || !Number.isInteger(line.qty) || line.qty<1 || line.qty>99) continue;
        const size=typeof line.size==='string'?line.size.slice(0,100):'';
        const color=typeof line.color==='string'?line.color.slice(0,100):'';
        lines.push({id:line.id,qty:line.qty,size,color});
      }
      const raw=JSON.stringify(Object.fromEntries(lines.map((line,i)=>[i,line])));
      const encoded=encodeURIComponent(raw);
      if (raw.length>8192 || encoded.length>12000) return false;
      hash+='&burando_cart_handoff='+encoded;
    }
  } catch (_) { return false; }
  location.replace(next.href+hash);
  return true;
}
