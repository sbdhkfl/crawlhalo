import test from 'node:test';
import assert from 'node:assert/strict';
import { runAudit } from '../../public/js/audit-engine.js';
import { buildIssuesCsv, buildPrintReportHtml, csvEscape } from '../../public/js/exporters.js';

function fixturePage(url, overrides = {}) {
  return {
    requestedUrl: url,
    finalUrl: url,
    status: 200,
    responseTimeMs: 120,
    contentType: 'text/html',
    isHtml: true,
    tooLarge: false,
    redirects: [],
    title: 'Exporter Fixture Title For Unit Tests Only',
    metaDescription:
      'A sufficiently long meta description used by the exporter unit tests so it does not trigger short or missing description warnings.',
    metaRobots: '',
    viewport: true,
    hasCharset: true,
    lang: 'en',
    h1: ['Exporter fixture heading'],
    h2Count: 2,
    h2: ['One', 'Two'],
    canonical: [url],
    links: [],
    linksTotal: 0,
    imagesTotal: 0,
    imagesMissingAlt: 0,
    imagesMissingDimensions: 0,
    jsonLd: { valid: 1, invalid: 0, types: ['WebPage'] },
    wordCount: 320,
    textLength: 2100,
    contentHash: `hash-${url}`,
    og: { title: 'OG title', description: 'OG description', image: 'https://example.com/og.png', type: 'website' },
    twitterCard: 'summary_large_image',
    xRobotsTag: '',
    securityHeaders: { hsts: true, xContentTypeOptions: true, xFrameOptions: true, csp: true, referrerPolicy: true },
    ...overrides,
  };
}

function reportWithIssue(extraPages = []) {
  const pages = [
    fixturePage('https://example.com/'),
    fixturePage('https://example.com/broken', {
      title: '<script>alert("xss")</script> & "quotes"',
      status: 404,
    }),
    ...extraPages,
  ];
  return runAudit(pages, { startUrl: 'https://example.com/' });
}

test('csvEscape quotes commas, quotes, and newlines and neutralises formulas', () => {
  assert.equal(csvEscape('plain'), 'plain');
  assert.equal(csvEscape('a,b'), '"a,b"');
  assert.equal(csvEscape('say "hi"'), '"say ""hi"""');
  assert.equal(csvEscape('line1\nline2'), '"line1\nline2"');
  assert.equal(csvEscape('=HYPERLINK("http://evil")'), '"\'=HYPERLINK(""http://evil"")"');
  assert.equal(csvEscape('+cmd|calc'), "'+cmd|calc");
  assert.equal(csvEscape('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(csvEscape(null), '');
});

test('buildIssuesCsv writes a BOM, header, and one row per issue with escaped content', () => {
  const report = reportWithIssue();
  assert.ok(report.issues.length >= 1);
  const csv = buildIssuesCsv(report);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  const lines = csv.slice(1).trimEnd().split('\r\n');
  assert.equal(lines[0], 'Severity,Category,Check,Issue,Affected URL,Details,Evidence,How to fix');
  assert.equal(lines.length, report.issues.length + 1);
  assert.ok(csv.includes('https://example.com/broken'));
  assert.ok(csv.includes('Server returned HTTP 404.'));
  assert.ok(csv.includes('4xx client error'));
  assert.ok(!csv.includes('<script>'), 'XSS payload from a page title is not part of issue rows');
});

test('buildPrintReportHtml escapes crawled content and shows CrawlHalo branding without an agency name', () => {
  const report = reportWithIssue();
  const html = buildPrintReportHtml(report);
  assert.ok(html.startsWith('<!doctype html>'));
  assert.ok(html.includes('Crawl<em>Halo</em>'));
  assert.ok(html.includes('Generated with CrawlHalo'));
  assert.ok(html.includes('Grade D') || /Grade [A-F]/.test(html));
  assert.ok(html.includes('Technical SEO Audit'));
  assert.ok(html.includes('example.com'));
  assert.ok(html.includes('Server returned HTTP 404.'));
  assert.ok(!html.includes('<script>alert("xss")</script>'), 'crawled titles must be HTML-escaped');
});

test('buildPrintReportHtml white-labels the report when an agency name is set', () => {
  const report = reportWithIssue();
  const branded = buildPrintReportHtml({ ...report, agencyName: 'North Peak SEO <LLC>', clientName: 'Acme & Sons' });
  assert.ok(branded.includes('North Peak SEO &lt;LLC&gt;'));
  assert.ok(branded.includes('Prepared for Acme &amp; Sons'));
  assert.ok(!branded.includes('CrawlHalo'), 'agency-branded report should not mention CrawlHalo');
});

test('buildPrintReportHtml caps affected rows and pages, with notes for the truncated remainder', () => {
  const extraPages = [];
  for (let i = 0; i < 101; i += 1) {
    extraPages.push(fixturePage(`https://example.com/gone-${i}`, { status: 404 }));
  }
  const report = reportWithIssue(extraPages);
  const html = buildPrintReportHtml(report);
  // 102 pages return 404: only the first 40 are listed per issue group.
  assert.equal(report.issueGroups.find((g) => g.checkId === 'http-error-4xx').affected.length, 102);
  assert.ok(html.includes('+ 62 more affected items'));
  // 103 pages total: the page table lists the top 100.
  assert.ok(html.includes('Showing the top 100 of 103 pages'));
});
