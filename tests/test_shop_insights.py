"""Shop API regressions, always using a local fake database and synthetic orders."""
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import AsyncMock, patch

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from shop_insights import install


class TestShop(TestCase):
    def setUp(self):
        self.log = []
        self.environment = SimpleNamespace(name="production")
        self.order = dict(id=47, payment_status="paid", order_status="delivered")
        self.form = dict(sku="BD-012345", stars=4, body="Mahsulot yoqdi", publish_consent=True)
        self.url = "/api/orders/BR-FAKE/review"
        self.admin = {"X-Admin-Key": "fixture"}
        self.token = {"X-Order-Token": "synthetic"}

        def require(key):
            if key != "fixture":
                raise HTTPException(401)

        async def authorized(code, token):
            if token != "synthetic" or code != "BR-FAKE":
                raise HTTPException(404)
            return self.order

        async def db(method, path, **kwargs):
            self.log.append((method, path, kwargs))
            if path == "order_items":
                params = kwargs["params"]
                return [{"id": 2}] if (params["product_code"] == "eq.BD-012345"
                                       and params["order_id"] == "eq.47") else []
            if path == "orders":
                return [self.order] if kwargs["params"]["telegram_user_id"] == "eq.98" else []
            if path == "rpc/burando_shop_report":
                return {"counts": [], "orders": 0}
            return [{"id": 1}] if method != "GET" else []

        app = FastAPI()
        ns = SimpleNamespace(ENVIRONMENT=self.environment, require_admin_key=require,
                             validate=lambda raw: {"id": 98 if raw == "paired" else 97})
        install(app, ns, db, authorized, lambda request: None)
        self.client = TestClient(app)

    def test_only_bounded_event_vocabulary(self):
        route = "/api/shop/event"
        data = dict(kind="basket", source="instagram", sku="BD-012345")
        for extra in [dict(sku=""), dict(user_id=42), dict(source="other"), dict(kind="visit")]:
            self.assertEqual(self.client.post(route, json={**data, **extra}).status_code, 422)
        self.assertEqual(self.log, [])
        self.assertTrue(self.client.post(route, json=data).json()["ok"])
        self.assertEqual(self.log[-1][2]["json"], {"p_"+k:v for k,v in data.items()})
        self.environment.name = "staging"
        self.assertFalse(self.client.post(route, json=data).json()["ok"])
        self.assertEqual(len(self.log), 1)

    def test_reports_and_moderation_are_admin_only(self):
        url = "/api/admin/shop-report"
        self.assertEqual(self.client.get(url).status_code, 401)
        self.assertEqual(self.client.get("/api/admin/feedback").status_code, 401)
        patch_url = "/api/admin/feedback/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
        data = {"state": "published"}
        self.assertEqual(self.client.patch(patch_url, json=data).status_code, 401)
        self.assertFalse(self.log)
        self.assertEqual(self.client.get(url+"?days=31", headers=self.admin).status_code, 422)
        self.assertEqual(self.client.get(url+"?days=7", headers=self.admin).status_code, 200)
        self.assertEqual(self.log[-1][2]["json"], {"p_days": 7})
        self.assertEqual(self.client.patch(patch_url, json=data, headers=self.admin).status_code, 200)
        self.assertEqual(self.log[-1][2]["json"], data)
        self.client.get("/api/reviews")
        params = self.log[-1][2]["params"]
        self.assertEqual(params["select"], "sku,stars,body")
        self.assertEqual(params["state"], "eq.published")

    def test_review_needs_consent_ownership_delivery_payment_and_item_match(self):
        submit = lambda **changes: self.client.post(self.url, headers=self.token, json={**self.form, **changes})
        self.assertEqual(submit(publish_consent=False).status_code, 422)
        self.assertEqual(submit(stars=6).status_code, 422)
        self.assertEqual(submit(state="published").status_code, 422)
        self.assertEqual(self.client.post(self.url, json=self.form).status_code, 403)
        self.assertEqual(self.client.post(self.url, json=self.form, headers={"X-Order-Token":"other"}).status_code, 404)
        self.assertEqual(submit(init_data="other").status_code, 404)
        self.order["payment_status"] = "deposit_paid"
        self.assertEqual(submit().status_code, 409)
        self.order.update(payment_status="paid", order_status="in_transit")
        self.assertEqual(submit().status_code, 409)
        self.order["order_status"] = "delivered"
        self.assertEqual(submit(sku="BD-000001").status_code, 404)
        self.assertEqual(submit(body="John @private").status_code, 422)
        self.assertFalse(any(item[0]=="POST" for item in self.log))
        self.assertEqual(submit().status_code, 200)
        self.assertEqual(self.log[-1][2]["json"], dict(order_id=47,sku=self.form['sku'],stars=4,body=self.form['body']))
        self.assertEqual(submit(init_data="paired").status_code, 200)

    def test_preview_uses_checkout_feed_with_a_short_cache(self):
        mock = AsyncMock(return_value=("12345.55","2026-12-18"))
        with patch("shop_insights.fetch_rate", mock):
            for _ in range(2):
                self.assertEqual(self.client.get("/api/rate").json(),
                                 {"rate":"12345.55","date":"2026-12-18","source":"BURANDO"})
        mock.assert_awaited_once()
