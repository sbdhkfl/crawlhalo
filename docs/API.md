# API reference

**Base URL (production):** `https://crawlhalo.crawlhalo.workers.dev`

All endpoints are JSON over HTTPS. Requests are stateless; there are no cookies or API sessions. CORS is enabled by default (`ALLOWED_ORIGINS="*"`), returning `Access-Control-Allow-Origin: *` and allowing `GET, POST, OPTIONS` with `Content-Type` and `Authorization` headers.

- Request bodies must be JSON objects (or empty). Maximum body size is 16,384 characters; larger bodies return `413 body_too_large`.
- JSON responses carry `content-type: application/json; charset=utf-8`, `cache-control: no-store`, `x-content-type-options: nosniff`.
- Timestamps are Unix epoch **milliseconds**.
- There is no API key for creating orders or reading an order by ID; order IDs are random 128-bit hex strings. The licence token is a bearer credential for licensed crawls.

## Errors

All errors use the same envelope:

```json
{
  "ok": false,
  "error": {
    "code": "free_limit_reached",
    "message": "Free scans cover 5 pages. Unlock full crawls from $29 — one-time.",
    "limit": 5
  }
}
```

`error` may include extra fields (`limit`) depending on the code. Unknown methods return `405 method_not_allowed`; unknown paths return `404 not_found`. Unexpected server errors are logged and return `500 internal_error`.

---

## `GET /api/health`

Liveness and configuration check. Also verifies D1 connectivity.

```json
{
  "ok": true,
  "service": "crawlhalo-api",
  "version": "1.0.0",
  "time": "2026-12-27T22:05:42.039Z",
  "bitcoinAddressValid": true,
  "licenseKeysConfigured": true,
  "paymentConfirmationsRequired": 1
}
```

Returns `503` with `{ok:false,error:{code:"db_unavailable",message:"Database unavailable."}}` if D1 cannot be queried.

## `GET /api/config`

Public configuration consumed by the static frontend.

```json
{
  "ok": true,
  "product": "CrawlHalo",
  "version": "1.0.0",
  "network": "bitcoin",
  "btcAddress": "bc1qah8knkscfxfv6r3cuwfz40a4mx8hhfufxf0jue",
  "freeMaxPages": 5,
  "plans": [
    {
      "id": "solo",
      "name": "Solo",
      "priceUsd": 29,
      "pages": 250,
      "tagline": "For founders and in-house marketers",
      "features": ["..."]
    },
    {
      "id": "agency",
      "name": "Agency",
      "priceUsd": 79,
      "pages": 1000,
      "tagline": "For freelancers and small agencies",
      "badge": "Best value",
      "features": ["..."]
    }
  ],
  "requiredConfirmations": 1,
  "invoiceTtlSeconds": 3600,
  "verifyWindowSeconds": 86400,
  "checkIntervalSeconds": 5,
  "supportUrl": "https://github.com/sbdhkfl/crawlhalo/issues",
  "licensePublicKeyB64": "eyJrdHkiOiJFQyIsIngiOi...",
  "licenseKeyId": "thSiMpG-El2n"
}
```

`licensePublicKeyB64` is the base64url-encoded public JWK (P-256) used by the browser to verify licence signatures locally.

---

## `POST /api/orders`

Create a Bitcoin invoice for a plan.

**Body**

```json
{ "plan": "solo", "email": "buyer@example.com" }
```

- `plan` (required): `"solo"` or `"agency"`.
- `email` (optional): if supplied it is trimmed, lowercased and validated (simple `local@domain.tld` check, max 254 characters). It is used only for licence recovery and is never returned by the API.

**`201 Created`**

