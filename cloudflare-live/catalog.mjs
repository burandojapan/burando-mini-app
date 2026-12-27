// Public storefront rows only. Checkout and all private data remain on FastAPI.
export const PROJECT = 'https://rnzubppxzbpbubacpfno.supabase.co';
export const COLUMNS = 'id,code,name,price,price_uzs,sale_price,sale_price_uzs,sale_start,sale_end,category,description,description_uz,description_ru,images,sizes,colors,color_images,active,uniqlo,supplier';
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
  const brand = ['ASICS','New Balance','UGG','GU','Salomon'].find(b=>name.startsWith(b+' ')) || str(row.brand).trim() || (/uniqlo/i.test([name,description,...images].join(' ')) ? 'UNIQLO' : '');
  const supplier=row.supplier??null;
  const promo=!!supplier?.deal&&(!supplier.until||Date.parse(supplier.until)>now);
  return {id,supplier,sale_end:row.sale_end??null,uniqlo:row.uniqlo??null,title_uz:name,title_ru:name,price:is_sale?discount:original,original_price:original,is_sale:is_sale||promo,discount_percent:is_sale?Math.floor((Math.round(original*100)-Math.round(discount*100))*100/Math.round(original*100)):0,original_price_uzs:baseUzs,price_uzs:is_sale&&saleUzs!==null?saleUzs:baseUzs,category:aliases[category] || category || 'accessories',brand,image:images[0] || '',images,color_images,desc_uz:str(row.description_uz || description),desc_ru:str(row.description_ru || description),sizes:list(row.sizes),colors_uz:colors,colors_ru:colors,badge_uz:'Original Japan',badge_ru:'Original Japan',active:row.active===true};
}
export function json(body,status=200) {
  return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});
}
export async function catalog(request, key, fetcher = fetch) {
  const path = new URL(request.url).pathname;
  if (request.method !== 'GET') return json({detail:'Method not allowed'},405);
  if (path === '/api/rate') return ratePreview(fetcher);
  if (path === '/api/health') return json({ok:true,environment:'production',storefront:'burando-japan',version:2});
  const gallery=path.match(/^\/api\/gallery\/(BD-\d{6,12})$/);
  if(gallery && /^sb_publishable_[a-zA-Z0-9_-]+$/.test(key)){
    const u=new URL('/rest/v1/product_gallery',PROJECT);
    u.search=new URLSearchParams({select:'photos,choices',code:'eq.'+gallery[1],limit:'1'});
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),7500);
    try{
      const r=await fetcher(u.href,{method:'GET',redirect:'manual',headers:{apikey:key,accept:'application/json'},signal:controller.signal});
      if(!r.ok)throw Error();
      const [row]=await r.json();
      return row?json({photos:row.photos,choices:row.choices}):json({detail:'Not found'},404);
    }catch{return json({detail:'No gallery'},503);}finally{clearTimeout(timer);}
  }
  const photoRequest=path.match(/^\/api\/uniqlo\/(BD-\d{6})$/);
  if(path==='/api/photo-views' && /^sb_publishable_[a-zA-Z0-9_-]+$/.test(key))return photoIndex(key,fetcher,true);
  if (!photoRequest && path !== '/api/products' && path !== '/api/photo-index') return json({detail:'Not found'},404);
  if (!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key)) return json({detail:'Catalog unavailable'},503);
  if (path === '/api/photo-index') return photoIndex(key,fetcher);
  if (photoRequest) return uniqloDetails(photoRequest[1],key,fetcher);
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
    return json(rows.filter(row=>row.active===true&&!(row.supplier?.deal && row.sale_price==null && Date.parse(row.supplier.until)<=now)).map(row=>normalizeProduct(row,now)));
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
      redirect:'manual',signal:AbortSignal.timeout(4500),cf:{cacheEverything:true,cacheTtl:900}});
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


