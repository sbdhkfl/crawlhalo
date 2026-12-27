# CrawlHalo launch kit

Ready-to-adapt copy for launching CrawlHalo. Replace bracketed placeholders, keep claims factual and dated, follow each platform's rules, and never invent users, revenue or testimonials.

**Links to use**

- Site: `https://sbdhkfl.github.io/crawlhalo/`
- Free scan: `https://sbdhkfl.github.io/crawlhalo/app.html`
- Checkout: `https://sbdhkfl.github.io/crawlhalo/checkout.html?plan=solo` (or `?plan=agency`)
- GitHub: `https://github.com/sbdhkfl/crawlhalo`
- Support: `https://github.com/sbdhkfl/crawlhalo/issues`

**One-liner variants (≤ 100 chars)**

- Technical SEO crawler you buy once: 42 checks, 1,000 pages, white-label reports. From $29 in BTC.
- Pay-once technical SEO audits. Free 5-page scan. $29 Solo, $79 Agency. No subscription.
- Crawl up to 1,000 pages and hand clients a clean SEO audit report — paid once in Bitcoin.

---

## 1. Show HN

**Title options**

- Show HN: CrawlHalo – Technical SEO crawler you pay for once in Bitcoin
- Show HN: I built a pay-once technical SEO crawler (42 checks, 1,000 pages, $29)
- Show HN: CrawlHalo – A technical SEO audit tool with no subscription and no account

**Body**

