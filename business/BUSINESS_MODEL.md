# CrawlHalo business model

**One-line pitch:** The technical SEO crawler you buy once — 42 checks, up to 1,000 pages, white-label reports, from $29 in Bitcoin.

> Figures in this document are planning assumptions and arithmetic scenarios, not forecasts, market research, or financial advice. Validate prices, demand and costs with real customers before spending money. Competitor prices were checked on 27 December 2026 and can change.

## 1. Executive summary

| Element | Choice |
| --- | --- |
| Product | CrawlHalo: browser-based technical SEO crawler + site-audit report generator |
| Who it serves | Freelance SEOs, small agencies, indie founders/web developers, affiliate and content site owners |
| Core value | Enterprise-grade technical crawl + prioritised fixes + client-ready reports at a one-time price |
| Pricing | Free 5-page scan · Solo **$29 one-time** (250 pages) · Agency **$79 one-time** (1,000 pages + white-label) |
| Payment | Bitcoin only, to one static address; invoices in USD, settled in BTC at a live rate; access unlocked after on-chain confirmation |
| Cost structure | Static site on GitHub Pages (free) + Cloudflare Worker + D1 (free tier); near-zero marginal cost per customer |
| Revenue model | One-time licence sales; no subscriptions, no renewals, no per-seat fees |
| First-year goal (base case) | ~600 licences, ~$29k gross revenue, <5% refunds, near-zero hosting costs |
| Biggest risks | Demand/visibility, support and trust for a new brand, Bitcoin-only payment friction, key/account compromise |

The strategic bet: most technical audits do not need a $129–$139/month all-in-one SEO suite. A large underserved segment wants to crawl a site, get a clear list of fixes and hand a client a clean report — occasionally, not every day. Selling that as a $29–$79 lifetime tool with almost no delivery cost is profitable at low volume, removes subscription fatigue from the buying decision, and is structurally cheaper than subscription competitors.

## 2. Problem and customer

### The problem

- **Subscription overload.** Ahrefs Lite lists at $129/month and Semrush SEO at $139/month (standard monthly list prices, checked 27 Dec 2026). A solo consultant or small agency with 2–5 audits a month pays more for one month of a suite than CrawlHalo charges for a lifetime licence.
- **Oversized tools for a narrow job.** Many users only need the crawl, the checks, and a report. Backlink indexes, keyword databases, rank trackers and seat licensing are mostly unused overhead.
- **Client-ready output is gated.** White-label reporting and larger crawl limits are often pushed into higher subscription tiers.
- **Small jobs are awkward to buy.** Desktop crawlers require installs and annual licences; SaaS suites require accounts, cards and renewals for one-off projects.
- **Payment friction / privacy.** Some buyers prefer not to hand over card details or create accounts for a tool they use a few times a year.

### Ideal customer profiles (ICPs)

| ICP | Description | Trigger | Why CrawlHalo |
| --- | --- | --- | --- |
| **Freelance SEO consultant** | Solo operator, 5–40 clients/audits a year, price-sensitive, does technical audits in spreadsheets | New client onboarding, traffic drop diagnosis, site migration QA | $29 once vs $129+/month; CSV/PDF report; no account |
| **Small agency (2–20 people)** | Delivers SEO/website projects to SMB clients; needs branded reports and fast turnarounds | Monthly client audits, pitch audits, pre-launch QA | $79 once, 1,000-page crawls, white-label PDF; commercial licence |
| **Indie founder / web developer** | Runs 1–5 content, SaaS or affiliate sites; technical but not an SEO specialist | Launching or redesigning a site, checking a new site's technical basics | Free 5-page scan, then $29 lifetime tool; no recurring fee |
| **Content/affiliate site owner** | 50–1,000+ page sites; cares about technical hygiene | Traffic plateau, site speed/SEO clean-up | Affordable one-off audits, repeatable reports |
| **Privacy/crypto-native businesses** | Web3 projects, privacy-minded agencies, freelance developers paid in BTC | Need a tool they can buy without cards/accounts | Bitcoin checkout, no signup, self-custodial payment |

### Jobs to be done

