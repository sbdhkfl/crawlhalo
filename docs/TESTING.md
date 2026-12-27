# Testing guide

CrawlHalo has three layers of automated checks plus a manual production checklist. Everything runs without paid services or production secrets.

## 1. Test matrix

| Layer | Command | What runs | Requires |
| --- | --- | --- | --- |
| Unit | `npm test` | 27 tests across 5 files using `node:test` | Node 24+ |
| Integration | `npm run test:integration` | 22 sequential end-to-end checks (real local Worker + D1 + mock Esplora + fixture site) | Node 24+, Wrangler (installed via npm) |
| Browser UI smoke | `npm run test:ui` | 11 browser checks via Chrome DevTools Protocol against local dev servers | Chrome/Chromium, `npm run dev`, `npm run dev:static` |
| Combined | `npm run test:all` | Unit + integration | Node 24+ |

Last verified: **2026-12-27** — unit 27/27, integration 22/22, UI smoke 11/11, against production build `1.0.0`.

CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm test` and `npm run test:integration` on every push to `main` and every pull request. CI needs **no repository secrets**: if `.dev.vars` is missing, `test-integration.mjs` generates an ephemeral P-256 key pair, writes it to a temporary `.dev.vars`, and deletes the file in its cleanup step. The UI smoke test is not run in CI because it depends on a browser and a running local dev stack.

## 2. Unit tests (`npm test`)

Files in `tests/unit/`:

| File | Focus |
| --- | --- |
| `audit-engine.test.mjs` | Check catalogue completeness (42 checks, 4 categories, expected per-category counts), issue generation and severities, score/grade calculation, duplicate title/content handling, site-level checks, grouping and summary counts, empty/edge inputs |
| `btc.test.mjs` | Bech32/bech32m address decoding and validation (including the production receiving address and invalid variants), USD→sats rounding up to 1,000, satoshi→BTC string formatting, BIP21 URI, unique invoice offset selection and exhaustion, payment matching (exact amount, wrong address, wrong amount, mempool vs confirmed, confirmations), `evaluatePayment` thresholds |
| `crawl.test.mjs` | URL validation (schemes, credentials, private hosts, IP literals, ports), robots.txt parsing (sitemap extraction, blocks-all detection, allow rules), private-host detection, robots/sitemap meta parsing |
| `exporters.test.mjs` | `csvEscape` quoting and formula neutralisation, CSV BOM/header/rows, print HTML escaping, CrawlHalo branding, white-label behaviour (no "CrawlHalo" leak when an agency name is set), affected-item cap (40 per group) and page cap (100) with "+N more" notes |
| `license.test.mjs` | ES256 signing and verification with WebCrypto, token format/prefix, tampering detection, malformed tokens, payload fields, public-key fingerprint |

Run a single file: `node --test tests/unit/exporters.test.mjs`.

## 3. Integration tests (`npm run test:integration`)

`scripts/test-integration.mjs` is self-contained and does not touch production or your local dev D1 state:

1. Removes and recreates `.wrangler/test-state` (a separate local D1 persistence dir).
2. Ensures `.dev.vars` exists (uses yours if present; generates an ephemeral key pair if not).
3. Applies `schema.sql` to the test D1 via `wrangler d1 execute --local --persist-to .wrangler/test-state`.
4. Starts three local servers:
   - a **mock Esplora** API on a random localhost port. `ESPLORA_BASES` points at it; tests push transactions into its in-memory list to simulate mempool/confirmed payments;
   - a **fixture website** on a random localhost port with multiple linked pages, a 404 page, a broken link, redirect behaviour, robots.txt/sitemap, and HTML fixtures that exercise audit engine findings;
   - the **real Worker** via `wrangler dev --local` on a random port with `--persist-to .wrangler/test-state` and vars: `TEST_BTC_USD=50000`, `ESPLORA_BASES=http://127.0.0.1:<mock>/api`, `CHECK_INTERVAL_SECONDS=0`, `ALLOW_PRIVATE_HOSTS=true`, so private fixture URLs can be crawled and order math is deterministic.
5. Runs the 22 checks, printing `✓` lines, then kills all three servers and removes `.wrangler/test-state` (and the ephemeral `.dev.vars` if it created it).

### What the 22 checks cover

