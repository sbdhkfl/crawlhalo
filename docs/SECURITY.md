# Security model and threat assessment

This document describes what CrawlHalo protects, how, and what remains the operator's responsibility. It is a working security note, not a certification or legal compliance statement.

## 1. Assets

| Asset | Why it matters | Where it lives |
| --- | --- | --- |
| Bitcoin receiving funds | Real money; irreversible | External wallet controlled by the operator (address configured as `BTC_ADDRESS`) |
| Licence signing private key | Anyone with it can mint licences | Cloudflare Worker secret `LICENSE_PRIVATE_JWK_B64`; offline backup in `.secrets/` |
| Orders and licences | Payment records, optional emails, access rights | Cloudflare D1 `crawlhalo-db` |
| Worker availability | Order creation, payment verification, crawling, licence checks | Cloudflare Workers |
| Static site integrity | Users trust the checkout address and code they load | GitHub repository + GitHub Pages |
| Customer data | Emails, order IDs, crawl targets | D1, browser `localStorage` |
| Crawler egress | The Worker fetches arbitrary user-supplied URLs | Cloudflare Worker network |

## 2. Trust boundaries

- **Browser is untrusted.** Anything stored in `localStorage` (licence token, last report, branding) can be edited by the user. The only client-side trust is UX convenience: page limits shown in the UI and local signature verification. Every paid capability is enforced by the Worker (licence signature + D1 row + revocation + page caps).
- **Bitcoin network/explorers are external oracles.** Payment truth comes from Esplora APIs, not from the user. A malicious explorer response could only cause a wrong credit if it fabricated a transaction paying the exact amount; both mempool.space and blockstream.info would have to be compromised or the operator's network path to both intercepted. Operators can add another trusted explorer to `ESPLORA_BASES`.
- **Price providers are external oracles.** A bad BTC/USD rate changes the invoice amount but doesn't unlock anything; customers see the USD price and the BTC amount before paying. Extreme mispricing is bounded by sanity checks (price must be $100–$10,000,000) and provider fallback.
- **Cloudflare and GitHub are infrastructure trust.** Compromise of the Cloudflare account or GitHub repo could redirect payments or alter code. Protect both accounts with strong unique passwords, 2FA/passkeys, minimal OAuth scopes, and branch protection on `main`.
- **The operator is trusted.** Whoever holds the production key and D1 access can issue licences and manually reconcile orders.

## 3. Threats and mitigations

