import asyncio
import base64
from io import BytesIO
import unittest

import httpx
from PIL import Image

from photo_index import safe_catalog_url, photo_sources, catalog_grid, grid_data

BASE = 'https://sample.supabase.co'


class PhotoIndexTests(unittest.TestCase):
    def test_exact_catalog_sources_only(self):
        for src in ['https://asics.scene7.com/is/image/asics/123',
                    'https://images.ctfassets.net/hnk2vsx53n6l/1.jpg',
                    'https://static.nike.com/a/images/test.png',
                    'https://assets.adidas.com/images/test',
                    BASE+'/storage/v1/object/public/product-images/1.jpg']:
            self.assertTrue(safe_catalog_url(src, BASE))
        for src in [None, 'https://image.uniqlo.com.evil.example/UQ/ST3/a',
                    'https://static.nike.com:81/a/images/test',
                    'https://other.supabase.co/storage/v1/object/public/product-images/a',
                    'https://john@assets.adidas.com/images/pic', 'http://asics.scene7.com/is/image/asics/123']:
            self.assertFalse(safe_catalog_url(src, BASE))

    def test_grid_and_catalog_network_boundary(self):
        def example():
            buf = BytesIO()
            Image.new('RGBA',(100,100),(100,0,0,0)).save(buf,'PNG')
            return buf.getvalue()
        pic = example()
        grid = grid_data(pic)
        self.assertEqual(len(grid),1604)
        self.assertEqual(base64.b64decode(grid)[1:],bytes([255])*1200)
        url='https://image.uniqlo.com/UQ/ST3/jp/imagesgoods/123/item/jpgoods_09_123_3x4.jpg?width=600'
        self.assertEqual(len(list(photo_sources(url))),2)
        ledger=[]
        def handler(req):
            self.assertNotIn('authorization',req.headers)
            self.assertNotIn('apikey',req.headers)
            ledger.append(req.url.host)
            if '/jp/' in req.url.path:
                return httpx.Response(404)
            if '/AsianCommon/' in req.url.path:
                return httpx.Response(200,headers={'Content-Type':'image/png'},content=pic)
            return httpx.Response(302,headers={'location':'https://example.invalid/'})
        async def run():
            async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as c:
                self.assertEqual(await catalog_grid(c,url,BASE),grid)
                self.assertIsNone(await catalog_grid(c,'https://static.nike.com/a/images/a',BASE))
                self.assertIsNone(await catalog_grid(c,'https://unknown.invalid/a',BASE))
                self.assertEqual(ledger,['image.uniqlo.com','image.uniqlo.com','static.nike.com'])
        asyncio.run(run())
