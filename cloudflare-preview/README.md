# BURANDO Render-free TEST — Phase 1

Uses the existing develop storefront, not a redesign. Cloudflare Pages serves
the HTML, JavaScript and CSS directly. A Pages Function reads the existing
BURANDO V7 STAGING product catalog from Supabase. No call to Render is needed
for the app to open or read the catalog. The build does not publish the admin UI.

**Read-only preview:** catalog, text search, categories, filters, variants,
favorites and local basket. Checkout/order history, image search, payments,
Telegram linking, notifications, admin and writes stay disabled. The settings
and banners APIs return deliberately empty TEST data. No real customer data
is copied. Product rows use the existing active-product RLS policy; no change
to either database, existing Render service, Telegram bot, main or develop.

## Deployed TEST site

[Open BURANDO TEST](https://burando-mini-test.pages.dev/) on Cloudflare Pages.
The project `burando-mini-test` uses Direct Upload. Git commits do not publish
automatically. The primary domain of this project serves only the TEST app.
The existing Telegram menu and production service stay separate.

To rebuild the upload locally, set `STAGING_SUPABASE_PUBLISHABLE_KEY` in the
process environment using the public key from **BURANDO V7 STAGING**.
Use Node 20+ and Python 3.10+ from the repository root.

```sh
python3 cloudflare-preview/direct_upload.py cloudflare-preview/burando-mini-test.zip
```

The script builds the customer assets, runs the tests, and creates a ZIP with
the read-only handler in `_worker.js`. It packages the publishable key in the
server module only. A Pages runtime variable of the same name takes precedence.
Keep generated archives out of Git. Never supply a service-role or LIVE key.
For updates, select the **burando-mini-test** project in Pages, choose
**Create deployment**, upload this ZIP, and verify the TEST URL after deployment.

## Optional Git-based deployment in a separate Pages project

- Branch: `test/renderless-cloudflare`
- Root directory: `cloudflare-preview`
- Framework: None
- Build command: `node build.cjs`
- Build output directory: `dist`
- Add runtime variable `STAGING_SUPABASE_PUBLISHABLE_KEY` from **BURANDO V7 STAGING**.
  Only an `sb_publishable_` key is accepted, not a service role or secret key.
- The staging project URL is fixed in the adapter. Never use LIVE credentials.
- Enable this project only after reviewing the test URL. Do not change BotFather until authorized.

## Validate
```sh
node cloudflare-preview/build.cjs
node --test cloudflare-preview/tests/*.test.mjs
```

After deployment, verify `/api/health`, `/api/products`, cart, product detail
and UZ/RU on a real Telegram WebView. Confirm POST /api/order fails without
changing the database. Browser network must have no Render calls. Only then
plan phase 2: port validated Telegram auth, server-owned pricing and order
idempotency, receipt privacy and notification processing to a serverless backend;
complete tests against STAGING before requesting LIVE approval.
