# BURANDO LIVE storefront

Use [burando-japan.pages.dev](https://burando-japan.pages.dev/) for the production
catalog and the Telegram Main Mini App. The old static entrance forwards new
visits to this exact URL. Legacy guest order links, stored orders and unfinished
checkouts stay on their original origin. Keep that service and the API running.

Cloudflare Pages serves the customer UI and reads only public active products
from the production Supabase project. Product changes do not need a new build.
The browser talks directly to the FastAPI service for the server quote, order,
Telegram verification, receipts, image search, settings and banners. These calls
may take longer while the backend starts. The backend verifies prices again.

## Releasing UI changes

The Pages project uses Direct Upload. Set the environment variable
`BURANDO_PUBLIC_KEY` from the live project's publishable key. The Python packager
accepts only a publishable key. Keep generated archives and credentials out of Git.
Use Python 3.10+ and Node 20+ from the repository root.

```sh
python3 cloudflare-live/package.py cloudflare-live/burando-japan.zip
```

Upload the archive to the **burando-japan** project. Check the production hostname,
`/api/health`, product count, language switching, cart and a quote without
submitting an order. The Cloudflare TEST project is separate.

The backend deploys from main. The startup task checks the public Pages site,
its environment and the Telegram bot identity, then verifies the menu using
getChatMenuButton. No customer messages are sent by this task. Profile launches
are a separate setting in BotFather for @burando_news_bot. The old static entrance
build is deployed manually using `node scripts/build-production-entry.cjs`.

## Recovery

For a UI issue, restore a working deployment of the same Cloudflare Pages project.
To undo the initial migration, restore the prior Render static site and backend
releases. The earlier backend resets the default menu on startup. If the profile
URL was manually changed in BotFather, restore it there too. The migration
does not require a database rollback.

## Legacy guest entrance

The gate waits for a production health response and fetches the current trusted
storefront HTML from `/shop` without sending launch query/fragment credentials.
It mounts the existing customer UI on the CDN origin, loading only the backend's
static assets and Telegram's SDK. The Telegram launch fragment remains intact.
Customer API requests use the original server validation and order-token headers;
cross-origin browser cookies are omitted. Only the exact production entrance can
read the customer API and `/shop`; admin APIs and staging remain excluded.

After inactivity, read-only health probes precede API operations. Mutating requests
are never automatically replayed. Backend cold starts still take time, but their
HTML is not used as a customer document. Failed assets have a branded retry action.

The production bot is checked with getMe before menu edits. Startup repairs the
default menu and at most 50 recent verified-order accounts. A validated WebApp
request repairs only that account's menu. This sends no messages and changes no
webhook. Legacy backend launches move to the CDN only after the new CDN asset is
confirmed available, avoiding a loop during rollout. Guest order credentials on
the legacy backend origin remain in place; Telegram users retain verified access.
During a legacy Telegram handoff, bounded cart item/variant/quantity data is copied
through a temporary fragment, sanitized, and removed before SDK initialization.
No customer fields, prices, or order access tokens are included in that cart copy.