1. "Crawl my site (or a client's) and tell me what is technically broken, ranked by impact."
2. "Give me evidence and a fix for each issue so I can hand it to a developer or client."
3. "Export something clean for a spreadsheet or a branded PDF report."
4. "Do this without adding another monthly subscription or another account."

### Who is NOT the target (v1)

- Enterprises needing log-file analysis, JS rendering, SSO, SLAs, audit trails or procurement.
- Teams that need backlink/keyword/rank data — they should buy Ahrefs/Semrush.
- High-frequency programmatic SEO teams crawling every day — a subscription crawler fits better.
- Non-technical small-business owners looking for done-for-you SEO services (a potential partner/upsell channel, not a self-serve buyer).

## 3. Product and positioning

### What is sold

| Plan | Price | Pages per audit | Features |
| --- | ---: | ---: | --- |
| Free | $0 | 5 | All 42 checks, full report, CSV/JSON/print export, no account |
| Solo | $29 one-time | 250 | Unlimited audits, lifetime v1.x licence, for one person's own sites and clients' sites they personally manage |
| Agency | $79 one-time | 1,000 | Everything in Solo + white-label client reports + permission for commercial client work + priority support |

All paid plans are **lifetime licences for v1.x** (for as long as CrawlHalo v1 is operated and maintained, including v1.x updates): pay once, no renewals. The licence is a signed token stored in the buyer's browser, recoverable with the order ID and checkout email.

### Positioning statement

> For freelance SEOs, small agencies and indie site owners who need a technical crawl without another monthly bill, **CrawlHalo** is a pay-once crawler that runs 42 technical SEO checks on up to 1,000 pages and produces prioritised, client-ready reports. Unlike Ahrefs, Semrush or annual desktop licences, it costs $29–$79 once, needs no account, and is paid in Bitcoin.

### Price comparison (core technical audit workflow)

| | CrawlHalo Solo | CrawlHalo Agency | Ahrefs Lite | Semrush SEO | Screaming Frog |
| --- | ---: | ---: | ---: | ---: | ---: |
| Listed price | $29 once | $79 once | $129/month | $139/month | Annual licence (see vendor) |
| Cost over 12 months | $29 | $79 | ~$1,548 | ~$1,668 | Annual fee |
| Pages per crawl | 250 | 1,000 | Plan limits | Plan limits | Crawl limits |
| White-label reports | — | Yes | Varies by plan | Varies by plan | Options |
| Backlink/keyword data | No | No | Yes | Yes | No |

**"Twice as cheap" claim:** $29 is ~4.5× cheaper than one month of Ahrefs Lite ($129) and $79 is ~1.8× cheaper than one month of Semrush SEO ($139) — and because CrawlHalo is one-time, it is ~53×–98× cheaper over a year. Against desktop annual licences, the one-time price is typically far below a single annual renewal. The honest framing is: *"up to 4× cheaper than one month — and never renews"*; do not claim to replace the full feature set of these suites.

### Why customers might choose CrawlHalo

1. **Price clarity:** one number, paid once, no renewal trap.
2. **Zero onboarding:** open the page, paste a URL, run a free scan, buy only if useful.
3. **Fast, readable reports:** severity, affected URLs, evidence, fix guidance, white-label PDF for Agency.
4. **No account/data friction:** no signup, no card, no cookies/analytics.
5. **Bitcoin-native:** fits crypto-native buyers and avoids card processing/chargebacks.

### Why the model can stay cheap

- Static hosting + serverless API + serverless SQLite have $0 fixed monthly cost within generous free tiers.
- Crawling is driven by the user's browser queue; the Worker only fetches and parses one page per request, keeping compute small.
- No email infrastructure, account management, customer success, sales team, or payment processor fees.
- One-time price is defensible because the marginal cost of serving a lifetime customer is a few cents of compute at typical volumes.

### Why it is not trivially copied

There is no strong technical moat: the code is source-available, and features can be rebuilt. Defensibility comes from:

- **Brand and trust** built through real reports, reviews, and community presence.
- **Distribution** (SEO content, launch channels, partnerships, email list) that compounds.
- **Low-price commitment:** incumbents are unlikely to cannibalise $129+/month subscriptions with a $29 perpetual licence.
- **Niche optimisation:** simple UX, one-time pricing, Bitcoin checkout, and white-label output for small agencies.

