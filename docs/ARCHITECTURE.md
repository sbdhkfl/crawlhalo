# Architecture

CrawlHalo is a static web app on GitHub Pages plus a single Cloudflare Worker with a D1 (SQLite) database. There is no server to patch, no container, no cron and no account system.

## 1. Design goals

1. **Pay once, verify on-chain, issue a portable licence.** The payment check must happen server-side; the browser cannot be trusted to grant access.
2. **Zero marginal infrastructure cost per customer** at small scale (Workers + D1 free tiers, Pages free).
3. **Static-site simplicity.** No bundler/framework runtime; the browser runs native ES modules. The Worker is bundled with esbuild into one file.
4. **Useful without paying.** A guest can scan 5 pages and see the full report before deciding to buy.
5. **Minimal data.** No accounts, cookies, analytics or third-party scripts. Only an optional email, order rows, licences and per-audit page counters are stored.

### Non-goals (v1)

- JavaScript rendering, authenticated crawls, or bypassing bot protection.
- Backlink indexes, keyword databases, rank tracking, log-file analysis.
- Email delivery, card payments, subscriptions, team seats, SSO.
- Multi-region active-active or custom enterprise SLAs.

## 2. Components

| Layer | Location | Responsibility |
| --- | --- | --- |
| Marketing site | `public/index.html`, `public/js/landing.js` | Positioning, pricing, check list, FAQ, legal links |
| Checkout | `public/checkout.html`, `public/js/checkout.js` | Plan selection, invoice UI, QR code, countdown, status polling, licence display, recovery |
| Audit app | `public/app.html`, `public/js/app.js` | URL input, crawl queue, progress UI, report views, filters, licence activation, branding, export buttons |
| Audit engine | `public/js/audit-engine.js` | 42 checks over fetched page records → issues, groups, scores, grades |
| Exporters | `public/js/exporters.js` | CSV file, print/PDF HTML (white-label aware) |
| API client/config | `public/js/api.js`, `public/js/config.js`, `public/js/plans.js` | Fetch wrapper, base URL resolution, storage keys, plan definitions |
| Worker router | `src/app.js` | Routes, CORS, validation, order/licence/crawl orchestration |
| Bitcoin library | `src/lib/btc.js` | Price fetch/caching, USD→sats conversion, invoice amounts, Esplora queries, payment matching |
| Licence library | `src/lib/license.js` | ES256 sign/verify, key fingerprint, token parsing |
| Crawler library | `src/lib/crawl.js` | SSRF checks, fetch with timeout/size caps, redirect handling, HTML parsing, robots/sitemap facts |
| Config/util | `src/lib/config.js`, `src/lib/util.js` | Env parsing, plan caps, hashing, base64url, JSON helpers |
| Database | D1 `crawlhalo-db`, `schema.sql` | `orders`, `licenses`, `crawl_usage` |
| Static host | GitHub Pages (`public/`) | Serves the site and assets |
| CI/CD | `.github/workflows/ci.yml`, `pages.yml` | Unit + integration tests; deploy static site to Pages |

The API base URL is resolved in `public/js/config.js`:

- `window.CRAWLHALO_API_BASE` if set explicitly;
- same-origin `''` when the page is served from `*.workers.dev`;
- `http://127.0.0.1:8787` on localhost/file URLs (local dev);
- `https://crawlhalo.crawlhalo.workers.dev` otherwise (GitHub Pages / custom domain).

## 3. Data model

```
orders
  id TEXT PRIMARY KEY                 -- 32 hex chars, unguessable
  plan TEXT                           -- 'solo' | 'agency'
  email TEXT                          -- optional, used only for recovery
  price_usd REAL
  btc_usd REAL                        -- rate snapshot at invoice creation
  base_sats INTEGER                   -- ceil-to-1000 sats base
  amount_sats INTEGER                 -- base + 1..999 unique offset
  status TEXT                         -- pending | confirming | paid | expired | refunded
  txid TEXT
  confirmations INTEGER
  created_at INTEGER                  -- epoch ms
  expires_at INTEGER                  -- created_at + INVOICE_TTL_SECONDS
  paid_at INTEGER
  last_checked_at INTEGER
  INDEX (created_at), INDEX (status)
  UNIQUE PARTIAL INDEX on amount_sats WHERE status IN ('pending','confirming')

licenses
  jti TEXT PRIMARY KEY                -- equals order id
  order_id TEXT UNIQUE
  plan TEXT
  email TEXT
  issued_at INTEGER
  revoked INTEGER DEFAULT 0
  license_key TEXT                    -- CHL1.<payload>.<signature>

crawl_usage
  audit_id TEXT                       -- scanId from /api/scan/start
  principal TEXT                      -- 'guest' or 'lic:<jti>'
  pages_used INTEGER
  max_pages INTEGER
  created_at INTEGER
  PRIMARY KEY (audit_id, principal)
```

