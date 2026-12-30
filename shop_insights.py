"""Small first-party counters and moderated reviews for paid, delivered products."""
import re
import time
import uuid
from collections import deque
from typing import Literal
from fastapi import Header, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from split_payments import fetch_rate


class Event(BaseModel):
    model_config = ConfigDict(extra="forbid")
    source: Literal['instagram','telegram','direct']
    kind: Literal['visit','view','basket','checkout','order','help','favorite','quote_error']
    sku: str = Field(default='', pattern=r'^(BD-[0-9]{1,12})?$')


class Feedback(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    sku: str = Field(pattern=r'^BD-[0-9]{1,12}$')
    stars: int = Field(ge=1, le=5, strict=True)
    body: str = Field(min_length=3,max_length=500)
    init_data: str = Field(default='',max_length=10000)
    publish_consent: Literal[True]


class Moderate(BaseModel):
    state: Literal['published','hidden']


def install(app, ns, db, authorized, throttle):
    rate_cache = {}
    # Separate budget so a product browsing session never consumes checkout attempts.
    counters = {}

    @app.get('/api/rate')
    async def public_rate():
        if time.monotonic() >= rate_cache.get('until', 0):
            rate, date = await fetch_rate()
            rate_cache.update(data={'rate': rate, 'date': date, 'source': 'BURANDO'}, until=time.monotonic()+900)
        return rate_cache['data']

    @app.post('/api/shop/event')
    async def count(payload: Event, request: Request):
        if ns.ENVIRONMENT.name != 'production':
            return {'ok': False}
        key = request.client.host if request.client else ''
        now = time.monotonic()
        if len(counters) >= 4096:
            for k in list(counters):
                if not counters[k] or counters[k][-1] < now-60:
                    del counters[k]
            if key not in counters and len(counters) >= 4096:
                raise HTTPException(429)
        window = counters.setdefault(key, deque())
        while window and window[0] <= now-60:
            window.popleft()
        if len(window) >= 80:
            raise HTTPException(429)
        window.append(now)
        if (payload.kind in ('view','basket','favorite')) != bool(payload.sku):
            raise HTTPException(422,'Invalid event')
        await db('POST','rpc/burando_count',json=dict(p_source=payload.source,p_kind=payload.kind,p_sku=payload.sku))
        return {'ok': True}

    # All integrations are opt-in, server side, and limited to aggregate counters.
    import os
    import httpx
    import json
    def settings():
        return {
            'openai': bool(os.getenv('OPENAI_API_KEY') and os.getenv('BURANDO_AI_ENABLED')=='1'),
            'posthog': bool(os.getenv('POSTHOG_PROJECT_TOKEN') and os.getenv('POSTHOG_REGION') in ('eu','us') and os.getenv('BURANDO_POSTHOG_ENABLED')=='1')
        }

    @app.get('/api/admin/hq-similar/{code}')
    async def similar(code: str,x_admin_key: str=Header(default='')):
        ns.require_admin_key(x_admin_key)
        if not re.fullmatch(r'BD-[0-9]{1,12}',code):
            raise HTTPException(422,'Invalid product')
        return await db('POST','rpc/burando_similar_hq',json={'p_code':code})

    @app.get('/api/admin/hq-stream')
    async def stream(x_admin_key: str=Header(default='')):
        ns.require_admin_key(x_admin_key)
        import asyncio
        import base64
        from fastapi.responses import StreamingResponse
        from urllib.parse import urlsplit,quote
        import websockets
        host=urlsplit(ns.SUPABASE_URL).hostname or ''
        if not re.fullmatch('[a-z0-9]+[.]supabase[.]co',host):
            raise HTTPException(503)
        def role(token):
            try:
                return json.loads(base64.urlsafe_b64decode(token.split('.')[1]+'==='))['role']
            except Exception:
                return ''
        public_key=ns.SUPABASE_KEY
        if not (role(public_key)=='anon' or public_key.startswith('sb_publishable_')) or role(ns.SUPABASE_SERVICE_KEY)!='service_role':
            raise HTTPException(503,'Realtime kalitlari mos emas')
        async def events():
            topic='realtime:burando_hq_orders'
            url='wss://'+host+'/realtime/v1/websocket?apikey='+quote(public_key,safe='')+'&vsn=1.0.0'
            try:
                async with websockets.connect(url,open_timeout=8,close_timeout=2,max_size=65536) as ws:
                    await ws.send(json.dumps(dict(topic=topic,event='phx_join',ref='1',payload={
                        'access_token':ns.SUPABASE_SERVICE_KEY,
                        'config':{'broadcast':{'ack':False,'self':False},'presence':{'enabled':False},'postgres_changes':[],'private':True}})))
                    ready=False
                    while True:
                        try:
                            msg=json.loads(await asyncio.wait_for(ws.recv(),15))
                        except asyncio.TimeoutError:
                            if not ready:
                                break
                            await ws.send(json.dumps(dict(topic='phoenix',event='heartbeat',payload={},ref='2')))
                            yield 'ping\n'
                            continue
                        if msg.get('topic')!=topic:
                            continue
                        payload=msg.get('payload',{})
                        if msg['event']=='phx_reply' and payload.get('status')=='ok':
                            ready=True
                            yield 'ready\n'
                        elif ready and msg['event']=='broadcast' and payload.get('event')=='new_order':
                            yield 'order\n'
                        elif msg['event'] in ('phx_reply','phx_error','phx_close'):
                            break
            except Exception:
                pass
            yield 'end\n'
        return StreamingResponse(events(),media_type='text/plain',headers={'Cache-Control':'no-store, no-transform','X-Accel-Buffering':'no'})


    @app.get('/api/admin/hq-status')
    async def status(x_admin_key: str=Header(default='')):
        ns.require_admin_key(x_admin_key)
        return settings()

    limit = {}
    @app.post('/api/admin/hq/{provider}')
    async def insights(provider: Literal['openai','posthog'],days: Literal['1','7','30']='7',x_admin_key: str=Header(default='')):
        ns.require_admin_key(x_admin_key)
        if not settings()[provider]:
            raise HTTPException(409,'Xizmat sozlanmagan.')
        if time.monotonic()<limit.get(provider,0):
            raise HTTPException(429,'Bir daqiqadan so‘ng qayta urinib ko‘ring.')
        limit[provider]=time.monotonic()+60
        data=await report(days,x_admin_key)
        values={k:0 for k in ('visit','view','basket','checkout','order','favorite','help','quote_error')}
        for row in data.get('counts') or []:
            if row.get('kind') in values:
                values[row['kind']]+=int(row['n'])
        values['days']=int(days)
        try:
            async with httpx.AsyncClient(timeout=16) as client:
                if provider=='posthog':
                    region=os.environ['POSTHOG_REGION']
                    result=await client.post(f'https://{region}.i.posthog.com/i/v0/e/',json={
                        'api_key':os.environ['POSTHOG_PROJECT_TOKEN'],'event':'burando_report',
                        'properties':{**values,'distinct_id':'burando-aggregate','$process_person_profile':False,
                                      '$geoip_disable':True,'report_from':str(data['from_day'])}})
                    result.raise_for_status()
                    if result.json().get('status')!=1:
                        raise ValueError()
                    return {'text':'PostHog umumiy hisobotni qabul qildi.'}
                result=await client.post('https://api.openai.com/v1/responses',
                    headers={'Authorization':'Bearer '+os.environ['OPENAI_API_KEY']},
                    json={'model':os.getenv('BURANDO_AI_MODEL') or 'gpt-4.1-mini','store':False,
                          'max_output_tokens':420,
                          'instructions':'O‘zbekcha javob ber. BURANDO do‘koni harakatlari bo‘yicha 3 qisqa amaliy tavsiya ber. Raqamlar takroriy hodisalar, noyob odamlar emas. Order to‘lovni anglatmaydi. Sabablarni taxmin sifatida ko‘rsat.',
                          'input':json.dumps(values)})
                result.raise_for_status()
                answer=' '.join(p['text'] for o in result.json()['output'] for p in o.get('content',[]) if p.get('type')=='output_text')
                if not answer:
                    raise ValueError()
                return {'text':answer}
        except (httpx.HTTPError,ValueError,KeyError,TypeError,AttributeError):
            raise HTTPException(502,'Xizmat javobini tekshirib bo‘lmadi.') from None


    @app.get('/api/admin/shop-report')
    async def report(days: Literal['1','7','30']='7', x_admin_key: str=Header(default='')):
        ns.require_admin_key(x_admin_key)
        return await db('POST','rpc/burando_shop_report',json={'p_days':int(days)})

    @app.get('/api/reviews')
    async def published():
        return await db('GET','burando_feedback',params={'state':'eq.published','select':'sku,stars,body',
                                                         'order':'created_at.desc','limit':'100'})

    @app.post('/api/orders/{code}/review')
    async def submit(code: str, feedback: Feedback, request: Request, x_order_token: str=Header(default='')):
        throttle(request)
        if not re.fullmatch(r'[A-Za-z0-9_-]{3,60}', code):
            raise HTTPException(404)
        if feedback.init_data:
            user = ns.validate(feedback.init_data)
            matches = await db('GET','orders',params={'order_code':'eq.'+code,'telegram_user_id':'eq.'+str(user['id']),
                                                      'select':'id,payment_status,order_status'})
            if not matches:
                raise HTTPException(404)
            order = matches[0]
        elif x_order_token:
            order = await authorized(code,x_order_token)
        else:
            raise HTTPException(403)
        if order['order_status']!='delivered' or order['payment_status']!='paid':
            raise HTTPException(409,'Review unavailable')
        rows = await db('GET','order_items',params={'order_id':'eq.'+str(order['id']),
                                                    'product_code':'eq.'+feedback.sku,'select':'id','limit':'1'})
        if not rows:
            raise HTTPException(404)
        if re.search(r'@|https?://|(?:\d[\s().+-]*){7,}', feedback.body, re.I):
            raise HTTPException(422,'Remove contact details')
        await db('POST','burando_feedback',json=dict(order_id=order['id'],sku=feedback.sku,
                                                      stars=feedback.stars,body=feedback.body))
        return {'ok': True}

    @app.get('/api/admin/feedback')
    async def moderation_queue(x_admin_key: str=Header(default='')):
        ns.require_admin_key(x_admin_key)
        return await db('GET','burando_feedback',params={'select':'id,sku,stars,body,state',
                                                          'order':'created_at.desc','limit':'100'})

    @app.patch('/api/admin/feedback/{feedback_id}')
    async def moderate(feedback_id: uuid.UUID, payload: Moderate, x_admin_key: str=Header(default='')):
        ns.require_admin_key(x_admin_key)
        rows = await db('PATCH','burando_feedback',params={'id':'eq.'+str(feedback_id)},json={'state':payload.state})
        if not rows:
            raise HTTPException(404)
        return {'ok': True}

