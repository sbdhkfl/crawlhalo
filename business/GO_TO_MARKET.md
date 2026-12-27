# Go-to-market plan

Goal: turn CrawlHalo's $0-cost production capacity into repeatable, organic demand — first 100 paying customers, then 600+ in year one (base case). This plan prioritises channels that cost time rather than money, because the one-time price point ($29/$79) cannot support expensive paid acquisition on its own.

> Targets and conversion rates are planning assumptions, not guarantees. Measure everything, kill channels that don't convert, double down on the ones that do.

## 1. Positioning and message

### Core message

> **Top-tier technical SEO audits. Pay once, from $29 in Bitcoin.**

Supporting messages:

- **42 checks, 1,000 pages, client-ready reports.** Everything needed for a real technical audit, without a monthly suite.
- **Own it for v1 — no renewals.** No subscription, no renewals, no account, no card.
- **Try it free first.** 5-page scan with the full report, no signup.
- **Built for freelancers and small agencies.** White-label reports with your agency and client name on Agency.

### Tagline options

- "The technical SEO crawler you buy once."
- "Pay once. Crawl up to 1,000 pages. Never renew."
- "A technical SEO audit for the price of one month — paid once."
- "Own your SEO audits. $29. Once."

### Proof points (use real ones, never invent stats)

- Live demo anyone can run in under a minute (guest scan).
- 42 checks, four categories, severity-ranked fixes with evidence.
- White-label print/PDF for Agency; CSV and JSON for everyone.
- Public, source-available codebase and changelog; no tracking scripts/cookies.
- Transparent pricing on the page; no hidden renewal.
- Screenshots of real reports in the repo (`docs/screenshots/`).

### Objection handling

| Objection | Response |
| --- | --- |
| "Is this as good as Ahrefs/Semrush?" | "No — and we don't pretend to be. CrawlHalo does the technical crawl-and-audit job: 42 checks, issue prioritisation, fixes and reports. It doesn't have their backlink index or keyword database. If you need those, keep Ahrefs/Semrush; if you mainly need a crawl, CrawlHalo costs $29 once instead of $129+/month." |
| "Why so cheap? What's the catch?" | "Nothing recurring. It's deliberately narrow, runs on cheap serverless infrastructure, takes Bitcoin directly (no card fees/chargebacks), and has no sales team. The $29 also helps because you're buying v1.x as-is — try the free scan first." |
| "Only Bitcoin? I don't have crypto." | "Today checkout is Bitcoin-only; a wallet like Strike, Cash App, Coinbase, Kraken or a hardware wallet can send on-chain BTC. The QR code fills in the exact amount. Card/Lightning are on the roadmap if there's demand." |
| "Does it render JavaScript?" | "No. It reads server-rendered HTML, the same way most search crawlers see it first. If your site is client-side rendered and the HTML is empty, CrawlHalo will (correctly) flag thin/missing content; it's not the right tool for JS-only SEO QA." |
| "What does lifetime mean?" | "Lifetime of v1: updates to the current major version while CrawlHalo v1 is operated and maintained. Future major versions (v2) may be paid upgrades. It's spelled out in the Terms." |
| "Can I use it for client work?" | "Solo covers your own sites and clients' sites you personally manage. If you deliver commercial client work/white-label reports, choose Agency ($79 once)." |
| "Is it safe / what do you do with my data?" | "No account, no cookies, no analytics scripts. Only an optional email for licence recovery, order/licence records, and page-usage counters. The licence is verified locally and server-side; the code is public to inspect." |
| "Do you offer refunds?" | "Yes — 14 days, in Bitcoin, per the published Refund Policy. No interrogation." |
| "Who is behind this?" | Answer honestly as an independent developer/operator; point to the public repo, changelog, and responsive issue tracker. Do not fake a team or fake testimonials. |

## 2. Audiences and where to find them