The partial unique index is what guarantees that no two live invoices can share an exact sat amount. If a random offset collides, the Worker retries with another offset / base increment.

## 4. Flows

### 4.1 Invoice creation

`POST /api/orders` `{plan, email?}`:

1. Validate plan (`solo` | `agency`) and optional email.
2. Get BTC/USD from the price provider chain in `src/lib/btc.js`: CoinGecko, then Kraken, then Coinbase. Successful prices are cached in memory per isolate for 45 seconds; `TEST_BTC_USD` overrides the chain in tests.
3. Compute `base_sats = ceil(priceUsd / btcUsd * 1e8 / 1000) * 1000` (rounded **up** to a 1,000-sat boundary).
4. Compute `amount_sats = base_sats + offset`, `offset` in 1..999. Amounts used by orders created within `max(VERIFY_WINDOW_SECONDS, 86400)` are excluded, and the partial unique index rejects races; collisions are retried up to 6 times.
5. Insert the order as `pending` with `expires_at = now + INVOICE_TTL_SECONDS`; stale `pending` orders past expiry are first flipped to `expired`.
6. Return the public order (no email) plus `uri` (`bitcoin:<address>?amount=<btc>&label=CrawlHalo`).

Price and invoice maths live in `src/lib/btc.js` and are unit tested independently, including rounding and amount formatting.

### 4.2 Order state machine and verification

```
                 payment seen (exact amount, 0 conf)
   pending ─────────────────────────────────────────► confirming
      │                                                    │
      │ TTL elapsed, no payment                            │ REQUIRED_CONFIRMATIONS reached
      ▼                                                    ▼
   expired ──── exact payment within VERIFY_WINDOW ───► paid ──► licence issued/returned
      │                                                    │
      │ no payment inside window                           │ admin action
      ▼                                                    ▼
   (closed)                                             refunded (licence revoked manually)
```

- Each unpaid `GET /api/orders/:id` calls `reconcileOrder`. It refreshes from the blockchain only if at least `CHECK_INTERVAL_SECONDS` have passed since `last_checked_at` (default 5 s; the value is currently read from env; tests set it to 0) and the invoice is still inside its verification window.
- Payment lookup (`fetchAddressTxs`) queries Esplora-compatible endpoints (`ESPLORA_BASES`, default mempool.space then blockstream.info) at `/address/<address>/txs`. `findMatchingPayment` sums all outputs paying the configured address within a single transaction and accepts a transaction only when that sum equals `amount_sats` **exactly**. If no exact match exists, the order stays pending/expired (wrong-amount and wrong-address payments never unlock it).
- A confirmed match yields `confirmations >= 1` (tip height is fetched only when `REQUIRED_CONFIRMATIONS > 1`; otherwise a confirmed transaction is treated as at least 1 confirmation). An unconfirmed match yields `confirmations = 0`.
- `pending`/`expired` → `confirming` when a matching transaction has fewer than `REQUIRED_CONFIRMATIONS` (for example, visible in the mempool). **No licence is issued at this stage.**
- `pending`/`confirming`/`expired` → `paid` only when `confirmations >= REQUIRED_CONFIRMATIONS` (default 1). `markOrderPaid` updates the order first, then issues the licence; if signing fails, the change is already persisted and the next `GET /api/orders/:id` (or a paid-order poll) retries licence issuance.
- Expiry: an unpaid order becomes `expired` once `now >= expires_at` (unless a payment was already detected). The Worker keeps checking expired invoices until `verifyUntil = created_at + VERIFY_WINDOW_SECONDS` (default 24 hours after invoice creation, i.e. 23 hours of watching after the 60-minute invoice expires). A matching confirmed payment before `verifyUntil` still unlocks the order as `paid`. After `verifyUntil`, unpaid orders stay `expired` and are no longer polled by the chain.
- `paid` and `refunded` orders are terminal: `GET /api/orders/:id` does not reconcile them. Refunds are an admin action (see `OPERATIONS.md`).

State transitions are idempotent: concurrent polls may each fetch the chain, but the final UPDATE is guarded (`WHERE status NOT IN ('paid','refunded')`) and licence insertion uses `INSERT OR IGNORE` keyed on the order ID.

### 4.3 Licence lifecycle

