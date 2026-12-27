# Legal, tax and compliance notes

> **This is not legal, tax or financial advice.** CrawlHalo's terms, privacy policy, refund policy, licence and this note are plain-language templates prepared by a non-lawyer. Laws differ by country and change over time. Before operating commercially at scale — and ideally before taking the first payment — have a qualified lawyer and accountant in your jurisdiction review the site policies, licence, business structure and tax treatment. The items below are prompts for those conversations, not conclusions.

## 1. Operator identity and contact information

Current state: the site operates under the brand "CrawlHalo"; support is via the GitHub issue tracker (`https://github.com/sbdhkfl/crawlhalo/issues`); the privacy/terms pages do not name a legal entity, postal address, company number, or direct email.

What to review:

- **Consumer disclosure laws** (EU/UK e-commerce and distance-selling rules, US state online seller rules, Australia, Canada, etc.) commonly require a trader's legal name, geographic address, email/contact details, and sometimes registration number/VAT number to be displayed before purchase. A GitHub handle may not satisfy this.
- **EU/UK "Impressum"/legal notice requirements** if you sell into those markets.
- **App store/marketplace or payment provider rules** may also require seller identity (not currently applicable with direct Bitcoin).
- **Recommended action:** decide the legal entity (sole proprietor vs. limited company/LLC/Ltd), get a business email and website/domain, add a clearly linked "Legal notice / Contact" section to the footer and legal pages with the operator's legal name, address (or registered office), and email. Add the same identity to invoices/receipts and support replies.
- **Privacy law:** the privacy policy must identify the data controller and a contact point for requests (see §4).

## 2. Business structure and liability

- Consider forming a limited-liability entity before revenue grows, to separate personal assets from business liabilities and to simplify accounting. Register the business name where required; open a dedicated bank/accounting trail.
- **Crypto wallet separation:** use a dedicated receiving wallet for CrawlHalo (ideally a hardware wallet), separate from personal funds. The public address is already static and published; changing it later is possible in `wrangler.toml` but requires diligence because customers may have saved the old address. If you change address, keep watching the old address for late payments and document the change.
- **Insurance:** consider professional indemnity/errors-and-omissions and cyber liability cover once revenue justifies it; audit reports can be relied on by clients even with disclaimers. Check whether your existing insurance excludes cryptocurrency/software.
- **Records:** keep order records, licences, refund ledger, txids, USD-at-receipt values, support correspondence and key backups. Define a retention period consistent with tax/accounting duties and privacy law.

## 3. Terms of service, licence and consumer rights

Review points in `public/terms.html`, `public/refunds.html`, `public/privacy.html` and `LICENSE`:

### 3.1 Licence scope and wording

- **Solo vs Agency:** Terms currently say Solo covers the buyer's own sites/business and clients' sites they personally manage; Agency covers commercial client work and white-label reports. Make sure every marketing page (landing, README, checkout, plans.js) describes this consistently. If you want Solo to allow freelance client work too, change both the terms and the plan description deliberately.
- **"Lifetime" definition:** Terms define it as the lifetime of the current major version (v1) while operated and maintained, with no guarantee of free future major versions or perpetual third-party compatibility. The landing, checkout and FAQ copy was revised in v1.0.0 to remove unqualified "forever"/"never expires" promises and to state that the licence covers v1 while v1 is operated and maintained. Keep it that way: avoid marketing that promises "forever" or "all future updates forever", and re-check copy whenever the pricing page/FAQ is edited.
- **Source-available licence:** `LICENSE` is a custom source-available evaluation licence, not an OSI-approved open-source licence. Do not call the project "open source" in marketing or GitHub topics if that could mislead; "source-available" / "public code" is accurate. Have a lawyer review enforceability and whether the restrictions survive in your jurisdiction.
- **Third-party components:** OFL font licence text (`public/assets/fonts/OFL.txt`) and qrcode-generator MIT notice (`THIRD_PARTY_NOTICES.md`) are included. Keep them if you change fonts/vendored libraries. If you add dependencies, check their licences and add notices.
- **Trademark:** "CrawlHalo" has not been formally cleared. Search national/EU/US trademark databases and domain/handle availability before investing heavily in the brand. Do not use competitor names in the product name or domain.

