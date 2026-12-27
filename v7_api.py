"""V7 additions, reusing the existing FastAPI application and catalog."""

import hashlib, json, time, uuid, re
from collections import defaultdict, deque
from datetime import datetime, timezone
from urllib.parse import urlparse
import httpx
from fastapi import HTTPException, Header, Request, UploadFile, File
from pydantic import BaseModel, Field, ConfigDict, model_validator
from boutique import discounted, install as install_boutique
from split_payments import make_quote, read_quote, payment_summary
from v7_security import amount, uzs_amount, token_hash, clean_receipt, MAX_RECEIPT_BYTES


class Checkout(BaseModel):
    customer_name: str = Field(min_length=2, max_length=100)
    phone: str = Field(min_length=5, max_length=50)
    backup_phone: str = Field(default="", max_length=50)
    address: str = Field(min_length=3, max_length=300)
    comment: str = Field(default="", max_length=500)
    items: list[dict] = Field(min_length=1, max_length=100)
    total: float
    promo_code: str = Field(default="", pattern=r"^(?:[A-Z0-9_-]{4,32})?$")
    payment_plan: str = Field(default="split_50", pattern="^(full|split_50)$")
    quote_token: str = Field(default="", max_length=4000)
    total_uzs: float | None = Field(default=None, ge=0)
    language: str = Field(default="uz", pattern="^(uz|ru)$")
    init_data: str = Field(default="", max_length=10000)
    telegram_link_token: str = Field(default="", pattern=r"^([a-f0-9]{64})?$")
    lookup_token: str = Field(min_length=43, max_length=128)
    idempotency_key: uuid.UUID


class Decision(BaseModel):
    action: str
    version: int = Field(ge=0)
    reason: str = Field(default="", max_length=500)
    funds_confirmed: bool = False
    phase: str = Field(default="", pattern="^(deposit|balance)?$")


class Settings(BaseModel):
    model_config = ConfigDict(extra="forbid")
    instagram_url: str = ""
    telegram_url: str = ""
    payment_details_uz: str = Field(default="", max_length=2000)
    payment_details_ru: str = Field(default="", max_length=2000)

    @model_validator(mode="after")
    def links(self):
        for name, domain in [
            ("instagram_url", "instagram.com"),
            ("telegram_url", "t.me"),
        ]:
            value = getattr(self, name)
            if value:
                parsed = urlparse(value)
                if (
                    parsed.scheme != "https"
                    or parsed.hostname not in {domain, "www." + domain}
                    or parsed.username
                    or parsed.password
                ):
                    raise ValueError("Invalid official contact URL")
        return self


class Banner(BaseModel):
    title_uz: str = Field(default="", max_length=160)
    title_ru: str = Field(default="", max_length=160)
    image: str = Field(max_length=2000)
    link: str = Field(default="", max_length=500)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    active: bool = True
    position: int = 0

    @model_validator(mode="after")
    def valid(self):
        if urlparse(self.image).scheme != "https":
            raise ValueError("HTTPS image required")
        if self.link and not self.link.startswith(("/?product=", "/?category=")):
            raise ValueError("Use internal product/category link")
        if any(d and not d.tzinfo for d in (self.starts_at, self.ends_at)):
            raise ValueError("Timezone required")
        if self.starts_at and self.ends_at and self.ends_at <= self.starts_at:
            raise ValueError("Invalid dates")
        return self