## 4. Pricing strategy

### Why $29 and $79

- **$29 Solo** is an impulse-friendly price for a freelancer/founder: below most monthly SEO tool subscriptions and below a few hours of freelance time. It is high enough to signal value and filter out freebie seekers.
- **$79 Agency** is still less than one month of the major suites, but adds clear value for the segment that needs 4× the pages and white-label client reports.
- **Free 5-page scan** removes risk and lets buyers see actual value before paying; an audit on a small marketing site often surfaces real issues within 5 pages.

### One-time pricing logic

- **No subscription:** the buyer's decision is simple and the business avoids churn, failed payments, dunning, and refunds driven by forgotten renewals.
- **Lifetime = v1.x:** the licence covers the current major version and its updates. Future major versions (v2) may be optional paid upgrades; this is a product decision to communicate clearly when v2 is planned. Do not promise "all future versions forever" in marketing.
- **Margin supports it:** delivery cost per licence is effectively $0 at small scale, so one-time revenue is almost entirely gross margin.
- **Risks:** one-time revenue means no recurring baseline; heavy users pay the same as light users. Mitigate with plan caps, optional future upgrades/expansion prices, and add-on services rather than subscriptions.

### Price ladder and expansion options (roadmap, not yet implemented)

| Option | Price idea | Rationale |
| --- | --- | --- |
| Solo → Agency upgrade | $50 difference (manual support now, self-serve later) | Captures buyers who start small and need white-label later |
| Extra page packs | e.g., +1,000 pages for $39 one-time | Serves larger sites without a subscription |
| Done-for-you audit / report walkthrough | $99–$199 one-time | High-margin service for buyers who want analysis, not just the tool |
| Paid v2 major upgrade | e.g., 40–50% of list price for existing owners | Optional revenue reset without breaking the one-time promise |
| Affiliate/partner programme | 25–30% commission | Recruit SEO influencers/agencies to sell licences |

### Payment and refund policy economics

- **Bitcoin-only:** no processor fees (typically 2.9% + $0.30 per card transaction), no chargeback exposure, instant global settlement. Customer pays the network fee to send; the operator pays network fees on refunds.
- **USD-pegged invoices:** the price is fixed in USD at invoice creation and converted at the live BTC/USD rate; BTC volatility during the 60-minute invoice window is negligible. Revenue held in BTC remains exposed to price swings until converted; set a treasury policy (e.g., convert a share to fiat/stablecoins periodically) with your accountant.
- **Refunds:** 14-day guarantee, buyer's choice of USD-rate-equivalent or exact sats, fees paid by operator. Model a **4–5% refund/abuse reserve** on gross revenue even though no automated refunds exist.

## 5. Unit economics

### Per-licence economics (base assumptions)

| Metric | Solo | Agency |
| --- | ---: | ---: |
| Price | $29.00 | $79.00 |
| Payment processing fee | $0.00 | $0.00 |
| Hosting/API marginal cost per licence (est.) | < $0.05 | < $0.10 |
| Refund/abuse reserve (5% of price) | $1.45 | $3.95 |
| **Gross contribution before operator time** | **~$27.55** | **~$75.05** |
| Gross margin (before time) | ~95% | ~95% |
| Operator support/ops time (est.) | 10–20 min | 15–30 min |
| Opportunity cost at $30/hour (non-cash) | $5–$10 | $7.50–$15 |

**Marginal infrastructure cost logic:** a 250-page audit calls the API roughly 252 times (one page request per crawled page plus status/config). Cloudflare Workers' free tier includes 100,000 requests/day; D1's free tier includes 100,000 writes/day and 5M reads/day; GitHub Pages is free. Even a busy day of dozens of audits stays inside free tiers. If volume exceeds free limits, Workers Paid starts at $5/month and D1 usage is billed in small increments — still cents per audit. Custom domain (~$10–$15/year) and optional email service are the main fixed costs.

### Fixed annual costs (lean, estimates)