1. `/api/health` reports valid Bitcoin address, signing keys configured, 1 confirmation required.
2. `/api/config` exposes address, plans, limits, and licence public key.
3. CORS preflight allows the GitHub Pages origin and `Authorization` header.
4. Bad plans, bad emails, wrong methods, unknown routes are rejected with the right codes/statuses.
5. Order maths: `$29` at `$50,000` → base 58,000 sats + unique offset; BIP21 URI; 60-minute expiry; email not exposed.
6. Concurrent live invoices always get distinct sat amounts.
7. Unpaid invoice stays `pending` and never exposes a licence.
8. Payment to another address or wrong amount is ignored.
9. A mempool-only matching transaction moves the order to `confirming` with **no** licence.
10. One confirmation marks the order `paid` and returns a `CHL1` licence.
11. The licence signature verifies against the public key in `/api/config`; payload carries the order, plan, and buyer email.
12. Polling again returns the same licence (idempotent).
13. `/api/license/verify` accepts the real key and rejects tampered or missing keys.
14. Recovery works only with the matching order ID + checkout email; mismatches/unknown orders return 404; invalid input returns 400.
15. Unlicensed crawl without a scan ID is refused with `402 license_required`.
16. Guest scan starts, crawls 5 fixture pages with robots/sitemap facts on the first page, then the 6th page returns `402 free_limit_reached` with `limit: 5`.
17. The audit engine turns the guest pages into a 42-check report with issues, groups, and summary.
18. Licensed crawl rejects tampered licences and missing audit IDs.
19. A licensed crawl follows internal links across 11 fixture pages and finds the 404 page and the broken internal link; per-audit cap is enforced.
20. Crawler rejects non-HTTP URLs and URLs with embedded credentials.
21. An expired invoice is flagged; a confirming payment inside the 24-hour window still unlocks it after confirmation.
22. Unrelated payments never unlock another order.

### What is not covered automatically

- Real Bitcoin mainnet/testnet confirmations (explorer responses are mocked; no real payment is sent in CI).
- Real price providers (rate is overridden by `TEST_BTC_USD`).
- Cloudflare production D1/Worker deployment (smoke-tested live; see `OPERATIONS.md` §3.4 and §7).
- Browser rendering, accessibility, and mobile layouts (covered by the UI smoke test and manual checks).

## 4. Browser UI smoke test (`npm run test:ui`)

`scripts/ui-smoke.mjs` drives an installed Chrome/Chromium through the DevTools Protocol with no extra npm dependencies. It exercises the real frontend against local servers.

**Prerequisites**

```powershell
npm ci
node scripts/generate-license-key.mjs --write-dev-vars   # if .dev.vars does not exist yet
npm run db:local
# terminal 1:
npm run dev
# terminal 2:
npm run dev:static
# terminal 3:
npm run test:ui
```

- Set `CHROME_PATH` if Chrome/Chromium is not found automatically.
- The script launches its own headless Chrome with a temporary profile under `test-results/ui-smoke/profile` and writes screenshots to `test-results/ui-smoke/shots/` (both gitignored).
- It marks the test order paid by running `wrangler d1 execute crawlhalo-db --local ...` against your local `.wrangler/state` D1 database. It **never** touches remote D1. It leaves a local test order with email `ui-smoke@example.com`; delete `.wrangler/state` if you want a clean local database.
- The test performs a real crawl of `https://example.com/` from the local Worker, so it needs outbound network access and example.com to be reachable.

**What it asserts (11 checks)**

1. Checkout creates an Agency invoice: QR SVG present, receiving address shown, exact sats and BTC amount, countdown running, step state correct.
2. After the local order is marked paid and "Check payment now" is pressed, the licence is shown, stored in `localStorage`, and checkout advances to step 3.
3. The app restores the verified Agency licence: header shows "Agency · 1,000 pages", page-limit options include 250 and 1000 (1000 selected), plan panel reflects Agency, buy button hidden.
4. A real crawl of example.com shows progress then a report: score, grade, 4 stat cards, severity chips, issue groups, pages table row, 10 site-detail rows, 4 category bars, last report saved, branding fields visible for Agency (agency/client branding is also typed in and verified to persist while editing the report).
5. Issues tab: expanding a group shows fix guidance and affected URLs; severity filters work; empty search shows an empty state.
6. Priority items jump to a scoped issue view and clear back to the full list.
7. Pages tab: table renders, sorting, search and pagination state work.
8. The last audit is saved locally and can be reopened from the start screen (including the "Last audit" panel).
9. Licence dialog shows status and removal/recovery controls; recovery via `checkout.html?recover=1` with prefilled order ID/email restores the licence.
10. Removing the licence returns the app to guest mode (5-page cap, only option `5`, disabled, "Free scan").
11. No browser console errors or uncaught exceptions during the run.

The smoke script asserts against example.com's current HTML having at least one issue group; if example.com changes drastically or is unreachable, update the crawl step or point it at a fixture you control.

## 5. Manual release checklist

Run before tagging a release that touches the frontend, payments, or licences.