| Threat | Mitigation in CrawlHalo | Residual risk / operator action |
| --- | --- | --- |
| User forges "paid" state in the browser | Payment state is set only by Worker reconciliation against on-chain data; the browser only polls `GET /api/orders/:id` | None for order status |
| User crafts or edits a licence token / sets `plan: "agency"` locally | Token is ES256-signed; Worker verifies signature, payload plan vs DB row, and `revoked = 0` on every crawl. Public key only verifies, never signs | Private key compromise is the main risk; protect it |
| User shares a valid licence token | Tokens are bearer credentials, like most licence keys. No device binding | Optional future: limit concurrent audits/rate-limit per licence; revoke abusive keys |
| Two customers pay the same amount, one payment unlocks both orders | Every live invoice gets a unique 1–999 sat offset; partial unique index on active amounts; amounts reserved for the verification window; payment lookup requires exact amount | In the rare case two orders share an amount outside the reserve window, the older order is already beyond its verification window. Manual support for edge cases |
| Unconfirmed / replace-by-fee payment unlocks access | `REQUIRED_CONFIRMATIONS=1`; mempool-only matches become `confirming` with no licence | If an operator sets `REQUIRED_CONFIRMATIONS=0` (not recommended), 0-conf risk appears. Keep it ≥ 1 |
| Wrong-address or wrong-amount payment is credited | Matching sums outputs **to the configured address in a single transaction** and requires equality with `amount_sats` | Payment to the right address but split across multiple transactions, or over/underpayment, never auto-unlocks; manual support verifies on-chain |
| Payment sent after expiry is lost silently | Worker keeps watching each invoice for 24 hours from creation and unlocks if a matching confirmed payment arrives | After 24 hours, manual reconciliation only; support policy documented in refunds page |
| Order ID guessing / enumeration | 128-bit random 32-hex IDs; 404 for unknown/malformed IDs; no listing endpoint | Order IDs are bearer-ish for order status; the API never returns the email. Orders with emails are still visible to anyone who obtains the order ID; treat order URLs as semi-private |
| Email harvesting from API | `publicOrder` omits email; config/health expose none; errors avoid echoing input data | Operator support responses must not expose other customers' data |
| Card-style chargeback fraud | No cards; Bitcoin payments are irreversible | Refund policy is discretionary; review repeat-refund patterns |
| Support social engineering ("send me this order's licence") | Require order ID plus txid/on-chain verification or email match; never reveal other orders' details; never ask for seeds/private keys | Operator judgment; document decisions in the ops ledger |
| Crawler used for SSRF against internal services / cloud metadata | `validateCrawlUrl` allows only http/https, blocks embedded credentials, limits ports to 80/443/8080/8443, blocks private/loopback/link-local hostnames and IP literals; redirects are re-validated per hop; `ALLOW_PRIVATE_HOSTS` off in production | Hostname allowlist cannot see DNS rebinding; Cloudflare's egress generally does not expose operator-private networks, and `169.254.169.254` etc. are blocked as literals. If stronger isolation is needed, resolve DNS in the Worker or proxy egress. Never enable `ALLOW_PRIVATE_HOSTS` in production |
| Crawler resource exhaustion / abusive crawling | Per-scan/audit page caps enforced in D1; fetch timeouts; redirect limit 5; link/image sample limits; HTML size cap | No global IP rate limit in the app. Add Cloudflare rate-limiting rules; block abusive domains/users at the edge if needed |
| D1 SQL injection | All queries use prepared statements and bound parameters; order IDs validated by regex; audit IDs validated by regex; URLs parsed via `URL` | Keep new queries parameterised; never interpolate user input into SQL (including in ops scripts) |
| XSS via crawled content in reports | Report UI builds markup with `escapeHtml`/`escapeAttr`; print HTML escapes crawled values; CSV is downloaded as a file, not rendered | Keep escaping discipline for any new render path; avoid `innerHTML` with raw crawled data |
| CSV formula injection | `csvEscape` neutralises cells starting with `= + - @`, tab or CR by prefixing `'` and quotes fields per RFC 4180 | Spreadsheet software varies; keep the neutralisation |
| Secrets leaked through git or CI | `.dev.vars`, `.secrets/`, `.wrangler/`, `dist/`, `test-results/`, `backups/` are gitignored; CI needs no repository secrets and generates an ephemeral key; production key is a Worker secret | Run `git status`/`git diff --cached` before pushing; never paste `.dev.vars` or key JSON into issues/logs. If leaked, rotate immediately (`OPERATIONS.md` §8) |
| Stolen OAuth/API token for Cloudflare or GitHub | Wrangler OAuth token is stored on operator machine; `gh` token in keyring | Use 2FA, revoke sessions/tokens when not needed, avoid sharing terminals; review OAuth app grants periodically |
| Malicious dependency / supply chain | No runtime third-party scripts; fonts self-hosted; QR generator vendored from a pinned npm package; lockfile committed; small dependency tree (wrangler, esbuild, qrcode-generator only) | Run `npm audit` periodically; update dependencies deliberately and re-run tests; review the vendored QR bundle changes |
| Price feed or explorer outage | Fallback providers; paid licences keep working offline of external APIs; `verification:"unavailable"` surfaced to buyers | No auto-unlock without chain verification; use manual on-chain checks via another explorer if both fail for long |
| Abuse of `/api/orders` or `/api/scan/start` to run up costs | Workers/D1 free tiers; invoice creation writes one order row (and stale updates); guest scans capped at 5 pages | Add Cloudflare WAF rate-limiting rules and billing alerts; consider Turnstile on invoice creation if spam appears |
| Frontend compromise via GitHub Pages | Static content served from protected `main`; no third-party scripts; HTTPS via Pages | Consider enabling branch protection, required reviews, and 2FA on GitHub. GitHub Pages does not support custom response headers like CSP; if you need a strict CSP, host the static site behind Cloudflare Pages/Worker with headers |
| Refund reversal / friendly fraud | Refund process verifies payment and identity signals; refund only to a verified address; ledger kept | Bitcoin refunds are final; verify addresses carefully (clipboard malware exists) |

## 4. Cryptography

- **Licence signatures:** ECDSA P-256 with SHA-256 (ES256) via WebCrypto in the Worker and browser. Signatures are raw 64-byte `r || s` values encoded base64url. Token format: `CHL1.<base64url(payload)>.<base64url(signature)>`.
- **Key storage:** private JWK base64url in `LICENSE_PRIVATE_JWK_B64` (Worker secret); public JWK base64url in `LICENSE_PUBLIC_JWK_B64` (public config). Key id is the first 12 characters of the base64url `x` coordinate for display only.
- **Order IDs / scan IDs:** generated with `crypto.getRandomValues` → 16 random bytes → 32 hex characters.
- **Bitcoin address validation:** full bech32/bech32m decoding with checksum and witness-program rules, requiring mainnet `bc` HRP. Only native SegWit addresses are accepted; the configured receiving address is validated on every order creation and reported in `/api/health`.
- **No custom cryptography** for payments: transaction matching uses explorer data; no keys, seed phrases or wallet signing exist in this system. The operator's receiving wallet is separate and should be a hardware wallet or well-secured wallet; CrawlHalo never needs its seed or private key.