def install(app, ns):
    limits = defaultdict(deque)

    def throttle(request):
        # Single-process bound. Configure shared edge rate limits for multi-worker deployment.
        key = request.client.host if request.client else "unknown"
        now = time.monotonic()
        if len(limits) > 10000:
            for ip in list(limits):
                if not limits[ip] or limits[ip][-1] < now - 60:
                    del limits[ip]
        q = limits[key]
        while q and q[0] < now - 60:
            q.popleft()
        if len(q) >= 20:
            raise HTTPException(429, "Too many requests; retry in one minute")
        q.append(now)

    async def db(method, path, **kwargs):
        ns.require_db()
        try:
            async with httpx.AsyncClient(timeout=25) as client:
                r = await client.request(
                    method,
                    ns.SUPABASE_URL + "/rest/v1/" + path,
                    headers=ns.sb_headers(True, "return=representation"),
                    **kwargs,
                )
        except httpx.HTTPError:
            raise HTTPException(503, "Database temporarily unavailable") from None
        if not r.is_success:
            if "rpc/" in path and r.status_code == 400:
                raise HTTPException(409, "Operation conflict; refresh and retry")
            raise HTTPException(503, "Database unavailable or V7 migration not applied")
        return r.json() if r.content else None

    from telegram_link import install as install_telegram_link
    linked_user = install_telegram_link(app, ns, db)

    async def authorized(code, token):
        hashed = token_hash(token)
        rows = await db(
            "GET",
            "orders",
            params={
                "order_code": "eq." + code,
                "lookup_token_hash": "eq." + hashed,
                "select": "*",
            },
        )
        if not rows:
            raise HTTPException(404, "Order not found")
        return rows[0]

    install_boutique(app, ns, db)
    from shop_insights import install as install_shop_insights
    install_shop_insights(app, ns, db, authorized, throttle)

    async def public_order(o):
        keys = [
            "order_code",
            "total",
            "total_uzs",
            "currency",
            "payment_status",
            "order_status",
            "payment_version",
            "created_at",
        ]
        result = {k: o.get(k) for k in keys}
        result.update(payment_summary(o))
        result["has_receipt"] = bool(o.get("receipt_path"))
        result["items"] = await db(
            "GET",
            "order_items",
            params={
                "order_id": "eq." + str(o["id"]),
                "select": "product_code,title,image,size,color,qty,unit_price,line_total,unit_price_uzs,line_total_uzs",
            },
        )
        if o.get("payment_status") == "rejected":
            audit = await db(
                "GET",
                "payment_audit",
                params={
                    "order_id": "eq." + str(o["id"]),
                    "action": "eq.reject",
                    "select": "reason",
                    "order": "id.desc",
                    "limit": "1",
                },
            )
            result["rejection_reason"] = audit[0]["reason"] if audit else ""
        return result

    class Claim(BaseModel):
        init_data: str = Field(max_length=10000)
        lookup_token: str = Field(min_length=43, max_length=128)

    @app.post("/api/orders/{code}/access")
    async def claim_access(code: str, payload: Claim, request: Request):
        throttle(request)
        user = ns.validate(payload.init_data)
        rows = await db(
            "PATCH",
            "orders",
            params={
                "order_code": "eq." + code,
                "telegram_user_id": "eq." + str(user["id"]),
            },
            json={
                "lookup_token_hash": token_hash(payload.lookup_token),
                "telegram_verified": True,
                "telegram_username": user.get("username", ""),
            },
        )
        if not rows:
            raise HTTPException(404, "Order not found")
        return {"ok": True}

    async def cart_snapshot(raw_items):
        try:
            requested = [ns.Item(**raw) for raw in raw_items]
        except Exception:
            raise HTTPException(400, "Invalid cart item") from None
        codes = sorted({item.id for item in requested})
        if all(re.fullmatch(r"BD-[0-9]{1,12}", code) for code in codes):
            # Only these server-priced items are needed for the quote.
            rows = await db("GET", "products", params={"select": "*", "active": "eq.true",
                            "code": "in.(" + ",".join(codes) + ")"})
            catalog = {p["id"]: p for p in map(ns.normalize_product, rows)}
        else:
            # Older stores can use a non-BD code or a numeric fallback id.
            catalog = {p["id"]: p for p in await ns.load_products()}
        items = []
        total = amount(0)
        for item in requested:
            p = catalog.get(item.id)
            if not p:
                raise HTTPException(400, "Product unavailable")
            if (p["sizes"] and item.size not in p["sizes"]) or (
                p["colors_uz"] and item.color not in p["colors_uz"]
            ):
                raise HTTPException(400, "Invalid product variant")
            matrix=(p.get("supplier") or {}).get("matrix")
            if matrix and item.size not in matrix.get(item.color, []):
                raise HTTPException(409, "Size unavailable in this color")
            if p.get("supplier") and ns.supplier_expired(p) and p.get('sale_end') is None:
                raise HTTPException(409, "Offer expired; refresh catalog")
            price = amount(p["price"])
            if amount(item.price) != price:
                raise HTTPException(409, "Price changed; refresh catalog")
            line = price * item.qty
            total += line
            local_price = None
            items.append(
                dict(
                    product_code=p["id"],
                    title=p["title_uz"],
                    image=p.get("color_images", {}).get(item.color) or p["image"],
                    size=item.size,
                    color=item.color,
                    qty=item.qty,
                    unit_price=float(price),
                    line_total=float(line),
                    unit_price_uzs=float(local_price) if local_price is not None else None,
                    line_total_uzs=float(local_price * item.qty) if local_price is not None else None,
                )
            )
        return items, total

    class QuoteCart(BaseModel):
        payment_plan: str = Field(default="split_50", pattern="^(full|split_50)$")
        promo_code: str = Field(default="", pattern=r"^(?:[A-Z0-9_-]{4,32})?$")
        items: list[dict] = Field(min_length=1, max_length=100)
        total: float

    @app.post("/api/checkout/quote")
    async def quote(payload: QuoteCart, request: Request):
        throttle(request)
        items, total = await cart_snapshot(payload.items)
        if amount(payload.total) != total:
            raise HTTPException(409, "Total changed; refresh cart")
        net = await discounted(db, items, total, payload.promo_code)
        if not payload.promo_code:
            return await make_quote(ns.ADMIN_KEY, items, total, rate_reader=db, payment_plan=payload.payment_plan)
        return await make_quote(ns.ADMIN_KEY, items, net, rate_reader=db, payment_plan=payload.payment_plan, promo=payload.promo_code, subtotal=total)

    @app.post("/api/order")
    async def checkout(order: Checkout, request: Request):
        throttle(request)
        hashed = token_hash(order.lookup_token)
        user = ns.validate(order.init_data) if order.init_data else {}
        if order.telegram_link_token and not user:
            user = await linked_user(order.telegram_link_token)
        if (
            not order.customer_name.strip()
            or not order.address.strip()
            or not any(c.isdigit() for c in order.phone)
        ):
            raise HTTPException(400, "Customer details required")
        payload = order.model_dump(mode="json")
        payload.pop("lookup_token")
        payload.pop("init_data")
        payload.pop("telegram_link_token")
        payload.pop("quote_token")
        if order.payment_plan == 'split_50':
            payload.pop("payment_plan")  # preserve pre-upgrade retry fingerprints
        if not order.promo_code:
            payload.pop("promo_code")
        fingerprint = hashlib.sha256(
            json.dumps(
                {"checkout": payload, "telegram_id": user.get("id")}, sort_keys=True
            ).encode()
        ).hexdigest()
        # Resolve committed retries before quote expiry/rate changes can create a second order.
        existing = await db('GET', 'orders', params={'idempotency_key':'eq.'+str(order.idempotency_key), 'select':'*'})
        if existing:
            previous = existing[0]
            if previous.get('request_hash') != fingerprint or previous.get('lookup_token_hash') != hashed:
                raise HTTPException(409, 'Idempotency conflict')
            return {'ok':True, **await public_order(previous)}
        items, total = await cart_snapshot(order.items)
        if amount(order.total) != total:
            raise HTTPException(409, "Total changed; refresh cart")
        gross = total
        total = await discounted(db, items, total, order.promo_code)
        fx = read_quote(ns.ADMIN_KEY, order.quote_token, items, total)
        if fx.get("payment_plan","split_50") != order.payment_plan or fx.get("promo_code","") != order.promo_code or amount(fx.get("subtotal_usd",gross)) != gross:
            raise HTTPException(409, "Hisobni yangilang / Обновите расчёт")
        saved = await db(
            "POST",
            "rpc/burando_create_order",
            json={
                "p_order": dict(
                    order_code=ns.order_code(),
                    telegram_user_id=str(user.get("id") or ""),
                    telegram_username=user.get("username", ""),
                    telegram_verified=bool(user),
                    customer_language=order.language,
                    customer_name=order.customer_name.strip(),
                    phone=order.phone.strip(),
                    backup_phone=order.backup_phone.strip(),
                    address=order.address.strip(),
                    comment=order.comment.strip(),
                    total=float(total),
                    total_uzs=float(fx['total_uzs']),
                    payment_plan=order.payment_plan,
                    exchange_rate=fx['exchange_rate'], exchange_date=fx['exchange_date'], exchange_source=fx['exchange_source'],
                    deposit_uzs=fx['deposit_uzs'], balance_uzs=fx['balance_uzs'],
                    lookup_token_hash=hashed,
                    idempotency_key=str(order.idempotency_key),
                    request_hash=fingerprint,
                ),
                "p_items": items,
            },
        )
        # Migration 008 queues notices transactionally; transport stays off until explicitly enabled.
        return {"ok": True, **saved}

    class TelegramSession(BaseModel):
        init_data: str = Field(max_length=10000)

    @app.post("/api/telegram/orders")
    async def telegram_orders(payload: TelegramSession, request: Request):
        throttle(request)
        user = ns.validate(payload.init_data)
        rows = await db(
            "GET",
            "orders",
            params={
                "telegram_user_id": "eq." + str(user["id"]),
                "order": "created_at.desc",
                "select": "*",
                "limit": "100",
            },
        )
        return [await public_order(o) for o in rows]

    @app.get("/api/orders/{code}")
    async def lookup(
        code: str, request: Request, x_order_token: str = Header(default="")
    ):
        throttle(request)
        return await public_order(await authorized(code, x_order_token))

    @app.post("/api/orders/{code}/receipt")
    async def receipt(
        code: str,
        request: Request,
        file: UploadFile = File(...),
        phase: str = "",
        x_order_token: str = Header(default=""),
    ):
        throttle(request)
        o = await authorized(code, x_order_token)
        if o["payment_status"] not in {
            "pending",
            "awaiting_payment",
            "receipt_submitted",
            "rejected",
        }:
            raise HTTPException(409, "Receipt is locked for verification")
        if o.get('order_status') in ('cancelled','delivered'):
            raise HTTPException(409, 'Order is closed')
        if o.get('payment_plan') == 'split_50' and phase != o.get('payment_phase'):
            raise HTTPException(409, 'Payment phase changed; refresh order')
        data = clean_receipt(await file.read(MAX_RECEIPT_BYTES + 1), file.content_type)
        path = str(o["id"]) + "/" + uuid.uuid4().hex + ".jpg"
        async with httpx.AsyncClient(timeout=40) as client:
            r = await client.post(
                ns.SUPABASE_URL + "/storage/v1/object/payment-receipts/" + path,
                headers={**ns.sb_headers(True), "Content-Type": "image/jpeg"},
                content=data,
            )
        if not r.is_success:
            raise HTTPException(503, "Receipt storage unavailable")
        try:
            result = await db(
                "POST",
                "rpc/burando_payment_action",
                json=dict(
                    p_code=code,
                    p_version=o["payment_version"],
                    p_action="submit",
                    p_actor="customer",
                    p_path=path,
                    p_token_hash=token_hash(x_order_token),
                ),
            )
        except Exception:
            # A network timeout may occur AFTER transaction commit. Keep the private object:
            # deleting it here could destroy a successfully attached receipt.
            raise
        # Previous receipts retained privately for recovery; lifecycle cleanup needs scheduled retention policy.
        return {"ok": True, "payment_status": result["payment_status"]}

    @app.patch("/api/admin/orders/{code}")
    async def delivery(code: str, payload: dict, x_admin_key: str = Header(default="")):
        ns.require_admin_key(x_admin_key)
        if payload.get("payment_status") is not None:
            raise HTTPException(409, "Use audited payment verification")
        status = payload.get("order_status")
        if status not in {
            "received",
            "preparing_japan",
            "shipped_japan",
            "in_transit",
            "arrived_uz",
            "out_for_delivery",
            "delivered",
            "cancelled",
        }:
            raise HTTPException(400, "Invalid delivery status")
        return await db(
            "POST",
            "rpc/burando_delivery_action",
            json={"p_code": code, "p_status": status},
        )

    @app.patch("/api/admin/orders/{code}/status")
    async def legacy_delivery(
        code: str, payload: dict, x_admin_key: str = Header(default="")
    ):
        return await delivery(
            code, {"order_status": payload.get("status")}, x_admin_key
        )

    @app.get("/api/orders/{code}/receipt")
    async def customer_receipt(
        code: str, request: Request, x_order_token: str = Header(default=""), phase: str = ""
    ):
        throttle(request)
        order = await authorized(code, x_order_token)
        if phase in ('deposit','balance') and order.get('payment_plan') == 'split_50':
            order['receipt_path'] = order.get(phase+'_receipt_path') or (order.get('receipt_path') if phase == order.get('payment_phase') else None)
        if not order.get("receipt_path"):
            raise HTTPException(404, "Receipt not found")
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(
                ns.SUPABASE_URL
                + "/storage/v1/object/authenticated/payment-receipts/"
                + order["receipt_path"],
                headers=ns.sb_headers(True),
            )
        if not response.is_success:
            raise HTTPException(503, "Receipt unavailable")
        from fastapi.responses import Response

        return Response(
            response.content,
            media_type="image/jpeg",
            headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
        )

    @app.get("/api/admin/orders/{code}/receipt")
    async def admin_receipt(code: str, x_admin_key: str = Header(default=""), phase: str = ""):
        ns.require_admin_key(x_admin_key)
        rows = await db(
            "GET",
            "orders",
            params={"order_code": "eq." + code, "select": "id,receipt_path,payment_plan,payment_phase,deposit_receipt_path,balance_receipt_path"},
        )
        if rows and phase in ('deposit','balance') and rows[0].get('payment_plan') == 'split_50':
            rows[0]['receipt_path'] = rows[0].get(phase+'_receipt_path') or (rows[0].get('receipt_path') if phase == rows[0].get('payment_phase') else None)
        if not rows or not rows[0].get("receipt_path"):
            raise HTTPException(404, "Receipt not found")
        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.get(
                ns.SUPABASE_URL
                + "/storage/v1/object/authenticated/payment-receipts/"
                + rows[0]["receipt_path"],
                headers=ns.sb_headers(True),
            )
        if not r.is_success:
            raise HTTPException(503, "Receipt unavailable")
        from fastapi.responses import Response

        return Response(
            r.content,
            media_type="image/jpeg",
            headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
        )

    @app.post("/api/admin/orders/{code}/payment")
    async def decision(
        code: str, payload: Decision, x_admin_key: str = Header(default="")
    ):
        ns.require_admin_key(x_admin_key)
        if payload.action not in {"review", "paid", "reject"}:
            raise HTTPException(400, "Invalid decision")
        if payload.action == "paid" and not payload.funds_confirmed:
            raise HTTPException(400, "Confirm actual funds received")
        rows = await db('GET','orders',params={'order_code':'eq.'+code,'select':'payment_plan,payment_phase'})
        if not rows:
            raise HTTPException(404, 'Order not found')
        if rows[0].get('payment_plan') == 'split_50' and payload.phase != rows[0].get('payment_phase'):
            raise HTTPException(409, 'Payment phase changed; refresh order')
        result = await db(
            "POST",
            "rpc/burando_payment_action",
            json=dict(
                p_code=code,
                p_version=payload.version,
                p_action=payload.action,
                p_actor="admin:"
                + hashlib.sha256(x_admin_key.encode()).hexdigest()[:12],
                p_reason=payload.reason,
            ),
        )
        return {"ok": True, "payment_status": result["payment_status"]}

    @app.get("/api/admin/orders/{code}/audit")
    async def audit(code: str, x_admin_key: str = Header(default="")):
        ns.require_admin_key(x_admin_key)
        rows = await db(
            "GET", "orders", params={"order_code": "eq." + code, "select": "id"}
        )
        if not rows:
            raise HTTPException(404, "Order not found")
        return await db(
            "GET",
            "payment_audit",
            params={"order_id": "eq." + str(rows[0]["id"]), "order": "id.asc"},
        )

    @app.get("/api/settings")
    async def settings():
        rows = await db(
            "GET", "store_settings", params={"id": "eq.1", "select": "data"}
        )
        return Settings(**(rows[0]["data"] if rows else {})).model_dump()

    @app.put("/api/admin/settings")
    async def save_settings(payload: Settings, x_admin_key: str = Header(default="")):
        ns.require_admin_key(x_admin_key)
        await db(
            "PATCH",
            "store_settings",
            params={"id": "eq.1"},
            json={"data": payload.model_dump()},
        )
        return {"ok": True}

    @app.get("/api/banners")
    async def banners():
        rows = await db(
            "GET", "banners", params={"active": "eq.true", "order": "position.asc"}
        )
        now = datetime.now(timezone.utc)
        return [
            r
            for r in rows
            if (
                not r.get("starts_at")
                or datetime.fromisoformat(r["starts_at"].replace("Z", "+00:00")) <= now
            )
            and (
                not r.get("ends_at")
                or now < datetime.fromisoformat(r["ends_at"].replace("Z", "+00:00"))
            )
        ]

    @app.get("/api/admin/banners")
    async def admin_banners(x_admin_key: str = Header(default="")):
        ns.require_admin_key(x_admin_key)
        return await db("GET", "banners", params={"order": "position.asc"})

    @app.post("/api/admin/banners")
    async def save_banner(payload: Banner, x_admin_key: str = Header(default="")):
        ns.require_admin_key(x_admin_key)
        return await db("POST", "banners", json=payload.model_dump(mode="json"))

    @app.put("/api/admin/banners/{banner_id}")
    async def update_banner(
        banner_id: uuid.UUID, payload: Banner, x_admin_key: str = Header(default="")
    ):
        ns.require_admin_key(x_admin_key)
        rows = await db(
            "PATCH",
            "banners",
            params={"id": "eq." + str(banner_id)},
            json=payload.model_dump(mode="json"),
        )
        if not rows:
            raise HTTPException(404, "Banner not found")
        return rows

    @app.delete("/api/admin/banners/{banner_id}")
    async def delete_banner(
        banner_id: uuid.UUID, x_admin_key: str = Header(default="")
    ):
        ns.require_admin_key(x_admin_key)
        await db("DELETE", "banners", params={"id": "eq." + str(banner_id)})
        return {"ok": True}
