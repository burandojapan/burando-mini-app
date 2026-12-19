// TEST only. Hard-coded staging project: no environment value can redirect this to LIVE.
export const STAGING_URL = 'https://kfvzzxnkrdzwnnfsvxta.supabase.co';
export const PRODUCT_COLUMNS = 'id,code,name,name_ru,brand,price,price_uzs,sale_price,sale_price_uzs,sale_start,sale_end,category,description,description_uz,description_ru,images,sizes,colors,color_images,active,variants,external_source,last_synced_at';
const aliases = {'oyoq kiyim':'shoes',soat:'watches',kiyim:'clothes',kosmetika:'beauty',aksessuar:'accessories',aksessuarlar:'accessories'};
const str = value => String(value ?? '');
function list(v) {
  if (v == null || v === '') return [];
  if (Array.isArray(v)) return v.map(str).filter(s => s.trim());
  if (typeof v === 'string') {
    try { return list(JSON.parse(v)); } catch { return [v]; }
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
  const variants = Array.isArray(row.variants) ? row.variants.map(v=>({...v,images:list(v.images).map(imageUrl).filter(Boolean)})) : null;
  return {id,title_uz:name,title_ru:str(row.name_ru || name),price:is_sale?discount:original,original_price:original,is_sale,discount_percent:is_sale?Math.floor((Math.round(original*100)-Math.round(discount*100))*100/Math.round(original*100)):0,original_price_uzs:baseUzs,price_uzs:is_sale&&saleUzs!==null?saleUzs:baseUzs,category:aliases[category] || category || 'accessories',brand,image:images[0] || '',images,color_images,desc_uz:str(row.description_uz || description),desc_ru:str(row.description_ru || description),sizes:list(row.sizes),colors_uz:colors,colors_ru:colors,badge_uz:'Original Japan',badge_ru:'Original Japan',active:row.active===true,variants,external_source:row.external_source??null,last_synced_at:row.last_synced_at??null};
}
export function json(body,status=200) {
  return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});
}
export async function handleApi(request, env, fetcher = fetch) {
  const path = new URL(request.url).pathname;
  // No mutations, uploads, credentials, admin endpoints, redirects or Telegram requests.
  if (request.method !== 'GET') return json({detail:'TEST: real orders and writes are disabled'},405);
  if (path === '/api/health') return json({ok:true,environment:'staging',mode:'read-only',backend:'cloudflare-pages'});
  if (path === '/api/settings') return json({instagram_url:'',telegram_url:'',payment_details_uz:'',payment_details_ru:''});
  if (path === '/api/banners' || path === '/api/uniqlo/categories') return json([]);
  if (path !== '/api/products') return json({detail:'Not available in TEST'},404);
  const key = env.STAGING_SUPABASE_PUBLISHABLE_KEY;
  // Reject secret/service role keys, including legacy JWT keys.
  if (typeof key !== 'string' || !key.startsWith('sb_publishable_')) return json({detail:'TEST catalog is not configured'},503);
  const url = new URL('/rest/v1/products',STAGING_URL);
  url.search = new URLSearchParams({select:PRODUCT_COLUMNS,active:'eq.true',order:'id.desc',limit:'1000'});
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    // Older Workers runtimes reject redirect: 'error' before sending a request.
    // Inspect the response directly and never forward the catalog key to another host.
    const upstream = await fetcher(url.href,{method:'GET',headers:{apikey:key,accept:'application/json'},redirect:'manual',signal:controller.signal});
    if (upstream.status !== 200) throw Error('Catalog unavailable');
    const rows = await upstream.json();
    if (!Array.isArray(rows)) throw Error('Invalid catalog');
    return json(rows.filter(row=>row.active===true).map(row=>normalizeProduct(row)));
  } catch { return json({detail:'TEST catalog temporarily unavailable'},503); }
  finally { clearTimeout(timer); }
}