| Item | Year-1 estimate | Notes |
| --- | ---: | --- |
| Domain (optional, recommended) | $10–$15 | GitHub Pages subdomain is free; custom domain improves branding/SEO and lets robots.txt be at root |
| Hosting/API/D1 | $0–$60 | $0 within free tiers; Workers Paid is $5/month if exceeded |
| Legal review of terms/privacy/refunds/licence | $300–$1,500 | One-time; varies widely by jurisdiction and lawyer |
| Accounting/tax setup | $200–$600 | Depends on country/entity; crypto record-keeping |
| Design/assets | $0 | Current assets are in-repo |
| Marketing (content, launch, small sponsorships) | $0–$500 | Start with organic/community channels |
| **Total** | **~$510–$2,675** | Excludes founder time and any paid tools you choose |

**Break-even:** against ~$600 of fixed cash costs, the business needs about **21 Solo sales**, **8 Agency sales**, or **13 mixed sales at ~$49 average** in a year to cover cash costs. Even the high-end fixed-cost estimate (~$2,675) needs ~55 mixed sales. Hosting alone is covered by one Solo sale per year.

### Lifetime value (LTV)

Because the model is one-time:

- **Base LTV per buyer** = price × (1 − refund rate) + optional upgrade/add-on revenue.
- With a 5% refund rate and no upgrades: Solo ≈ $27.55, Agency ≈ $75.05, blended at 60% Solo / 40% Agency ≈ **~$46.55** per sale.
- Upside: Solo→Agency upgrades ($50), v2 upgrades, done-for-you audits, partner referrals. Each is optional; do not bake them into base projections.

### Capacity / founder time

- Support is asynchronous via GitHub issues; the checkout and recovery flows are self-serve. Expect **1–3 support requests per 10 sales** in launch months, mostly "I paid, where is my licence" (often 0-confirmation waits) and recovery requests.
- At 50 sales/month, support might take **5–10 hours/month**; at 200+/month it becomes a bottleneck → automate order lookup/recovery email, add an admin dashboard or scripts, delegate first-line support.
- The operator can comfortably run this alongside other work at base-case volume.

## 6. Market sizing (assumption-driven)

These are top-down planning assumptions, **not** validated market data. Replace the inputs with your own research.

| Layer | Definition | Assumption | Annual value |
| --- | --- | --- | ---: |
| TAM | Freelance SEOs, small agencies, developers and site owners who ever need a technical crawl | 500,000 potential buyers × $30 average annual spend on a one-off crawl tool | ~$15M |
| SAM | English-speaking, self-serve, card/Bitcoin-comfortable freelancers, small agencies and indie site owners reachable via search/communities | 100,000 buyers × $40 | ~$4M |
| SOM (year 1, base) | Share reachable with organic launch, content and partnerships | 600 licences × ~$49 blended | ~$29k |
| SOM (year 3, illustrative) | Established niche brand with SEO compounding and partnerships | 2,500 licences/year × ~$49 | ~$123k |

Reality checks:

- Even a few hundred licences a year is meaningful for a solo operator because costs are under ~$1k and marginal cost is ~$0.
- The market is global and self-serve; there is no need to win a large share.
- The Bitcoin-only checkout narrows the buyer pool in year 1. This is a deliberate trade-off (no processor fees, no chargebacks, crypto-native differentiation); adding card/Lightning later expands the pool without changing the one-time model.

## 7. Revenue scenarios (illustrative)

Assumptions: blended average revenue per sale (ARPU) of **~$49** (60% Solo at $29 + 40% Agency at $79). Gross revenue is before refunds (~5% reserve), taxes, and BTC price movements. Sales are spread across the quarter.

| Scenario | Q1 | Q2 | Q3 | Q4 | Year 1 sales | Year 1 gross revenue | After 5% refund reserve |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Low (quiet launch, little marketing) | 5 | 15 | 30 | 50 | 100 | ~$4,900 | ~$4,655 |
| Base (consistent organic + one strong launch) | 30 | 90 | 180 | 300 | 600 | ~$29,400 | ~$27,930 |
| High (viral launch + SEO compounding + partnerships) | 60 | 180 | 360 | 600 | 1,200 | ~$58,800 | ~$55,860 |

Mix sensitivity for the base case (600 sales): all-Solo = **$17,400**; all-Agency = **$47,400**; the 60/40 blended base of **$29,400** sits between.

### Funnel math behind the base case