| Audience | Where they spend time | Best hook |
| --- | --- | --- |
| Freelance SEOs | r/SEO, r/bigseo, r/TechSEO, X SEO community, LinkedIn, SEO Slack/Discord groups, Twitter SEO threads, local SEO Facebook groups | "$29 once vs $129/month; get a clean audit for a client's site" |
| Small agencies | LinkedIn, agency owner communities, Webflow/Shopify partner groups, r/agency, X | "White-label client reports for $79 once" |
| Indie founders / developers | Hacker News, r/SideProject, r/indiehackers, r/webdev, Indie Hackers, X build-in-public, Product Hunt | "I built a pay-once technical SEO crawler; launch a site without SEO bugs" |
| Content/affiliate site owners | r/juststart, r/affiliatemarketing, r/Blogging, niche forums, Facebook groups, X | "Find broken links, thin pages, duplicate titles across 250 pages without a subscription" |
| Crypto-native / privacy-first buyers | r/Bitcoin (only where self-promotion rules allow), Bitcoin Talk, crypto founder groups, X | "Pay in Bitcoin, no account, no card, no subscription" |

**Rule:** read and follow each community's self-promotion rules. Give useful answers first; post a link only when it genuinely answers the question and the rules allow it. One removed/flagged spam post can damage the brand.

## 3. Channel playbooks

### 3.1 SEO and content marketing (primary compounding channel)

**Why:** buyers search with high intent ("technical SEO audit tool", "Screaming Frog alternative"), content keeps working for years, and CrawlHalo itself is an SEO product — its own site should be a proof point.

**Technical foundations**

- Custom domain recommended (e.g., `crawlhalo.com` if available) for branding and root-level `robots.txt`; update canonical/OG/sitemap/config and point GitHub Pages/Cloudflare to it. The current GitHub Pages subdomain works but `.github.io` subpaths can't host a root robots.txt.
- Verify the site in Google Search Console and Bing Webmaster Tools; submit `sitemap.xml`.
- Target fast load, clean metadata, one H1, internal links, and rich results (FAQPage/SoftwareApplication/Offer JSON-LD on the landing page).
- Avoid thin duplicate landing pages; each article should be genuinely useful and link to the free scan/app.

**Content clusters and keyword map** (validate with Search Console/keyword tools; search intents, not exact volumes)

| Cluster | Example queries | Content assets |
| --- | --- | --- |
| Free tool / audit | free technical SEO audit, free website crawler, free SEO site audit tool | `/app.html` (free scan) optimised title/meta; article "How to run a free technical SEO audit in 5 minutes" |
| Alternatives / comparisons | Screaming Frog alternative, Ahrefs alternative for technical audit, Semrush alternative one-time price, pay once SEO crawler | Honest comparison pages (include feature tables, prices dated, affiliate disclosure where relevant, no trademark misuse) |
| How-to / education | technical SEO checklist, website migration SEO checklist, how to fix broken internal links, canonical tag errors, robots.txt blocks all crawlers, JSON-LD validation errors | 10–15 checklist/how-to articles, each linking to the free scan |
| Agency workflow | white label SEO audit report, SEO audit template for clients, how to present an SEO audit to a client | Templates/report articles showing Agency white-label; downloadable sample report |
| Cost / pricing | Ahrefs pricing comparison, SEO tools one-time payment, lifetime SEO tool | Pricing comparison article; "subscription fatigue" essay |
| Bitcoin / privacy | buy SEO tool with Bitcoin, no account SEO tool, privacy-friendly SEO tools | Short posts on the checkout model and data minimisation |

**Publishing cadence:** 2 useful articles per week for the first 12 weeks, then 1 per week. Each article: one primary intent, a real example (screenshots from CrawlHalo reports), a clear CTA to run a free scan, internal links to related pages/legal pages. Avoid AI-generated filler; thin content will not rank and undermines trust.

**Link building (white-hat):**

- Answer real questions in communities with genuinely helpful audits/answers; link only when relevant.
- Create link-worthy free resources: technical SEO audit checklist PDF, white-label audit report template, "42-point technical SEO checklist" page.
- Submit to legitimate directories and startup lists (see §3.6).
- Guest posts/podcast appearances in SEO/newsletter/indie-hacker communities.
- Offer free audits to SEO newsletters/podcasts in exchange for honest feedback (not guaranteed coverage).
- No buying spam links, PBNs, or link exchanges that violate search guidelines.

**Measurement:** Search Console impressions/clicks/position by page; server-side order counts by date; add UTM parameters to links in each article (`?utm_source=blog&utm_campaign=...`) and ask new buyers in support/issue templates how they found CrawlHalo until analytics are added.

### 3.2 Launch channels (spikes)