```json
{
  "ok": true,
  "order": {
    "id": "89f45ed2aeda2e256160ab560dc203e1",
    "plan": "solo",
    "planName": "Solo",
    "status": "pending",
    "priceUsd": 29,
    "btcUsd": 49668.9,
    "baseSats": 59000,
    "amountSats": 59499,
    "amountBtc": "0.00059499",
    "address": "bc1qah8knkscfxfv6r3cuwfz40a4mx8hhfufxf0jue",
    "uri": "bitcoin:bc1qah8knkscfxfv6r3cuwfz40a4mx8hhfufxf0jue?amount=0.00059499&label=CrawlHalo",
    "createdAt": 1798322863038,
    "expiresAt": 1798326463038,
    "paidAt": null,
    "txid": null,
    "confirmations": 0
  }
}
```

- `baseSats = ceil(priceUsd / btcUsd * 1e8 / 1000) * 1000`.
- `amountSats = baseSats + uniqueOffset` where the offset is 1–999 sats and not used by another order created within the reserve window (24 h by default).
- `amountBtc` is the exact 8-decimal BTC amount; pay **this exact amount** to `address` to be credited.

**Errors**

| Status | Code | Meaning |
| ---: | --- | --- |
| 400 | `invalid_plan` | Plan is not `solo` or `agency` |
| 400 | `invalid_email` | Email is malformed |
| 400 | `invalid_json` | Body is not a JSON object |
| 413 | `body_too_large` | Body over 16 KB |
| 500 | `server_config_error` | Configured BTC address is invalid |
| 503 | `price_unavailable` | All BTC/USD providers failed |
| 503 | `invoice_slots_exhausted` | No free sat offsets left for the current base |
| 503 | `invoice_busy` | Could not allocate a unique amount after retries |

---

## `GET /api/orders/:id`

Fetch an order and, if needed, reconcile it against the blockchain.

- `:id` must be 32 lowercase hex characters.
- If the order is `pending`, `confirming` or `expired`, the Worker re-checks the chain when at least `CHECK_INTERVAL_SECONDS` have passed since the last check and the order is inside its verification window (`created_at + VERIFY_WINDOW_SECONDS`). The order may advance to `confirming`, `paid` or `expired` in the response.
- Paid orders return their licence (issuing it now if a previous signing attempt failed). Refunded orders do not return a licence.
- The order's email is never included.

**`200 OK`** — `{ ok: true, order }` with the same fields as above plus, when applicable:

| Field | When | Meaning |
| --- | --- | --- |
| `license` | `status === "paid"` and licence not revoked | `CHL1...` token |
| `licensePlan` | same | `solo` or `agency` |
| `licenseIssuedAt` | same | epoch ms |
| `message` | `status === "expired"` | Expiry explanation |
| `verification` | blockchain check failed | `"unavailable"` (order is not changed) |

**Status values**

| Status | Meaning |
| --- | --- |
| `pending` | Invoice open, no matching transaction seen yet |
| `confirming` | Exact matching transaction seen with fewer than `REQUIRED_CONFIRMATIONS` confirmations; **no licence yet** |
| `paid` | Confirmed to the required depth; licence issued/returned |
| `expired` | Invoice past `expiresAt` with no confirmed match; still watched until `verifyUntil` |
| `refunded` | Admin action; licence revoked; terminal |

**Errors:** `404 order_not_found` for malformed or unknown IDs.

**Example**

```bash
curl -sS https://crawlhalo.crawlhalo.workers.dev/api/orders/89f45ed2aeda2e256160ab560dc203e1
```

---

## `POST /api/license/verify`

Validate a licence token and return its plan and metadata.

**Auth/body:** send the token either as `Authorization: Bearer <token>` or in the body as `{ "license": "CHL1..." }` (the header takes precedence).

**`200 OK`**

```json
{
  "ok": true,
  "valid": true,
  "license": {
    "plan": "agency",
    "planName": "Agency",
    "maxPages": 1000,
    "email": "buyer@example.com",
    "issuedAt": 1798323000000,
    "orderId": "89f45ed2aeda2e256160ab560dc203e1",
    "licenseId": "89f45ed2aeda2e256160ab560dc203e1"
  }
}
```

Verification checks: ES256 signature against the configured public key, token structure/version, matching `jti`/`order`/`plan`, database row exists for `jti`, and `revoked = 0`.

**Errors**

