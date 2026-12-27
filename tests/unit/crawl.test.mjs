import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCrawlUrl, isPrivateHostname, parseRobotsTxt, CrawlError } from '../../src/lib/crawl.js';

test('validateCrawlUrl accepts public web URLs and strips fragments', () => {
  assert.equal(validateCrawlUrl('https://example.com/path?x=1#section').href, 'https://example.com/path?x=1');
  assert.equal(validateCrawlUrl('  http://example.com  ').href, 'http://example.com/');
  assert.equal(validateCrawlUrl('https://example.com:8443/').port, '8443');
});

test('validateCrawlUrl blocks non-web, credentialed, private, and unusual-port URLs', () => {
  const bad = [
    'ftp://example.com/file',
    'javascript:alert(1)',
    'file:///etc/passwd',
    'https://user:pass@example.com/',
    'http://localhost/',
    'http://app.localhost/',
    'http://127.0.0.1/',
    'http://10.1.2.3/',
    'http://172.16.0.5/',
    'http://192.168.1.1/',
    'http://169.254.169.254/latest/meta-data/',
    'http://[::1]/',
    'http://[fd12:3456::1]/',
    'http://[fe80::1]/',
    'http://2130706433/',
    'http://0x7f000001/',
    'https://example.com:22/',
    'not a url',
    '',
  ];
  for (const url of bad) {
    assert.throws(() => validateCrawlUrl(url), (error) => error instanceof CrawlError, url);
  }
});

test('allowPrivate enables local fixture crawls for tests only', () => {
  assert.equal(validateCrawlUrl('http://127.0.0.1:8790/page', { allowPrivate: true }).href, 'http://127.0.0.1:8790/page');
  assert.equal(validateCrawlUrl('http://localhost:8790/', { allowPrivate: true }).port, '8790');
});

test('isPrivateHostname handles public hosts and edge cases', () => {
  assert.equal(isPrivateHostname('example.com'), false);
  assert.equal(isPrivateHostname('8.8.8.8'), false);
  assert.equal(isPrivateHostname('2606:4700:4700::1111'), false);
  assert.equal(isPrivateHostname('100.64.0.1'), true);
  assert.equal(isPrivateHostname('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateHostname('metadata.google.internal'), true);
  assert.equal(isPrivateHostname(''), true);
});

test('parseRobotsTxt extracts sitemaps and detects a full block for all bots', () => {
  const blocked = parseRobotsTxt('User-agent: Googlebot\nDisallow: /private\n\nUser-agent: *\nDisallow: /\nSitemap: https://example.com/sitemap.xml\n');
  assert.equal(blocked.blocksAll, true);
  assert.deepEqual(blocked.sitemaps, ['https://example.com/sitemap.xml']);

  const allowed = parseRobotsTxt('User-agent: *\nDisallow: /\nAllow: /\nSitemap: https://example.com/a.xml\nSitemap: https://example.com/b.xml\n');
  assert.equal(allowed.blocksAll, false);
  assert.deepEqual(allowed.sitemaps, ['https://example.com/a.xml', 'https://example.com/b.xml']);

  const open = parseRobotsTxt('User-agent: *\nDisallow:\n');
  assert.equal(open.blocksAll, false);
  assert.deepEqual(open.sitemaps, []);
  assert.equal(parseRobotsTxt('').blocksAll, false);
});