### Static site and content

- [ ] Landing page loads at desktop (1280+), tablet (~768), and mobile (~375) widths with no horizontal scroll or overlapping text; mobile nav opens/closes.
- [ ] All internal links work (landing → checkout → app → legal pages → back); the 404 page renders for an unknown path.
- [ ] `robots.txt`, `sitemap.xml`, canonical/OG/Twitter tags, and JSON-LD are valid and point at the live URLs.
- [ ] Legal pages (terms, privacy, refunds) reflect the live configuration (price, address, support URL, refund terms, 24-hour window language).
- [ ] Self-hosted fonts load; no third-party network requests in DevTools.
- [ ] Lighthouse (optional): performance/accessibility/best-practices/SEO spot check; no critical issues.

### Checkout and payments

- [ ] Create Solo and Agency orders: plan, USD price, BTC/USD rate, base sats, unique offset, exact BTC amount, QR code, address, countdown, and expiry behaviour are correct.
- [ ] Scan the QR code with a real Bitcoin wallet on a phone: the address and amount fields are pre-filled exactly.
- [ ] Copy buttons copy address, sats, BTC, and order ID correctly.
- [ ] `?order=<id>` deep link reopens an existing order; unknown order shows a friendly error.
- [ ] Recovery form handles valid order ID + email, wrong email, missing email, and invalid input with clear messages.
- [ ] Mobile checkout layout is usable (QR visible, buttons reachable, text not clipped).
- [ ] Browser console is free of errors; network requests all return expected statuses.

### App, licences, and reports

- [ ] Guest scan enforces 5 pages and shows the upgrade prompt/limit message gracefully.
- [ ] Activating a Solo or Agency licence updates header, plan panel, and max-page selector; page cap is enforced by the server.
- [ ] Removing the licence returns to guest mode; reloading with a cached licence keeps it when valid; a revoked/tampered licence is rejected and cleared.
- [ ] Crawl a real site with: a redirect chain, 404 pages, broken internal link, images missing alt, noindex and canonical issues; verify issues/pages tables, filters/search/sorting, and priority jump.
- [ ] Cancel mid-crawl: report still builds with crawled pages and correctly notes cancellation.
- [ ] Exports: CSV opens in Excel/Sheets without formula execution and has UTF-8 characters intact; JSON is valid; print preview/PDF renders cleanly with white-label (Agency + agency name) and with CrawlHalo branding (Free/Solo).
- [ ] Branding fields show only for an active Agency licence; changing them updates the report preview/exports.
- [ ] Last report reopens via `?report=last` and the start-screen panel.

### Payments and recovery (for payment-related releases)

- [ ] Complete the real-money check in `OPERATIONS.md` §7 (small real order, mempool → confirming → confirmed → licence → recovery; optionally refund).
- [ ] Confirm wrong-amount and unpaid orders remain locked.
- [ ] Confirm `/api/health` and `/api/config` on production show the expected address, key id, and limits.
- [ ] Confirm production D1 `orders`/`licenses` rows look correct; remove any smoke-test orders.

### CI and deployment

- [ ] `npm test`, `npm run test:integration`, `npm run test:ui` (local) all pass.
- [ ] `git status` clean; no `.dev.vars`, `.secrets/`, keys, or test artifacts staged.
- [ ] GitHub Actions CI and Pages workflows pass after push.
- [ ] `CHANGELOG.md` updated; git tag and GitHub release created.

## 6. Debugging tests

| Problem | Fix |
| --- | --- |
| Integration test cannot start Worker | Check port conflicts; the script picks free ports, but a stale `wrangler` process can hold `.wrangler/test-state`. Kill stale processes and re-run. |
| Integration test fails at licence verification | `.dev.vars` may contain a malformed key. Regenerate with `node scripts/generate-license-key.mjs --write-dev-vars --force` (local only) or delete `.dev.vars` so the test generates an ephemeral one. |
| UI smoke cannot connect to Chrome | Set `CHROME_PATH`; make sure no other process uses the remote debugging port (the script picks a free port). |
| UI smoke times out waiting for the report | Ensure `npm run dev` and `npm run dev:static` are both running; test outbound network access by curling `https://example.com/`; check the failure screenshot in `test-results/ui-smoke/shots/ui-smoke-failure.png`. |
| UI smoke times out at licence restore | Local `.dev.vars` public key must match the private key used by the running Worker. If you edited `.dev.vars` while `npm run dev` was running, restart the Worker. |
| Unit tests fail after editing exporter copy | Tests assert "CrawlHalo" appears without white-label and must not appear when an agency name is set; keep fixture content brand-neutral. |
