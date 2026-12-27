"""Build small visual signatures solely from active public store pictures.

Warm a few images at a time outside of customer requests. Persist only the
catalogue grid, so restarting a service doesn't redownload an entire store.
"""
import asyncio
import base64
import logging
import re
from contextlib import asynccontextmanager, suppress
from datetime import datetime, timezone
from io import BytesIO
from urllib.parse import urlsplit

import httpx
from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool

from v7_security import MAX_RECEIPT_BYTES

TABLE = "burando_photo_index"
SOURCES = {
    "images.unsplash.com": "/photo-",
    "image.uniqlo.com": ("/UQ/ST3/", "/GU/ST3/"),
    "salomon.jp": "/cdn/shop/files/",
    "images.asics.com": "/is/image/asics/",
    "dms.deckers.com": "/ugg/image/upload/",
    "nb.scene7.com": "/is/image/NB/",
    "asics.scene7.com": "/is/image/asics/",
    "images.ctfassets.net": "/hnk2vsx53n6l/",
    "assets.adidas.com": "/images/",
    "static.nike.com": "/a/images/",
}
log = logging.getLogger(__name__)


def safe_catalog_url(url, supabase_url):
    try:
        if not isinstance(url, str) or len(url) > 2048 or '\\' in url or any(c.isspace() for c in url):
            return False
        p = urlsplit(url)
        if p.scheme != 'https' or p.username is not None or p.password is not None or p.port not in (None, 443):
            return False
        if p.hostname in SOURCES:
            return p.path.startswith(SOURCES[p.hostname])
        db = urlsplit(supabase_url).hostname
        return bool(db and db.endswith('.supabase.co') and p.hostname == db and
                    p.path.startswith('/storage/v1/object/public/product-images/'))
    except (ValueError, TypeError):
        return False


def grid_data(data):
    # Aspect ratio byte plus a 20 x 20 RGB grid, flattened on white. No metadata.
    with Image.open(BytesIO(data)) as source:
        if source.format not in {'JPEG','PNG','WEBP','AVIF'} or source.width*source.height > 16_000_000:
            raise ValueError("Invalid catalog picture")
        source.draft('RGB',(128,128))
        im = ImageOps.exif_transpose(source)
        ratio = min(254,max(1,round(255*im.width/(im.width+im.height))))
        rgba = im.convert('RGBA').resize((20,20),Image.Resampling.LANCZOS)
        rgb = Image.new('RGB',(20,20),'white')
        rgb.paste(rgba,mask=rgba.getchannel('A'))
        return base64.b64encode(bytes([ratio])+rgb.tobytes()).decode('ascii')


def photo_sources(url):
    if url.startswith("https://salomon.jp/cdn/shop/files/") and "width=" not in url:
        yield url + ("&" if "?" in url else "?") + "width=400"
    yield url
    match = re.fullmatch(r'https://image\.uniqlo\.com/(?:UQ|GU)/ST3/(jp|AsianCommon)/imagesgoods/(\d+)/item/(?:jp)?goods_(\d{2})_\2_3x4\.jpg(?:\?.*)?',url)
    if match:
        folder,sku,color = match.groups()
        other,prefix = ('AsianCommon','') if folder=='jp' else ('jp','jp')
        brand = url.split('/')[3]
        yield f'https://image.uniqlo.com/{brand}/ST3/{other}/imagesgoods/{sku}/item/{prefix}goods_{color}_{sku}_3x4.jpg?width=600'


async def catalog_grid(client, url, db):
    for src in photo_sources(url):
        if not safe_catalog_url(src,db):
            return
        try:
            async with client.stream('GET',src,follow_redirects=False,headers={
                'Accept':'image/jpeg,image/webp,image/png,image/avif',
            }) as response:
                if response.status_code == 404:
                    continue
                if response.status_code != 200 or response.headers.get('content-type','').split(';')[0].strip().lower() not in {
                    'image/jpeg','image/png','image/webp','image/avif'
                }:
                    return
                buf = bytearray()
                async for chunk in response.aiter_bytes():
                    if len(buf)+len(chunk)>MAX_RECEIPT_BYTES:
                        return
                    buf.extend(chunk)
            return await run_in_threadpool(grid_data,bytes(buf))
        except (httpx.HTTPError, UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError):
            continue