- **Issuance:** when an order becomes `paid`, the Worker signs `CHL1.<b64url(payload)>.<b64url(sig)>` with ES256 using `LICENSE_PRIVATE_JWK_B64`. Payload: `{v:1, jti:<orderId>, plan, sub:<email or "">, order:<orderId>, iat:<ms>, iss:'crawlhalo'}`. Stored in `licenses` keyed by `jti = orderId`.
- **Client activation:** the browser decodes the token, verifies the signature with the public key from `/api/config`, saves it in `localStorage`, then calls `POST /api/license/verify`. The server verifies the signature and checks the DB row is not revoked and the plan matches. On success the app uses the plan's page cap for new audits. The token is never trusted alone by the Worker for crawl access.
- **Restore on load:** the app verifies the stored token locally and refreshes it via the verify endpoint. Definitive 4xx rejection clears the stored licence; network errors fall back to cached info so an offline reload does not log the user out.
- **Recovery:** `POST /api/license/recover` accepts `{orderId, email}` (both required; email validated) and returns the non-revoked licence for the order only when the normalised email exactly matches `orders.email` and the order is `paid`. If the paid order has no licence row yet (a previous signing failure, or licences cleared for a key rotation), it issues one on demand. It does not send email — the buyer must supply the order ID and the email they entered at checkout. Orders created without an email cannot use automated recovery; support handles them manually via the order ID.
- **Revocation:** set `licenses.revoked = 1`. Crawl requests fail with a licence error; `/api/license/verify` returns 401.

### 4.4 Scan and crawl

1. **Guests:** the browser calls `POST /api/scan/start` (no auth, no body required). The Worker creates a `crawl_usage` row `(audit_id = 32-hex scanId, principal = 'guest', max_pages = 5)` and returns `{scanId, maxPages: 5}`.
   **Licensed users:** no scan-start call is made. The browser generates a random `auditId` per crawl and sends `Authorization: Bearer <licence>` with every page request. On the first page of that audit the Worker inserts `(audit_id, principal = 'lic:<jti>', max_pages = plan.pages)`; later pages increment the counter with an upsert that stops at the cap.
2. The browser does a breadth-first walk of same-apex links. For each URL it calls `POST /api/audit/page` with either `{url, scanId}` (guest) or `{url, auditId}` plus the bearer token (licensed). The first request of an audit includes `includeSiteMeta: true` so robots.txt/sitemap facts are fetched once.
3. The Worker:
   - for guests, atomically increments `pages_used` where `pages_used < max_pages`; if no row is updated returns 402 `free_limit_reached` (also 402 `license_required` when no scanId is supplied). For licensed crawls, authenticates the licence (signature, plan, DB row not revoked) and atomically increments the per-audit counter; over-limit returns 402 `page_limit_reached` with the limit,
   - validates the URL (http/https only; blocks credentials and private/loopback/link-local hosts unless `ALLOW_PRIVATE_HOSTS=true`),
   - fetches the page with a timeout and body-size cap, follows redirects manually (max hops), records redirect chain,
   - parses HTML into the page record (title, meta, headings, canonicals, hreflang, links, images, scripts, stylesheets, JSON-LD, OG/Twitter, word count, content hash, security headers, response time, size, robots/sitemap facts on first request),
   - increments `crawl_usage.pages_used` and returns the page record plus usage.
4. When the queue empties, the page cap is hit, the user cancels, or errors stop the crawl, the browser runs `runAudit(pages, {startUrl, agencyName, clientName})` from `audit-engine.js` and renders the report.
5. The last report is saved to `localStorage` (`crawlhalo.lastReport`) for reopening; report metadata records licence plan, page cap, cancellation, and limit flags.

Guest and licensed crawls share the same per-page endpoint. The page cap is enforced on the server per `scanId` + principal, so bypassing client limits does not exceed the plan's page count.

### 4.5 Audit engine

The engine is pure JavaScript and runs in both browser and Node tests:

- Each check emits zero or more issues `{checkId, pageKey, url, message, detail, evidence, severity, category, siteLevel}`.
- Severity weights: critical 20, high 10, medium 5, low 2, info 0.
- Each page score is `max(0, 100 - sum(page-level issue weights))`. The report score is `round(avg(page scores) - sum(site-level issue weights))`, clamped 0–100. Grades: A ≥ 90, B ≥ 80, C ≥ 70, D ≥ 60, F below.
- Issues are grouped by check for the UI (`issueGroups`), sorted by severity, count and title. Each group carries the plain-English fix text.
- Duplicate-content detection uses content hashes across crawled HTML pages; alias handling avoids double-counting pages that canonicalise/redirect to another crawled URL.

### 4.6 Exports