Use the ready-to-post copy in [`../marketing/launch-kit.md`](../marketing/launch-kit.md).

| Channel | Timing | What to do | Watch-outs |
| --- | --- | --- | --- |
| Show HN | Launch day, Tuesday–Thursday morning US time | Post a text/tool post as the maker: what it is, why, price, Bitcoin mechanism, technical implementation (Cloudflare Worker + D1, clean-room). Reply to every comment fast | HN dislikes hype/sales tone; be transparent about limitations (no JS rendering, Bitcoin-only); don't ask for upvotes |
| Reddit (r/SideProject, r/indiehackers, r/webdev, r/SEO, r/bigseo, r/TechSEO, r/juststart) | Launch week, staggered | Pick subreddits where you have participated; tailor post to each community; include screenshots and a genuine ask for feedback | Many subs restrict promotion; read rules, ask mods, no cross-posting identical copy everywhere |
| Indie Hackers | Launch day | Post in "Show IH" with revenue/cost transparency and the story | Community values openness; answer questions |
| X/Twitter | Launch week + ongoing | Launch thread with screenshots/GIF, a short demo video, price transparency; build-in-public updates | Engage with SEO/indie hackers before pitching |
| Product Hunt | Week 2–3 after initial feedback | Prepare gallery, tagline, first comment, 3–5 testimonials, launch special? (avoid permanent discounting); notify supporters | PH rewards preparation and a real community, not drive-by asks |
| LinkedIn | Launch week + ongoing | Post for agency owners/freelancers with white-label angle; short demo video | Avoid spam DMs; use content + targeted connection notes |
| Hacker News follow-up / Lobsters / dev forums | If Show HN does well | Share transparent engineering write-up (pay-once Bitcoin licensing, serverless architecture) | Link to the repo/blog, not pure promotion |
| Bitcoin/crypto communities | After basics | Share the Bitcoin checkout/verification story, not just the SEO tool | Respect rules; focus on technical implementation/no-custody/no-account |

Launch week goal: **feedback and early buyers**, not just traffic. Ask early buyers for a testimonial after they use it.

### 3.3 Community engagement (ongoing)

- Spend 20–30 minutes/day answering real technical SEO questions across r/SEO, r/TechSEO, SEO Discords/Slacks, Webflow/Shopify/WordPress developer groups, Indie Hackers, X. When someone posts a URL asking "why isn't my page indexing?", run a free scan and share genuinely useful findings (screenshots), then mention the tool only if relevant.
- Run free "audit giveaways" for a few selected community members in exchange for feedback/testimonial (never fake reviews).
- Create a public "CrawlHalo audit of the week" series on X/LinkedIn (with permission) — showcases real reports and the tool's value.
- Monitor mentions ("CrawlHalo") via GitHub issues, X search, and a Google Alert; reply fast.

### 3.4 Partnerships and affiliate programme (month 2+)

- **Small agencies / freelancers:** offer a partner deal: e.g., 25–30% commission on tracked sales or a free Agency licence for case studies/feedback. Track with unique checkout links (`checkout.html?plan=agency&ref=partner`) and manually record `ref` in an ops sheet (no built-in affiliate tracking yet).
- **Web developers/designers/Webflow/Shopify/WordPress consultants:** they launch sites and can hand clients a technical audit as an add-on; position Agency as a white-label tool they can resell as a service (not software resale).
- **Hosting companies and local web agencies:** co-marketing/guest content; offer a partner-only landing page/UTM.
- **SEO newsletters/podcasts/YouTubers:** offer free Agency licences for honest reviews and a discount code for their audience; track via `ref` links.
- **Education/bootcamps:** free licences for students or a course affiliate deal.

Affiliate rules to publish later: honest claims only, no brand bidding on paid search, no coupon-site spam, disclosure required.

### 3.5 Direct outreach (month 1–3, founder-led)

Build a list of 100 small agencies/freelancers (LinkedIn, Clutch, local directories, Webflow/Shopify partner directories, X). Send a short, personalised offer: run a free audit on their own site, send 2–3 real findings + screenshot, mention the pay-once tool and white-label Agency only if relevant. No mass spam; 10–20 personalised messages/day max. Track replies/sales in a sheet.

### 3.6 Directories, marketplaces and "lifetime deal" sites

