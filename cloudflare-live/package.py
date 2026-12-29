"""Rebuild the production Pages Direct Upload archive using the customer UI only."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent
STATIC = ROOT.parent / "static"
ASSETS = (
    "winter.css", "winter.js",
    "specs.json", "visual-match.js", "image-search.css", "showcase.css", "showcase.js", "brand-nav.css", "brands/adidas.svg", "brands/on.svg", "brands/nike.svg",
    "brands/tiger.svg", "brands/uniqlo.svg", "brands/asics.svg", "brands/nb.svg", "brands/ugg.svg", "brands/salomon.svg", "brands/gu.svg",
    "boutique.css", "boutique.js", "stylist.js", "japan.js",
    "shop.css", "model-names.js", "shop.js", "app.js", "v7.js", "marketplace.js", "storefront-ui.js", "catalog-tools.js",
    "split-payments.js", "image-search.js", "telegram-link.js", "entry-link.js",
    "style.css", "v7.css", "payment.css", "marketplace.css", "telegram-link.css",
)
HEADERS = """/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(self), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'self'; script-src 'self' https://telegram.org; style-src 'self' 'unsafe-inline'; media-src 'self' https://rnzubppxzbpbubacpfno.supabase.co; img-src 'self' https: data: blob:; connect-src 'self' https://burando-mini-app.onrender.com; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self' https://web.telegram.org https://*.telegram.org https://*.telegram.me
  Cache-Control: no-cache, must-revalidate
"""


def make_assets():
    html = (STATIC / "index.html").read_text(encoding="utf-8")
    if "<script " not in html or 'id="checkoutForm"' not in html or 'id="splitQuote"' not in html:
        raise ValueError("Review the production template before deploying")
    html = html.replace('<script src=', '<script defer src=')
    html = html.replace('<script defer src="https://telegram.org', '<script defer src="/live-store.js?v=7"></script>\n  <script defer src="https://telegram.org')
    html = html.replace("</head>", '<link rel="stylesheet" href="/shop.css">\n</head>')
    if html.count('src="/live-store.js') != 1:
        raise ValueError("Missing storefront bootstrap")
    assets = {"index.html": html, "_headers": HEADERS,
              "_routes.json": json.dumps({"version":1,"include":["/api/*"],"exclude":[]}),
              "live-store.js": (ROOT / "live-store.js").read_text(encoding="utf-8"),
              "shop.css": (ROOT / "shop.css").read_text(encoding="utf-8")}
    for name in ASSETS:
        assets["static/" + name] = (STATIC / name).read_text(encoding="utf-8")
    assets["static/burando-share-v1.png"] = (STATIC / "burando-share-v1.png").read_bytes()
    assets["static/winter-gift.webp"] = (STATIC / "winter-gift.webp").read_bytes()
    for link in re.findall(r'(?:href|src)="/([^"?]+)', html):
        if link not in assets:
            raise ValueError("Missing file: " + link)
    for path, contents in assets.items():
        if isinstance(contents, bytes):
            continue
        if any(s in contents for s in ("sb_secret_", "sb_publishable_", "kfvzzxnkrdzwnnfsvxta",
                                       "burando-mini-test", "renderless-test", "SUPABASE_SERVICE_ROLE_KEY")):
            raise ValueError("Unwanted data in " + path)
        if path.endswith(".js"):
            subprocess.run(["node", "--check"], input=contents, text=True, check=True)
    return assets


def worker_source(key):
    if not re.fullmatch(r"sb_publishable_[A-Za-z0-9_-]+", key):
        raise ValueError("A production Supabase publishable key is required")
    catalog = (ROOT / "catalog.mjs").read_text(encoding="utf-8")
    worker = re.sub(r"^export ", "", catalog, flags=re.MULTILINE)
    worker += """
export default {
  async fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    return catalog(request, env.BURANDO_PUBLIC_KEY ?? %s);
  }
};
""" % json.dumps(key)
    subprocess.run(["node", "--check", "--input-type=module"], input=worker, text=True,
                   check=True, stderr=subprocess.DEVNULL)
    return worker


def build(dest):
    if dest.suffix != ".zip":
        raise ValueError("A ZIP archive path is required")
    assets = make_assets()
    worker = worker_source(os.environ.get("BURANDO_PUBLIC_KEY", ""))
    subprocess.run(["node", "--test", *sorted((ROOT / "tests").glob("*.test.mjs"))],
                   cwd=ROOT, check=True)
    with ZipFile(dest, "w", compression=ZIP_DEFLATED) as archive:
        for name, value in assets.items():
            archive.writestr(name, value)
        archive.writestr("_worker.js", worker)


if __name__ == "__main__":
    build(Path(sys.argv[1]).resolve())
