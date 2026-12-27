# Security policy

## Reporting a vulnerability

Please do not open a public issue with exploit details, secrets, production keys, order IDs with personal data, or wallet information.

- Preferred: use GitHub's **private vulnerability reporting** on this repository (Security tab → Report a vulnerability). This keeps the report visible only to the maintainer.
- If private reporting is not available, open a minimal public issue asking for a private channel, without disclosing the vulnerability details.

This is an independent project with no bug bounty programme. Reports are handled on a best-effort basis; valid issues will be fixed and acknowledged if you wish.

## Scope

In scope:

- The CrawlHalo static site (`public/`) and its GitHub Pages deployment
- The Cloudflare Worker API (`src/`, deployed at `https://crawlhalo.crawlhalo.workers.dev`)
- Payment verification, licence issuance/validation, and crawl access controls
- Crawler SSRF protections and report-output sanitisation

Out of scope / not expected to be reported:

- Findings that require the production signing key or Cloudflare/GitHub account access
- Volumetric denial-of-service, spam, or rate-limiting gaps without a concrete abuse path (still welcome as a regular issue)
- Missing hardening headers on GitHub Pages (the host does not allow custom headers; see `docs/SECURITY.md`)
- Reports produced by automated scanners without a demonstrated impact
- The operator's own receiving wallet or third-party services (Cloudflare, GitHub, mempool.space, Blockstream, price providers) — report those to the respective provider

## Safe harbour for good-faith research

Do not test against production in ways that degrade the service, access other users' data, send spam, or make real Bitcoin payments you expect back. Use a local copy of the repository (`docs/OPERATIONS.md` and `docs/TESTING.md`) or a separate test deployment with your own keys and database. Do not exfiltrate data, do not modify other users' orders, and give reasonable time to fix before public disclosure.

## More details

See [`docs/SECURITY.md`](docs/SECURITY.md) for the threat model, cryptographic design, known trade-offs, and hardening checklist.
