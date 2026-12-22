"""Exercise the real push library without contacting any device."""
import json
import base64,os
from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid
from requests import Response
import admin_alerts

def test_admin_event_uses_generic_encrypted_message(monkeypatch):
    def keypair():
        key=Vapid()
        key.generate_keys()
        return key
    sender=keypair()
    receiver=keypair()
    encode=lambda b:base64.urlsafe_b64encode(b).decode().rstrip('=')
    endpoint='https://web.push.apple.com/only-a-fake-device'
    device={'endpoint':endpoint,'keys':{
        'auth':encode(os.urandom(16)),
        'p256dh':encode(receiver.public_key.public_bytes(serialization.Encoding.X962,serialization.PublicFormat.UncompressedPoint))}}
    def no_network(self,method,url,**kwargs):
        assert url==endpoint and method.lower()=='post'
        assert kwargs['allow_redirects'] is False
        assert b'Yangi izoh' not in kwargs['data']
        r=Response();r.status_code=201
        return r
    monkeypatch.setattr(admin_alerts.Direct,'request',no_network)
    assert admin_alerts.deliver(device,Vapid.from_pem(sender.private_pem()),'feedback',8)==201