| Stage | Assumption | Monthly at year-1 exit (300 sales/quarter ≈ 100/month) |
| --- | --- | ---: |
| Qualified site visitors | organic, GitHub, communities, referrals | ~15,000–25,000 |
| Start a free scan | 25–35% of visitors | ~4,000–8,000 |
| Complete a scan with real issues | 50–70% of scans | ~2,000–5,000 |
| Buy a licence | 2–4% of completed scans | ~60–150 |

These conversion rates are targets to measure, not proven numbers. CrawlHalo currently has **no analytics**; add privacy-friendly, cookie-free measurement (e.g., Cloudflare Web Analytics or server-side order counts) before optimising the funnel. A 2–4% free-to-paid conversion is a working assumption for a useful free tool with a low one-time price.

## 8. Go-to-market summary

Full plan in [`GO_TO_MARKET.md`](GO_TO_MARKET.md). Key points:

- **Launch channels:** Show HN, Reddit (r/SEO, r/bigseo, r/SideProject, r/indiehackers, r/webdev), X/Twitter, Indie Hackers, Product Hunt, LinkedIn, Hacker News-adjacent newsletters, SEO communities (Slack/Discord/forums), crypto/Bitcoin communities.
- **Compounding channel:** SEO around "technical SEO audit", "free website crawler", "Screaming Frog alternative", "Ahrefs alternative for technical audit", "white label SEO audit report", "pay once SEO crawler", plus comparison/alternative pages and free-tool lead capture.
- **Partnerships:** freelance SEOs and web developers who serve SMBs, hosting/web agencies, no-code/Webflow/Shopify communities; white-label Agency plan as an affiliate/outsell tool.
- **Proof:** publish real audit reports (with permission), screenshots, a transparent changelog, and the source-available repo for trust; collect testimonials early.
- **Risk of "publish everywhere" launching with no audience:** plan a 6-week runway of useful content/community participation before and after launch; one big launch is a spike, SEO/content is the baseline.

## 9. Key metrics

Track weekly in a simple sheet:

| Metric | Target | Notes |
| --- | --- | --- |
| Gross licences (Solo / Agency) | base: ~12/week by Q4 year 1 | From D1 `orders` where status='paid' |
| Gross revenue (USD and BTC) | base: ~$29k year 1 | USD at sale-time price; also record BTC received |
| Refund rate | < 5% | Refunded orders / paid orders |
| Chargeback/dispute rate | n/a (Bitcoin) | Watch for compromised keys/abuse instead |
| Free scans started / completed | measure | Server calls + optional privacy-friendly analytics |
| Free-to-paid conversion | 2–4%+ | Completed scans → paid licences |
| Support requests per 10 sales | < 3 | Tag by reason: waiting for confirmation, recovery, wrong amount, bug |
| Median time to first licence (post-launch) | < 24 hours | Time from launch/visit to first paid order in a cohort is hard without analytics; use order counts |
| Uptime `/api/health` | 99.9%+ | External monitor |
| Infrastructure cost | $0–$5/month | Cloudflare/GitHub dashboards |
| Licence recovery success | > 95% self-serve | Track support requests for recovery failures |