- **CSV** (`buildIssuesCsv`): UTF-8 BOM, CRLF, one row per issue with severity, category, check, issue, affected URL, details, evidence and fix. Cells starting with `= + - @` or tab/CR are prefixed with `'` to neutralise spreadsheet formula injection.
- **Print/PDF** (`buildPrintReportHtml`): self-contained HTML with inline CSS, summary, priority issue groups (capped at 40 affected rows per group with a "+N more" note), top 100 pages sorted by issue count, and methodology. All crawled content is HTML-escaped. With an Agency licence and an agency name set, CrawlHalo branding is removed and the agency name is used as the report brand/footer; otherwise "Generated with CrawlHalo" is shown.
- **JSON**: the report object (metadata + checks + pages + issues + summary) for archiving or custom tooling.

## 5. Configuration reference

| Var / secret | Where | Default in repo | Meaning |
| --- | --- | --- | --- |
| `BTC_ADDRESS` | var (`wrangler.toml`) | `bc1qah8knkscfxfv6r3cuwfz40a4mx8hhfufxf0jue` | Static receiving address; invoices and verification use it |
| `LICENSE_PUBLIC_JWK_B64` | var | Production public key | Base64url public JWK served via `/api/config` and used for verification |
| `LICENSE_PRIVATE_JWK_B64` | **secret** | none (set with `wrangler secret put`) | Base64url private JWK for ES256 signing; `.dev.vars` supplies a dev key locally |
| `ESPLORA_BASES` | var | mempool.space, blockstream.info | Comma-separated Esplora API bases, tried in order |
| `INVOICE_TTL_SECONDS` | var | 3600 | Invoice validity |
| `VERIFY_WINDOW_SECONDS` | var | 86400 | Window measured from `created_at` during which an invoice is watched and late matching payments can still unlock; also bounds how long invoice amounts stay reserved |
| `CHECK_INTERVAL_SECONDS` | var | 5 | Minimum server-side interval between blockchain re-checks per order (0 = check on every poll) |
| `REQUIRED_CONFIRMATIONS` | var | 1 | Confirmations required before `paid` and licence issuance |
| `ALLOWED_ORIGINS` | var | `*` | CORS allowlist (`*` or comma-separated origins) |
| `SUPPORT_URL` | var | GitHub issues | Shown in UI/help |
| `TEST_BTC_USD` | dev/test only | none | Fixed BTC/USD price override |
| `TEST_PAGE_CAP` | dev/test only | none | Caps licensed plan page limits to `min(plan.pages, TEST_PAGE_CAP)` (guests remain at 5) |
| `ALLOW_PRIVATE_HOSTS` | dev/test only | none | Allows crawling local/private hosts for fixture tests |

Config parsing is centralised in `src/lib/config.js`; missing or malformed values fall back to safe defaults, and `/api/health` reports whether the address is valid and licence keys are configured.

## 6. Deployment topology

- **Worker:** `dist/worker.js` deployed with `wrangler deploy`; route is `crawlhalo.crawlhalo.workers.dev` (workers.dev). D1 binding `DB` → `crawlhalo-db`.
- **Static site:** GitHub Pages artifact deployment from `public/` via `.github/workflows/pages.yml` on pushes to `main`. Site URL: `https://sbdhkfl.github.io/crawlhalo/`.
- **Secrets:** only `LICENSE_PRIVATE_JWK_B64` exists as a Worker secret; the production key pair is stored offline in `.secrets/` (gitignored) and must be backed up by the operator.
- **No email provider:** the design intentionally has no outbound email; the licence and order ID are shown on screen and recoverable with order ID + email.

## 7. Trade-offs and known limitations

- **Client-driven crawl:** the browser controls the queue, so a modified client could request arbitrary pages within its plan's page cap. Page caps and SSRF/licence checks are server-side; the exact URL set is not constrained to discovered links. Acceptable for the price point; could be locked down by issuing server-side crawl tokens per URL.
- **Single signing key:** there is no key-rotation grace period. Rotating the key invalidates existing tokens until licences are re-issued from paid orders (documented in `OPERATIONS.md`).
- **No email delivery:** recovery requires the buyer to keep their order ID and email. The UI prompts to copy both; support can look up orders.
- **External API dependency:** invoice creation depends on CoinGecko/Kraken/Coinbase for the BTC/USD rate, and payment checks depend on mempool.space/Blockstream for address transactions. If the price chain is unavailable, order creation returns 503 `price_unavailable`; if both explorers are down, polls still work but show `verification: 'unavailable'` and the order stays unpaid until an explorer recovers. Licences already issued keep working for verification and crawls (licence verification does not call any external API).
- **No JS rendering:** SPAs that render client-side will show thin/empty HTML. That is disclosed in the FAQ.
- **Bitcoin only:** no card fallback, no Lightning. Lightning or an email provider are natural next steps.
- **Public D1-based rate limiting:** crawl caps are per scan; there is no global IP rate limit for scan starts. Cloudflare's free WAF/rate-limiting rules are the recommended mitigation if abused.
