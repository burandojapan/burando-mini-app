import unittest
from unittest.mock import patch
import httpx
import app


class CatalogPages(unittest.IsolatedAsyncioTestCase):
    async def test_uses_monotone_cursor_for_store_and_admin(self):
        for admin in (True, False):
            pages = []

            def mock(request):
                params = request.url.params
                self.assertEqual(params.get('active'), None if admin else 'eq.true')
                upper = int(params.get('id', 'lt.1821').split('.')[1])
                pages.append(upper)
                result = [{'id': i} for i in range(upper-1, max(0, upper-1-int(params['limit'])), -1)]
                return httpx.Response(206, json=result)

            async with httpx.AsyncClient(transport=httpx.MockTransport(mock)) as client:
                with patch.object(app, 'SUPABASE_URL', 'https://example.test'), patch.object(app,'sb_headers', return_value={}):
                    rows = await app.product_pages(client, admin)
            self.assertEqual(pages, [1821, 1021, 221])
            self.assertEqual([r['id'] for r in rows], list(range(1820, 0, -1)))

    async def test_repeated_cursor_rejected(self):
        def mock(request):
            return httpx.Response(200, json=[{'id': i} for i in range(800,0,-1)])
        async with httpx.AsyncClient(transport=httpx.MockTransport(mock)) as client:
            with patch.object(app, 'SUPABASE_URL', 'https://example.test'), patch.object(app,'sb_headers', return_value={}):
                with self.assertRaises(ValueError):
                    await app.product_pages(client)