### 3.2 Consumer law and refunds

- **Mandatory rights cannot be waived.** The Terms correctly say nothing limits mandatory consumer rights. In the EU/UK, consumers generally have a 14-day right to withdraw from distance contracts; for digital content supplied immediately, the right can be lost only if the consumer expressly consents to immediate performance and acknowledges losing the right. The current flow gives immediate licence access after payment; the refund policy voluntarily offers a 14-day money-back guarantee, which is simpler and more generous, but add appropriate pre-contract consent language if needed for your market and have counsel review. In other jurisdictions (e.g., Australia/Canada), statutory consumer guarantees may apply regardless of the policy.
- **Pre-contract information:** Check requirements for clear disclosure of price, currency, taxes, functionality, compatibility/technical limitations (e.g., no JavaScript rendering), licence term, refund process, complaint handling and contact details before purchase. Add the missing identity/contact items.
- **Refund mechanics:** Paying refunds in Bitcoin to a buyer-supplied address has practical and legal implications; keep the policy's 14-day window, ask for an address, and document. If you offer the choice between exact BTC and USD-rate conversion, state how the rate is determined and when the refund is deemed paid.
- **Wording "we keep watching expired invoices for 24 hours":** the code checks each order until `created_at + verify_window` (24 hours from invoice creation, i.e. ~23 hours after the 60-minute invoice expires). Make the legal/FAQ wording precise ("until 24 hours after the invoice was created") to avoid a mismatch.
- **Unfair contract terms:** Broad liability exclusions, mandatory arbitration/jurisdiction clauses and one-sided changes can be unenforceable in consumer contracts (EU/UK/Australia, some US states). Have counsel review the limitation of liability and governing law clauses for each target market.
- **Complaints/ADR:** EU/UK rules may require information about alternative dispute resolution or complaint handling. Check current requirements in the markets you sell to.
- **Age:** Add an eligibility statement (e.g., 18+ or age of majority in the buyer's jurisdiction) if counsel advises.

### 3.3 Acceptable use and crawling law

- Terms already prohibit crawling sites without authorisation and require users to respect robots.txt, site terms and law. Keep that prominent. The tool fetches publicly reachable pages on user instruction; the user is the requester. Depending on jurisdiction, automated access can raise claims (CFAA-style, computer misuse, contract/ToS, database rights, privacy, scraping of personal data). The disclaimers and user responsibility clauses help but do not eliminate operator risk; avoid marketing that encourages ignoring robots.txt or scraping unauthorised targets.
- The tool's robots.txt handling is described in the Terms ("does not obey robots.txt directives to skip pages; reads and reports issues"). Ensure marketing copy matches: it "checks" robots.txt, it does not "respect" or "obey" it. README was updated to say "checks robots.txt".

### 3.4 Disclaimers and claims

- The audit results are automated and may be wrong/incomplete; Terms disclaim warranties and search-ranking guarantees. Keep that consistent with any case studies/testimonials ("not typical results").
- **Comparative advertising:** mentioning Ahrefs, Semrush and Screaming Frog is generally allowed in many jurisdictions if factual, not misleading, and not disparaging. Include the date prices were checked (currently 27 December 2026 on the landing page), link to the competitor pricing pages, and avoid implying affiliation/endorsement. Re-check competitor prices periodically and update; stale prices can be misleading. The README/BUSINESS_MODEL also label prices as dated.
- **"Top tier" / "twice as cheap":** make sure external marketing claims are specific and substantiable (e.g., "$29 once vs Ahrefs Lite $129/month listed on 27 Dec 2026" rather than unsupported "best in the world"). Consumer protection/AS advertising codes apply to savings claims.
- **Testimonials/reviews:** use only real, permissioned testimonials; don't incentivise positive ones without disclosure; don't write fake reviews.

## 4. Privacy and data protection

Current data flows:

- Optional email at checkout (used for recovery), order/price/sat/txid/timestamp data, licence tokens, per-audit page counters stored in D1 (Cloudflare).
- Browser `localStorage`: licence token, cached licence info, last order ID, last audit report (may include crawled page content), branding names, prefill email.
- Static site hosted on GitHub Pages; Cloudflare Workers/D1; external sub-processors/APIs: mempool.space, blockstream.info (address queries), CoinGecko/Kraken/Coinbase (BTC/USD rate), GitHub (issues/site), Cloudflare. No analytics, no cookies, no ad pixels.
- Crawled page data (URLs, page content) is processed in the Worker and returned to the user's browser; the Worker sends user-supplied URLs to arbitrary third-party websites. Those sites may log the Worker's request metadata.

Review points:

- **Identify the controller** and contact in the privacy policy; list legal bases (contract for order/licence, legitimate interests for abuse prevention/support, legal obligation for tax records, consent where required), retention periods, and data subject rights.
- **GDPR/UK GDPR:** data subject rights (access, rectification, erasure, portability, objection, restriction), response timelines, international transfer mechanism for Cloudflare/GitHub (SCCs, UK IDTA, EU-US DPF where applicable), records of processing, potential DPO/representative needs. No special-category data is intentionally collected; do not collect unnecessary personal data.
- **CCPA/CPRA and US state laws:** no "sale"/"sharing" for ad tech (none installed); still may need privacy notice at collection, rights handling, and policy updates depending on thresholds. Don't assume exemption; check.
- **On-chain data is public and permanent:** Bitcoin transactions and amounts are visible to anyone; the order-to-email linkage in D1 is private. If you publish support threads or txid + order ID together, you may reveal customer purchase/payment information. Keep these out of public issues; use private channels.
- **Browser storage and ePrivacy:** localStorage for licence/order/preferences is generally strictly necessary for the requested service; if you add analytics, ads or non-essential cookies later, reassess consent requirements (cookie banners in EU/UK, opt-out rules elsewhere).
- **No outbound email currently:** if you add email delivery (recommended for licences/receipts), check email marketing consent rules (CAN-SPAM, GDPR/ePrivacy soft opt-in) and transactional vs marketing distinctions.
- **Children:** the service is not directed at children; add an age statement and avoid collecting children's data.
- **Breach notification:** have a process to assess and notify regulators/customers within applicable deadlines (e.g., 72 hours under GDPR) if personal data is breached.
- **Operator location:** privacy law obligations apply based on where customers are, not only where you live. If you are outside the EU/UK but sell there, consider whether an EU/UK representative is required.
- **Privacy policy completeness:** the current template covers data collected, localStorage keys, service providers, retention, rights, and no tracking; update with controller identity/contact, specific retention periods, legal bases, transfer details and complaint rights once counsel reviews it.

## 5. Bitcoin, tax and regulatory considerations

### 5.1 Tax

- **Revenue recognition:** record the USD fair-market value of each BTC payment at the time of receipt (the invoice's locked BTC/USD rate and actual time received are useful evidence). Your accounting currency may require translation; keep both BTC and USD records.
- **Sale of BTC:** in many jurisdictions, receiving BTC as payment is treated as income at FMV, and later selling/converting/spending BTC is a separate disposal subject to capital gains/income tax rules. Track basis and each movement; use a crypto bookkeeping tool or an accountant experienced with crypto. Do not rely on this note for tax classification.
- **Sales tax/VAT/GST:** digital software/services sold B2C across borders may create registration and collection obligations (e.g., EU VAT OSS, UK VAT, Australian GST, US state economic nexus/sales tax on digital goods). A one-time lifetime software licence is generally a digital service, but classification and thresholds vary. USD pricing and lack of tax display should be reviewed; display tax-inclusive or tax-added pricing as required.
- **Invoices/receipts:** issue or provide on request a receipt showing operator identity, order ID, date, product/plan, USD price, BTC amount/rate, and applicable taxes. The checkout success screen shows order ID/licence; consider a printable receipt or email later.
- **Recordkeeping:** keep D1 exports, the refund/manual-adjustment ledger, wallet statements, and bank/accounting records for the required period (often 5–10 years depending on country).

### 5.2 Crypto regulatory perimeter

- **Merchant acceptance:** accepting BTC as payment for your own software, without exchanging, custodying for others, or transmitting funds for third parties, is often treated differently from money transmission/crypto-asset services, but rules vary and are evolving (e.g., EU MiCA, UK FCA cryptoasset regime, US federal/state money transmitter rules, Canada FINTRAC, Australia AUSTRAC). Consult a local crypto lawyer to confirm whether merely accepting BTC for your own software triggers registration.
- **Avoid becoming a gatekeeper:** do not let others use your checkout/API to accept payments for third parties; you are only selling your own licences.
- **Sanctions/AML:** even if not a regulated financial institution, you must not transact with sanctioned persons/entities or provide software/services to embargoed jurisdictions as applicable in your country. Consider basic risk controls as volume grows (e.g., screening large/unusual payments or transactions from sanctioned addresses using a blockchain analytics provider, terms prohibiting prohibited-country use). Bitcoin's pseudonymity means the operator cannot verify buyer identity; consult counsel on whether that is acceptable for your business model and wallet/accountant arrangements.
- **Tax/AML record-keeping and reporting:** there is no KYC currently. If regulation or banking relationships require it, adapt before scale; do not open a commercial bank account under false descriptions of the business.
- **Crypto volatility/treasury:** set a written policy for converting BTC to fiat/stablecoins or holding; consider custody risk (hardware wallet, multisig, backups), and the tax impact of each conversion. Do not invest customer funds or commingle.

### 5.3 Payment mechanics and terms

- **Irreversibility:** terms correctly say Bitcoin payments are final/public and no chargebacks. Keep refunds discretionary/manual per policy.
- **Exact-amount matching:** terms require exact amount in a single on-chain transaction; wrong/over/underpayments or batched withdrawals may need manual support. Ensure marketing/checkout warns users to account for exchange withdrawal fees and to send the exact amount; consider adding a warning not to use exchanges that batch withdrawals or deduct fees from the amount.
- **Invoice expiry/verify window:** align terms with actual 24-hour-from-creation verification window as noted.
- **Address ownership:** the configured receiving address must be genuinely controlled by the operator; losing the private key means losing funds. Never place seed/private keys in the repo or environment. Consider a fresh address for the business with documented backup and testing before announcing. (Current deployment uses the user-provided address.)
- **Third-party API terms:** mempool.space, blockstream.info, CoinGecko, Kraken, Coinbase and GitHub/Cloudflare have their own terms/rate limits and may restrict commercial/high-volume use. Review them; at higher volume, run your own Bitcoin/Esplora node or use a paid API. GitHub Pages has usage limits and is not an SLA-backed CDN for high-traffic commercial sites; consider Cloudflare Pages/custom domain later.

## 6. Accessibility

- The European Accessibility Act (applicable from 28 June 2025 for many e-commerce/services offered to EU consumers) and other accessibility laws may apply; WCAG 2.1/2.2 AA is the common benchmark. The site is responsive with keyboard-operable controls and semantic markup, but it has not been professionally audited (colour contrast, focus traps in the licence dialog, screen-reader labels, reduced motion). Budget for an accessibility audit and fixes as you grow into regulated markets.

## 7. Platform terms and account security

- **GitHub:** source-available repo and Pages usage are subject to GitHub Terms/Acceptable Use; keep the licence consistent with GitHub's terms; ensure no secrets are committed. Enable 2FA, branch protection and private vulnerability reporting.
- **Cloudflare:** Worker/D1 usage subject to Cloudflare Self-Serve Terms and acceptable use; crypto-related content should be reviewed against current Cloudflare policies. Enable 2FA, billing alerts and least-privilege OAuth tokens.
- **Wrangler OAuth token:** `npx wrangler login` stores a token on this machine; revoke unused OAuth grants in the Cloudflare dashboard and avoid sharing the machine/terminal.
- **Sole-source risks:** keep offline backups of the repo, key file, D1 exports and docs so the business can be restored or migrated if an account is lost.

## 8. Practical compliance checklist

### Before/at launch (minimum)

- [ ] Add legal operator identity (name/entity, address, email) and a direct support contact to the site footer, Terms, Privacy, Refund Policy and README/support docs. Replace or supplement GitHub-issues-only support.
- [ ] Decide business structure, register if needed, open separate finances, and record sales in a ledger with USD-at-receipt values.
- [ ] Have a lawyer in your jurisdiction review Terms, Privacy, Refund Policy, `LICENSE` and this note; implement changes.
- [ ] Align "lifetime", invoice expiry/24-hour window, Solo/Agency commercial scope and "source-available" wording across site, README and docs.
- [ ] Confirm receiving-wallet ownership and secure offline backup (hardware wallet/multisig); never share seed/private key.
- [ ] Verify no secrets in git; enable 2FA and branch protection on GitHub and Cloudflare.
- [ ] Check "CrawlHalo" trademark/domain availability.
- [ ] Add `robots.txt`/sitemap for a custom domain or accept that the Pages subpath robots.txt is not host-root; plan custom domain.

### Within first 3–6 months of revenue

- [ ] Accountant review of VAT/GST/sales tax, income tax and crypto disposals; register for taxes if thresholds met; issue compliant receipts (and email receipts if added).
- [ ] Crypto regulatory review (money transmission/MiCA/FCA/state rules) in light of volumes and jurisdictions served; document position.
- [ ] Sanctions/AML risk policy appropriate to size (terms prohibition, screening if advised, transaction monitoring).
- [ ] Privacy program: data subject request process (documented in `OPERATIONS.md` §6.7), retention schedule, processor list/DPA checks, breach plan, EU/UK representative if required.
- [ ] Accessibility review against WCAG 2.2 AA for the public site/checkout/app; fix high-impact issues.
- [ ] Review competitor pricing claims and update dated comparisons; re-check advertising/endorsement compliance of testimonials.
- [ ] Formalize refund/abuse/manual-unlock ledger and reconciliation; back up D1 and keys; run an incident tabletop (key leak, Cloudflare lockout, explorer outage).
- [ ] Consider professional liability/cyber insurance and an accountant-reviewed emergency reserve for refunds/tax.

### Ongoing

- [ ] Annual legal/accounting review; update policies with new features (e.g., email delivery, analytics, card payments, affiliate programme, v2 pricing).
- [ ] Keep competitor price/claim dates current; re-verify third-party API terms and licences when updating dependencies/fonts.
- [ ] Monitor regulatory developments for Bitcoin payments in your markets and for your customers' jurisdictions.

## 9. Questions to ask your lawyer/accountant

1. What operator identity/contact details must appear on my site and checkout for each market I sell to (EU/UK/US/other)?
2. Does the immediate-access licence flow need explicit consent/acknowledgement of losing the withdrawal right, or is my 14-day guarantee sufficient? Are there mandatory refund rules that override my policy?
3. Is my limitation-of-liability/governing-law clause enforceable for consumers in my target markets? What disputes/ADR disclosures are required?
4. How is accepting BTC for my own software treated for tax (income + capital gains) and for financial regulation (money transmission/MiCA/FCA/state licenses) in my jurisdiction and my customers'?
5. What VAT/GST/sales-tax registrations apply to cross-border B2C sales of a one-time digital licence, and how should prices/receipts display tax?
6. Do I need KYC/sanctions screening or a registered agent/representative for privacy?
7. Is my privacy policy complete (controller, bases, retention, transfers, rights)? Do I need an EU/UK representative?
8. Are comparative mentions of Ahrefs/Semrush/Screaming Frog and my "twice as cheap" claims compliant with advertising law? What disclosures do testimonials/affiliates need?
9. Is my custom source-available `LICENSE` enforceable, and what should I change if I want to accept community contributions?
10. Should I form a limited company/LLC before launching, and what insurance is prudent for an audit-report tool?

## 10. Current gaps in the product that legal review should account for

- No named legal entity, postal address, or dedicated email on the site; support is GitHub issues.
- No cookie/analytics framework (good for privacy; add one carefully if you need measurement, with consent where required).
- No tax/VAT lines or tax-inclusive pricing; USD-only price display.
- No email delivery of receipts/licences (transactional email may be expected in some markets; currently licence is shown on screen and recoverable).
- No admin UI/refund automation; manual SQL operations must follow the documented runbook and be logged.
- Legal pages, licence and this note are templates and require professional review.
