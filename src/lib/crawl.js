// Server-side page fetcher for the audit app. Fetches one page, follows up to five redirects
// manually, extracts SEO facts with HTMLRewriter, and returns a compact JSON record.

import { DEFAULT_FETCH_TIMEOUT_MS, MAX_HTML_BYTES } from './config.js';

const USER_AGENT = 'CrawlHaloBot/1.0 (+https://github.com/sbdhkfl/crawlhalo; technical SEO audit)';
const ALLOWED_PORTS = new Set(['', '80', '443', '8080', '8443']);
const MAX_REDIRECTS = 5;
const MAX_LINKS = 600;
const MAX_IMAGES_SAMPLES = 25;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export class CrawlError extends Error {
  constructor(code, message, httpStatus = 422) {
    super(message);
    this.name = 'CrawlError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

function isPrivateIPv4(host) {
  const parts = host.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && parts[2] === 100) return true;
  if (a === 203 && b === 0 && parts[2] === 113) return true;
  if (a >= 224) return true;
  return false;
}

export function isPrivateHostname(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home.arpa') ||
    host === 'metadata.google.internal'
  ) {
    return true;
  }
  if (host.includes(':')) {
    if (host === '::' || host === '::1') return true;
    if (/^f[cd][0-9a-f]{0,2}:/.test(host)) return true; // unique local fc00::/7
    if (/^fe[89ab][0-9a-f]?:/.test(host)) return true; // link-local fe80::/10
    if (/^ff[0-9a-f]{0,2}:/.test(host)) return true; // multicast
    if (host.startsWith('::ffff:')) {
      const mapped = host.slice(7);
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(mapped)) return isPrivateIPv4(mapped);
      // ::ffff:7f00:1 form
      const hex = mapped.split(':');
      if (hex.length === 2) {
        const hi = parseInt(hex[0], 16);
        const lo = parseInt(hex[1], 16);
        if (Number.isInteger(hi) && Number.isInteger(lo)) {
          const ip = `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
          return isPrivateIPv4(ip);
        }
      }
      return true;
    }
    if (/^2001:db8:/.test(host) || /^100::/.test(host)) return true;
    return false;
  }
  return isPrivateIPv4(host);
}

export function validateCrawlUrl(rawUrl, { allowPrivate = false } = {}) {
  if (typeof rawUrl !== 'string') throw new CrawlError('invalid_url', 'Enter a valid URL.');
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) throw new CrawlError('invalid_url', 'Enter a valid URL under 2,048 characters.');
  let url;
  try {
    url = new URL(trimmed);
  } catch {
    throw new CrawlError('invalid_url', 'Enter a complete URL such as https://example.com.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new CrawlError('invalid_url', 'Only http:// and https:// URLs can be audited.');
  }
  if (url.username || url.password) {
    throw new CrawlError('invalid_url', 'URLs with embedded usernames or passwords are not supported.');
  }
  if (!allowPrivate) {
    if (isPrivateHostname(url.hostname)) {
      throw new CrawlError('blocked_url', 'For security, local and private network addresses cannot be crawled.');
    }
    if (!ALLOWED_PORTS.has(url.port)) {
      throw new CrawlError('blocked_url', 'Only standard web ports (80, 443, 8080, 8443) can be crawled.');
    }
  }
  url.hash = '';
  return url;
}

function cleanText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function truncate(value, max) {
  return value.length > max ? value.slice(0, max) : value;
}

async function cancelBody(response) {
  try {
    await response.body?.cancel?.();
  } catch {
    // Nothing useful to do if the body is already consumed or locked.
  }
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function createCollectors() {
  return {
    titleBuf: '',
    bodyStarted: false,
    lang: '',
    baseHref: '',
    meta: {},
    h1: [],
    h2: [],
    h3Count: 0,
    links: [],
    linksTotal: 0,
    imagesTotal: 0,
    imagesMissingAlt: 0,
    imagesMissingDimensions: 0,
    missingAltSamples: [],
    linkRels: [],
    stylesheets: 0,
    externalScripts: 0,
    inlineScripts: 0,
    asyncOrDeferScripts: 0,
    jsonLdRaw: [],
    bodyParts: [],
    skipDepth: 0,
    ldBuf: null,
  };
}

function headingHandler(out, limit = 100) {
  let buf = '';
  return {
    element(el) {
      buf = '';
      el.onEndTag(() => {
        const text = cleanText(buf);
        if (text && out.length < limit) out.push(truncate(text, 300));
      });
    },
    text(chunk) {
      buf += chunk.text;
    },
  };
}

function attachHandlers(rewriter, c) {
  return rewriter
    .on('html', {
      element(el) {
        c.lang = (el.getAttribute('lang') || '').trim().slice(0, 35);
      },
    })
    .on('head title', {
      text(chunk) {
        if (!c.bodyStarted) c.titleBuf += chunk.text;
      },
    })
    .on('base', {
      element(el) {
        if (!c.baseHref) c.baseHref = (el.getAttribute('href') || '').trim();
      },
    })
    .on('meta', {
      element(el) {
        const key = (el.getAttribute('name') || el.getAttribute('property') || el.getAttribute('http-equiv') || '').toLowerCase().trim();
        const charset = el.getAttribute('charset');
        const content = el.getAttribute('content');
        if (charset) c.meta.charset = charset;
        if (key === 'content-type' && content && /charset=/i.test(content)) c.meta.charset = content;
        if (key && content !== null && c.meta[key] === undefined) c.meta[key] = content;
      },
    })
    .on('link', {
      element(el) {
        const rel = (el.getAttribute('rel') || '').toLowerCase();
        const href = el.getAttribute('href');
        if (!href) return;
        const tokens = rel.split(/\s+/).filter(Boolean);
        if (tokens.includes('stylesheet')) c.stylesheets += 1;
        if (tokens.includes('canonical') && c.linkRels.length < 80) c.linkRels.push({ rel: 'canonical', href });
        const hreflang = el.getAttribute('hreflang');
        if (tokens.includes('alternate') && hreflang && c.linkRels.length < 80) {
          c.linkRels.push({ rel: 'alternate', href, hreflang: hreflang.trim().toLowerCase() });
        }
      },
    })
    .on('a', {
      element(el) {
        const href = el.getAttribute('href');
        if (!href) {
          c._currentLink = null;
          return;
        }
        const rel = (el.getAttribute('rel') || '').toLowerCase();
        const item = { href, rel, text: '' };
        c._currentLink = item;
        el.onEndTag(() => {
          c.linksTotal += 1;
          if (c.links.length < MAX_LINKS) {
            item.text = truncate(cleanText(item.text), 120);
            c.links.push(item);
          }
          if (c._currentLink === item) c._currentLink = null;
        });
      },
      text(chunk) {
        if (c._currentLink) c._currentLink.text += chunk.text;
      },
    })
    .on('img', {
      element(el) {
        c.imagesTotal += 1;
        const hasAlt = el.hasAttribute('alt');
        if (!hasAlt) {
          c.imagesMissingAlt += 1;
          if (c.missingAltSamples.length < MAX_IMAGES_SAMPLES) c.missingAltSamples.push({ src: el.getAttribute('src') || '' });
        }
        if (!el.hasAttribute('width') || !el.hasAttribute('height')) c.imagesMissingDimensions += 1;
      },
    })
    .on('h1', headingHandler(c.h1))
    .on('h2', headingHandler(c.h2))
    .on('h3', {
      element() {
        c.h3Count += 1;
      },
    })
    .on('script', {
      element(el) {
        const src = el.getAttribute('src');
        const type = (el.getAttribute('type') || '').toLowerCase().trim();
        if (src) c.externalScripts += 1;
        else c.inlineScripts += 1;
        if (el.hasAttribute('async') || el.hasAttribute('defer')) c.asyncOrDeferScripts += 1;
        c.skipDepth += 1;
        if (type === 'application/ld+json') c.ldBuf = '';
        el.onEndTag(() => {
          c.skipDepth = Math.max(0, c.skipDepth - 1);
          if (type === 'application/ld+json') {
            c.jsonLdRaw.push(c.ldBuf || '');
            c.ldBuf = null;
          }
        });
      },
      text(chunk) {
        if (c.ldBuf !== null) c.ldBuf += chunk.text;
      },
    })
    .on('style', {
      element(el) {
        c.skipDepth += 1;
        el.onEndTag(() => {
          c.skipDepth = Math.max(0, c.skipDepth - 1);
        });
      },
    })
    .on('body', {
      element() {
        c.bodyStarted = true;
      },
      text(chunk) {
        if (c.skipDepth === 0) c.bodyParts.push(chunk.text);
      },
    });
}

function resolveHttpUrl(href, baseUrl) {
  if (typeof href !== 'string') return null;
  const value = href.trim();
  if (!value || /^(javascript|mailto|tel|data|sms|blob|about):/i.test(value)) return null;
  try {
    const url = new URL(value, baseUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

function collectJsonLdTypes(node, types) {
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdTypes(item, types);
    return;
  }
  if (!node || typeof node !== 'object') return;
  const type = node['@type'];
  if (typeof type === 'string') types.add(type);
  else if (Array.isArray(type)) for (const t of type) if (typeof t === 'string') types.add(t);
  for (const [key, value] of Object.entries(node)) {
    if (key !== '@context' && value && typeof value === 'object') collectJsonLdTypes(value, types);
  }
}

async function finishPage(c, finalUrl) {
  let documentBase = finalUrl;
  if (c.baseHref) {
    try {
      const candidate = new URL(c.baseHref, finalUrl);
      if (candidate.protocol === 'http:' || candidate.protocol === 'https:') documentBase = candidate.href;
    } catch {
      // ignore malformed base href
    }
  }

  const title = truncate(cleanText(c.titleBuf), 500);
  const metaDescription = truncate(cleanText(c.meta.description || ''), 2000);
  const metaRobots = truncate((c.meta.robots || '').toLowerCase(), 200);
  const viewportContent = truncate(cleanText(c.meta.viewport || ''), 200);

  const links = [];
  for (const link of c.links) {
    const href = resolveHttpUrl(link.href, documentBase);
    if (href) links.push({ href, rel: link.rel, text: link.text });
  }

  const imagesMissingAltSamples = c.missingAltSamples.map((sample) => ({
    src: resolveHttpUrl(sample.src, documentBase) || sample.src || '',
  }));

  const canonicals = [];
  const hreflangs = [];
  for (const item of c.linkRels) {
    const href = resolveHttpUrl(item.href, documentBase);
    if (!href) continue;
    if (item.rel === 'canonical' && !canonicals.includes(href)) canonicals.push(href);
    if (item.rel === 'alternate' && item.hreflang) hreflangs.push({ hreflang: item.hreflang, href });
  }

  let ldValid = 0;
  let ldInvalid = 0;
  const ldTypes = new Set();
  for (const raw of c.jsonLdRaw) {
    const text = raw.trim();
    if (!text) continue;
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') {
        ldValid += 1;
        collectJsonLdTypes(parsed, ldTypes);
      } else {
        ldInvalid += 1;
      }
    } catch {
      ldInvalid += 1;
    }
  }

  const bodyText = cleanText(c.bodyParts.join(' '));
  const wordMatches = bodyText.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu);

  return {
    title,
    titleLength: title.length,
    metaDescription,
    metaDescriptionLength: metaDescription.length,
    metaRobots,
    viewport: Boolean(c.meta.viewport),
    viewportContent,
    hasCharset: Boolean(c.meta.charset),
    lang: c.lang,
    h1: c.h1,
    h2Count: c.h2.length,
    h2: c.h2.slice(0, 10),
    h3Count: c.h3Count,
    canonical: canonicals,
    hreflangs,
    links,
    linksTotal: c.linksTotal,
    linksTruncated: c.linksTotal > links.length,
    imagesTotal: c.imagesTotal,
    imagesMissingAlt: c.imagesMissingAlt,
    imagesMissingDimensions: c.imagesMissingDimensions,
    imagesMissingAltSamples,
    externalScripts: c.externalScripts,
    inlineScripts: c.inlineScripts,
    asyncOrDeferScripts: c.asyncOrDeferScripts,
    stylesheets: c.stylesheets,
    jsonLd: { valid: ldValid, invalid: ldInvalid, types: Array.from(ldTypes).slice(0, 25) },
    wordCount: wordMatches ? wordMatches.length : 0,
    textLength: bodyText.length,
    contentHash: bodyText.length > 20 ? await sha256Hex(`${c.h1.join(' ')}\n${c.h2.slice(0, 10).join(' ')}\n${bodyText}`) : '',
    og: {
      title: truncate(cleanText(c.meta['og:title'] || ''), 300),
      description: truncate(cleanText(c.meta['og:description'] || ''), 500),
      image: resolveHttpUrl(c.meta['og:image'] || '', documentBase) || '',
      type: truncate(cleanText(c.meta['og:type'] || ''), 60),
    },
    twitterCard: truncate(cleanText(c.meta['twitter:card'] || ''), 60),
  };
}

function headerFacts(headers) {
  const get = (name) => (headers.get(name) || '').trim();
  return {
    xRobotsTag: get('x-robots-tag').toLowerCase().slice(0, 200),
    cacheControl: get('cache-control').slice(0, 200),
    securityHeaders: {
      hsts: Boolean(get('strict-transport-security')),
      xContentTypeOptions: Boolean(get('x-content-type-options')),
      xFrameOptions: Boolean(get('x-frame-options')),
      csp: Boolean(get('content-security-policy')),
      referrerPolicy: Boolean(get('referrer-policy')),
    },
  };
}

export function parseRobotsTxt(text) {
  const sitemaps = [];
  const groups = [];
  let group = null;
  for (const rawLine of String(text || '').split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) {
      group = null;
      continue;
    }
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === 'user-agent') {
      if (!group || group.hasRules) {
        group = { agents: [], hasRules: false, disallowAll: false, allowRoot: false };
        groups.push(group);
      }
      group.agents.push(value.toLowerCase());
    } else if (key === 'sitemap') {
      if (value) sitemaps.push(value);
    } else if (group) {
      if (key === 'disallow' || key === 'allow') group.hasRules = true;
      if (key === 'disallow' && value === '/') group.disallowAll = true;
      if (key === 'allow' && (value === '/' || value === '')) group.allowRoot = true;
    }
  }
  const blocksAll = groups.some((g) => g.agents.includes('*') && g.disallowAll && !g.allowRoot);
  return { sitemaps: Array.from(new Set(sitemaps)).slice(0, 10), blocksAll };
}

async function fetchWithTimeout(fetchImpl, url, timeoutMs) {
  return fetchImpl(url, {
    method: 'GET',
    redirect: 'follow',
    headers: { 'user-agent': USER_AGENT, accept: '*/*' },
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export async function fetchSiteMeta(finalUrl, fetchImpl = fetch, timeoutMs = 8000) {
  const origin = new URL(finalUrl).origin;
  const robots = { exists: false, status: 0, sitemaps: [], blocksAll: false };
  const sitemap = { url: `${origin}/sitemap.xml`, exists: false, status: 0 };

  try {
    const response = await fetchWithTimeout(fetchImpl, `${origin}/robots.txt`, timeoutMs);
    robots.status = response.status;
    if (response.ok) {
      robots.exists = true;
      const length = Number(response.headers.get('content-length')) || 0;
      if (length > 500_000) {
        await cancelBody(response);
      } else {
        const parsed = parseRobotsTxt(await response.text());
        robots.sitemaps = parsed.sitemaps;
        robots.blocksAll = parsed.blocksAll;
      }
    } else {
      await cancelBody(response);
    }
  } catch {
    // robots.txt is optional; a failed fetch is reported as missing.
  }

  if (robots.sitemaps.length > 0) {
    const candidate = resolveHttpUrl(robots.sitemaps[0], origin);
    if (candidate) sitemap.url = candidate;
  }
  try {
    const response = await fetchWithTimeout(fetchImpl, sitemap.url, timeoutMs);
    sitemap.status = response.status;
    sitemap.exists = response.ok;
    await cancelBody(response);
  } catch {
    // keep sitemap.exists = false
  }

  return { robots, sitemap };
}

export async function extractPage(urlString, env = {}, fetchImpl = fetch, options = {}) {
  const allowPrivate = String(env?.ALLOW_PRIVATE_HOSTS || '').toLowerCase() === 'true';
  const parsedTimeout = Number(env?.FETCH_TIMEOUT_MS);
  const timeoutMs = Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : DEFAULT_FETCH_TIMEOUT_MS;

  let current = validateCrawlUrl(urlString, { allowPrivate });
  const requestedUrl = current.href;
  const redirects = [];
  let response = null;
  const startedAt = performance.now();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    let res;
    try {
      res = await fetchImpl(current.href, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'user-agent': USER_AGENT,
          accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'accept-language': 'en-US,en;q=0.8',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const isTimeout = error?.name === 'TimeoutError' || error?.name === 'AbortError';
      throw new CrawlError(
        'fetch_failed',
        isTimeout ? 'The site took too long to respond.' : `Could not reach the site (${error?.message || 'network error'}).`,
        502,
      );
    }

    const location = res.headers.get('location');
    if (REDIRECT_STATUSES.has(res.status) && location) {
      if (hop === MAX_REDIRECTS) {
        await cancelBody(res);
        throw new CrawlError('too_many_redirects', 'The URL redirected more than five times.', 422);
      }
      let next;
      try {
        next = validateCrawlUrl(new URL(location, current).href, { allowPrivate });
      } catch (error) {
        await cancelBody(res);
        if (error instanceof CrawlError) throw new CrawlError('invalid_redirect', `The site redirected to a blocked URL: ${error.message}`, 502);
        throw new CrawlError('invalid_redirect', 'The site returned an invalid redirect.', 502);
      }
      redirects.push({ from: current.href, to: next.href, status: res.status });
      await cancelBody(res);
      current = next;
      continue;
    }
    response = res;
    break;
  }

  const finalUrl = current.href;
  const responseTimeMs = Math.max(1, Math.round(performance.now() - startedAt));
  const headers = response.headers;
  const contentType = (headers.get('content-type') || '').trim();
  const contentLength = Number(headers.get('content-length')) || null;
  const facts = headerFacts(headers);

  const base = {
    requestedUrl,
    finalUrl,
    status: response.status,
    responseTimeMs,
    contentType,
    isHtml: false,
    tooLarge: false,
    redirects,
    contentLength,
    ...facts,
  };

  if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
    await cancelBody(response);
    return base;
  }
  if (contentLength && contentLength > MAX_HTML_BYTES) {
    await cancelBody(response);
    return { ...base, tooLarge: true };
  }

  const collectors = createCollectors();
  try {
    const transformed = attachHandlers(new HTMLRewriter(), collectors).transform(response);
    await transformed.arrayBuffer();
  } catch (error) {
    throw new CrawlError('fetch_failed', `The page could not be parsed (${error?.message || 'stream error'}).`, 502);
  }

  const page = {
    ...base,
    isHtml: true,
    ...(await finishPage(collectors, finalUrl)),
  };

  if (options.includeSiteMeta) {
    page.siteMeta = await fetchSiteMeta(finalUrl, fetchImpl, Math.min(timeoutMs, 8000));
  }
  return page;
}
