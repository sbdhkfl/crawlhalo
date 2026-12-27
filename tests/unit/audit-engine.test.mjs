import test from 'node:test';
import assert from 'node:assert/strict';
import { runAudit, CHECK_META, CHECK_COUNT, gradeFor, SEVERITY_WEIGHT } from '../../public/js/audit-engine.js';

const CLEAN_SITE_META = {
  robots: { exists: true, status: 200, sitemaps: ['https://example.com/sitemap.xml'], blocksAll: false },
  sitemap: { url: 'https://example.com/sitemap.xml', exists: true, status: 200 },
};
const CLEAN_HEADERS = { hsts: true, xContentTypeOptions: true, xFrameOptions: true, csp: true, referrerPolicy: true };

function cleanPage(url, overrides = {}) {
  return {
    requestedUrl: url,
    finalUrl: url,
    status: 200,
    responseTimeMs: 180,
    contentType: 'text/html; charset=utf-8',
    isHtml: true,
    tooLarge: false,
    redirects: [],
    contentLength: 42000,
    xRobotsTag: '',
    metaRobots: '',
    title: 'CrawlHalo Technical SEO Audit Guide',
    titleLength: 36,
    metaDescription: 'Learn how to find and fix technical SEO issues with a prioritized crawl audit and clear, actionable fixes for your website.',
    metaDescriptionLength: 125,
    viewport: true,
    viewportContent: 'width=device-width, initial-scale=1',
    hasCharset: true,
    lang: 'en',
    h1: ['Technical SEO Audit Guide'],
    h2Count: 3,
    h2: ['Why audit', 'How to crawl', 'Next steps'],
    h3Count: 4,
    canonical: [url],
    hreflangs: [],
    links: [],
    linksTotal: 0,
    linksTruncated: false,
    imagesTotal: 0,
    imagesMissingAlt: 0,
    imagesMissingDimensions: 0,
    imagesMissingAltSamples: [],
    jsonLd: { valid: 1, invalid: 0, types: ['Article'] },
    wordCount: 420,
    textLength: 2650,
    contentHash: `hash-${url}`,
    og: { title: 'CrawlHalo Guide', description: 'Audit guide', image: 'https://example.com/og.png', type: 'article' },
    securityHeaders: { ...CLEAN_HEADERS },
    ...overrides,
  };
}

test('check registry has the advertised 42 checks across four categories', () => {
  assert.equal(CHECK_COUNT, 42);
  assert.equal(Object.keys(CHECK_META).length, 42);
  const byCategory = {};
  for (const meta of Object.values(CHECK_META)) byCategory[meta.category] = (byCategory[meta.category] || 0) + 1;
  assert.deepEqual(byCategory, { crawlability: 15, onpage: 21, performance: 3, structured: 3 });
  for (const meta of Object.values(CHECK_META)) {
    assert.ok(meta.title && meta.fix && meta.categoryLabel, meta.id);
  }
});

test('a clean, fully optimized page scores 100 and raises zero issues', () => {
  const home = cleanPage('https://example.com/', { siteMeta: CLEAN_SITE_META });
  const about = cleanPage('https://example.com/about', {
    title: 'About CrawlHalo and the Small Team',
    metaDescription: 'Meet the small team behind CrawlHalo and learn why we built a pay-once technical SEO crawler for the open web.',
    contentHash: 'hash-about',
    canonical: ['https://example.com/about'],
  });
  const report = runAudit([home, about], { startUrl: 'https://example.com/', generatedAt: 123 });
  assert.equal(report.summary.totalIssues, 0, JSON.stringify(report.issues, null, 2));
  assert.equal(report.summary.score, 100);
  assert.equal(report.summary.grade, 'A');
  assert.equal(report.summary.pagesCrawled, 2);
  assert.equal(report.summary.pagesSucceeded, 2);
  assert.equal(report.checksRun, 42);
  assert.equal(report.generatedAt, 123);
  assert.equal(report.pages[0].score, 100);
});

