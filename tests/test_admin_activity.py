"""Only synthetic rows. Panel events must not forward contacts or depend on Telegram."""
from types import SimpleNamespace
import httpx
import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from notifications import install, panel_event


@pytest.mark.parametrize("body,kind", [
    ("Buyurtma yaratildi. To‘lov kutilmoqda.", "order"),
    ("Chek olindi. Admin pul tushganini tekshiradi.", "receipt"),
    ("Buyurtma O‘zbekistonga keldi.", "update"),
])
def test_feed(monkeypatch, body, kind):
    calls = []
    row = dict(id=18, created_at="2026-12-21T01:01:00Z", message="BURANDO · BR-DEMO\n"+body+"\nUSD 33\nprivate")
    async def fake(self, method, url, **kw):
        calls.append(str(url))
        assert method == "GET"
        if url.endswith("notification_outbox"):
            assert kw["params"]["audience"] == "eq.admin"
            payload = [row]
        else:
            assert url.endswith("burando_feedback")
            assert kw["params"]["state"] == "eq.pending"
            payload = [dict(id="2", created_at="2026-12-21T01:01:01Z", sku="BD-000002")]
        return httpx.Response(200, json=payload, request=httpx.Request(method, url))
    monkeypatch.setattr(httpx.AsyncClient, 'request', fake)
    def auth(key):
        if key != 'test-key':
            raise HTTPException(401)
    app = FastAPI()
    install(app, SimpleNamespace(ENVIRONMENT=SimpleNamespace(name='production', notifications_enabled=False),
                                 BOT_TOKEN='', SUPABASE_URL='https://test.invalid', sb_headers=lambda *a:{}, require_admin_key=auth))
    c = TestClient(app)
    assert c.get('/api/admin/activity').status_code == 401
    assert not calls
    r = c.get('/api/admin/activity',headers={'X-Admin-Key':'test-key'})
    assert r.status_code == 200
    events = r.json()['events']
    assert [e['kind'] for e in events] == ['feedback', kind]
    assert events[1]['code'] == 'BR-DEMO'
    assert 'private' not in r.text and 'USD' not in r.text
    assert panel_event({**row,'message':'invalid\nprivate'})['code'] == ''