| Status | Code | Meaning |
| ---: | --- | --- |
| 400 | `missing_license` | No token supplied |
| 400 | `invalid_json` | Malformed body |
| 401 | `invalid_license` | Malformed/tampered token, unknown licence, plan mismatch, or revoked licence |
| 500 | `server_config_error` | Public key is not configured |

---

## `POST /api/license/recover`

Recover a licence using the order ID and checkout email.

**Body**

```json
{ "orderId": "89f45ed2aeda2e256160ab560dc203e1", "email": "buyer@example.com" }
```

**`200 OK`**

```json
{ "ok": true, "license": "CHL1...", "plan": "solo", "issuedAt": 1798323000000 }
```

Both fields are required; `orderId` must be 32 hex characters and `email` must be valid. The lookup requires an active (non-revoked) licence whose order has that exact normalised email.

**Errors:** `400 invalid_input`, `404 not_found` ("No active license matches that order ID and email."). The response for an unknown order and a mismatched email is identical.

---

## `POST /api/scan/start`

Start a free guest scan.

**Body:** `{}` (auth is not used; no licence token is required or read).

**`201 Created`**

```json
{ "ok": true, "scanId": "fb9545928ac2219ce093f93d2a0003ed", "maxPages": 5 }
```

`scanId` is a random 32-hex string bound to a `crawl_usage` row with `principal = 'guest'` and `max_pages = 5`.

---

## `POST /api/audit/page`

Fetch and analyse one URL. This is both the crawler worker endpoint and the source of every report page record.

### Guest request

```json
{ "url": "https://example.com/", "scanId": "fb9545928ac2219ce093f93d2a0003ed", "includeSiteMeta": true }
```

- `scanId` must be a guest scan ID from `/api/scan/start`.
- `includeSiteMeta` is optional; the frontend sends `true` on the first page to fetch and parse `/robots.txt` and `/sitemap.xml` facts once.

### Licensed request

Header: `Authorization: Bearer CHL1...`

```json
{ "url": "https://example.com/", "auditId": "aud_9f2c1b7e4a", "includeSiteMeta": true }
```

- `auditId` must match `^[a-zA-Z0-9_-]{8,64}$`. Choose a fresh one per crawl; usage is tracked per `(auditId, licence jti)`.
- The plan's page cap (Solo 250, Agency 1000) is applied to each new `auditId`; the first page creates the usage row with `pages_used = 1`. Starting a new audit resets the per-audit count.

### `200 OK`

```json
{
  "ok": true,
  "page": {
    "requestedUrl": "https://example.com/",
    "finalUrl": "https://example.com/",
    "status": 200,
    "responseTimeMs": 143,
    "contentType": "text/html",
    "isHtml": true,
    "tooLarge": false,
    "redirects": [],
    "contentLength": 528,
    "xRobotsTag": "",
    "cacheControl": "",
    "securityHeaders": {
      "hsts": false,
      "xContentTypeOptions": false,
      "xFrameOptions": false,
      "csp": false,
      "referrerPolicy": false
    },
    "title": "Example Domain",
    "titleLength": 14,
    "metaDescription": "",
    "metaDescriptionLength": 0,
    "metaRobots": "",
    "viewport": true,
    "viewportContent": "width=device-width,initial-scale=1",
    "hasCharset": true,
    "lang": "en",
    "h1": [],
    "h2Count": 0,
    "h2": [],
    "h3Count": 0,
    "canonical": [],
    "hreflangs": [],
    "links": [],
    "linksTotal": 0,
    "linksTruncated": false,
    "imagesTotal": 0,
    "imagesMissingAlt": 0,
    "imagesMissingDimensions": 0,
    "imagesMissingAltSamples": [],
    "externalScripts": 1,
    "inlineScripts": 0,
    "asyncOrDeferScripts": 0,
    "stylesheets": 0,
    "jsonLd": { "valid": 0, "invalid": 0, "types": [] },
    "wordCount": 25,
    "textLength": 144,
    "contentHash": "…",
    "og": { "title": "", "description": "", "image": "", "type": "" },
    "twitterCard": "",
    "siteMeta": {
      "robots": { "exists": false, "status": 404, "sitemaps": [], "blocksAll": false },
      "sitemap": { "url": "https://example.com/sitemap.xml", "exists": false, "status": 404 }
    }
  },
  "usage": {
    "used": 1,
    "limit": 5,
    "remaining": 4,
    "plan": "guest",
    "licensed": false
  }
}
```