test('broken links, 404 pages, redirect chains, and missing canonicals are found', () => {
  const home = cleanPage('https://example.com/', {
    siteMeta: CLEAN_SITE_META,
    links: [
      { href: 'https://example.com/missing', rel: '', text: 'Old pricing' },
      { href: 'https://example.com/old', rel: '', text: 'Legacy page' },
      { href: 'https://external.example/nope', rel: '', text: 'External' },
    ],
    linksTotal: 3,
    canonical: [],
  });
  const missing = cleanPage('https://example.com/missing', { status: 404, canonical: [] });
  const old = cleanPage('https://example.com/old', {
    finalUrl: 'https://example.com/new',
    redirects: [
      { from: 'https://example.com/old', to: 'https://example.com/older', status: 301 },
      { from: 'https://example.com/older', to: 'https://example.com/new', status: 302 },
    ],
    canonical: ['https://example.com/new'],
  });
  const report = runAudit([home, missing, old], { startUrl: 'https://example.com/' });
  const ids = new Set(report.issues.map((issue) => issue.checkId));
  assert.ok(ids.has('broken-internal-link'));
  assert.ok(ids.has('http-error-4xx'));
  assert.ok(ids.has('redirect-chain'));
  assert.ok(ids.has('canonical-missing'));

  const broken = report.issueGroups.find((group) => group.checkId === 'broken-internal-link');
  assert.equal(broken.count, 1, 'only the link to the 404 page is broken; /old redirects to a live page');
  assert.deepEqual(broken.affected.map((item) => item.url), ['https://example.com/']);
  assert.match(broken.affected[0].message, /\/missing/);
  const fourOhFour = report.issues.find((issue) => issue.checkId === 'http-error-4xx');
  assert.equal(fourOhFour.url, 'https://example.com/missing');
  assert.equal(fourOhFour.severity, 'high');
  const chain = report.issues.find((issue) => issue.checkId === 'redirect-chain');
  assert.equal(chain.url, 'https://example.com/old');
  assert.match(chain.detail, /301 → 302/);
  assert.ok(report.summary.score < 100);
});

test('on-page, content, SEO, security, structured data, and site-level issues are detected', () => {
  const bad = cleanPage('https://example.com/bad', {
    title: '',
    metaDescription: 'Too short',
    h1: [],
    h2Count: 0,
    lang: '',
    viewport: false,
    hasCharset: false,
    wordCount: 40,
    textLength: 210,
    imagesTotal: 3,
    imagesMissingAlt: 2,
    imagesMissingDimensions: 3,
    imagesMissingAltSamples: [{ src: 'https://example.com/a.png' }, { src: 'https://example.com/b.png' }],
    metaRobots: 'noindex, follow',
    canonical: ['https://example.com/other', 'https://example.com/other-2'],
    responseTimeMs: 3500,
    contentLength: 1_500_000,
    jsonLd: { valid: 0, invalid: 1, types: [] },
    og: { title: '', description: '', image: '', type: '' },
    securityHeaders: { hsts: false, xContentTypeOptions: false, xFrameOptions: false, csp: false, referrerPolicy: false },
    linksTotal: 200,
    links: [],
    siteMeta: {
      robots: { exists: true, status: 200, sitemaps: [], blocksAll: true },
      sitemap: { url: 'https://example.com/sitemap.xml', exists: false, status: 404 },
    },
  });
  const locked = cleanPage('https://example.com/locked', { metaRobots: '', xRobotsTag: 'noindex', canonical: ['https://example.com/locked'] });
  const report = runAudit([bad, locked], { startUrl: 'https://example.com/bad' });
  const ids = new Set(report.issues.map((issue) => issue.checkId));
  for (const expected of [
    'title-missing', 'meta-description-short', 'h1-missing', 'h2-missing', 'lang-missing', 'viewport-missing', 'charset-missing',
    'thin-content', 'images-missing-alt', 'images-missing-dimensions', 'too-many-links', 'noindex-page', 'canonical-multiple',
    'slow-response', 'large-html', 'security-headers-missing', 'structured-data-invalid', 'social-tags-missing',
    'robots-blocks-all', 'sitemap-missing',
  ]) {
    assert.ok(ids.has(expected), `expected ${expected}`);
  }
  assert.equal(report.issues.find((issue) => issue.checkId === 'slow-response').severity, 'high');
  assert.equal(report.issues.find((issue) => issue.checkId === 'robots-blocks-all').severity, 'critical');
  assert.equal(report.issues.find((issue) => issue.checkId === 'title-missing').url, 'https://example.com/bad');
  assert.ok(report.issues.some((issue) => issue.checkId === 'noindex-page' && issue.url === 'https://example.com/locked'));
  const badPageScore = report.pages.find((page) => page.requestedUrl === 'https://example.com/bad').score;
  const expectedBadScore = Math.max(0, 100 - report.issues.filter((issue) => issue.url === 'https://example.com/bad' && !issue.siteLevel).reduce((sum, issue) => sum + SEVERITY_WEIGHT[issue.severity], 0));
  assert.equal(badPageScore, expectedBadScore);
  assert.ok(badPageScore <= 25, `expected a heavily penalized page score, got ${badPageScore}`);
  assert.ok(report.summary.score < 50);
});

