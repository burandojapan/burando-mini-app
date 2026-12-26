"""Never sends orders, uploads or credentials to a real service."""
import os
import uuid
from copy import deepcopy
from datetime import datetime, timezone, timedelta
from unittest import TestCase
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient
import app


class BoutiqueTest(TestCase):
    def setUp(self):
        patcher = patch.dict(os.environ, {k:"" for k in os.environ if k.lower().endswith("_proxy")})
        patcher.start()
        self.addCleanup(patcher.stop)
        today = datetime.now(timezone.utc)
        self.code = "ONLYTEST"
        self.client = TestClient(app.app)
        self.header = {"X-Admin-Key": "synthetic"}
        self.cart = {"items":[dict(id="BD-101", price=145, qty=2, color="White", size="42"),
                              dict(id="BD-102", price=50, qty=1)], "total":340}
        self.deal = dict(sku="BD-101", code=self.code, unit_usd="130.25", active=True,
                         starts=(today-timedelta(days=1)).isoformat(),
                         ends=(today+timedelta(days=1)).isoformat())
        self.settings={"revision":0,"settings":{"promos":[self.deal]}}
        self.saved = []
        async def request(client, method, url, **kwargs):
            data = kwargs.get("json") or {}
            if url.startswith("https://cbu.uz/"):
                rows = [dict(Ccy="USD", Nominal="1", Rate="12000",Date=today.strftime("%d.%m.%Y")),
                        dict(Ccy="JPY", Nominal="100", Rate="7500",Date=today.strftime("%d.%m.%Y"))]
            elif url.endswith("/products"):
                rows = [dict(code="BD-101",name="Shoe",price=145,colors=["White"],sizes=["42"],active=True),
                        dict(code="BD-102",name="Bag",price=50,active=True)]
            elif url.endswith("/burando_boutique"):
                if method=="PATCH":
                    if kwargs["params"]["revision"]!="eq."+str(self.settings["revision"]):
                        return httpx.Response(200,json=[],request=httpx.Request(method,url))
                    self.settings=data
                rows=[self.settings]
            elif url.endswith("/rpc/burando_store_proof"):
                rows={"delivered":0,"products":[],"drops":[]}
            elif url.endswith("/orders"):
                rows=[]
            elif url.endswith("/rpc/burando_create_order"):
                self.saved.append(data)
                rows={"order_code":"FAKE","total":data["p_order"]["total"]}
            else:
                raise AssertionError("Unexpected request "+url)
            return httpx.Response(200,json=rows,request=httpx.Request(method,url))
        for mock in [patch.object(httpx.AsyncClient,"request",request),
                     patch.object(app,"require_db",lambda:None),patch.object(app,"ADMIN_KEY","synthetic")]:
            mock.start()
            self.addCleanup(mock.stop)

    def quote(self, **changes):
        return self.client.post("/api/checkout/quote",json={**self.cart,"promo_code":self.code,**changes})

    def order(self, quote, **changes):
        return self.client.post("/api/order",json={**self.cart, "promo_code":self.code,
            "customer_name":"Sample", "phone":"1234567", "address":"Demo", "lookup_token":"a"*64,
            "idempotency_key":str(uuid.uuid4()), "quote_token":quote["quote_token"],**changes})

    def test_full_payment_with_promo(self):
        q=self.quote(payment_plan='full').json()
        self.assertIsNone(q['deposit_uzs'])
        self.assertEqual(self.order(q).status_code,409)
        self.assertEqual(self.order(q,payment_plan='full').status_code,200)
        saved=self.saved[0]['p_order']
        self.assertEqual(saved['payment_plan'],'full')
        self.assertIsNone(saved['balance_uzs'])
        self.assertEqual(saved['total_uzs'],float(q['total_uzs']))

    def test_mixed_cart_discount_is_in_snapshot(self):
        q=self.quote().json()
        self.assertEqual((q["subtotal_usd"],q["discount_usd"],q["total_usd"]),("340.00","29.50","310.50"))
        self.assertEqual(int(q["deposit_uzs"])+int(q["balance_uzs"]),int(q["total_uzs"]))
        self.assertEqual(self.order(q).status_code,200)
        self.assertEqual([x["unit_price"] for x in self.saved[0]["p_items"]],[130.25,50])
        self.assertEqual(self.saved[0]["p_order"]["total"],310.5)
        self.assertEqual(self.saved[0]["p_order"]["payment_plan"],"split_50")

    def test_code_rechecked_at_order_and_no_code_path(self):
        q=self.quote().json()
        self.deal.update(active=False)
        self.assertEqual(self.order(q).status_code,409)
        self.assertEqual(self.order(q,promo_code="").status_code,409)
        self.assertEqual(self.saved,[])
        standard=self.quote(promo_code="").json()
        self.assertNotIn("promo_code",standard)
        self.assertEqual(self.order(standard,promo_code="").status_code,200)
        self.assertEqual(self.saved[0]["p_order"]["total"],340)

    def test_bad_code_changed_price_and_time(self):
        self.assertEqual(self.quote(promo_code="MISSING").status_code,409)
        self.assertEqual(self.quote(total=0).status_code,409)
        self.assertEqual(self.quote(items=[self.cart["items"][1]],total=50).status_code,409)
        for changed in [dict(ends=(datetime.now(timezone.utc)-timedelta(minutes=1)).isoformat()),
                        dict(unit_usd="155"),dict(active=False)]:
            self.settings["settings"]["promos"]=[{**self.deal,**changed}]
            self.assertEqual(self.quote().status_code,409)
        self.assertEqual(self.quote(promo_code="../bad").status_code,422)

    def test_projection_access_and_revision(self):
        url="/api/admin/boutique"
        self.assertEqual(self.client.get(url).status_code,401)
        response=self.client.get("/api/boutique", headers={"Origin":"https://burando-japan.pages.dev"})
        self.assertEqual(response.status_code,200)
        self.assertNotIn(self.code,response.text)
        self.assertNotIn("promos",response.text)
        self.assertEqual(self.client.get(url+"/rate",headers=self.header).json()["jpy_per_usd"],"160.0000")
        change=deepcopy(self.settings)
        change["settings"]["media"]=[dict(sku="BD-101",kind="packing",file="film/"+"7"*32+".mp4")]
        self.assertEqual(self.client.put(url,headers=self.header,json=change).status_code,200)
        self.assertEqual(self.client.put(url,headers=self.header,json=change).status_code,409)
        self.assertTrue(self.client.get("/api/boutique").json()["media"][0]["url"].endswith(".mp4"))
        change["settings"]["media"][0]["file"]="https://outside.invalid/movie.mp4"
        self.assertEqual(self.client.put(url,headers=self.header,json=change).status_code,422)
        self.assertEqual(self.client.post(url+"/film",headers=self.header,
            files={"file":("x.mp4",b"bad","video/mp4")}).status_code,400)