- **Free/low-cost listings:** Product Hunt, Indie Hackers products, SaaSHub, AlternativeTo, Startup Stash, Uneed, MicroLaunch, Peerlist, BetaList (if accepted), Tiny Startups, SideProjectors (not selling), GitHub topics (`seo-tools`, `technical-seo`, `website-audit`, `cloudflare-workers`), Hacker News tool directories, SEO tool directories/blog roundups.
- **Lifetime deal platforms** (AppSumo Marketplace, PitchGround, Dealify, SaaS Mantra, etc.): consider only after validating demand. They bring volume but take significant revenue share, often demand discounts, and attract deal hunters with high support/refund load. If testing, cap redemption, keep the public price intact, and model net revenue after fees (often 30–70% to the platform).
- **Trademark/listing hygiene:** product name "CrawlHalo" — check trademark availability and domain/handle squatting before investing in brand SEO; do not use competitor trademarks in domain names or ads in misleading ways (comparative pages are fine when factual).

### 3.7 Paid acquisition (only after organic validation)

At a $29/$79 one-time price, paid acquisition must be tested carefully:

- **Google Search Ads:** high-intent keywords only ("SEO audit tool", "website crawler", "Screaming Frog alternative") with tight ad groups and landing page = free tool/landing; set a small monthly test budget (e.g., $150–$300) and target CPA ≤ $15–$25. Stop keywords with CPC too high relative to one-time price.
- **Newsletter/podcast sponsorships:** small SEO newsletters or podcasts with clear audience fit; use a dedicated `ref` link/landing URL and track sales before renewing.
- **Reddit/X promoted posts:** test only with a strong creative and low budget; often lower intent than search.
- **No display/retargeting:** no tracking pixels are installed; adding them conflicts with the privacy-first positioning unless done carefully with consent.

CAC guardrail: blended gross contribution per sale is ~$47 (60/40 mix) before fixed costs; keep fully loaded CAC under ~$15–$20 to leave room for refunds/support and to stay profitable on a one-time sale.

## 4. Launch timeline

### Pre-launch (T-4 to T-1 weeks)

- [ ] Confirm production checkout works end-to-end with a small real BTC payment; record order/txid privately.
- [ ] Publish repo, Pages, API, release `v1.0.0`, changelog; set repo description, topics, website link, social preview image.
- [ ] Enable GitHub Issues and private vulnerability reporting; create issue templates for bug/feature/support (optional).
- [ ] Capture product assets: landing screenshot, checkout invoice/success, report overview/issues/pages, licence dialog, a 30–60s screen recording or GIF of a crawl, logo/OG image.
- [ ] Write launch posts (Show HN draft, 3–4 Reddit variants, X thread, LinkedIn post, IH post, PH draft) — see launch kit.
- [ ] Warm up accounts: participate genuinely in target communities for 2–3 weeks; follow SEO/indie folks on X; join 2–3 SEO communities.
- [ ] Optional: custom domain + Search Console/Bing verification + sitemap submission.
- [ ] Prepare a simple ops ledger (spreadsheet) for sales, refunds, manual unlocks, channel notes, testimonials, feedback.

### Launch week (example Tuesday–Thursday)

| Day | Actions |
| --- | --- |
| Mon | Final smoke tests; post "launching tomorrow" teaser on X/LinkedIn; double-check D1/Worker health; clear local test data from prod; pin GitHub issue/readme links |
| Tue AM (US) | Show HN launch; X launch thread; LinkedIn post; Indie Hackers Show IH post. Reply to every comment within an hour for the first 6 hours |
| Tue PM | Post tailored version to r/SideProject and r/indiehackers (if rules allow); reply to feedback; monitor orders and health |
| Wed | Post to r/webdev or r/SEO/r/TechSEO with an educational angle (e.g., "42-point technical SEO checklist + free crawler"); publish first blog article; send 10–20 personalised outreach notes |
| Thu | Product Hunt launch (if assets + support ready) or schedule for following week; reply to PH comments all day; share PH link on X/LinkedIn |
| Fri | Post to one or two more relevant communities (r/juststart, r/agency) where appropriate; collect feedback, fix bugs; thank early buyers and ask for a sentence of feedback/testimonial |
| Weekend | Write "launch retro" build-in-public post with real numbers; reply to support; plan next week's content |