`page` fields may be empty/null for non-HTML or failed pages. Failed fetches are recorded as synthetic page records by the frontend; the API itself returns errors for invalid/blocked/unreachable URLs.

### Errors

| Status | Code | Notes |
| ---: | --- | --- |
| 400 | `invalid_json` | Body is not a JSON object |
| 400 | `missing_audit_id` | Bearer licence used without a valid `auditId` |
| 401 | `invalid_license` | Bad, unknown, revoked, or plan-mismatched bearer token |
| 402 | `license_required` | Guest request without a valid `scanId` |
| 402 | `free_limit_reached` | Guest scan already used 5 pages (`limit: 5`) |
| 402 | `page_limit_reached` | Licensed audit reached the plan cap (`limit: plan.pages`) |
| 413 | `body_too_large` | Body over 16 KB |
| 422 | `invalid_url` | Missing, non-http(s), over 2,048 chars, or contains credentials |
| 422 | `blocked_url` | Private/loopback/link-local host, or non-standard port |
| 422 | `too_many_redirects` | More than 5 redirects |
| 502 | `invalid_redirect` | Redirected to a blocked/invalid URL |
| 502 | `fetch_failed` | Network failure, timeout, upstream fetch error, or a body that could not be parsed |

Notes:

- Only ports 80, 443, 8080 and 8443 are allowed. URLs with embedded credentials are rejected.
- `ALLOW_PRIVATE_HOSTS=true` relaxes the private-host check for local tests only.
- Redirects are followed manually up to 5 hops; every hop is re-validated against the SSRF rules. Upstream non-HTML, non-2xx responses are returned as page records (with `status`, headers and `isHtml: false`) rather than as errors, so the audit engine can flag 4xx/5xx pages.
- HTML documents whose `Content-Length` exceeds `MAX_HTML_BYTES` (see `src/lib/config.js`) are not downloaded; the page record is returned with `tooLarge: true`. `MAX_HTML_BYTES` is enforced from the Content-Length header; chunked responses without that header are parsed via HTMLRewriter.
- Page usage increments before the fetch. The browser records network/validation failures as synthetic failed page records and continues with other URLs.

### Example: guest crawl

```bash
BASE=https://crawlhalo.crawlhalo.workers.dev
SCAN=$(curl -sS -X POST "$BASE/api/scan/start" -H 'Content-Type: application/json' -d '{}')
# copy scanId from $SCAN, then:
curl -sS -X POST "$BASE/api/audit/page" \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.com/","scanId":"<scanId>","includeSiteMeta":true}'
```

### Example: licensed crawl

```bash
curl -sS -X POST "$BASE/api/audit/page" \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $LICENSE" \
  -d '{"url":"https://example.com/","auditId":"aud_9f2c1b7e4a","includeSiteMeta":true}'
```

---

## Data handling and limits

- No IP addresses, user agents, or cookies are stored by the Worker. Cloudflare's platform logs may retain standard request metadata under Cloudflare's terms.
- Order IDs are 128-bit random hex values and are the only secret needed to view an order while it is unpaid; do not share them publicly if the order includes an email you want to keep private (the email itself is never returned).
- There is no application-level global rate limit. If abuse appears, add Cloudflare rate-limiting rules (for example on `POST /api/orders` and `POST /api/scan/start`) and/or set `ALLOWED_ORIGINS` to your site origin. Usage counters in D1 bound crawling per scan/audit.
- Crawl caps: guest 5 pages per scan; Solo 250; Agency 1,000 per audit. There is no cap on the number of audits a licence can start.