def has_contrast(grid):
    pixels = base64.b64decode(grid)[1:]
    light = [r + 2*g + b for r,g,b in zip(pixels[::3], pixels[1::3], pixels[2::3])]
    return max(light) - min(light) >= 36


async def product_grid(client, urls, db):
    # Match the browser's contrast threshold. Try another color of the same SKU.
    for url in urls[:4]:
        grid = await catalog_grid(client, url, db)
        if grid and has_contrast(grid):
            return grid


async def rows(client,ns,table,columns,*,private=False):
    result = []
    field = 'code' if table == 'products' else 'sku'
    params = {'select':columns,'order':field+'.asc','limit':'500'}
    if table == 'products':
        params['active'] = 'eq.true'
    while True:
        r = await client.get(f'{ns.SUPABASE_URL}/rest/v1/{table}',params=params,headers=ns.sb_headers(private))
        r.raise_for_status()
        page = r.json()
        if not isinstance(page,list) or len(page)>500:
            raise ValueError('Invalid index page')
        result.extend(page)
        if len(page)<500:
            return result
        after = 'gt.'+page[-1][field]
        if params.get(field)==after:
            raise ValueError('Index page did not advance')
        params[field] = after


async def read_index(ns):
    async with httpx.AsyncClient(timeout=12) as db:
        return await rows(db,ns,TABLE,'sku,grid')


async def update_catalog(ns):
    async with httpx.AsyncClient(timeout=15) as db, httpx.AsyncClient(timeout=7) as images:
        catalog = await rows(db,ns,'products','code,images,category')
        existing = await rows(db,ns,TABLE,'sku,source_url,indexed_at',private=True)
        fresh = {p['sku']:p['source_url'] for p in existing
                 if (datetime.now(timezone.utc)-datetime.fromisoformat(p['indexed_at'].replace('Z','+00:00'))).days < 30}
        work = {}
        pictures = {}
        for p in sorted(catalog,key=lambda r:r['category'] not in ('shoes','oncloud','Oyoq kiyim')):
            urls = ns.as_list(p['images'])
            if not p['code'] or not urls or not safe_catalog_url(urls[0],ns.SUPABASE_URL):
                continue
            if fresh.get(p['code']) != urls[0]:
                pictures[urls[0]] = urls
                work.setdefault(urls[0],[]).append(p['code'])
        pending = list(work)
        for start in range(0,len(pending),24):
            batch = []
            for pos in range(start,min(len(pending),start+24),4):
                urls = pending[pos:pos+4]
                grids = await asyncio.gather(*(product_grid(images,pictures[u],ns.SUPABASE_URL) for u in urls))
                for url,grid in zip(urls,grids):
                    if grid:
                        batch.extend(dict(sku=sku,source_url=url,grid=grid,indexed_at=datetime.now(timezone.utc).isoformat())
                                     for sku in work[url])
                await asyncio.sleep(.38)
            if batch:
                r = await db.post(f'{ns.SUPABASE_URL}/rest/v1/{TABLE}',json=batch,
                                  headers=ns.sb_headers(True,'resolution=merge-duplicates,return=minimal'))
                r.raise_for_status()


def install(app,ns):
    @app.get('/api/photo-index')
    async def catalog_index():
        try:
            return await read_index(ns)
        except (httpx.HTTPError,ValueError):
            raise HTTPException(503,'Index not ready') from None

    async def maintain():
        while True:
            try:
                await update_catalog(ns)
            except Exception as exc:
                log.warning('Catalog photo indexing deferred (%s)',type(exc).__name__)
                await asyncio.sleep(300)
            else:
                await asyncio.sleep(3600)

    previous = app.router.lifespan_context

    @asynccontextmanager
    async def lifespan(application):
        async with previous(application):
            task = None
            if ns.ENVIRONMENT.name=='production' and ns.SUPABASE_URL and ns.SUPABASE_SERVICE_KEY:
                task = asyncio.create_task(maintain())
            try:
                yield
            finally:
                if task:
                    task.cancel()
                    with suppress(asyncio.CancelledError):
                        await task
    app.router.lifespan_context = lifespan

