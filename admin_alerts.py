"""Optional admin Web Push. Only send the event type, never an order or customer."""
import asyncio
import base64
import hashlib
import json
import re
from datetime import datetime, timezone, timedelta
from urllib.parse import urlsplit

from fastapi import Header, HTTPException
from pydantic import BaseModel, Field

from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid
from pywebpush import webpush, WebPushException
import requests

HOSTS = {'web.push.apple.com', 'fcm.googleapis.com', 'updates.push.services.mozilla.com'}
LABEL = {'order': 'Yangi buyurtma', 'receipt': 'Yangi chek', 'feedback': 'Yangi izoh'}
class Subscription(BaseModel):
    endpoint: str = Field(max_length=2048)
    keys: dict[str, str]

    def clean(self):
        url = urlsplit(self.endpoint)
        if (url.netloc not in HOSTS or url.scheme != 'https' or
                not re.fullmatch(r'/[a-zA-Z0-9_./:~=%+-]{10,}', url.path)
                or url.fragment or url.query or self.endpoint != url.geturl()
                or not re.fullmatch('[A-Za-z0-9_-]{87}=?', self.keys.get('p256dh',''))
                or not re.fullmatch('[A-Za-z0-9_-]{22}={0,2}', self.keys.get('auth',''))):
            raise ValueError('invalid device')
        return {'endpoint': self.endpoint, 'keys': {k:self.keys[k] for k in ('p256dh','auth')}}

class Direct(requests.Session):
    def post(self, *args, **kwargs):
        kwargs['allow_redirects'] = False
        return super().post(*args, **kwargs)

def deliver(record, signer, kind, event_id):
    sub = Subscription(**record).clean()
    with Direct() as session:
        try:
            response = webpush(subscription_info=sub, data=json.dumps(
                {'kind':kind,'label':LABEL[kind],'event':str(event_id)}),
                vapid_private_key=signer,
                vapid_claims={'sub':'https://burando-japan.pages.dev'},
                headers={'Urgency':'high'},ttl=600,timeout=5,requests_session=session)
            return response.status_code
        except WebPushException as err:
            return err.response.status_code if err.response is not None else 0

def install_push(app, ns, rest):
    async def signer():
        rows=await rest('GET','admin_alert_sender',params={'id':'eq.1','select':'signing_key'})
        if not rows:
            key=Vapid()
            key.generate_keys()
            try:
                await rest('POST','admin_alert_sender',json={'id':1,'signing_key':key.private_pem().decode('ascii')})
            except Exception:
                pass  # Another device may have provisioned the sender concurrently.
            rows=await rest('GET','admin_alert_sender',params={'id':'eq.1','select':'signing_key'})
        return Vapid.from_pem(rows[0]['signing_key'].encode('ascii'))

    async def save(payload, remove):
        try:
            device=payload.clean()
        except (ValueError, TypeError):
            raise HTTPException(422,'Qurilma manzili mos emas') from None
        key=hashlib.sha256(device['endpoint'].encode()).hexdigest()
        params={'endpoint_id':'eq.'+key}
        if remove:
            await rest('DELETE','admin_alert_devices',params=params)
            return {'ok':True}
        rows=await rest('GET','admin_alert_devices',params={**params,'select':'endpoint_id'})
        body={'device':device,'expires':(datetime.now(timezone.utc)+timedelta(days=60)).isoformat()}
        if rows:
            await rest('PATCH','admin_alert_devices',params=params,json=body)
        else:
            await rest('POST','admin_alert_devices',json={'endpoint_id':key,**body})
        return {'ok':True}

    @app.get('/api/admin/alerts/key')
    async def public_key(x_admin_key: str=Header(default='')):
        ns.require_admin_key(x_admin_key)
        try:
            key=await signer()
            raw=key.public_key.public_bytes(serialization.Encoding.X962,serialization.PublicFormat.UncompressedPoint)
            return {'key': base64.urlsafe_b64encode(raw).decode('ascii').rstrip('=')}
        except Exception:
            raise HTTPException(503,'Bildirishnomaga ulanish imkoni bo‘lmadi') from None

    @app.post('/api/admin/alerts/device')
    async def register(payload: Subscription,x_admin_key: str=Header(default='')):
        ns.require_admin_key(x_admin_key)
        return await save(payload,False)

    @app.post('/api/admin/alerts/remove')
    async def remove(payload: Subscription,x_admin_key: str=Header(default='')):
        ns.require_admin_key(x_admin_key)
        return await save(payload,True)

    async def send(kind, event_id):
        if kind not in LABEL or ns.ENVIRONMENT.name!='production':
            return
        try:
            devices=await rest('GET','admin_alert_devices',params={'select':'endpoint_id,device','expires':'gt.'+datetime.now(timezone.utc).isoformat(),'limit':'12','order':'expires.desc'})
            if not devices:
                return
            key=await signer()
            async def one(row):
                status=await asyncio.to_thread(deliver,row['device'],key,kind,event_id)
                if status in (404,410):
                    await rest('DELETE','admin_alert_devices',params={'endpoint_id':'eq.'+row['endpoint_id']})
            await asyncio.gather(*(one(row) for row in devices),return_exceptions=True)
        except Exception:
            # One device cannot prevent or repeat Telegram delivery.
            return
    return send