## 10. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| No demand / cannot get visibility | Medium–High | High | Start distribution 4–6 weeks before launch; post useful content/answers; use launch channels in the launch kit; iterate positioning from feedback; keep fixed costs near zero |
| Price too low to be taken seriously, or leaves money on the table | Medium | Medium | Test price presentation and anchoring; Agency upsell; avoid discounting; track conversion; raising prices later is possible for new buyers (grandfather existing licences) |
| Competitor adds a cheap one-time tier | Low–Medium | Medium | Brand/community moat; iterate faster; emphasise Bitcoin/no-account and simple UX; add workflow features |
| Bitcoin-only checkout loses non-crypto buyers | High | Medium | Offer clear checkout UX + wallet guidance; add Lightning/card in a later version; keep the one-time promise |
| "Not a full Ahrefs replacement" disappointment → refunds | Medium | Medium | Clear comparison copy and FAQ; free scan before purchase; refund policy honoured; avoid overclaiming |
| Support burden for payment/recovery issues | Medium | Medium | Self-serve recovery; clear "waiting for confirmation" states; add email delivery/admin dashboard as volume grows |
| Fraud/abuse (wrong-amount social engineering, leaked licences) | Low–Medium | Medium | On-chain verification for all manual actions; no secrets in issues; revoke abusive licences; keep ops ledger |
| Signing key loss/leak | Low | High | Offline backups; documented rotation; Cloudflare account 2FA; incident playbook |
| Price/explorer API outage | Medium | Low–Medium | Multi-provider fallbacks; clear error UX; manual on-chain check via another explorer; paid licences/crawls unaffected |
| Bitcoin price volatility | High (price moves) | Low–Medium | USD-pegged invoice at creation; short invoice window; treasury policy for converting received BTC; accounting in USD at receipt |
| Cloudflare/GitHub account suspension or lockout | Low | High | 2FA, recovery codes, minimal scopes; keep repo/key backups so the app can be redeployed elsewhere; export D1 backups |
| Legal/regulatory (consumer, tax, privacy, crypto rules) | Medium | Medium | Read `LEGAL_NOTES.md`; use templates; consult local professional; publish operator identity/contact; keep records |
| New brand trust deficit | High at launch | Medium | Source-available repo, live demo, screenshots, real reports, responsive support, clear policies, first-person story |
| Founder burnout / time | Medium | Medium | Async support, narrow scope, automate pain points, treat it as a side business that can run at low volume |

## 11. Operating plan and milestones

### First 30 days (launch)

- Publish GitHub repo + Pages + Worker (done in v1.0.0), create release `v1.0.0`, enable issues and private vulnerability reporting.
- Verify a real-money Solo purchase end to end; document order/txids privately.
- Execute launch sequence from `marketing/launch-kit.md`: Show HN, Reddit, X, Indie Hackers, Product Hunt, LinkedIn, relevant communities.
- Answer every piece of feedback; fix obvious bugs fast; collect 3–5 testimonials from early buyers.
- Submit sitemap to Google Search Console / Bing Webmaster Tools; set up domain if possible (better for SEO/robots).

### Days 31–90

- Publish 1–2 SEO articles per week (see GTM content plan) targeting "free technical SEO audit", "Screaming Frog alternative", "white label SEO audit", "how to run a technical SEO audit".
- Start outreach to 10–20 small agencies/freelancers per week with a personalised audit offer.
- Measure free-scan usage and purchases; add privacy-friendly analytics.
- Ship the highest-leverage improvements from feedback (email delivery of licences is the likely #1).

### Months 4–12

- Add self-serve Solo→Agency upgrade or extra page packs if demand exists; test raising Agency or Solo price on new buyers.
- Build an affiliate/partner programme; publish case studies; expand content to comparison/alternative pages.
- Consider Lightning/card payments, an admin dashboard, scheduled/automated audits as an optional separate product (not included in lifetime licence), and multilingual landing pages.
- Review entity/accounting/tax setup with a professional as revenue grows.

### Resourcing

- **Founder/operator:** product, support, content, distribution (part-time or full-time depending on stage).
- **Optional freelancers:** technical writer for SEO content, designer for launch assets, accountant for crypto bookkeeping, lawyer for terms/privacy/refund review.
- No sales team, no support team, no inventory.

## 12. Exit / strategic options (optional)

- **Profitable side business:** run indefinitely at low volume with near-zero fixed costs.
- **Acquisition by an SEO tool/agency/marketplace:** possible value comes from recurring organic traffic, brand, customer list and code; one-time pricing means no recurring revenue multiple, so buyers would value it on profit/traffic/assets.
- **Adjacent product expansion:** recurring monitoring, done-for-you services, or a partner network — optional and to be evaluated against the one-time brand promise.

## 13. Assumptions to validate first

1. Can you reach ~10–30 relevant visitors/day and convert 2–4% of completed free scans?
2. Will buyers pay $29/$79 in Bitcoin without card/Lightning? Track checkout starts vs paid orders; add payment methods if drop-off is high.
3. Is the 5-page free scan enough to prove value and create urgency?
4. What support questions dominate? Each repeated question is a product improvement (email delivery, clearer confirmation waiting copy, recovery UX).
5. Are Agency features (1,000 pages + white-label) worth 2.7× Solo? Test mix and upgrade interest.