test('duplicate titles, descriptions, and body content are grouped across final pages only', () => {
  const home = cleanPage('https://example.com/');
  const copy = cleanPage('https://example.com/copy', {
    title: home.title,
    metaDescription: home.metaDescription,
    contentHash: home.contentHash,
    canonical: ['https://example.com/copy'],
  });
  // A redirecting alias of /copy should not be counted as a third duplicate.
  const alias = cleanPage('https://example.com/old-copy', {
    finalUrl: 'https://example.com/copy',
    title: home.title,
    metaDescription: home.metaDescription,
    contentHash: home.contentHash,
    redirects: [{ from: 'https://example.com/old-copy', to: 'https://example.com/copy', status: 301 }],
  });
  const report = runAudit([home, copy, alias], { startUrl: 'https://example.com/' });
  const groups = Object.fromEntries(report.issueGroups.map((group) => [group.checkId, group]));
  assert.equal(groups['title-duplicate'].count, 2);
  assert.equal(groups['meta-description-duplicate'].count, 2);
  assert.equal(groups['duplicate-content'].count, 2);
  assert.equal(groups['redirect-single'].count, 1);
  assert.ok(groups['title-duplicate'].affected.every((item) => item.url !== 'https://example.com/old-copy'));
});

test('canonical mismatches and broken canonical targets are detected; trailing-slash variants are ignored', () => {
  const home = cleanPage('https://example.com/');
  const trailing = cleanPage('https://example.com/about/', { canonical: ['https://example.com/about'], title: 'About the CrawlHalo Team and Mission', contentHash: 'hash-about' });
  const mismatch = cleanPage('https://example.com/pricing', { canonical: ['https://example.com/plans'], title: 'CrawlHalo Pricing and Licences', contentHash: 'hash-pricing' });
  const brokenTarget = cleanPage('https://example.com/features', { canonical: ['https://example.com/gone'], title: 'CrawlHalo Features and Checks', contentHash: 'hash-features' });
  const gone = cleanPage('https://example.com/gone', { status: 404 });
  const report = runAudit([home, trailing, mismatch, brokenTarget, gone], { startUrl: 'https://example.com/' });
  const mismatchIssues = report.issues.filter((issue) => issue.checkId === 'canonical-mismatch');
  assert.deepEqual(mismatchIssues.map((issue) => issue.url).sort(), ['https://example.com/features', 'https://example.com/pricing']);
  const broken = report.issues.filter((issue) => issue.checkId === 'canonical-broken');
  assert.equal(broken.length, 1);
  assert.equal(broken[0].url, 'https://example.com/features');
  assert.equal(report.issues.some((issue) => issue.checkId === 'canonical-mismatch' && issue.url === 'https://example.com/about/'), false);
});

test('unreachable pages, HTTP-only pages, and missing robots.txt are detected', () => {
  const home = cleanPage('http://legacy.example/', {
    requestedUrl: 'http://legacy.example/',
    finalUrl: 'http://legacy.example/',
    canonical: ['http://legacy.example/'],
    siteMeta: {
      robots: { exists: false, status: 404, sitemaps: [], blocksAll: false },
      sitemap: { url: 'http://legacy.example/sitemap.xml', exists: false, status: 404 },
    },
  });
  const dead = { requestedUrl: 'http://legacy.example/dead', finalUrl: 'http://legacy.example/dead', status: 0, error: 'Could not reach the site (timeout).', isHtml: false, links: [], redirects: [] };
  const report = runAudit([home, dead], { startUrl: 'http://legacy.example/' });
  const ids = new Set(report.issues.map((issue) => issue.checkId));
  assert.ok(ids.has('insecure-page'));
  assert.ok(ids.has('page-unreachable'));
  assert.ok(ids.has('robots-missing'));
  assert.ok(ids.has('sitemap-missing'));
});

test('score weights and grades follow the documented formula', () => {
  assert.deepEqual(gradeFor(100), { grade: 'A', label: 'Excellent' });
  assert.deepEqual(gradeFor(90), { grade: 'A', label: 'Excellent' });
  assert.deepEqual(gradeFor(89), { grade: 'B', label: 'Good' });
  assert.deepEqual(gradeFor(70), { grade: 'C', label: 'Needs work' });
  assert.deepEqual(gradeFor(60), { grade: 'D', label: 'Poor' });
  assert.deepEqual(gradeFor(59), { grade: 'F', label: 'Critical' });

  const page = cleanPage('https://example.com/', { title: '', wordCount: 420, textLength: 2650, siteMeta: CLEAN_SITE_META });
  // Only title-missing (high = 10) and the resulting duplicate? no duplicate with one page.
  const report = runAudit([page], { startUrl: 'https://example.com/' });
  const titleIssue = report.issues.find((issue) => issue.checkId === 'title-missing');
  assert.ok(titleIssue);
  assert.equal(report.pages[0].score, 100 - SEVERITY_WEIGHT.high);
  assert.equal(report.summary.score, 90);
  assert.equal(report.summary.grade, 'A');
});
