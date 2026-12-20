// Public storefront rows only. Checkout and all private data remain on FastAPI.
export const PROJECT = 'https://rnzubppxzbpbubacpfno.supabase.co';
export const COLUMNS = 'id,code,name,price,price_uzs,sale_price,sale_price_uzs,sale_start,sale_end,category,description,description_uz,description_ru,images,sizes,colors,color_images,active,uniqlo';
const aliases = {'oyoq kiyim':'shoes',soat:'watches',kiyim:'clothes',kosmetika:'beauty',aksessuar:'accessories',aksessuarlar:'accessories'};
const str = value => String(value ?? '');
function list(v) {
  if (v == null || v === '') return [];
  if (Array.isArray(v)) return v.map(str).filter(s => s.trim());
  if (typeof v === 'string') {
    try { const parsed = JSON.parse(v); return Array.isArray(parsed) ? list(parsed) : [str(parsed)]; } catch { return [v]; }
  }
  return [str(v)];
}
function imageUrl(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && !u.hostname.endsWith('.onrender.com') ? u.href : ''; } catch { return ''; }
}
function money(v, max = 999999999) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > max) throw Error('Invalid price');
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
export function normalizeProduct(row, now = Date.now()) {
  const original = money(row.price ?? 0);
  const discount = money(row.sale_price);
  const from = row.sale_start ? Date.parse(row.sale_start) : -Infinity;
  const until = row.sale_end ? Date.parse(row.sale_end) : Infinity;
  if (discount !== null && !(discount > 0 && discount < original && from < until)) throw Error('Invalid sale');
  const is_sale = discount !== null && now >= from && now < until;
  const baseUzs = money(row.price_uzs, 999999999999.99);
  const saleUzs = money(row.sale_price_uzs, 999999999999.99);
  if (saleUzs !== null && !(baseUzs !== null && saleUzs > 0 && saleUzs < baseUzs && discount !== null)) throw Error('Invalid UZS sale');
  if (baseUzs !== null && discount !== null && saleUzs === null) throw Error('Missing UZS sale price');
  const images = list(row.images).map(imageUrl).filter(Boolean);
  const colors = list(row.colors);
  const color_images = Object.fromEntries(Object.entries(row.color_images || {}).filter(([color, url]) => colors.includes(color) && images.includes(imageUrl(url))).map(([c,u]) => [c,imageUrl(u)]));
  const id = str(row.code || row.id);
  const name = str(row.name || id);
  const description = str(row.description);
  const category = str(row.category).trim().toLowerCase();
  const brand = str(row.brand).trim() || (/uniqlo/i.test([name,description,...images].join(' ')) ? 'UNIQLO' : '');
  return {id,uniqlo:row.uniqlo??null,title_uz:name,title_ru:name,price:is_sale?discount:original,original_price:original,is_sale,discount_percent:is_sale?Math.floor((Math.round(original*100)-Math.round(discount*100))*100/Math.round(original*100)):0,original_price_uzs:baseUzs,price_uzs:is_sale&&saleUzs!==null?saleUzs:baseUzs,category:aliases[category] || category || 'accessories',brand,image:images[0] || '',images,color_images,desc_uz:str(row.description_uz || description),desc_ru:str(row.description_ru || description),sizes:list(row.sizes),colors_uz:colors,colors_ru:colors,badge_uz:'Original Japan',badge_ru:'Original Japan',active:row.active===true};
}
export function json(body,status=200) {
  return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});
}
export async function catalog(request, key, fetcher = fetch) {
  const path = new URL(request.url).pathname;
  if (request.method !== 'GET') return json({detail:'Method not allowed'},405);
  if (path === '/api/rate') return ratePreview(fetcher);
  if (path === '/api/health') return json({ok:true,environment:'production',storefront:'burando-japan',version:2});
  if (path !== '/api/products') return json({detail:'Not found'},404);
  if (!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key)) return json({detail:'Catalog unavailable'},503);
  const url = new URL('/rest/v1/products',PROJECT);
  const batch = 800;
  url.search = new URLSearchParams({select:COLUMNS,active:'eq.true',order:'id.desc',limit:String(batch)});
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),20000);
  try {
    const rows = [];
    let before = Infinity;
    // The database caps each response. Cursor pages keep old links accessible
    // even when another product is published between two reads.
    for (;;) {
      const response = await fetcher(url.href,{
        method:'GET', redirect:'manual', signal:controller.signal,
        headers:{apikey:key,accept:'application/json'}
      });
      if (![200,206].includes(response.status)) throw Error('Catalog unavailable');
      const page = await response.json();
      if (!Array.isArray(page) || page.length>batch || (before<Infinity && page[0]?.id>=before)) throw Error('Invalid page');
      rows.push(...page);
      if(page.length < batch) break;
      const last=Number(page.at(-1).id);
      if(!Number.isSafeInteger(last)||last<=0||last>=before)throw Error('Invalid cursor');
      before=last;
      url.searchParams.set('id','lt.'+last);
    }
    const now = Date.now();
    return json(rows.filter(row=>row.active===true).map(row=>normalizeProduct(row,now)));
  } catch {
    return json({detail:'Catalog temporarily unavailable'},503);
  } finally {
    clearTimeout(timer);
  }
}

// Public price preview. Same feed and age limit as the signed checkout.
let currentFx;
export async function ratePreview(fetcher=fetch, now=Date.now()) {
  if(currentFx && currentFx.until>now) return json(currentFx.data);
  try {
    const res=await fetcher('https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/',{
      redirect:'error',signal:AbortSignal.timeout(4500),cf:{cacheEverything:true,cacheTtl:900}});
    if(!res.ok)throw Error();
    const row=(await res.json()).find(r=>r.Ccy==='USD');
    const rate=Number(row.Rate)/Number(row.Nominal);
    const date=row.Date.split('.').reverse().join('-');
    const age=now+5*3600000-Date.parse(date+'T00:00:00Z');
    if(!(rate>=1000&&rate<=100000&&age>=0&&age<86400000*8))throw Error();
    const data={rate:String(rate),date,source:'CBU'};
    currentFx={data,until:now+900000};
    return json(data);
  } catch {return json({detail:'Rate unavailable'},503);}
}
