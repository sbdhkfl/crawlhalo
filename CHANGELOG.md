# Changelog

All notable changes to CrawlHalo are documented here. Versions follow [Semantic Versioning](https://semver.org/) for the product/API (`PRODUCT_VERSION` in `src/lib/config.js`).

## [1.0.0] — 2026-12-27

First public release. Live at https://sbdhkfl.github.io/crawlhalo/ with API at https://crawlhalo.crawlhalo.workers.dev.

### Product

- **Free guest scan:** 5 pages per audit, all 42 checks, full issue report, CSV/JSON/print exports, no account required.
- **Solo licence — $29 one-time:** up to 250 pages per audit, unlimited audits, lifetime v1.x updates.
- **Agency licence — $79 one-time:** up to 1,000 pages per audit, white-label reports (agency/client branding), commercial client work, priority support.
- **42-check audit engine** across Crawlability & Indexing (15), On-page & Content (21), Performance & Security (3), Structured Data & Social (3), with severity weights, fix guidance, issue grouping, per-page scores, overall 0–100 score and A–F grade.
- **Breadth-first crawler:** same-apex internal crawl driven from the browser, server-side page fetches with 5-hop redirect tracking, robots.txt/sitemap facts, content hashing for duplicate detection, image/link/script/JSON-LD/social/security-header extraction, SSRF protections, and per-audit page caps.
- **Report UI:** overview dashboard with score ring and stat cards, severity breakdown, issue groups with affected URLs and fixes, priority jump list, category bars, site details, searchable/filterable/sortable/paginated pages table, cancel/crawl progress views, last-report persistence and reopening.
- **Exports:** CSV with formula-injection neutralisation, JSON report, self-contained print/PDF report with white-label support and capped affected-item/page lists.
- **Bitcoin checkout:** static receiving address, live BTC/USD conversion, exact unique satoshi invoices (base rounded up to 1,000 sats + 1–999 sat offset), QR code, BIP21 URI, 60-minute countdown, deep links, order recovery by order ID + email, licence display/copy/storage.
- **On-chain verification:** address transaction lookup via mempool.space (fallback blockstream.info), exact-amount matching in a single transaction, `pending → confirming → paid` state machine, 1 confirmation required before licence issuance, 24-hour verification window from invoice creation, late-payment unlock, idempotent reconciliation.
- **Licences:** ES256-signed `CHL1.<payload>.<signature>` lifetime tokens, public-key verification in the browser, server-side signature + database + revocation checks on every licensed crawl, licence recovery endpoint with self-healing issuance for paid orders.
- **Site:** marketing landing page with pricing comparison, check list and FAQ; terms, privacy and refunds pages; 404 page; self-hosted fonts; PWA manifest; robots.txt and sitemap.xml; Open Graph/Twitter metadata and JSON-LD.
- **Docs:** README, architecture, API reference, operations runbook, security model, testing guide, business model, go-to-market plan, legal notes, launch kit, third-party notices.

### Infrastructure

- Cloudflare Worker (`src/app.js`, `src/lib/*`, bundled to `dist/worker.js` with esbuild) + D1 `crawlhalo-db` (`orders`, `licenses`, `crawl_usage`).
- Production deployment to https://crawlhalo.crawlhalo.workers.dev with D1 schema applied and `LICENSE_PRIVATE_JWK_B64` configured as a Worker secret.
- GitHub Pages deployment via `.github/workflows/pages.yml`; CI test workflow via `.github/workflows/ci.yml`.
- Key generator script (`scripts/generate-license-key.mjs`), local static dev server (`scripts/static-server.mjs`), Worker build script (`scripts/build-worker.mjs`), QR vendor bundle entry (`scripts/qr-entry.js`).

### Tests

- 27 unit tests (`tests/unit/`): audit engine, BTC invoice maths and payment matching, crawler validation/robots parsing, exporters, licences.
- 22 integration checks (`scripts/test-integration.mjs`) with a mock Esplora explorer and fixture website; self-contained ephemeral key generation on clean checkouts/CI.
- 11 browser UI smoke checks (`scripts/ui-smoke.mjs`, run locally with `npm run test:ui`).

### Known limitations in 1.0.0

- No JavaScript rendering or authenticated crawling.
- Bitcoin on-chain only; no Lightning or card payments.
- No outbound email; recovery requires order ID + checkout email (or manual support verification).
- Single signing key with no multi-key rollover grace period (rotation procedure documented; licences re-issued on demand).
- No built-in global rate limiting; configure Cloudflare WAF rate-limiting rules and budget alerts.
- Refunds, revocations, manual payment reconciliation, and privacy deletion requests are operator-run SQL procedures (documented in `docs/OPERATIONS.md`); no admin dashboard.
- Legal pages and business notes are templates, not legal/tax advice.

[1.0.0]: https://github.com/sbdhkfl/crawlhalo/releases/tag/v1.0.0
