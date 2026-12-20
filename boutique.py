"""Public merchandising projection, admin-only publishing, and server-verified promo prices."""
import asyncio
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Literal
from uuid import uuid4
import httpx
from fastapi import File, Header, HTTPException, UploadFile
from pydantic import BaseModel, ConfigDict, Field, AwareDatetime, model_validator
from v7_security import amount

SKU = r"^BD-[0-9]{1,12}$"
CODE = r"^[A-Z0-9_-]{4,32}$"
BAD_PROMO = "Promokod bu savatga mos emas yoki muddati tugagan / Промокод недоступен для этой корзины"
PUBLIC_PATH = "/storage/v1/object/public/product-images/admin/"


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Offer(Strict):
    code: str = Field(pattern=CODE)
    sku: str = Field(pattern=SKU)
    unit_usd: Decimal = Field(gt=0, max_digits=8, decimal_places=2)
    starts: AwareDatetime
    ends: AwareDatetime
    active: bool = False

    @model_validator(mode="after")
    def dates(self):
        if self.ends <= self.starts:
            raise ValueError("Invalid period")
        return self


class Story(Strict):
    sku: str = Field(pattern=SKU)
    kind: Literal["product", "store", "packing"]
    # Only a file from the admin uploader, never an arbitrary iframe or URL.
    file: str = Field(pattern=r"^(?:[0-9]{4}/[0-9]{2}/[0-9]{2}/[a-f0-9]{32}\.jpg|film/[a-f0-9]{32}\.mp4)$")


class Settings(Strict):
    weekly: str = Field(default="", pattern=r"^(?:BD-[0-9]{1,12})?$")
    policy_uz: str = Field(default="", max_length=600)
    policy_ru: str = Field(default="", max_length=600)
    media: list[Story] = Field(default_factory=list, max_length=300)
    promos: list[Offer] = Field(default_factory=list, max_length=100)

    @model_validator(mode="after")
    def validate_lists(self):
        if len({x.code for x in self.promos}) != len(self.promos):
            raise ValueError("Duplicate code")
        if bool(self.policy_uz) != bool(self.policy_ru):
            raise ValueError("Both languages required")
        return self


class Edit(Strict):
    revision: int = Field(ge=0)
    settings: Settings


def public_fields(config, base):
    return dict(weekly=config.weekly, policy_uz=config.policy_uz, policy_ru=config.policy_ru,
                media=[dict(sku=x.sku, kind=x.kind, url=base+PUBLIC_PATH+x.file) for x in config.media])


async def discounted(db, items, total, code):
    """An offer replaces the current unit price only if lower. Never subtract twice."""
    if not code:
        return total
    rows = await db("GET", "burando_boutique", params={"select":"settings", "id":"eq.1"})
    cfg = Settings.model_validate(rows[0]["settings"])
    now = datetime.now(timezone.utc)
    offer = next((p for p in cfg.promos if p.code == code and p.active and p.starts <= now < p.ends), None)
    lines = [i for i in items if offer and i["product_code"] == offer.sku]
    if not lines or any(amount(i["unit_price"]) <= offer.unit_usd for i in lines):
        raise HTTPException(409, BAD_PROMO)
    for i in lines:
        line = amount(offer.unit_usd * i["qty"])
        total -= amount(i["line_total"]) - line
        i.update(unit_price=float(offer.unit_usd), line_total=float(line))
    return total


def install(app, ns, db):
    async def read():
        rows = await db("GET","burando_boutique",params={"id":"eq.1","select":"revision,settings"})
        return Edit.model_validate(rows[0])

    @app.get("/api/boutique")
    async def public():
        edit, proof = await asyncio.gather(read(), db("POST", "rpc/burando_store_proof", json={}))
        return {**public_fields(edit.settings, ns.SUPABASE_URL.rstrip("/")),
                "delivered":proof["delivered"], "products":proof["products"], "drops":proof["drops"]}

    @app.get("/api/admin/boutique/rate")
    async def rate(x_admin_key: str=Header(default="")):
        ns.require_admin_key(x_admin_key)
        try:
            async with httpx.AsyncClient(timeout=12) as client:
                res=await client.get("https://cbu.uz/uz/arkhiv-kursov-valyut/json/")
                res.raise_for_status()
            rows=[x for x in res.json() if x["Ccy"] in {"USD","JPY"}]
            rates={x["Ccy"]:Decimal(x["Rate"])/Decimal(x["Nominal"]) for x in rows}
            day=datetime.strptime(rows[0]["Date"],"%d.%m.%Y").date()
            today=(datetime.now(timezone.utc)+timedelta(hours=5)).date()
            value=rates["USD"]/rates["JPY"]
            if (len({x["Date"] for x in rows}) != 1 or not 0 <= (today-day).days <= 7
                    or not 50 <= value <= 350):
                raise ValueError()
            return {"date":day.isoformat(), "jpy_per_usd":str(round(value,4))}
        except (ValueError, KeyError, IndexError, ArithmeticError, httpx.HTTPError, TypeError):
            raise HTTPException(503,"Kursni tekshiring") from None

    @app.get("/api/admin/boutique")
    async def editor(x_admin_key: str=Header(default="")):
        ns.require_admin_key(x_admin_key)
        return await read()

    @app.put("/api/admin/boutique")
    async def update(change: Edit, x_admin_key: str=Header(default="")):
        ns.require_admin_key(x_admin_key)
        cfg = change.settings
        if cfg.promos:
            old = (await read()).settings.promos
            catalog = await db("GET", "products", params={"select":"code,price,active","active":"eq.true",
                               "code":"in.("+",".join(sorted({offer.sku for offer in cfg.promos}))+")"})
            prices = {p["code"]:amount(p["price"]) for p in catalog}
            for o in cfg.promos:
                if o.active and o not in old and o.unit_usd >= prices.get(o.sku,0):
                    raise HTTPException(422, "Mahsulot va yangi narxni tekshiring")
        rows = await db("PATCH","burando_boutique",
                        params={"id":"eq.1","revision":"eq."+str(change.revision)},
                        json={"revision":change.revision+1, "settings":cfg.model_dump(mode="json")})
        if not rows:
            raise HTTPException(409,"Ma’lumot yangilangan. Qayta yuklang.")
        return Edit.model_validate({k:rows[0][k] for k in ("settings","revision")})

    @app.post("/api/admin/boutique/film")
    async def upload(file: UploadFile=File(...), x_admin_key: str=Header(default="")):
        ns.require_admin_key(x_admin_key)
        data = await file.read(5*1024**2 + 1)
        if len(data) > 5*1024**2:
            raise HTTPException(413, "MP4 · 5 MB")
        if (file.content_type != "video/mp4" or len(data) < 32 or data[4:8] != b"ftyp"
                or b"moov" not in data or b"mdat" not in data):
            raise HTTPException(400, "MP4 faylini tekshiring")
        path = "film/" + uuid4().hex + ".mp4"
        url = ns.SUPABASE_URL.rstrip("/") + "/storage/v1/object/product-images/admin/" + path
        async with httpx.AsyncClient(timeout=40) as client:
            try:
                res = await client.post(url, headers={**ns.sb_headers(True),"Content-Type":"video/mp4",
                                                      "x-upsert":"false"},content=data)
                res.raise_for_status()
            except httpx.HTTPError:
                raise HTTPException(502, "Video yuklanmadi") from None
        return {"file":path}
