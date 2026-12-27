// CrawlHalo audit engine. Pure JavaScript: used by the browser app and by Node unit tests.
// Input: page records returned by POST /api/audit/page. Output: a prioritized report.

export const SEVERITY_WEIGHT = { critical: 20, high: 10, medium: 5, low: 2, info: 0 };
export const SEVERITY_ORDER = ['critical', 'high', 'medium', 'low', 'info'];
export const CATEGORY_LABELS = {
  crawlability: 'Crawlability & Indexing',
  onpage: 'On-page & Content',
  performance: 'Performance & Security',
  structured: 'Structured Data & Social',
};

const CHECKS = [
  // Crawlability & Indexing (15)
  ['http-error-5xx', 'critical', 'crawlability', '5xx server error', 'Fix the server or application error. Confirm the URL returns 200 for users and crawlers, then request re-indexing.'],
  ['http-error-4xx', 'high', 'crawlability', '4xx client error', 'Restore the page, 301-redirect it to the closest relevant page, or remove internal links pointing to it.'],
  ['page-unreachable', 'high', 'crawlability', 'Page could not be reached', 'Check DNS, TLS, firewall, or bot protection for this URL. Make sure it responds to a normal HTTP GET request.'],
  ['redirect-chain', 'medium', 'crawlability', 'Redirect chain (2+ hops)', 'Point the URL directly at its final destination so crawlers and visitors skip intermediate hops.'],
  ['redirect-single', 'low', 'crawlability', 'URL redirects (3xx)', 'Update internal links to the final URL. A single redirect is fine for old URLs, but linked URLs should resolve directly.'],
  ['noindex-page', 'medium', 'crawlability', 'Page is set to noindex', 'If this page should rank, remove noindex from the meta robots tag and the X-Robots-Tag header.'],
  ['canonical-missing', 'medium', 'crawlability', 'Canonical tag missing', 'Add a self-referencing <link rel="canonical"> in the <head> to make the preferred URL explicit.'],
  ['canonical-multiple', 'high', 'crawlability', 'Multiple canonical tags', 'Keep exactly one canonical URL per page.'],
  ['canonical-mismatch', 'low', 'crawlability', 'Canonical points to a different URL', 'Confirm the canonical target is the version you want indexed. Use matching protocol, host, and path.'],
  ['canonical-broken', 'high', 'crawlability', 'Canonical target is broken', 'Point the canonical at a live, 200-status version of the page.'],
  ['robots-missing', 'low', 'crawlability', 'robots.txt not found', 'Add /robots.txt at the site root, especially if you have sitemaps or areas crawlers should skip.'],
  ['robots-blocks-all', 'critical', 'crawlability', 'robots.txt blocks all crawlers', 'Remove the "Disallow: /" rule for User-agent: * (and major bots) so pages can be crawled.'],
  ['sitemap-missing', 'low', 'crawlability', 'XML sitemap not found', 'Publish /sitemap.xml (or declare a Sitemap: line in robots.txt) listing your canonical, indexable URLs.'],
  ['insecure-page', 'high', 'crawlability', 'Page served without HTTPS', 'Serve the page over HTTPS and 301-redirect the HTTP version to the HTTPS URL.'],
  ['broken-internal-link', 'high', 'crawlability', 'Internal link points to a broken page', 'Update or remove the link, or restore the target page. Link to a live, relevant URL instead.'],
  // On-page & Content (21)
  ['title-missing', 'high', 'onpage', 'Page title missing', 'Add a unique <title> in the <head> describing the page in 30–60 characters.'],
  ['title-short', 'low', 'onpage', 'Page title is short', 'Make the title more descriptive (aim for 30–60 characters) so searchers understand the page.'],
  ['title-long', 'low', 'onpage', 'Page title is long', 'Shorten the title to roughly 60 characters or fewer so it is less likely to be truncated in search results.'],
  ['title-duplicate', 'high', 'onpage', 'Duplicate page titles', 'Write a unique title for each page. If two URLs show the same content, consolidate with a canonical or redirect.'],
  ['meta-description-missing', 'medium', 'onpage', 'Meta description missing', 'Add a compelling <meta name="description"> of about 70–160 characters.'],
  ['meta-description-short', 'low', 'onpage', 'Meta description is short', 'Expand the description to about 70–160 characters, focusing on the value of the page.'],
  ['meta-description-long', 'low', 'onpage', 'Meta description is long', 'Trim the description to roughly 160 characters or fewer so it is less likely to be cut off.'],
  ['meta-description-duplicate', 'medium', 'onpage', 'Duplicate meta descriptions', 'Write a unique description for each page to improve click-through relevance.'],
  ['h1-missing', 'high', 'onpage', 'H1 heading missing', 'Add one clear <h1> that states what the page is about.'],
  ['h1-multiple', 'low', 'onpage', 'Multiple H1 headings', 'Use one H1 for the main topic of the page; turn other H1s into H2 or H3 subheadings.'],
  ['h2-missing', 'low', 'onpage', 'No H2 subheadings', 'Break the page into sections with descriptive <h2> headings where it makes sense.'],
  ['lang-missing', 'low', 'onpage', 'Lang attribute missing', 'Add lang="en" (or the page language) to the <html> tag for accessibility and search engines.'],
  ['viewport-missing', 'medium', 'onpage', 'Mobile viewport meta missing', 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> in the <head>.'],
  ['charset-missing', 'low', 'onpage', 'Charset declaration missing', 'Add <meta charset="utf-8"> as the first tag in the <head>.'],
  ['thin-content', 'medium', 'onpage', 'Thin content', 'Add useful, original information to the page, or consolidate it with a more complete page.'],
  ['duplicate-content', 'high', 'onpage', 'Duplicate content', 'Canonicalise or consolidate duplicate pages, or rewrite the copy so each page serves a distinct purpose.'],
  ['images-missing-alt', 'medium', 'onpage', 'Images missing alt text', 'Add descriptive alt text to meaningful images; use alt="" for purely decorative images.'],
  ['images-missing-dimensions', 'low', 'onpage', 'Images without width and height', 'Set width and height attributes (or a CSS aspect-ratio) to reduce layout shift as images load.'],
  ['too-many-links', 'low', 'onpage', 'Too many links on one page', 'Reduce navigation clutter and link only to relevant pages; split long lists across pages.'],
  ['url-too-long', 'low', 'onpage', 'URL is long', 'Shorten the URL so it is easy to read and share. Aim for 115 characters or fewer.'],
  ['url-underscores', 'low', 'onpage', 'Underscores in URL path', 'Prefer hyphens over underscores in URL paths; use 301 redirects if you change existing URLs.'],
  // Performance & Security (3)
  ['slow-response', 'medium', 'performance', 'Slow server response', 'Investigate hosting, caching, and server-side bottlenecks. Aim for a first-byte time under 1 second for HTML.'],
  ['large-html', 'low', 'performance', 'Large HTML document', 'Reduce inline scripts and styles, markup bloat, or repeated content. Aim for an HTML document under 1 MB.'],
  ['security-headers-missing', 'low', 'performance', 'Security headers missing', 'Add the missing headers at your server or CDN: HSTS on HTTPS, X-Content-Type-Options: nosniff, X-Frame-Options or CSP frame-ancestors, Content-Security-Policy, and Referrer-Policy.'],
  // Structured Data & Social (3)
  ['structured-data-missing', 'low', 'structured', 'No valid structured data', 'Add JSON-LD for the page type (Organization, WebSite, Article, Product, LocalBusiness, FAQPage, etc.) where it accurately describes the content.'],
  ['structured-data-invalid', 'medium', 'structured', 'Invalid JSON-LD', 'Fix the JSON syntax in the ld+json script block and validate it with a structured-data testing tool.'],
  ['social-tags-missing', 'low', 'structured', 'Open Graph tags missing', 'Add og:title and og:image (plus og:description and og:url) so shared links show a clear preview.'],
];

export const CHECK_META = Object.fromEntries(
  CHECKS.map(([id, severity, category, title, fix]) => [id, { id, severity, category, categoryLabel: CATEGORY_LABELS[category], title, fix }]),
);
export const CHECK_COUNT = CHECKS.length;

function normText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function pageKeyOf(page) {
  return page.requestedUrl || page.finalUrl || page.url || '';
}

function hostApex(hostname) {
  return String(hostname || '').toLowerCase().replace(/^www\./, '');
}

function sameSite(href, apex) {
  try {
    const url = new URL(href);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    return hostApex(url.hostname) === apex;
  } catch {
    return false;
  }
}

function normalizeForCompare(href) {
  try {
    const url = new URL(href);
    url.hash = '';
    const path = url.pathname.replace(/\/+$/, '') || '/';
    return `${url.protocol}//${url.hostname.toLowerCase()}${path}${url.search}`;
  } catch {
    return String(href || '');
  }
}

function normalizeUrlKey(href) {
  try {
    const url = new URL(href);
    url.hash = '';
    return url.href;
  } catch {
    return String(href || '');
  }
}

export function gradeFor(score) {
  if (score >= 90) return { grade: 'A', label: 'Excellent' };
  if (score >= 80) return { grade: 'B', label: 'Good' };
  if (score >= 70) return { grade: 'C', label: 'Needs work' };
  if (score >= 60) return { grade: 'D', label: 'Poor' };
  return { grade: 'F', label: 'Critical' };
}

/**
 * @param {Array} pages Page records from the crawler.
 * @param {{startUrl?: string, agencyName?: string, clientName?: string, generatedAt?: number}} options
 */
export function runAudit(pages, options = {}) {
  const inputPages = Array.isArray(pages) ? pages.filter(Boolean) : [];
  const startUrl = normalizeUrlKey(options.startUrl || pageKeyOf(inputPages[0] || ''));
  let apex = '';
  try {
    apex = hostApex(new URL(startUrl).hostname);
  } catch {
    apex = '';
  }

  const issues = [];
  let issueSeq = 0;

  const addIssue = (checkId, pageOrKey, { message = '', detail = '', evidence = '', severity = null, siteLevel = false } = {}) => {
    const meta = CHECK_META[checkId];
    if (!meta) throw new Error(`Unknown check: ${checkId}`);
    const pageKey = typeof pageOrKey === 'string' ? pageOrKey : pageKeyOf(pageOrKey);
    issues.push({
      id: ++issueSeq,
      checkId,
      category: meta.category,
      categoryLabel: meta.categoryLabel,
      title: meta.title,
      severity: severity || meta.severity,
      message,
      detail,
      evidence,
      fix: meta.fix,
      url: pageKey,
      pageKey,
      siteLevel,
    });
  };

  const pageKeys = inputPages.map(pageKeyOf);
  const requestedSet = new Set(pageKeys);

  // A redirecting URL whose final URL was also crawled is an alias: don't audit the same HTML twice.
  const aliasMap = new Map();
  for (const page of inputPages) {
    const key = pageKeyOf(page);
    const redirected = Array.isArray(page.redirects) && page.redirects.length > 0 && page.requestedUrl !== page.finalUrl;
    aliasMap.set(key, Boolean(redirected && requestedSet.has(page.finalUrl)));
  }

  // Successful final pages, deduplicated by final URL (prefer a direct, non-redirected crawl).
  const finalPages = new Map();
  for (const page of inputPages) {
    if (page.status < 200 || page.status >= 300) continue;
    const alias = aliasMap.get(pageKeyOf(page));
    if (alias) continue;
    const finalKey = normalizeUrlKey(page.finalUrl || page.requestedUrl || page.url);
    if (!finalPages.has(finalKey)) finalPages.set(finalKey, page);
  }
  const uniquePages = Array.from(finalPages.values());
  const htmlPages = uniquePages.filter((page) => page.isHtml && !page.tooLarge);

  // Broken / unreachable pages, indexed by both requested and final URL.
  const brokenTargets = new Map();
  for (const page of inputPages) {
    if (page.status === 0 || page.error || page.status >= 400) {
      const info = { status: page.status || 0, error: page.error || '', finalUrl: page.finalUrl || page.requestedUrl || page.url };
      for (const key of [pageKeyOf(page), page.requestedUrl, page.finalUrl]) {
        if (key) brokenTargets.set(normalizeUrlKey(key), info);
      }
    }
  }
  const lookupBroken = (href) => {
    const direct = normalizeUrlKey(href);
    if (brokenTargets.has(direct)) return brokenTargets.get(direct);
    try {
      const url = new URL(direct);
      const variants = [];
      if (url.pathname.endsWith('/') && url.pathname !== '/') {
        url.pathname = url.pathname.replace(/\/+$/, '');
        variants.push(url.href);
      } else if (!url.pathname.endsWith('/')) {
        url.pathname += '/';
        variants.push(url.href);
      }
      for (const variant of variants) if (brokenTargets.has(variant)) return brokenTargets.get(variant);
    } catch {
      // ignore
    }
    return null;
  };

  // ---- Per-page status, redirect, and URL-shape checks ----
  for (const page of inputPages) {
    const key = pageKeyOf(page);
    const alias = aliasMap.get(key);

    if (page.status === 0 || page.error) {
      addIssue('page-unreachable', key, { message: page.error || 'The crawler could not fetch this URL.', detail: 'No HTTP response was received.' });
    } else if (page.status >= 500) {
      addIssue('http-error-5xx', key, { message: `Server returned HTTP ${page.status}.`, detail: `Response time: ${page.responseTimeMs || 0} ms.` });
    } else if (page.status >= 400) {
      addIssue('http-error-4xx', key, { message: `Server returned HTTP ${page.status}.`, detail: 'Search engines treat this URL as an error page.' });
    }

    const redirects = Array.isArray(page.redirects) ? page.redirects : [];
    if (redirects.length >= 2) {
      addIssue('redirect-chain', key, {
        message: `${redirects.length} redirect hops before the final URL.`,
        detail: `${redirects.map((r) => r.status).join(' → ')} → ${page.finalUrl || key}`,
        evidence: redirects.map((r) => `${r.from} → ${r.to}`).join('\n'),
      });
    } else if (redirects.length === 1) {
      addIssue('redirect-single', key, {
        message: `Redirects to ${page.finalUrl || redirects[0].to}.`,
        detail: `HTTP ${redirects[0].status} redirect. Link to the final URL directly.`,
        evidence: `${redirects[0].from} → ${redirects[0].to}`,
      });
    } else if (page.status >= 300 && page.status < 400) {
      addIssue('redirect-single', key, {
        message: `Returned HTTP ${page.status} without a usable redirect target.`,
        detail: 'The final response was a redirect status with no Location header.',
      });
    }

    if (page.status >= 200 && page.status < 300 && !alias && page.finalUrl) {
      try {
        const url = new URL(page.requestedUrl || key);
        if ((url.pathname + url.search).length > 115) {
          addIssue('url-too-long', key, {
            message: `URL path and query are ${(url.pathname + url.search).length} characters long.`,
            detail: 'Aim for 115 characters or fewer.',
          });
        }
        if (url.pathname.includes('_')) {
          addIssue('url-underscores', key, {
            message: 'URL path contains underscores.',
            detail: url.pathname,
          });
        }
      } catch {
        // malformed URLs are already caught by the API
      }
      if (new URL(page.finalUrl).protocol === 'http:') {
        addIssue('insecure-page', key, {
          message: 'Final page is served over plain HTTP.',
          detail: page.finalUrl,
        });
      }
    }
  }

  // ---- HTML page checks (deduplicated final pages) ----
  for (const page of htmlPages) {
    const key = pageKeyOf(page);
    const title = String(page.title || '').trim();
    const description = String(page.metaDescription || '').trim();

    if (!title) {
      addIssue('title-missing', key, { message: 'No <title> was found in the document head.', detail: 'The title is the clickable headline in search results.' });
    } else {
      if (title.length < 30) addIssue('title-short', key, { message: `Title is ${title.length} characters long.`, detail: title, evidence: title });
      if (title.length > 60) addIssue('title-long', key, { message: `Title is ${title.length} characters long.`, detail: title, evidence: title });
    }

    if (!description) {
      addIssue('meta-description-missing', key, { message: 'No meta description was found.', detail: 'Search engines may generate a snippet from page content instead.' });
    } else {
      if (description.length < 70) addIssue('meta-description-short', key, { message: `Meta description is ${description.length} characters long.`, detail: description, evidence: description });
      if (description.length > 160) addIssue('meta-description-long', key, { message: `Meta description is ${description.length} characters long.`, detail: description, evidence: description });
    }

    const h1 = Array.isArray(page.h1) ? page.h1 : [];
    if (h1.length === 0) addIssue('h1-missing', key, { message: 'No <h1> heading was found.', detail: 'Add one clear H1 that states the page topic.' });
    if (h1.length > 1) addIssue('h1-multiple', key, { message: `Found ${h1.length} H1 headings.`, detail: h1.slice(0, 5).join(' | '), evidence: h1.slice(0, 5).join('\n') });
    if ((page.h2Count || 0) === 0) addIssue('h2-missing', key, { message: 'No <h2> subheadings were found.', detail: 'Section headings make long pages easier to scan.' });

    if (!page.lang) addIssue('lang-missing', key, { message: 'The <html> tag has no lang attribute.', detail: 'Example: <html lang="en">.' });
    if (!page.viewport) addIssue('viewport-missing', key, { message: 'No viewport meta tag was found.', detail: 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.' });
    if (!page.hasCharset) addIssue('charset-missing', key, { message: 'No character encoding was declared.', detail: 'Add <meta charset="utf-8"> early in the <head>.' });

    const wordCount = Number(page.wordCount || 0);
    const textLength = Number(page.textLength || 0);
    if (wordCount < 150 && textLength < 1000) {
      addIssue('thin-content', key, {
        message: `Only about ${wordCount} words (${textLength} characters of body text).`,
        detail: 'Thin pages can struggle to rank unless they clearly satisfy a specific query.',
      });
    }

    const imagesTotal = Number(page.imagesTotal || 0);
    const imagesMissingAlt = Number(page.imagesMissingAlt || 0);
    if (imagesTotal > 0 && imagesMissingAlt > 0) {
      const samples = (page.imagesMissingAltSamples || []).slice(0, 3).map((img) => img.src || '(no src)');
      addIssue('images-missing-alt', key, {
        message: `${imagesMissingAlt} of ${imagesTotal} images have no alt attribute.`,
        detail: samples.length ? `Examples: ${samples.join(', ')}` : '',
        evidence: samples.join('\n'),
      });
    }
    const imagesMissingDimensions = Number(page.imagesMissingDimensions || 0);
    if (imagesTotal > 0 && imagesMissingDimensions > 0) {
      addIssue('images-missing-dimensions', key, {
        message: `${imagesMissingDimensions} of ${imagesTotal} images lack width and height attributes.`,
        detail: 'Explicit dimensions reduce cumulative layout shift while images load.',
      });
    }

    const linksTotal = Number(page.linksTotal || (page.links || []).length);
    if (linksTotal > 150) {
      addIssue('too-many-links', key, {
        message: `${linksTotal} links found on this page.`,
        detail: 'Pages with very high link counts can dilute internal link equity and crawl attention.',
      });
    }

    const metaRobots = String(page.metaRobots || '');
    const xRobots = String(page.xRobotsTag || '');
    if (/\b(noindex|none)\b/i.test(metaRobots) || /\b(noindex|none)\b/i.test(xRobots)) {
      addIssue('noindex-page', key, {
        message: 'This page tells search engines not to index it.',
        detail: [metaRobots ? `meta robots: ${metaRobots}` : '', xRobots ? `X-Robots-Tag: ${xRobots}` : ''].filter(Boolean).join(' · '),
      });
    }

    const canonicals = Array.isArray(page.canonical) ? page.canonical : [];
    if (canonicals.length === 0) {
      addIssue('canonical-missing', key, { message: 'No canonical link was found.', detail: 'Add a self-referencing canonical in the <head>.' });
    } else if (canonicals.length > 1) {
      addIssue('canonical-multiple', key, {
        message: `Found ${canonicals.length} canonical links.`,
        detail: canonicals.join(' | '),
        evidence: canonicals.join('\n'),
      });
    } else {
      const canonical = canonicals[0];
      if (normalizeForCompare(canonical) !== normalizeForCompare(page.finalUrl || key)) {
        addIssue('canonical-mismatch', key, {
          message: `Canonical points to ${canonical}.`,
          detail: `This page resolves to ${page.finalUrl || key}.`,
          evidence: canonical,
        });
      }
      if (apex && sameSite(canonical, apex)) {
        const broken = lookupBroken(canonical);
        if (broken) {
          addIssue('canonical-broken', key, {
            message: `Canonical target returned ${broken.status || 'no response'}.`,
            detail: canonical,
            evidence: canonical,
          });
        }
      }
    }

    // Performance
    const responseMs = Number(page.responseTimeMs || 0);
    if (responseMs > 1000) {
      addIssue('slow-response', key, {
        severity: responseMs > 3000 ? 'high' : 'medium',
        message: `Server responded in ${responseMs} ms.`,
        detail: 'Aim for an HTML response under 1,000 ms; over 3,000 ms is treated as high severity.',
      });
    }
    if (page.tooLarge || Number(page.contentLength || 0) > 1_000_000) {
      addIssue('large-html', key, {
        message: page.tooLarge ? 'HTML document exceeds 3 MB and was not parsed.' : `HTML document is ${Math.round(Number(page.contentLength) / 1024)} KB.`,
        detail: 'Large HTML slows parsing and can dilute the ratio of content to markup.',
      });
    }

    // Security headers (HTTPS pages only)
    try {
      if (new URL(page.finalUrl || key).protocol === 'https:') {
        const h = page.securityHeaders || {};
        const missing = [];
        if (!h.hsts) missing.push('Strict-Transport-Security');
        if (!h.xContentTypeOptions) missing.push('X-Content-Type-Options');
        if (!h.xFrameOptions && !h.csp) missing.push('X-Frame-Options / frame-ancestors');
        if (!h.csp) missing.push('Content-Security-Policy');
        if (!h.referrerPolicy) missing.push('Referrer-Policy');
        if (missing.length > 0) {
          addIssue('security-headers-missing', key, {
            message: `${missing.length} security header${missing.length === 1 ? '' : 's'} missing.`,
            detail: missing.join(', '),
          });
        }
      }
    } catch {
      // ignore
    }

    // Structured data
    const jsonLd = page.jsonLd || { valid: 0, invalid: 0, types: [] };
    if (Number(jsonLd.invalid || 0) > 0) {
      addIssue('structured-data-invalid', key, {
        message: `${jsonLd.invalid} JSON-LD block${jsonLd.invalid === 1 ? '' : 's'} could not be parsed.`,
        detail: 'Invalid JSON-LD is ignored by search engines. Fix the JSON syntax or remove the block.',
      });
    } else if (Number(jsonLd.valid || 0) === 0) {
      addIssue('structured-data-missing', key, { message: 'No valid JSON-LD structured data was found.', detail: 'Add schema that accurately describes the page where it adds value.' });
    }

    // Social tags
    const og = page.og || {};
    const missingOg = [];
    if (!og.title) missingOg.push('og:title');
    if (!og.image) missingOg.push('og:image');
    if (missingOg.length > 0) {
      addIssue('social-tags-missing', key, { message: `Missing ${missingOg.join(' and ')}.`, detail: 'Shared links may fall back to a generic preview.' });
    }
  }

  // ---- Duplicate groups (final HTML pages only) ----
  const addDuplicateGroup = (pairs, checkId, { label, otherLabel, valueOf }) => {
    const groups = new Map();
    for (const { value, page } of pairs) {
      if (!value) continue;
      if (!groups.has(value)) groups.set(value, []);
      groups.get(value).push(page);
    }
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      for (const page of group) {
        const others = group.filter((p) => p !== page).map((p) => p.finalUrl || pageKeyOf(p));
        addIssue(checkId, pageKeyOf(page), {
          message: `${label} is shared by ${group.length} pages.`,
          detail: `${otherLabel}: ${others.slice(0, 3).join(', ')}${others.length > 3 ? ` +${others.length - 3} more` : ''}`,
          evidence: others.join('\n'),
        });
      }
    }
  };

  addDuplicateGroup(
    htmlPages.map((page) => ({ value: normText(page.title), page })),
    'title-duplicate',
    { label: 'Title', otherLabel: 'Also used on', valueOf: (p) => p.title },
  );
  addDuplicateGroup(
    htmlPages.map((page) => ({ value: normText(page.metaDescription), page })),
    'meta-description-duplicate',
    { label: 'Meta description', otherLabel: 'Also used on', valueOf: (p) => p.metaDescription },
  );
  addDuplicateGroup(
    htmlPages.filter((page) => page.contentHash && (page.textLength || 0) > 80).map((page) => ({ value: page.contentHash, page })),
    'duplicate-content',
    { label: 'Main page content', otherLabel: 'Also found on', valueOf: (p) => p.finalUrl },
  );

  // ---- Broken internal links ----
  for (const page of htmlPages) {
    const sourceKey = pageKeyOf(page);
    const seen = new Set();
    for (const link of page.links || []) {
      if (!link || !link.href || !sameSite(link.href, apex)) continue;
      const href = normalizeUrlKey(link.href);
      if (seen.has(href)) continue;
      const broken = lookupBroken(href);
      if (!broken) continue;
      seen.add(href);
      const reason = broken.status ? `HTTP ${broken.status}` : 'unreachable';
      addIssue('broken-internal-link', sourceKey, {
        message: `Links to ${href} (${reason}).`,
        detail: link.text ? `Link text: “${link.text}”` : 'The link target returned an error.',
        evidence: href,
      });
    }
  }

  // ---- Site-level checks (robots.txt and sitemap) ----
  const sitePage = inputPages.find((page) => page.siteMeta);
  const siteMeta = sitePage ? sitePage.siteMeta : null;
  if (siteMeta && siteMeta.robots) {
    const robots = siteMeta.robots;
    if (!robots.exists) {
      addIssue('robots-missing', startUrl, {
        siteLevel: true,
        message: `No /robots.txt was found (HTTP ${robots.status || 'error'}).`,
        detail: 'A robots.txt file tells crawlers what to explore and where your sitemap lives.',
      });
    } else if (robots.blocksAll) {
      addIssue('robots-blocks-all', startUrl, {
        siteLevel: true,
        message: 'robots.txt disallows every page for all crawlers.',
        detail: 'The User-agent: * group contains "Disallow: /" without an overriding "Allow: /".',
      });
    }
    if (siteMeta.sitemap) {
      const sitemap = siteMeta.sitemap;
      if (!sitemap.exists) {
        addIssue('sitemap-missing', startUrl, {
          siteLevel: true,
          message: `No XML sitemap was found at ${sitemap.url} (HTTP ${sitemap.status || 'error'}).`,
          detail: 'Declare a Sitemap: line in robots.txt or publish /sitemap.xml.',
        });
      }
    }
  }

  // ---- Scores ----
  issues.sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) || a.checkId.localeCompare(b.checkId) || a.url.localeCompare(b.url));

  const pagePenalty = new Map();
  const pageIssueCount = new Map();
  let sitePenalty = 0;
  const issuesBySeverity = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  const categoryCounts = { crawlability: 0, onpage: 0, performance: 0, structured: 0 };

  for (const issue of issues) {
    issuesBySeverity[issue.severity] = (issuesBySeverity[issue.severity] || 0) + 1;
    categoryCounts[issue.category] = (categoryCounts[issue.category] || 0) + 1;
    if (issue.siteLevel) {
      sitePenalty += SEVERITY_WEIGHT[issue.severity] || 0;
    } else {
      pagePenalty.set(issue.pageKey, (pagePenalty.get(issue.pageKey) || 0) + (SEVERITY_WEIGHT[issue.severity] || 0));
      pageIssueCount.set(issue.pageKey, (pageIssueCount.get(issue.pageKey) || 0) + 1);
    }
  }

  const pageScores = new Map();
  for (const page of inputPages) {
    const key = pageKeyOf(page);
    pageScores.set(key, Math.max(0, Math.min(100, 100 - (pagePenalty.get(key) || 0))));
  }
  const scoreValues = Array.from(pageScores.values());
  const avgPageScore = scoreValues.length ? scoreValues.reduce((sum, value) => sum + value, 0) / scoreValues.length : 0;
  const score = Math.max(0, Math.min(100, Math.round(avgPageScore - sitePenalty)));
  const grade = gradeFor(score);

  // ---- Group issues by check for the dashboard ----
  const groupMap = new Map();
  for (const issue of issues) {
    if (!groupMap.has(issue.checkId)) {
      const meta = CHECK_META[issue.checkId];
      groupMap.set(issue.checkId, {
        checkId: issue.checkId,
        title: meta.title,
        category: meta.category,
        categoryLabel: meta.categoryLabel,
        severity: issue.severity,
        fix: meta.fix,
        count: 0,
        affected: [],
      });
    }
    const group = groupMap.get(issue.checkId);
    group.count += 1;
    if (SEVERITY_ORDER.indexOf(issue.severity) < SEVERITY_ORDER.indexOf(group.severity)) group.severity = issue.severity;
    group.affected.push({ url: issue.url, message: issue.message, detail: issue.detail, evidence: issue.evidence, severity: issue.severity, siteLevel: issue.siteLevel });
  }
  const issueGroups = Array.from(groupMap.values()).sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) || b.count - a.count || a.title.localeCompare(b.title),
  );

  const htmlSucceeded = htmlPages.length;
  const responded = inputPages.filter((page) => page.status > 0 && !aliasMap.get(pageKeyOf(page)));
  const avgResponseMs = responded.length ? Math.round(responded.reduce((sum, page) => sum + Number(page.responseTimeMs || 0), 0) / responded.length) : 0;
  const totalWords = htmlPages.reduce((sum, page) => sum + Number(page.wordCount || 0), 0);
  const pagesFailed = inputPages.filter((page) => page.status === 0 || page.error || page.status >= 400).length;
  const pagesWithIssues = inputPages.filter((page) => (pageIssueCount.get(pageKeyOf(page)) || 0) > 0).length;

  const reportPages = inputPages.map((page) => {
    const key = pageKeyOf(page);
    return {
      ...page,
      pageKey: key,
      isAlias: Boolean(aliasMap.get(key)),
      score: pageScores.get(key) ?? 100,
      issueCount: pageIssueCount.get(key) || 0,
    };
  });

  return {
    version: 1,
    generatedAt: options.generatedAt || Date.now(),
    startUrl,
    apex,
    agencyName: String(options.agencyName || '').trim(),
    clientName: String(options.clientName || '').trim(),
    checksRun: CHECK_COUNT,
    checks: CHECKS.map(([id]) => id),
    pages: reportPages,
    issues,
    issueGroups,
    summary: {
      score,
      grade: grade.grade,
      gradeLabel: grade.label,
      pagesCrawled: inputPages.length,
      pagesSucceeded: htmlSucceeded,
      pagesFailed,
      pagesWithIssues,
      totalIssues: issues.length,
      issuesBySeverity,
      categoryCounts,
      categoryLabels: CATEGORY_LABELS,
      avgResponseMs,
      totalWords,
      brokenLinks: issues.filter((issue) => issue.checkId === 'broken-internal-link').length,
      checksRun: CHECK_COUNT,
      siteMeta,
    },
  };
}