// Fetch the public product page only for a real, active catalog entry.
// Return only the supplier's matching product photos and unambiguous facts.
const jpPhoto = /^https:\/\/image\.uniqlo\.com\/UQ\/ST3\/(?:jp|AsianCommon)\/imagesgoods\/(\d{6}(?:\d{3})?)\/(sub|feature)\/(?:jp)?goods_\1_\2\d{1,3}(?:_3x4)?\.jpg$/;
const jpRef = /^E(\d{6})-(\d{3})\/\d{2}$/;
const fibres = {
  '綿':['paxta','хлопок'], 'ポリエステル':['poliester','полиэстер'],
  'ポリウレタン':['elastan','эластан'], 'ナイロン':['neylon','нейлон'],
  '毛':['jun','шерсть'], '羊毛':['qo‘y juni','овечья шерсть'],
  'アクリル':['akril','акрил'], 'レーヨン':['viskoza','вискоза'],
  '麻':['zig‘ir tolasi','лён'], 'カシミヤ':['kashmir','кашемир'],
  '絹':['ipak','шёлк'], 'リヨセル':['liotsell','лиоцелл'],
  'ポリプロピレン':['polipropilen','полипропилен']
};
export function publicDetails(html, ref) {
  const parts=jpRef.exec(ref);
  if (!parts || html.length>3500000) return null;
  const [,model,suffix]=parts;
  const article=model+(suffix==='000'?'':suffix);
  // Restrict parsing to public markup, excluding scripts, templates and styles.
  const body=html.replace(/(["'])\/\/image\.uniqlo\.com\//g,'$1https://image.uniqlo.com/').replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ');
  const content=body.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/\s+/g,' ');
  const primary=content.match(/商品番号\s*[:：]\s*(\d{6})\b/)?.[1];
  const paths=[];
  for(const m of body.matchAll(/https:\/\/image\.uniqlo\.com\/UQ\/ST3\/[\w/]+\.jpg(?=[?"'\s<\\),&]|$)/g)){
    const path=m[0];
    if(!paths.includes(path))paths.push(path);
    if(paths.length>180)break;
  }
  if(!paths.some(p=>p.includes('/imagesgoods/'+article+'/item/')||p.includes('/imagesgoods/'+article+'/sub/')))return null;
  const images=paths.filter(path=>{
    const m=jpPhoto.exec(path);
    return m&&(m[1]===article||(m[2]==='feature'&&m[1]===primary));
  }).slice(0,40).map(url=>url+'?width=900');
  const facts={uz:[],ru:[]};
  function fact(uz,ru){facts.uz.push(uz);facts.ru.push(ru);}
  const section=content.match(/素材\s+([^<>]{3,230}?)\s+取扱い\s+(.{1,90})/u);
  if(section){
    const mix=section[1].split(/[,、]/).map(v=>v.trim().match(/^(\d{1,3})[%％]\s*([ァ-ヿ一-龠]+)$/u));
    if(mix.length<=6&&mix.every(m=>m&&Object.hasOwn(fibres,m[2]))&&mix.reduce((sum,m)=>sum+Number(m[1]),0)===100){
      const label=i=>mix.map(m=>m[1]+'% '+fibres[m[2]][i]).join(', ');
      fact('Tarkibi · '+label(0),'Состав · '+label(1));
    }
    const wash=section[2];
    if(wash.startsWith('洗濯機可・ネット使用'))fact('To‘r xaltada mashinada yuviladi','Машинная стирка в мешке');
    else if(wash.startsWith('洗濯機可'))fact('Mashinada yuvish mumkin','Можно стирать в машине');
    else if(wash.startsWith('手洗い可'))fact('Qo‘lda yuvish mumkin','Допускается ручная стирка');
    if(wash.includes('乾燥機不可'))fact('Quritish mashinasida quritmang','Не сушить в сушильной машине');
  }
  return {ref,images,facts};
}
const jpMemory=new Map();
export async function uniqloDetails(sku,key,fetcher) {
  const hit=jpMemory.get(sku);
  if(hit?.expires>Date.now())return json(hit.value);
  const url=new URL('/rest/v1/products',PROJECT);
  url.search=new URLSearchParams({select:'uniqlo,images',active:'eq.true',code:'eq.'+sku,limit:'1'});
  try{
    const res=await fetcher(url.href,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(4200),headers:{apikey:key,accept:'application/json'}});
    if(!res.ok)throw Error();
    const [row]=await res.json();
    const ref=row?.uniqlo?.ref;
    if(!jpRef.test(ref))return json({detail:'Not found'},404);
    const color=list(row.images)[0]?.match(/\/item\/(?:jp)?goods_(\d{2})_/)?.[1];
    const source='https://www.uniqlo.com/jp/ja/products/'+ref+(color?'?colorDisplayCode='+color:'');
    const response=await fetcher(source,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(7800),headers:{accept:'text/html'},cf:{cacheEverything:true,cacheTtl:21600}});
    if(!response.ok || !response.headers.get('content-type')?.includes('text/html') || Number(response.headers.get('content-length'))>3500000)throw Error();
    const value=publicDetails(await response.text(),ref);
    if(!value)throw Error();
    if(jpMemory.size>=150)jpMemory.delete(jpMemory.keys().next().value);
    jpMemory.set(sku,{value,expires:Date.now()+1800000});
    return json(value);
  } catch {return json({detail:'Extra photos unavailable'},503);}
}


// No customer uploads. Only anonymous access to the active public signature projection.
async function photoIndex(key,fetcher,views=false){
  const url = new URL(views?'/rest/v1/burando_photo_views':'/rest/v1/burando_photo_index',PROJECT);
  const batch = 500, rows = [];
  url.search = new URLSearchParams({select:views?'sku,samples':'sku,grid',order:'sku.asc',limit:String(batch)});
  const timeout = new AbortController(), timer = setTimeout(()=>timeout.abort(),20000);
  try {
    let after='';
    for(;;){
      const response=await fetcher(url.href,{method:'GET',redirect:'manual',signal:timeout.signal,
        headers:{apikey:key,accept:'application/json'}});
      if(![200,206].includes(response.status))throw Error('Index unavailable');
      const page=await response.json();
      if(!Array.isArray(page)||page.length>batch)throw Error('Invalid page');
      for(const row of page){
        if(typeof row.sku!=='string'||row.sku<=after)throw Error('Invalid cursor');
        after=row.sku;
        if(views){
          if(Array.isArray(row.samples))rows.push({sku:row.sku,samples:row.samples.filter(s=>typeof s==='string'&&[236,238].includes(s.length)).slice(0,40)});
          continue;
        }
        if(typeof row.grid==='string'&&row.grid.length===1604)rows.push({sku:row.sku,grid:row.grid});
      }
      if(page.length<batch)break;
      url.searchParams.set('sku','gt.'+after);
    }
    return json(rows);
  } catch {
    return json({detail:'Index temporarily unavailable'},503);
  } finally {clearTimeout(timer);}
}
