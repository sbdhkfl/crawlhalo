# CrawlHalo

**A pay-once technical SEO crawler and site-audit tool. 42 checks, up to 1,000 pages, client-ready reports — from $29 in Bitcoin, no subscription, no account.**

- **Live app:** https://sbdhkfl.github.io/crawlhalo/
- **API:** https://crawlhalo.crawlhalo.workers.dev
- **Free scan (no signup):** https://sbdhkfl.github.io/crawlhalo/app.html
- **Support:** https://github.com/sbdhkfl/crawlhalo/issues

CrawlHalo is a clean-room product built for this repository. It crawls a site's real HTML over plain HTTP, runs 42 technical-SEO checks, prioritises fixes, and exports CSV, JSON, and print-ready white-label PDF reports. Access to paid plans is unlocked by an on-chain Bitcoin payment to a single published address, verified server-side before a signed lifetime licence is issued.

![CrawlHalo landing page](docs/screenshots/landing.png)

## Table of contents

- [Why it exists](#why-it-exists)
- [What it does](#what-it-does)
- [Pricing](#pricing)
- [How Bitcoin access works](#how-bitcoin-access-works)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [Repository layout](#repository-layout)
- [Run it locally](#run-it-locally)
- [Tests](#tests)
- [Deployment](#deployment)
- [Security model](#security-model)
- [Business, operations and launch docs](#business-operations-and-launch-docs)
- [License](#license)
- [Disclaimers](#disclaimers)

## Why it exists

Technical SEO crawlers are priced like enterprise software: Ahrefs Lite lists at **$129/month**, Semrush SEO at **$139/month**, and desktop crawlers are sold as recurring annual licences. Most freelancers, indie founders and small agencies need the crawl, the checklist and a clean report — not another $1,500/year subscription.

CrawlHalo is deliberately narrow:

- **Pay once, own it.** Solo is **$29** and Agency is **$79**. No renewals, no per-seat pricing, no card on file.
- **Bitcoin-native.** One published address, exact-amount invoices, on-chain verification before access is granted. No card fees, no chargebacks, no payment processor holding the business.
- **Flat 2×–4× cheaper in year one than one month of a big SEO suite**, and infinitely cheaper in year two.
- **Guest-first.** A 5-page scan runs with no email, no account, no wallet.
- **Useful output.** Every issue comes with severity, affected URLs, evidence and a plain-English fix. Agency licences remove CrawlHalo branding from reports.

The full positioning and unit economics are in [`business/BUSINESS_MODEL.md`](business/BUSINESS_MODEL.md) and [`business/GO_TO_MARKET.md`](business/GO_TO_MARKET.md).

## What it does

### 42 checks in 4 categories

| Category | Checks | What is checked |
| --- | ---: | --- |
| Crawlability & Indexing | 15 | 5xx/4xx responses, unreachable pages, redirects and redirect chains, noindex, missing/multiple/mismatched/broken canonicals, missing `robots.txt` or a site-wide block, missing XML sitemap, HTTP (non-HTTPS) pages, broken internal links |
| On-page & Content | 21 | Missing/short/long/duplicate titles and meta descriptions, missing or multiple H1s, missing H2s, missing `lang`, viewport or charset, thin and duplicate content, images missing alt text or dimensions, too many links, long URLs, underscores in URLs |
| Performance & Security | 3 | Slow server response, large HTML documents, missing security headers (HSTS, X-Content-Type-Options, X-Frame-Options, CSP, Referrer-Policy) |
| Structured Data & Social | 3 | Missing or invalid JSON-LD, missing Open Graph tags (`og:title`, `og:image`, etc.) |

Checks are implemented in [`public/js/audit-engine.js`](public/js/audit-engine.js) as pure functions over crawl results, so the same logic runs in the browser report, the unit tests, and the exported reports.

### Product features

- **Free scan:** 5 pages per audit, all 42 checks, full issue report, CSV/JSON/print export. No signup.
- **Solo — $29 once:** 250 pages per audit, unlimited audits, lifetime v1.x updates.
- **Agency — $79 once:** 1,000 pages per audit, white-label reports (agency name, client name, branding fields), commercial client work, priority support.
- **Crawler:** breadth-first internal crawl scoped to the starting apex domain, checks `robots.txt` (including a site-wide block) and the XML sitemap, skips binary/asset extensions, handles redirect chains, timeouts and oversized pages, and blocks private/loopback hosts (SSRF guard). Page caps are enforced server-side per audit.
- **Reports:** overall score and grade, severity breakdown, category scores, priority issue groups with affected URLs and fixes, page table, site facts (robots.txt, sitemap), white-label print/PDF view, CSV for spreadsheets, JSON for archives.
- **No account system:** your licence is a signed token stored in your browser (`localStorage`) and can be recovered with your order ID plus the email you entered at checkout.
- **Legal pages:** Terms, Privacy, Refunds, 404 — plain-language templates included in the site.

> CrawlHalo is a technical crawler, not a backlink index, keyword database or rank tracker. It is not affiliated with Ahrefs, Semrush or Screaming Frog.

## Pricing

| Plan | Price | Pages per audit | Key features |
| --- | ---: | ---: | --- |
| Free | $0 | 5 | All 42 checks, full report, CSV/JSON/print export, no account |
| Solo | **$29 one-time** | 250 | Everything in Free, unlimited audits, lifetime v1.x licence for one person's own sites and clients' sites they personally manage |
| Agency | **$79 one-time** | 1,000 | Everything in Solo, white-label reports, permission for commercial client work, priority support |

Comparison of the core technical site-audit workflow only (prices checked 27 December 2026; competitor prices and features can change):

| | CrawlHalo Solo | CrawlHalo Agency | Ahrefs Lite | Semrush SEO | Screaming Frog |
| --- | ---: | ---: | ---: | ---: | --- |
| Price | **$29 once** | **$79 once** | $129/month | $139/month | Annual licence |
| Recurring | No | No | Yes | Yes | Yes |
| Pages per crawl | 250 | 1,000 | Plan limits apply | Plan limits apply | Crawl limits apply |
| White-label reports | No | Yes | Plan/tool dependent | Plan/tool dependent | Report branding options |
| Backlink index / keyword DB | No | No | Yes | Yes | No |
| Payment | Bitcoin | Bitcoin | Card etc. | Card etc. | Card etc. |

## How Bitcoin access works

```
Customer                    CrawlHalo Worker (Cloudflare)             Bitcoin network
   |                                  |                                     |
   |-- choose plan + optional email ->|                                     |
   |                                  |-- price feed: BTC/USD              |
   |                                  |-- base sats (ceil to 1,000)         |
   |                                  |-- unique offset 1..999 sats         |
   |                                  |-- INSERT order (pending)            |
   |<-- order: address, exact sats,   |                                     |
   |    BTC amount, QR, 60-min expiry |                                     |
   |                                  |                                     |
   |-- pay exact amount to address -->|                                     |
   |                                  |<-- mempool.space / blockstream ---->|
   |                                  |    (tx matching address+amount)      |
   |                                  |-- status: confirming (0 conf)        |
   |                                  |   NO licence issued yet              |
   |<-- poll GET /api/orders/:id -----|                                     |
   |                                  |<-- 1 confirmation required --------->|
   |                                  |-- status: paid                       |
   |                                  |-- sign ES256 lifetime licence        |
   |                                  |-- INSERT into licenses               |
   |<-- licence CHL1.<payload>.<sig>  |                                     |
   |-- activate in app (local verify + POST /api/license/verify) -->        |
   |-- crawl up to plan page cap per audit -->                              |
```

1. **Invoice creation** (`POST /api/orders`): the Worker reads a live BTC/USD price from CoinGecko, falling back to Kraken then Coinbase (45-second in-memory cache per isolate), computes a USD→sats base rounded **up** to the next 1,000 sats, then adds a pseudo-random 1–999 sat offset. The exact amount is unique among invoices created in the last 24 hours (enforced by a partial unique index in D1), so two concurrent customers never share an amount.
2. **Payment detection**: the Worker checks both mempool and confirmed transactions for the receiving address via Esplora-compatible APIs. A transaction that pays the **exact invoice amount** moves the order to `confirming` and records the txid. The customer sees a "confirming" status and a mempool.space link, but **no licence is issued at 0 confirmations**.
3. **Confirmation**: once the transaction reaches the required confirmation count (default **1**), the order becomes `paid`, a licence is signed, and `GET /api/orders/:id` returns both the paid order and the licence.
4. **Late payments:** invoices expire after 60 minutes, but the Worker keeps checking each invoice until **24 hours after the invoice was created** (`VERIFY_WINDOW_SECONDS=86400`). A matching, sufficiently confirmed payment inside that window still unlocks the order, even if it was sent just before expiry and confirmed after it. Payments with the wrong amount, wrong address, or outside the window do not unlock automatically; those are handled manually via support (see operations docs).
5. **Licence:** `CHL1.<base64url(payload)>.<base64url(ES256 signature)>`. The payload is `{v, jti, plan, sub, order, iat, iss:'crawlhalo'}`. The browser verifies the signature with the public key from `/api/config` via WebCrypto, then calls `POST /api/license/verify` so the server can also check the database row (revoked licences are rejected). Every crawl request checks the licence server-side as well — a forged client-side "Agency" flag alone buys nothing.
6. **Recovery:** `POST /api/license/recover` takes the order ID and the email used at checkout; a paid, non-revoked order with that exact email/order pair returns its licence again. No email is sent by the system (no email provider is configured), so the checkout screen tells buyers to save their order ID and licence.

Configuration knobs live in `wrangler.toml`: `BTC_ADDRESS`, `ESPLORA_BASES`, `INVOICE_TTL_SECONDS`, `CHECK_INTERVAL_SECONDS`, `VERIFY_WINDOW_SECONDS`, `REQUIRED_CONFIRMATIONS`, `ALLOWED_ORIGINS`, `SUPPORT_URL`, `LICENSE_PUBLIC_JWK_B64`. The signing key is a Worker secret (`LICENSE_PRIVATE_JWK_B64`).

> **Operational note:** invoice creation and client polling use mempool/Blockstream public APIs and a public BTC/USD price feed. No payment is credited without a confirmed on-chain match; there is no off-chain payment or card fallback.

## Screenshots

| Bitcoin checkout invoice | Payment confirmed + licence issued |
| --- | --- |
| ![Checkout invoice](docs/screenshots/checkout-invoice.png) | ![Checkout success](docs/screenshots/checkout-success.png) |

| Audit report overview | Prioritised issues and fixes |
| --- | --- |
| ![Report overview](docs/screenshots/app-report-overview.png) | ![Report issues](docs/screenshots/app-report-issues.png) |

More in [`docs/screenshots/`](docs/screenshots/).

## Architecture

```
┌─────────────────────────────┐         ┌──────────────────────────────────────────┐
│ Static site (GitHub Pages)  │  HTTPS  │ Cloudflare Worker `crawlhalo`            │
│ public/                     │ ──────► │ https://crawlhalo.crawlhalo.workers.dev  │
│  • index.html (marketing)   │  CORS   │  • /api/config, /api/health              │
│  • checkout.html/js (BTC)   │         │  • /api/orders (create, inspect)         │
│  • app.html/js (crawler UI) │         │  • /api/license (verify, recover)        │
│  • audit-engine.js (42)     │         │  • /api/scan/start, /api/audit/page      │
│  • exporters.js (CSV/PDF)   │         │  • Bitcoin verification (Esplora)        │
│  • terms/privacy/refunds    │         │  • ES256 licence signing                 │
└─────────────────────────────┘         └───────────────┬──────────────────────────┘
                                                        │ D1 binding `DB`
                                                        ▼
                                         ┌─────────────────────────────────────┐
                                         │ Cloudflare D1 `crawlhalo-db`        │
                                         │  orders · licenses · crawl_usage    │
                                         └─────────────────────────────────────┘
```

- **Crawling happens client-driven but server-fetched:** the browser walks the queue and calls `POST /api/audit/page` for each page; the Worker enforces page caps, fetch limits and SSRF protection. This keeps the Worker CPU-light and lets the UI show live progress.
- **Payments are server-verified:** the browser never decides that an order is paid. It polls the Worker, which matches transactions against the invoice and marks the order.
- **Licences are verifiable offline and online:** the token is signed with ES256; the client can verify its signature without the server, and the server checks revocation/DB state for every crawl request.
- **Data minimisation:** the only personal data stored is an optional email on an order, the licence, and crawl page counters. No cookies, no analytics, no ad pixels.

More detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/API.md`](docs/API.md), [`docs/SECURITY.md`](docs/SECURITY.md).

## Repository layout

```
public/                  Static site (served by GitHub Pages)
  index.html             Marketing / pricing / FAQ
  checkout.html + js/    Bitcoin checkout, invoice, recovery
  app.html + js/         Crawler, audit report, licence activation, exports
  js/audit-engine.js     42-check audit engine (pure JS)
  js/exporters.js        CSV and print/PDF report builders
  js/plans.js            Single source of truth for free/solo/agency limits
  css/app.css            Full design system (self-hosted fonts)
  assets/                Logo, favicon, OG image, fonts
  terms/privacy/refunds   Legal templates
src/
  worker.js              Worker entry
  app.js                 HTTP router, payment orchestration, licence endpoints
  lib/btc.js             Price conversion, invoice maths, Esplora lookup
  lib/license.js         ES256 sign/verify
  lib/crawl.js           Robots-aware fetcher + HTML parser
  lib/config.js          Plan caps and env config
  lib/util.js            Hashing, encoding, helpers
schema.sql               D1 tables and indexes
scripts/
  build-worker.mjs       esbuild Worker bundle → dist/worker.js
  static-server.mjs      Local static server with /api proxy
  test-integration.mjs   End-to-end suite (mock explorer + fixture site)
  generate-license-key.mjs  ES256 key generator
  qr-entry.js            QR vendor bundle entry
tests/unit/              node:test unit suites
business/                Business model, GTM plan, legal notes
docs/                    Architecture, API, operations, security, testing, screenshots
marketing/launch-kit.md  Launch posts, outreach, calendar
.github/workflows/       CI (tests) and GitHub Pages deploy
```

## Run it locally

Requirements: Node.js 24+, npm, and (for the browser smoke test) Chrome.

```powershell
npm ci
node scripts/generate-license-key.mjs --write-dev-vars   # creates gitignored .dev.vars with a dev signing key
npm run db:local                                         # create local D1 tables
npm run dev                                              # terminal 1: Worker at http://127.0.0.1:8787
npm run dev:static                                       # terminal 2: site at http://localhost:4173
```

Open http://localhost:4173. The static site's `public/js/config.js` points API calls at `http://127.0.0.1:8787` when served from localhost. Local dev keeps its D1 state in `.wrangler/state`.

To simulate a paid invoice locally without real Bitcoin (development only), create an order in the checkout UI, copy the order ID from the URL (`?order=<id>`), then:

```powershell
# First mark it confirming (optional), then paid:
npx wrangler d1 execute crawlhalo-db --local --command "UPDATE orders SET status='confirming', txid='local-test', confirmations=0 WHERE id='<ORDER_ID>'"
npx wrangler d1 execute crawlhalo-db --local --command "UPDATE orders SET status='paid', confirmations=1, paid_at=strftime('%s','now')*1000 WHERE id='<ORDER_ID>'"
```

Click **Check payment now** in checkout (or reload the order) and the Worker issues a licence signed with your `.dev.vars` key. Never run these SQL updates against production; production credits orders only from confirmed on-chain matches.

If you prefer real verification in local dev, run the integration test's mock explorer pattern or set `ESPLORA_BASES` in `.dev.vars` to your own Esplora/mempool endpoint. `TEST_BTC_USD`, `TEST_PAGE_CAP` and `ALLOW_PRIVATE_HOSTS` are also available for controlled testing (see `.dev.vars.example`).

## Tests

```powershell
npm test                    # 27 unit tests: audit engine, BTC maths, crawler parser, exporters, licences
npm run test:integration    # end-to-end: local Worker + D1 + mock Esplora + fixture website
npm run test:all            # both
npm run test:ui             # optional browser smoke test (11 checks); requires dev servers + Chrome
```

What the integration suite covers (22 sequential checks): health/config, CORS preflight, request validation, order price maths, unique sat offsets across concurrent invoices, unpaid orders stay pending, wrong address/amount ignored, mempool-only payments become `confirming` without a licence, confirmed payments become `paid` with a signed `CHL1` licence, signature verification, idempotent polling, verify/recover endpoints (including tampered tokens and email mismatch), guest scan limits (5 pages then `free_limit_reached`), licensed crawl caps and page parsing, 404/broken-link discovery, invalid URL/credential handling, expired invoices unlocked by a late payment inside the 24-hour window, and unrelated payments not unlocking other orders.

The integration suite is self-contained in CI: if `.dev.vars` is absent it generates an ephemeral dev signing key and removes it afterwards. GitHub Actions runs it on every push (`.github/workflows/ci.yml`).

Details of test design, manual release checklist and known gaps: [`docs/TESTING.md`](docs/TESTING.md).

## Deployment

Everything is deployed and documented for Cloudflare Workers + D1 and GitHub Pages:

1. **Worker:** `npm run build:worker`, apply `schema.sql` to remote D1 (`npm run db:remote`), set the production signing secret, then `npm run deploy`.
2. **Static site:** push to `main`; `.github/workflows/pages.yml` uploads `public/` to GitHub Pages. Pages source must be set to **GitHub Actions** (Settings → Pages → Build and deployment → Source: GitHub Actions).
3. **Configuration:** apply the production public key in `wrangler.toml`, set `LICENSE_PRIVATE_JWK_B64` as a Worker secret, and keep `.secrets/` private.

Step-by-step runbook, verification commands, D1 queries, refund/revocation/rotation procedures and incident playbooks: [`docs/OPERATIONS.md`](docs/OPERATIONS.md).

Live endpoints after deployment:

- https://crawlhalo.crawlhalo.workers.dev/api/health
- https://crawlhalo.crawlhalo.workers.dev/api/config
- https://sbdhkfl.github.io/crawlhalo/

## Security model

- **Payment verification is server-side only.** Client polling cannot change order state; only a confirmed matching on-chain transaction can.
- **Exact-amount, unique invoices** prevent payment confusion between customers.
- **1 confirmation required** before a licence is issued; mempool-only payments show "confirming" with no access.
- **Licence tokens are ES256-signed** and validated against the database for every crawl call; revoked licences stop working immediately.
- **SSRF guard:** the crawler blocks private/loopback/link-local hostnames and IP literals unless explicitly enabled for local tests (`ALLOW_PRIVATE_HOSTS=true` in test/dev only).
- **Input limits:** URLs, order IDs and emails are validated; crawl page caps and body-size limits are enforced server-side; responses are JSON with `no-store`.
- **Secret handling:** the signing key is a Worker secret, never shipped to the browser. The public key is served by `/api/config`.
- **No cookies, no third-party scripts on the site.** QR generation is vendored locally; fonts are self-hosted.

Report vulnerabilities privately — see [`SECURITY.md`](SECURITY.md). Never post a production signing key, `.dev.vars` or `.secrets/` contents in an issue.

## Business, operations and launch docs

- [`business/BUSINESS_MODEL.md`](business/BUSINESS_MODEL.md) — customer, pricing, unit economics, projections, risks, roadmap
- [`business/GO_TO_MARKET.md`](business/GO_TO_MARKET.md) — ICPs, channels, launch sequence, content plan, partnerships, budgets
- [`business/LEGAL_NOTES.md`](business/LEGAL_NOTES.md) — what to verify with a lawyer/accountant; consumer law, tax, KYC/AML, privacy, claims
- [`marketing/launch-kit.md`](marketing/launch-kit.md) — ready-to-post Show HN, Reddit, X, Product Hunt, LinkedIn, Indie Hackers and outreach copy
- [`docs/OPERATIONS.md`](docs/OPERATIONS.md) — deployment, secrets, D1, refunds, revocations, key rotation, incidents
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — components, data flow, design decisions, limitations
- [`docs/API.md`](docs/API.md) — endpoint reference with examples
- [`docs/SECURITY.md`](docs/SECURITY.md) — threat model and hardening checklist
- [`docs/TESTING.md`](docs/TESTING.md) — automated suites and manual release checklist
- [`CHANGELOG.md`](CHANGELOG.md) — release history

## License

CrawlHalo is **source-available**, not open source. The code and content in this repository are provided for transparency, evaluation, and personal learning. You may not redeploy, resell, sublicense, or publish CrawlHalo (or a derivative) as a competing product or hosted service, or remove/bypass the Bitcoin verification and licence checks. See [`LICENSE`](LICENSE) for the exact terms. The names, logos and brand assets are not licensed for reuse.

Third-party dependencies retain their own licences: `qrcode-generator` (MIT) is bundled into `public/js/vendor/qrcode.min.js`; `wrangler`, `esbuild` and related dev tooling are used under their respective licences.

## Disclaimers

- CrawlHalo is an independent product and is **not affiliated with, endorsed by, or sponsored by** Ahrefs, Semrush, Screaming Frog, Cloudflare, GitHub, mempool.space, Blockstream, or any other company mentioned.
- Competitor prices and features shown in marketing material were checked on 27 December 2026 and may change. Verify current pricing before making purchase decisions.
- Legal pages and business notes in this repository are **templates and general information, not legal, tax or financial advice**. Have them reviewed by a qualified professional in your jurisdiction before operating commercially.
- Bitcoin payments are final and irreversible on-chain. Refunds are handled manually under the published refund policy (see `public/refunds.html` and `docs/OPERATIONS.md`).
- The crawler fetches public HTML without executing JavaScript. Sites that rely entirely on client-side rendering, logins, or bot protection may need a different tool.