## 5. Privacy and data minimisation

- Collected: optional email at checkout, price snapshot, sat amount, status, txid/confirmations, timestamps, licence token, per-audit page counters.
- Not collected by CrawlHalo: names, addresses, IP addresses, user agents, cookies, analytics IDs, payment card data, wallet keys.
- localStorage keys: `crawlhalo.license` (token), `crawlhalo.licenseInfo` (cached plan/email display), `crawlhalo.lastOrder` (order ID), `crawlhalo.lastReport` (last audit report including crawled pages), `crawlhalo.agencyName`, `crawlhalo.clientName`, `crawlhalo.email` (prefill). Users can clear them by removing the licence/using a new browser; reports never leave the browser except as page-fetch requests to the Worker.
- Crawled URLs are sent to the Worker for fetching; Cloudflare may log request metadata under its own terms. Do not crawl URLs containing secrets or personal data unless you are authorised to do so.
- Email data is used solely for licence recovery. Deletion/correction steps are in `OPERATIONS.md` §6.7.

## 6. Hardening checklist (production)

Already in place:

- [x] Payment verification and licence checks are server-side
- [x] One confirmation required before licence issuance
- [x] Exact, unique sat amounts and partial unique index
- [x] ES256 licence signatures; public-key-only browser verification
- [x] D1 prepared statements and regex-validated IDs
- [x] SSRF filtering (scheme, credentials, ports, private/loopback hosts), redirect re-validation
- [x] Response headers `no-store`, `nosniff`; JSON errors don't leak stack traces
- [x] Secrets gitignored; `.dev.vars` separate from production key; no secrets in CI
- [x] Self-hosted assets, no third-party runtime scripts, vendored QR library
- [x] CSPRNG IDs, timing-safe-ish WebCrypto signature verification
- [x] No cookies; no account passwords to leak

Recommended operator actions (not yet configured in code):

- [ ] Enable Cloudflare WAF rate-limiting rules for `/api/orders`, `/api/scan/start` and `/api/license/recover`
- [ ] Turn on Cloudflare billing notifications / budget alerts
- [ ] Enable 2FA/passkeys on Cloudflare and GitHub, enable branch protection on `main`, enable GitHub private vulnerability reporting and Dependabot alerts
- [ ] Consider restricting `ALLOWED_ORIGINS` to `https://sbdhkfl.github.io` (or your custom domain) once the site URL is final
- [ ] Set up external uptime monitoring for `/api/health` and the static site
- [ ] Keep offline backups of the production signing key; store the key backup encrypted (password manager / encrypted archive)
- [ ] Review logs (`wrangler tail` or Worker logs) after launches for anomalies
- [ ] Obtain cyber/liability insurance and professional review of terms if operating commercially
- [ ] If you move the static site behind Cloudflare Pages/Worker, add a strict CSP, HSTS, Referrer-Policy and Permissions-Policy headers (GitHub Pages does not allow custom headers)

## 7. Known security trade-offs

1. **`ALLOWED_ORIGINS="*"`**: CORS does not protect a public, token-based API; it only controls which browser origins can read responses. No cookies/credentials are used, so `*` does not expose a logged-in user's data. Tighten to your origin for defence in depth.
2. **No global rate limiting in the Worker:** relies on Cloudflare edge protections. Add WAF rules for high-value endpoints.
3. **Order status endpoint is unauthenticated with order ID:** the 128-bit ID is the capability. If an attacker obtains a checkout URL/order ID, they can see status and, once paid, the licence token. Checkout URLs are therefore semi-secret. Do not send licence keys or order URLs in public posts/screenshots.
4. **Single signing key, no revocation list for offline clients:** offline signature verification cannot know about revocation; server-side checks always do. An app used fully offline could still show an old plan label, but cannot crawl paid pages without the server.
5. **No email verification:** anyone who knows an order ID and its checkout email can recover the licence (the API returns it, no email is sent to prove inbox control). This is a deliberate simplification due to no email provider. The order ID (128-bit) plus email is treated as a recovery capability. If this is not acceptable, add email delivery/verification before high-volume operation.
6. **Explorer trust:** payment truth relies on mempool.space/blockstream.info. Running your own Bitcoin node/Esplora instance would remove third-party trust and is recommended at scale.
7. **Crawler not authenticated to sites:** it cannot crawl behind logins, and sites behind bot protection may block it; this is a product limitation, not a bypass target.

## 8. Reporting a vulnerability

Do not open a public issue with exploit details or secrets. Use GitHub's private vulnerability reporting on the repository (Security → Report a vulnerability). If that is not enabled, open a minimal public issue asking the maintainer for a private channel, without disclosing the vulnerability. Expect a best-effort response; this is an independent project with no bug bounty programme. Never include production keys, order IDs with emails, or wallet information in reports.