### Post-launch (weeks 2–12)

- Publish 2 articles/week (alternate how-to and comparison/alternative content), share each on X/LinkedIn and relevant communities where genuinely useful.
- Outreach: 10–20 personalised emails/DMs/day to small agencies/freelancers for 3 weeks; track replies.
- Collect 3–5 testimonials by email/GitHub from buyers (ask permission to quote; don't fabricate).
- Add privacy-friendly analytics; instrument checkout drop-off and free-scan completion.
- Ship quick wins from feedback; publish changelog updates; post monthly "what I learned / revenue" updates on Indie Hackers/X if comfortable.
- Evaluate paid experiments (Google Ads, newsletter sponsorship) with small budgets and strict CPA tracking; scale only what pays back.

## 5. Assets checklist

- [ ] 1280×640+ product screenshots: landing hero, checkout invoice (QR/address/sats), checkout success/licence, report overview, issues detail, pages tab, licence dialog (see `docs/screenshots/`).
- [ ] 1200×630 OG image (current `og-image.svg/png`), logo, favicon.
- [ ] 30–60 second screen recording: paste URL → free scan → report → upgrade/checkout. (Not created yet — record with the live app; use a screen recorder or capture screenshots into a GIF.)
- [ ] Sample report PDF (from the print view, using a demo site you own) to show quality and white-label output.
- [ ] Product Hunt gallery images (1270×760 or square), tagline (<60 chars), description, first comment, maker comments, CTA.
- [ ] Testimonials (3–5 real ones after launch).
- [ ] UTM/ref link convention table per channel.
- [ ] FAQ/objection answers (above) for comment replies.

## 6. Budget and CAC guardrails

| Phase | Spend | Notes |
| --- | ---: | --- |
| Pre-launch / launch week | $0–$50 | Domain (optional), recording tool if needed; organic channels only |
| Month 1–3 | $0–$300 | Content, outreach, directory listings; optional small Google Ads test ($150–$300) with strict CPA |
| Month 4–12 | $0–$1,000 | Sponsorships/paid tests only if tracked CAC < $20 and payback is clear |

Guardrails:

- Blended gross contribution before time ≈ $47/sale. Keep CAC (including refunds) under ~$15–$20; ideally organic CAC near $0.
- Do not discount the public price for launches; use value-adds (e.g., bonus page pack for a limited period) if needed, and avoid permanent "was $129" fake anchors.
- Track cost per channel and sales per channel monthly; reallocate time/money to the top 2 channels.

## 7. Metrics and feedback loop

Weekly dashboard (spreadsheet is fine):

| Metric | Source |
| --- | --- |
| Site visitors, scans started, scans completed | Add privacy-friendly analytics (not yet installed) |
| Free-to-paid conversion | completed scans vs paid orders |
| Paid orders (Solo/Agency), gross revenue USD/BTC | D1 `orders` |
| Refund rate, support requests | Ops ledger + issues |
| Traffic source / "where did you hear about us?" | UTM/ref links + checkout note/issue template |
| Top 3 support issues / product complaints | Ops ledger → backlog |

Feedback loop: every Friday, review support messages and community replies; pick the single highest-impact fix or content piece for next week. Do not build features nobody asked for; do fix anything that blocks a buyer from paying or using the tool.

## 8. What "publish everywhere" means in practice

Publishing the product means making it discoverable and usable across the places buyers look, not spamming every platform:

1. **Own site** (GitHub Pages + custom domain later) with SEO, sitemap, legal pages, docs.
2. **GitHub** repo, release, topics, README screenshots, issue tracker, source-available code and docs.
3. **Product directories** (Product Hunt, AlternativeTo, SaaSHub, Indie Hackers, etc.).
4. **Community posts and answers** (Show HN, Reddit, X, LinkedIn, SEO communities).
5. **Content/SEO** (how-to, comparison, free-tool pages).
6. **Outreach/partners** (agencies, freelancers, newsletters, podcasts, affiliate programme).
7. **Docs/business ecosystem** (business model, launch kit, ops docs in repo).

Launching on all at once is less effective than launching well on 2–3 primary channels, then adding directories and content over the following weeks. See `marketing/launch-kit.md` for ready-to-post copy.