> Hi HN,
>
> I built CrawlHalo ([link]), a browser-based technical SEO crawler with a one-time price instead of a monthly subscription. It runs 42 checks on up to 1,000 pages, prioritises issues with affected URLs and fix guidance, and exports CSV, JSON, or a print-ready/PDF report. Agency licences ($79 once) remove CrawlHalo branding for client work; Solo is $29 once for 250 pages. There's a free 5-page scan with no signup.
>
> A few implementation details:
>
> - The frontend is plain static HTML/CSS/ES modules (GitHub Pages). The backend is a single Cloudflare Worker with D1 (SQLite). No framework, no bundler runtime, no cookies, no analytics.
> - The browser walks the crawl queue and calls the Worker per page; the Worker enforces plan page caps in D1, fetches with a timeout/size cap, and parses HTML with HTMLRewriter. Page content is analysed by a pure-JS audit engine in the browser.
> - Payments are Bitcoin-only to a fixed address. Each invoice gets a unique exact satoshi amount (USD price converted at a live BTC/USD rate, rounded up to 1,000 sats plus a random 1–999 sat offset) so payments match automatically. A mempool transaction shows "confirming" but no licence is issued until 1 confirmation. Then the Worker signs an ES256 licence token that the browser can verify with the public key and the server checks on every crawl.
> - The licence is a lifetime v1.x licence, not a subscription: pay once, no renewals. It does not render JavaScript, doesn't have backlink/keyword data, and is not a full Ahrefs/Semrush replacement. Prices for comparison: Ahrefs Lite lists at $129/mo and Semrush SEO at $139/mo (checked 27 Dec 2026).
>
> The code is public/source-available (custom licence — not open source; don't redeploy it as a competing service). Repo: [GitHub link].
>
> I'd love feedback from people who run technical audits: what checks are missing, what would make the report actually useful to hand to a client, and whether the one-time model makes sense to you. If anyone wants a specific site looked at, drop a URL and I'll run a free scan and share what it finds.

**Reply guidelines**

- Answer every technical/pricing question directly; admit limitations (no JS rendering, Bitcoin-only, no backlink data, source-available not OSI open source).
- Don't argue with criticism or ask for upvotes. If someone reports a bug, thank them and fix it.
- Avoid posting affiliate/referral links; keep self-promo minimal in comments.

---

## 2. Reddit posts

> Read each subreddit's rules and participate before posting. Some subs ban promotion entirely; ask mods first. Tailor the opening to the community — don't paste identical copy everywhere. Use a screenshot and put the link in the body, not the title, unless the sub allows link posts.

### r/SideProject

**Title:** I built a pay-once technical SEO crawler because I was tired of $129/month subscriptions

> I've been building CrawlHalo: a browser-based technical SEO crawler with a one-time price. Free scan covers 5 pages; Solo is $29 once (250 pages) and Agency is $79 once (1,000 pages + white-label reports). No account, no subscription, paid in Bitcoin.
>
> It checks 42 things across crawlability/indexing, on-page content, performance/security headers and structured data/social tags, then groups issues with affected URLs and fix guidance. Reports export to CSV/JSON/print-PDF.
>
> Tech: static frontend on GitHub Pages, one Cloudflare Worker + D1, no framework, ES256-signed licences, on-chain payment verification with 1 confirmation required. Repo is public/source-available.
>
> What I'd like feedback on: is there a check you always look for in a technical audit that you don't see in the 42? And does the pricing make sense for a solo founder/freelancer? Free scan here: [link]. Happy to answer anything about how it works.

### r/indiehackers / Indie Hackers Show IH

**Title:** Launched CrawlHalo — $29/$79 one-time technical SEO crawler paid in Bitcoin

> What it is: CrawlHalo, a technical SEO crawler and audit report tool. Free 5-page scan, $29 one-time Solo (250 pages), $79 one-time Agency (1,000 pages + white-label). No subscription, no account, Bitcoin only.
>
> Why: I wanted to test a small, narrow, pay-once product with near-zero marginal costs. The stack is GitHub Pages + a single Cloudflare Worker + D1, so fixed hosting cost should be $0 within free tiers. One-time pricing only works because the product is deliberately narrow and the infrastructure is cheap.
>
> Money/time so far: [honest numbers — development time, $0 marketing spend, initial sales if any; do not invent].
>
> What I'm trying next: Show HN, a few SEO articles, and direct outreach to small agencies. Biggest unknowns: whether people will pay in Bitcoin without card/Lightning, and how much support "I paid, where's my licence" generates while waiting for confirmations.
>
> Link: [site]. Repo: [GitHub]. I'm happy to share numbers as I go if useful.

### r/SEO / r/bigseo / r/TechSEO (educational angle)

**Title:** I made a free technical SEO checklist/crawler — 42 checks, 5 free pages, no signup

> I built a small crawler called CrawlHalo that runs 42 technical checks on server-rendered HTML: status codes, redirects, robots.txt/sitemap, canonicals, meta robots, titles/meta descriptions, headings, thin/duplicate content, images (alt/dimensions), links, JSON-LD, Open Graph, security headers, response time and HTML size. It groups issues by check with affected URLs and a suggested fix, and exports CSV/print reports.
>
> The free scan covers 5 pages with no account, so you can try it on a small site or a section before deciding if it's useful. Paid plans are one-time ($29 for 250 pages, $79 for 1,000 pages + white-label).
>
> What it doesn't do: render JavaScript, audit backlinks, track rankings, or replace a full suite like Ahrefs/Semrush (I list their current prices and limits honestly on the page).
>
> I'd genuinely like the community's feedback on the check list and severity/scoring choices — what would you add or change for real client audits? [link]

### r/juststart / content site owners

**Title:** Built a $29 one-time crawler to find technical issues on content sites (free 5-page scan)

> If you run a content/affiliate site with a few hundred pages, technical issues like broken internal links, missing/duplicate titles, thin content, noindex pages, missing canonicals, or images without alt text are easy to miss. I built CrawlHalo to find them without another monthly subscription: free 5-page scan, $29 one-time for 250 pages, $79 one-time for 1,000 pages + white-label reports. It reads server-rendered HTML (no JS rendering). Reports export to CSV/print-PDF. Feedback welcome: [link].

### r/webdev

**Title:** Show r/webdev: pay-once SEO crawler on Cloudflare Workers + D1 (42 checks, free 5-page scan)

> Lead with the technical build (static ES modules, Worker + D1, HTMLRewriter, ES256 licence, on-chain Bitcoin verification) and mention the product/pricing briefly at the end. Invite code-review style feedback, not just upvotes.

---

## 3. X / Twitter thread

**Tweet 1**
> I built CrawlHalo: a technical SEO crawler you pay for once. 42 checks, up to 1,000 pages, client-ready reports. Free 5-page scan, $29 Solo, $79 Agency. No subscription, no account, Bitcoin only. [link]

**Tweet 2**
> Why? Technical audits shouldn't require a $129+/month suite or an annual desktop licence for work you do a few times a year. CrawlHalo does the crawl, the checks, and the report — then you own it (v1.x). [screenshot]

**Tweet 3**
> What it checks: crawlability & indexing (15), on-page & content (21), performance & security headers (3), structured data & Open Graph (3). Every issue has severity, affected URLs, evidence and a plain-English fix. [screenshot of issues tab]

**Tweet 4**
> How payments work (because it's a fun bit):
> - every invoice gets a unique exact sats amount (USD→BTC live rate + random 1–999 sat offset)
> - 0-conf shows "confirming" — no access yet
> - 1 confirmation → Worker signs an ES256 licence token
> - server checks the licence + DB on every crawl [screenshot of invoice]

**Tweet 5**
> The stack: static HTML/ES modules on GitHub Pages, one Cloudflare Worker, D1. No framework, no cookies, no analytics on the site. Code is public/source-available (custom licence — not open source, don't redeploy it as a competing service). Repo: [GitHub link]

**Tweet 6**
> Not a full Ahrefs/Semrush replacement: no backlink index, no keyword DB, no JS rendering. If you need those, keep the suites. If you mainly need a technical crawl + fix list + report, CrawlHalo is $29–$79 once.
>
> Free scan: [link]. Feedback very welcome — what check would you add? [screenshot report overview]

**Ongoing build-in-public post ideas:** "Why I priced it $29 once", "How exact-sat invoice matching works", "A 42-point technical SEO checklist", "What I learned from the first 10 customers" (only with real numbers), "One report, annotated".

---

## 4. LinkedIn post (agency owners / freelancers)

> Most small agencies and freelance SEOs don't need another $129–$139/month SEO suite to run a technical audit. They need a crawl, a clear list of what's broken, and a clean report for the client.
>
> I built CrawlHalo for that job:
> - 42 technical SEO checks across crawlability/indexing, on-page content, performance/security headers and structured data/social
> - up to 250 pages (Solo, $29 once) or 1,000 pages with white-label client reports (Agency, $79 once)
> - issues prioritised by severity with affected URLs, evidence and plain-English fixes
> - CSV, JSON and print-ready/PDF exports
> - no subscription, no account, no card — paid once in Bitcoin; free 5-page scan to try it
>
> It's deliberately narrow: no backlink index or keyword database, and it reads server-rendered HTML (no JavaScript rendering). If you already pay for a full suite, keep it for the things it's good at — CrawlHalo is the pay-once tool for the audit itself.
>
> Try a free scan: [link]. I'd value feedback from agency folks: what would make the white-label report genuinely client-ready for you?

---

## 5. Product Hunt

**Tagline (≤ 60 chars):** Technical SEO crawler you buy once — from $29 in Bitcoin

**Short description:** CrawlHalo runs 42 technical SEO checks on up to 1,000 pages and turns them into prioritised, client-ready reports. Free 5-page scan; Solo $29 and Agency $79, one-time, paid in Bitcoin. No subscription or account.

**First comment (maker):**

> Hey Product Hunt 👋
>
> I built CrawlHalo because technical SEO audits felt stuck between two bad options: expensive monthly suites with backlink/keyword features I barely used, or annual desktop licences. I wanted a tool that does the crawl, the checks and the client-ready report — and then you own it.
>
> What it does:
> - Free scan of 5 pages, no signup
> - Solo: $29 once, 250 pages per audit, unlimited audits
> - Agency: $79 once, 1,000 pages, white-label reports with your agency/client name
> - 42 checks, severity-ranked issues, affected URLs, evidence and fixes
> - CSV, JSON and print/PDF export
>
> Payments are Bitcoin-only to a fixed address. Each invoice gets its own exact satoshi amount, and a licence is issued automatically after the first confirmation. The licence is ES256-signed and checked server-side on every crawl.
>
> It's intentionally narrow: it doesn't render JavaScript, doesn't have backlink or keyword data, and isn't a replacement for a full suite. It's the pay-once tool for the technical audit itself.
>
> I'd love your feedback on the check list and the report. If you try the free scan and something's missing, tell me and I'll look at it. Thanks!
>
> [link + screenshots/GIF]

**Gallery plan (1270×760 or square):**
1. Hero screenshot: report overview + score.
2. Free scan / report issues with fix guidance.
3. White-label client report (print preview).
4. Bitcoin checkout invoice with QR, exact sats, countdown.
5. Pricing table ($0 / $29 / $79 one-time).
6. "How it works" / architecture diagram or 3-step graphic.

**Launch logistics:** schedule for 12:01 a.m. PT; have 5–10 genuine supporters (people who have used it, not bots) visit/comment; be present all day to answer; do not offer incentives for upvotes (against PH rules); post a thank-you/follow-up in the comments.

---

## 6. Direct outreach

### Cold email / LinkedIn DM to small agencies or freelancers (personalised)

**Subject:** Quick free audit of [their site]? (pay-once SEO crawler, $29/$79)

> Hi [First name],
>
> I'm the maker of CrawlHalo, a new technical SEO crawler. I ran a free scan on [their site] and noticed a few fixable things — for example [one specific real finding, e.g., "three internal links point to 404s" / "four pages share the same title"].
>
> I'm not asking you to buy anything. I'm looking for feedback from people who do client audits: would a pay-once tool (Solo $29 for 250 pages; Agency $79 for 1,000 pages + white-label reports) be useful alongside your current stack, or is something missing?
>
> If you'd like, I'll send the full report (CSV or PDF) for [their site] — no strings attached. Either way, the free scan is here: [link].
>
> Thanks for your time,
> [Name]
> [Site] · [GitHub]

**Rules:** only contact businesses where you can genuinely add value; don't scrape/harvest emails in violation of privacy/spam laws (GDPR/PECR/CAN-SPAM) — use public business contact details with a legitimate interest, include a clear opt-out ("reply 'no thanks' and I won't follow up"), keep a suppression list. 10–20 personalised emails/day maximum. Never send findings that reveal security vulnerabilities or sensitive data.

### Follow-up (5–7 days later, once only)

> Hi [First name], just floating this back up — happy to send the free audit report for [site] if useful. No worries if not; I'll leave you alone after this. [link]

### Partner/affiliate pitch (agencies, newsletter authors, educators)

> Hi [Name], I run CrawlHalo, a pay-once technical SEO crawler (free 5-page scan; $29/$79 one-time, Bitcoin). I'm setting up a small partner programme for agencies and SEO educators: [30% commission on tracked sales via a unique checkout link / free Agency licence for an honest review]. Interested in trying it on one of your own sites first? [link]

---

## 7. Directory and profile copy (reuse everywhere)

**Name:** CrawlHalo
**Tagline (60 chars):** Technical SEO crawler you buy once — 42 checks, 1,000 pages
**Short description (150 chars):** Run 42 technical SEO checks on up to 1,000 pages, prioritise fixes and export client-ready reports. $29/$79 one-time in Bitcoin. Free 5-page scan.
**Long description:**

> CrawlHalo is a browser-based technical SEO crawler for freelancers, small agencies and founders. It crawls up to 250 pages (Solo, $29 one-time) or 1,000 pages with white-label client reports (Agency, $79 one-time), runs 42 checks across crawlability/indexing, on-page content, performance/security headers and structured data/social, and groups issues with severity, affected URLs, evidence and plain-English fixes. Reports export as CSV, JSON and print-ready PDF. A free 5-page scan requires no account. Paid licences are lifetime v1.x licences, bought once with Bitcoin and verified on-chain; there is no subscription. The stack is a static site (GitHub Pages) plus a single Cloudflare Worker and D1 database. It does not render JavaScript or include backlink/keyword data. Not affiliated with Ahrefs, Semrush or Screaming Frog.

**Categories/tags:** SEO, Technical SEO, Website Audit, Developer Tools, SaaS, Bitcoin, Privacy, Freelancer Tools, Agency Tools, Cloudflare Workers, no-subscription, pay-once.
**Repo description:** "Pay-once technical SEO crawler: 42 checks, up to 1,000 pages, white-label reports, Bitcoin-verified lifetime licences. Cloudflare Worker + D1 + static ES modules."
**Repo topics:** `seo`, `technical-seo`, `seo-tools`, `website-audit`, `site-crawler`, `cloudflare-workers`, `d1`, `bitcoin`, `esm`, `vanilla-js`, `white-label`, `pay-once`.

---

## 8. Link tracking and channel conventions

No analytics are installed; use UTM/ref query parameters and track manually in your ops sheet.

| Channel | Example link |
| --- | --- |
| Show HN | `https://sbdhkfl.github.io/crawlhalo/?utm_source=hn&utm_campaign=launch` |
| X/Twitter | `...?utm_source=x&utm_campaign=launch` |
| Reddit | `...?utm_source=reddit&utm_campaign=r_sideproject` |
| Product Hunt | `...?utm_source=producthunt&utm_campaign=launch` |
| Blog article | `...?utm_source=blog&utm_campaign=article_slug` |
| Partner/affiliate | `checkout.html?plan=agency&ref=partner_name` |

Record orders against channels by asking early buyers (in the GitHub issue template or a short greeting) "How did you find CrawlHalo?" and by checking order counts around each post time. Later, add privacy-friendly analytics.

---

## 9. 30-day launch calendar

| Week | Content / SEO | Community / launch | Product / ops |
| --- | --- | --- | --- |
| Pre-launch (week -2 to -1) | Write first 4 articles + FAQ; set up sitemap/GSC if custom domain | Warm up accounts; follow/engage; join 2–3 SEO communities | Real payment E2E test; repo polish; screenshots/GIF; issue templates |
| Week 1 | Publish "42-point technical SEO checklist" + "How to run a free technical SEO audit" | Show HN, X thread, LinkedIn, Indie Hackers, r/SideProject, Product Hunt (if ready) | Daily health/orders check; reply to every comment; fix urgent bugs |
| Week 2 | Publish "Screaming Frog alternative for pay-once technical audits" (honest comparison); "How to write a client-ready SEO audit report" | Reddit educational posts; 10–20 outreach DMs/day; submit to 3–5 directories (AlternativeTo, SaaSHub, etc.) | Collect testimonials; add privacy-friendly analytics; ship quick feedback wins |
| Week 3 | Publish "White-label SEO audit report: what to include + template" and "10 technical SEO issues CrawlHalo finds most" | X build-in-public thread with real numbers/learnings; Podcast/newsletter pitches; PH follow-up if launched | Evaluate support themes; plan email delivery or recovery improvements |
| Week 4 | Publish "Ahrefs/Semrush vs a one-time crawler: what you actually need for technical SEO" | Continue outreach; answer community threads; post a "launch retro" (Indie Hackers/X) | Monthly review: revenue by plan/channel, refunds, uptime, cost, top feature request |

---

## 10. Launch-day checklist

- [ ] Production `api/health` and `api/config` green; real E2E payment verified earlier
- [ ] Checkout tested with a fresh browser profile (free scan → invoice → order deep link → recovery page loads)
- [ ] GitHub repo public with README screenshots, topics, description, website link, release `v1.0.0`, issues enabled, private vulnerability reporting enabled
- [ ] GitHub Pages live, HTTPS enforced, all links from the landing page work, 404 page works
- [ ] Sitemap submitted / accessible; canonical and OG URLs point to the live domain
- [ ] Launch posts proofread, links tested, screenshots/GIF attached, prices/claims dated accurately
- [ ] Operator available for 6+ hours to reply to comments and support; monitoring tab open (health endpoint, D1 orders)
- [ ] Ops ledger ready (orders, refunds, support, channel notes, testimonials)
- [ ] No secrets or test data in the public repo; production D1 has no smoke-test orders
- [ ] Thank-you/follow-up posts drafted for the next day; launch retro planned

---

## 11. Content ideas backlog

1. 42-point technical SEO checklist (lead magnet page linking to the free scan)
2. How to run a free technical SEO audit in 5 minutes (step-by-step with screenshots)
3. Screaming Frog alternatives: desktop licence vs subscription suites vs pay-once crawler (dated pricing table)
4. Ahrefs Lite vs Semrush vs CrawlHalo for technical audits: what each is actually good at
5. White-label SEO audit report: sections, examples, and how to present it to clients
6. How to fix broken internal links (workflow + CrawlHalo report screenshot)
7. Canonical tag mistakes: missing, multiple, mismatched, broken targets
8. robots.txt blocks all crawlers: how to detect and fix it
9. Duplicate titles and meta descriptions: how to find and fix them at scale
10. Thin content vs duplicate content: what CrawlHalo flags and why
11. Technical SEO checklist before a website migration
12. JSON-LD errors: how to validate structured data quickly
13. Core Web Vitals vs server response time/large HTML: what a crawler can and can't tell you
14. Why I priced a technical SEO crawler at $29 once (and how the maths works)
15. How exact-sat Bitcoin invoice matching works (engineering deep dive)
16. How we verify Bitcoin payments before issuing a licence (without a payment processor)
17. Privacy-friendly SEO tools: what CrawlHalo stores (and what it doesn't)
18. A pay-once stack for freelancers: CrawlHalo + spreadsheets + Search Console
19. Agency pricing: what a $29–$79 one-time tool means for client billing
20. What 100 real free scans found (anonymised aggregate stats — only if you have real data and permission/appropriate aggregation)

---

## 12. Dos and don'ts

**Do**

- Be transparent about limitations (no JS rendering, no backlink/keyword DB, Bitcoin-only, not a full suite replacement).
- Use dated competitor prices with links to their pricing pages.
- Reply to feedback fast, especially during launch.
- Share real screenshots and real numbers.
- Give value in communities before linking.
- Keep the one-time price clean; use value-adds instead of permanent discounts.

**Don't**

- Spam subreddits, mass-DM, or post the same link across dozens of communities in one day.
- Buy reviews, upvotes, or fake testimonials.
- Claim "open source" (it is source-available under a custom licence), "unlimited everything", "replaces Ahrefs", or "forever" without qualification.
- Use competitor names in domains/ad copy in a misleading way or imply endorsement.
- Publish customer data, txids paired with order IDs, or keys in issues/screenshots.
- Promise email delivery or card payments that the product does not yet support.
