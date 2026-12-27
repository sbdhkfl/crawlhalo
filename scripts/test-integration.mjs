// End-to-end integration test for the CrawlHalo Worker: spins up a local Wrangler dev server,
// mock Bitcoin explorer + price, and a fixture website, then exercises the full purchase,
// payment verification, licence issuance, gating, crawl, and audit pipeline.
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRANGLER_BIN = path.join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const STATE_DIR = '.wrangler/test-state';
const BTC_ADDRESS = 'bc1qah8knkscfxfv6r3cuwfz40a4mx8hhfufxf0jue';
const TEST_BTC_USD = 50000;
const EXPECTED_SOLO_BASE = Math.ceil((29 * 1e8) / TEST_BTC_USD / 1000) * 1000; // 58000
const EXPECTED_AGENCY_BASE = Math.ceil((79 * 1e8) / TEST_BTC_USD / 1000) * 1000; // 158000

const results = [];
let passed = 0;
const workerLog = [];
let worker = null;
let mockServer = null;
let fixtureServer = null;
let devVarsCreated = false;
const mockState = { txs: [] };

/**
 * Local dev uses .dev.vars (gitignored). On a clean checkout (e.g. CI) generate an ephemeral
 * P-256 signing key for the test run so the suite is fully self-contained.
 */
async function ensureDevVars() {
  const target = path.join(ROOT, '.dev.vars');
  if (existsSync(target)) return;
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const priv = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const encode = (jwk) => Buffer.from(JSON.stringify(jwk), 'utf8').toString('base64url');
  await writeFile(
    target,
    `LICENSE_PRIVATE_JWK_B64=${encode(priv)}\nLICENSE_PUBLIC_JWK_B64=${encode(pub)}\n`,
    'utf8',
  );
  devVarsCreated = true;
}

function step(name) {
  results.push(name);
  console.log(`  \u2713 ${name}`);
  passed += 1;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function txid(seed) {
  return seed.toString(16).padStart(64, '0');
}

function makeTx({ id, address, value, confirmed = false, blockHeight = null }) {
  return {
    txid: txid(id),
    status: confirmed
      ? { confirmed: true, block_height: blockHeight ?? 899990, block_time: 1790000000 }
      : { confirmed: false },
    vout: [{ scriptpubkey_address: address, value }],
  };
}

// --- Fixture website --------------------------------------------------------

function fixturePage({ n, path: pagePath, title, description, canonical, links, bodyExtra = '' }) {
  const words = `CrawlHalo fixture page ${n} exists to exercise the crawler end to end. Technical SEO audits need real HTTP responses, real HTML documents, canonical tags, headings and enough readable text to pass content checks. `.repeat(8);
  const linkHtml = links.map((href) => `<a href="${href}">${href === '/' ? 'Home' : href.replace(/^\//, '')}</a>`).join(' · ');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${canonical}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="https://example.com/og.png">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebPage","name":${JSON.stringify(title)}}</script>
</head>
<body>
  <h1>CrawlHalo fixture page ${n}</h1>
  <p>${words}</p>
  <h2>Why this page exists</h2>
  <p>${bodyExtra || `This paragraph is unique to fixture page ${n} so the duplicate-content check stays quiet.`}</p>
  <nav>${linkHtml}</nav>
</body>
</html>`;
}

function startFixtureServer(port) {
  const siteUrl = `http://127.0.0.1:${port}`;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, siteUrl);
    const pathname = url.pathname;
    const send = (status, body, type = 'text/html; charset=utf-8') => {
      res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(body);
    };
    if (pathname === '/robots.txt') {
      return send(200, `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`, 'text/plain; charset=utf-8');
    }
    if (pathname === '/sitemap.xml') {
      return send(200, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${siteUrl}/</loc></url></urlset>`, 'application/xml; charset=utf-8');
    }
    if (pathname === '/') {
      const links = ['/about', '/p1', '/p2', '/p3', '/p4', '/p5', '/p6', '/p7', '/p8'];
      return send(
        200,
        fixturePage({
          n: 0,
          path: '/',
          title: 'CrawlHalo Fixture Home — Integration Test Site',
          description: 'Home page of the CrawlHalo integration fixture, containing enough unique words and metadata to pass the on-page checks cleanly.',
          canonical: `${siteUrl}/`,
          links,
        }),
      );
    }
    if (pathname === '/about') {
      return send(
        200,
        fixturePage({
          n: 100,
          path: '/about',
          title: 'About the CrawlHalo Fixture — Integration Test',
          description: 'About page of the CrawlHalo integration fixture, linking to one intentionally missing URL so broken-link detection can be verified.',
          canonical: `${siteUrl}/about`,
          links: ['/', '/missing'],
        }),
      );
    }
    const pageMatch = /^\/p(\d+)$/.exec(pathname);
    if (pageMatch) {
      const n = Number(pageMatch[1]);
      if (n >= 1 && n <= 8) {
        return send(
          200,
          fixturePage({
            n,
            path: pathname,
            title: `CrawlHalo Fixture Page ${n} — Integration Test`,
            description: `Fixture page number ${n} for the CrawlHalo integration test suite, containing enough unique words and metadata to pass on-page checks.`,
            canonical: `${siteUrl}/p${n}`,
            links: n < 8 ? ['/', `/p${n + 1}`] : ['/'],
          }),
        );
      }
    }
    return send(404, '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Page not found — CrawlHalo Fixture</title></head><body><h1>Page not found</h1><p>This fixture URL intentionally returns 404.</p></body></html>');
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

// --- Worker process helpers -------------------------------------------------

function runWrangler(args) {
  return execFileSync(process.execPath, [WRANGLER_BIN, ...args], {
    cwd: ROOT,
    env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

async function startWorker({ workerPort, mockPort, fixturePort }) {
  await rm(path.join(ROOT, STATE_DIR), { recursive: true, force: true });
  await ensureDevVars();
  runWrangler(['d1', 'execute', 'crawlhalo-db', '--local', '--persist-to', STATE_DIR, '--file=schema.sql']);

  const args = [
    WRANGLER_BIN,
    'dev',
    '--local',
    '--ip',
    '127.0.0.1',
    '--port',
    String(workerPort),
    '--persist-to',
    STATE_DIR,
    '--var',
    `TEST_BTC_USD:${TEST_BTC_USD}`,
    '--var',
    `ESPLORA_BASES:http://127.0.0.1:${mockPort}/api`,
    '--var',
    'CHECK_INTERVAL_SECONDS:0',
    '--var',
    'ALLOW_PRIVATE_HOSTS:true',
  ];
  const child = spawn(process.execPath, args, {
    cwd: ROOT,
    env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (chunk) => workerLog.push(chunk.toString()));
  child.stderr.on('data', (chunk) => workerLog.push(chunk.toString()));

  const base = `http://127.0.0.1:${workerPort}`;
  const deadline = Date.now() + 45000;
  let lastError = '';
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Wrangler exited early with code ${child.exitCode}.\n${workerLog.join('').slice(-3000)}`);
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return child;
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = error.message;
    }
    await sleep(300);
  }
  throw new Error(`Worker did not become healthy in time (${lastError}).\n${workerLog.join('').slice(-3000)}`);
}

function killTree(child) {
  if (!child || child.exitCode !== null) return;
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    // process already gone
  }
}

async function api(base, pathname, { method = 'GET', body, token, headers = {} } = {}) {
  const requestHeaders = { ...headers };
  let payload;
  if (body !== undefined) {
    requestHeaders['content-type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  if (token) requestHeaders.authorization = `Bearer ${token}`;
  const response = await fetch(`${base}${pathname}`, { method, headers: requestHeaders, body: payload });
  let data = null;
  try {
    data = await response.json();
  } catch {
    // non-JSON response
  }
  return { status: response.status, data, headers: response.headers };
}

function setOrderExpiry(orderId) {
  runWrangler([
    'd1',
    'execute',
    'crawlhalo-db',
    '--local',
    '--persist-to',
    STATE_DIR,
    '--command',
    `UPDATE orders SET expires_at = 1 WHERE id = '${orderId}'`,
  ]);
}

// --- Main test routine ------------------------------------------------------

async function main() {
  const workerPort = await freePort();
  const mockPort = await freePort();
  const fixturePort = await freePort();

  mockServer = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname.endsWith('/txs')) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(mockState.txs));
      return;
    }
    if (url.pathname === '/api/blocks/tip/height') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('900000');
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'not found' }));
  });
  await new Promise((resolve) => mockServer.listen(mockPort, '127.0.0.1', resolve));
  fixtureServer = await startFixtureServer(fixturePort);

  console.log('Starting local Worker...');
  worker = await startWorker({ workerPort, mockPort, fixturePort });
  const base = `http://127.0.0.1:${workerPort}`;
  const siteUrl = `http://127.0.0.1:${fixturePort}`;

  // 1. Health + config
  const health = await api(base, '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);
  assert.equal(health.data.bitcoinAddressValid, true);
  assert.equal(health.data.licenseKeysConfigured, true);
  assert.equal(health.data.paymentConfirmationsRequired, 1);
  step('health reports valid Bitcoin address, signing keys, and 1 confirmation');

  const config = await api(base, '/api/config');
  assert.equal(config.status, 200);
  assert.equal(config.data.btcAddress, BTC_ADDRESS);
  assert.equal(config.data.freeMaxPages, 5);
  assert.equal(config.data.requiredConfirmations, 1);
  assert.deepEqual(config.data.plans.map((p) => [p.id, p.priceUsd, p.pages]), [['solo', 29, 250], ['agency', 79, 1000]]);
  assert.ok(config.data.licensePublicKeyB64 && config.data.licensePublicKeyB64.length > 40);
  const publicKeyB64 = config.data.licensePublicKeyB64;
  step('config exposes address, plans, limits, and licence public key');

  const preflight = await fetch(`${base}/api/orders`, {
    method: 'OPTIONS',
    headers: { origin: 'https://sbdhkfl.github.io', 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' },
  });
  assert.equal(preflight.status, 204);
  assert.ok(preflight.headers.get('access-control-allow-origin'));
  assert.match(preflight.headers.get('access-control-allow-headers') || '', /authorization/i);
  step('CORS preflight allows GitHub Pages origin and Authorization header');

  // 2. Validation
  assert.equal((await api(base, '/api/orders', { method: 'POST', body: { plan: 'gold' } })).data.error.code, 'invalid_plan');
  const badEmail = await api(base, '/api/orders', { method: 'POST', body: { plan: 'solo', email: 'not-an-email' } });
  assert.equal(badEmail.status, 400);
  assert.equal(badEmail.data.error.code, 'invalid_email');
  assert.equal((await api(base, '/api/orders', { method: 'GET' })).status, 405);
  assert.equal((await api(base, '/api/orders/not-an-order')).status, 404);
  assert.equal((await api(base, '/api/unknown')).status, 404);
  step('API rejects bad plans, bad emails, wrong methods, and unknown routes');

  // 3. Order creation: pricing, unique offset, QR URI
  const o1 = await api(base, '/api/orders', { method: 'POST', body: { plan: 'solo', email: 'Buyer@Example.com' } });
  assert.equal(o1.status, 201, JSON.stringify(o1.data));
  const order1 = o1.data.order;
  assert.match(order1.id, /^[0-9a-f]{32}$/);
  assert.equal(order1.plan, 'solo');
  assert.equal(order1.planName, 'Solo');
  assert.equal(order1.status, 'pending');
  assert.equal(order1.priceUsd, 29);
  assert.equal(order1.btcUsd, TEST_BTC_USD);
  assert.equal(order1.baseSats, EXPECTED_SOLO_BASE);
  assert.ok(order1.amountSats > EXPECTED_SOLO_BASE && order1.amountSats <= EXPECTED_SOLO_BASE + 999);
  assert.equal(order1.amountBtc, (order1.amountSats / 1e8).toFixed(8));
  assert.equal(order1.address, BTC_ADDRESS);
  assert.equal(order1.uri, `bitcoin:${BTC_ADDRESS}?amount=${order1.amountBtc}&label=CrawlHalo`);
  assert.ok(order1.expiresAt - order1.createdAt === 3600 * 1000);
  assert.equal(order1.license, undefined);
  assert.ok(!JSON.stringify(order1).includes('Buyer@Example.com'), 'email must not be leaked in public order payload');

  const o2 = await api(base, '/api/orders', { method: 'POST', body: { plan: 'agency' } });
  assert.equal(o2.status, 201);
  const order2 = o2.data.order;
  assert.equal(order2.plan, 'agency');
  assert.equal(order2.priceUsd, 79);
  assert.equal(order2.baseSats, EXPECTED_AGENCY_BASE);
  assert.ok(order2.amountSats > EXPECTED_AGENCY_BASE && order2.amountSats <= EXPECTED_AGENCY_BASE + 999);
  assert.notEqual(order2.amountSats, order1.amountSats);
  step('orders get correct USD/USD-rate math, unique sat offset, BIP21 URI, and 60-minute expiry');

  const extraOrders = [];
  for (let i = 0; i < 4; i += 1) {
    const res = await api(base, '/api/orders', { method: 'POST', body: { plan: 'solo' } });
    assert.equal(res.status, 201);
    extraOrders.push(res.data.order);
  }
  const allAmounts = [order1, order2, ...extraOrders].map((o) => o.amountSats);
  assert.equal(new Set(allAmounts).size, allAmounts.length);
  step('concurrent live invoices always get distinct satoshi amounts');

  // 4. Unpaid polling
  const pending = await api(base, `/api/orders/${order1.id}`);
  assert.equal(pending.status, 200);
  assert.equal(pending.data.order.status, 'pending');
  assert.equal(pending.data.order.license, undefined);
  step('unpaid invoice stays pending and never exposes a licence');

  // 5. Wrong amount and mempool payment
  mockState.txs.push(makeTx({ id: 9001, address: 'bc1qwrongaddressxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', value: order1.amountSats, confirmed: true }));
  mockState.txs.push(makeTx({ id: 9002, address: BTC_ADDRESS, value: order1.amountSats - 1, confirmed: false }));
  const wrongAmount = await api(base, `/api/orders/${order1.id}`);
  assert.equal(wrongAmount.data.order.status, 'pending');
  assert.equal(wrongAmount.data.order.license, undefined);
  step('payment to another address or wrong amount is ignored');

  mockState.txs.push(makeTx({ id: 9003, address: BTC_ADDRESS, value: order1.amountSats, confirmed: false }));
  const mempool = await api(base, `/api/orders/${order1.id}`);
  assert.equal(mempool.data.order.status, 'confirming');
  assert.equal(mempool.data.order.txid, txid(9003));
  assert.equal(mempool.data.order.confirmations, 0);
  assert.equal(mempool.data.order.license, undefined);
  step('mempool transaction moves order to confirming but does not unlock a licence');

  // 6. Confirmation unlocks licence
  mockState.txs.find((tx) => tx.txid === txid(9003)).status = { confirmed: true, block_height: 899999, block_time: 1790000100 };
  const paid = await api(base, `/api/orders/${order1.id}`);
  assert.equal(paid.data.order.status, 'paid');
  assert.equal(paid.data.order.txid, txid(9003));
  assert.ok(paid.data.order.confirmations >= 1);
  assert.match(paid.data.order.license || '', /^CHL1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  assert.equal(paid.data.order.licensePlan, 'solo');
  const license1 = paid.data.order.license;
  step('1 confirmation marks the order paid and returns a signed CHL1 licence');

  const { verifyLicenseToken } = await import('../src/lib/license.js');
  const decoded = await verifyLicenseToken(license1, publicKeyB64);
  assert.equal(decoded.valid, true);
  assert.equal(decoded.payload.plan, 'solo');
  assert.equal(decoded.payload.order, order1.id);
  assert.equal(decoded.payload.sub, 'buyer@example.com');
  step('licence token signature verifies against the public key and carries order, plan, and email');

  const paidAgain = await api(base, `/api/orders/${order1.id}`);
  assert.equal(paidAgain.data.order.license, license1);
  step('licence is stable and idempotent on repeated polls');

  // 7. Licence verification endpoint
  const verify = await api(base, '/api/license/verify', { method: 'POST', body: { license: license1 } });
  assert.equal(verify.status, 200);
  assert.equal(verify.data.valid, true);
  assert.deepEqual(
    { plan: verify.data.license.plan, maxPages: verify.data.license.maxPages, email: verify.data.license.email, orderId: verify.data.license.orderId },
    { plan: 'solo', maxPages: 250, email: 'buyer@example.com', orderId: order1.id },
  );
  // Tamper with the signature. Change a character in the middle rather than the final
  // character: the last base64url character of a 64-byte signature carries padding bits, so
  // some substitutions there decode to the same signature bytes.
  const parts = license1.split('.');
  const tamperIndex = Math.floor(parts[2].length / 2);
  const replacement = parts[2][tamperIndex] === 'A' ? 'B' : 'A';
  const tampered = `${parts[0]}.${parts[1]}.${parts[2].slice(0, tamperIndex)}${replacement}${parts[2].slice(tamperIndex + 1)}`;
  const badLicence = await api(base, '/api/license/verify', { method: 'POST', body: { license: tampered } });
  assert.equal(badLicence.status, 401);
  assert.equal(badLicence.data.error.code, 'invalid_license');
  assert.equal((await api(base, '/api/license/verify', { method: 'POST', body: {} })).status, 400);
  step('licence verify accepts the real key and rejects tampered or missing keys');

  // 8. Recovery
  const recover = await api(base, '/api/license/recover', { method: 'POST', body: { orderId: order1.id, email: 'buyer@example.com' } });
  assert.equal(recover.status, 200);
  assert.equal(recover.data.license, license1);
  const recoverWrong = await api(base, '/api/license/recover', { method: 'POST', body: { orderId: order1.id, email: 'other@example.com' } });
  assert.equal(recoverWrong.status, 404);
  assert.equal((await api(base, '/api/license/recover', { method: 'POST', body: { orderId: 'short', email: 'x@y.co' } })).status, 400);
  const recoverNoEmail = await api(base, '/api/license/recover', { method: 'POST', body: { orderId: order2.id, email: 'any@example.com' } });
  assert.equal(recoverNoEmail.status, 404);
  step('licence recovery works only with matching order ID and checkout email');

  // 9. Guest scan gating + crawl
  const noScan = await api(base, '/api/audit/page', { method: 'POST', body: { url: `${siteUrl}/` } });
  assert.equal(noScan.status, 402);
  assert.equal(noScan.data.error.code, 'license_required');
  step('unlicensed crawl without a scan ID is refused with 402');

  const scanStart = await api(base, '/api/scan/start', { method: 'POST', body: {} });
  assert.equal(scanStart.status, 201);
  assert.match(scanStart.data.scanId, /^[0-9a-f]{32}$/);
  assert.equal(scanStart.data.maxPages, 5);
  const scanId = scanStart.data.scanId;

  const guestPages = [];
  let lastUsage = null;
  let guestQueue = [`${siteUrl}/`];
  const guestSeen = new Set(guestQueue);
  while (guestPages.length < 5 && guestQueue.length) {
    const url = guestQueue.shift();
    const payload = { url, scanId };
    if (guestPages.length === 0) payload.includeSiteMeta = true;
    const res = await api(base, '/api/audit/page', { method: 'POST', body: payload });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    guestPages.push(res.data.page);
    lastUsage = res.data.usage;
    for (const link of res.data.page.links || []) {
      const linkUrl = new URL(link.href);
      linkUrl.hash = '';
      if (linkUrl.hostname === '127.0.0.1' && !guestSeen.has(linkUrl.href)) {
        guestSeen.add(linkUrl.href);
        guestQueue.push(linkUrl.href);
      }
    }
  }
  assert.equal(guestPages.length, 5);
  assert.equal(guestPages[0].status, 200);
  assert.equal(guestPages[0].siteMeta.robots.exists, true);
  assert.equal(guestPages[0].siteMeta.robots.blocksAll, false);
  assert.equal(guestPages[0].siteMeta.sitemap.exists, true);
  assert.equal(lastUsage.used, 5);
  assert.equal(lastUsage.remaining, 0);
  assert.equal(lastUsage.licensed, false);
  assert.ok(guestQueue.length > 0, 'fixture should have more URLs than the free limit');

  const sixth = await api(base, '/api/audit/page', { method: 'POST', body: { url: guestQueue[0], scanId } });
  assert.equal(sixth.status, 402);
  assert.equal(sixth.data.error.code, 'free_limit_reached');
  assert.equal(sixth.data.error.limit, 5);
  step('free scan starts, crawls 5 pages with robots/sitemap facts, then returns 402 free_limit_reached');

  // Run the audit engine over the guest pages.
  const { runAudit } = await import('../public/js/audit-engine.js');
  const guestReport = runAudit(guestPages, { startUrl: `${siteUrl}/` });
  assert.equal(guestReport.checksRun, 42);
  assert.equal(guestReport.summary.pagesCrawled, 5);
  assert.equal(guestReport.summary.pagesFailed, 0);
  assert.ok(guestReport.summary.pagesSucceeded >= 4);
  assert.ok(Array.isArray(guestReport.issueGroups));
  step('browser audit engine turns crawled guest pages into a 42-check report');

  // 10. Licensed crawl + full audit including 404 and broken link
  const invalidAudit = await api(base, '/api/audit/page', { method: 'POST', body: { url: `${siteUrl}/`, auditId: 'audit-12345678' }, token: tampered });
  assert.equal(invalidAudit.status, 401);
  assert.equal(invalidAudit.data.error.code, 'invalid_license');
  const missingAuditId = await api(base, '/api/audit/page', { method: 'POST', body: { url: `${siteUrl}/` }, token: license1 });
  assert.equal(missingAuditId.status, 400);
  assert.equal(missingAuditId.data.error.code, 'missing_audit_id');
  step('licensed crawl rejects tampered licences and missing audit IDs');

  const auditId = 'itest-audit-0001';
  const licPages = [];
  const licQueue = [`${siteUrl}/`];
  const licSeen = new Set(licQueue);
  let licensedUsage = null;
  while (licPages.length < 20 && licQueue.length) {
    const url = licQueue.shift();
    const payload = { url, auditId };
    if (licPages.length === 0) payload.includeSiteMeta = true;
    const res = await api(base, '/api/audit/page', { method: 'POST', body: payload, token: license1 });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    licPages.push(res.data.page);
    licensedUsage = res.data.usage;
    if (res.data.page.status === 200) {
      for (const link of res.data.page.links || []) {
        const linkUrl = new URL(link.href);
        linkUrl.hash = '';
        if (linkUrl.hostname === '127.0.0.1' && !licSeen.has(linkUrl.href)) {
          licSeen.add(linkUrl.href);
          licQueue.push(linkUrl.href);
        }
      }
    }
  }
  assert.equal(licPages.length, 11);
  assert.equal(licensedUsage.plan, 'solo');
  assert.equal(licensedUsage.licensed, true);
  assert.equal(licensedUsage.limit, 250);
  assert.ok(licPages.some((p) => p.status === 404));

  const fullReport = runAudit(licPages, { startUrl: `${siteUrl}/` });
  assert.equal(fullReport.summary.pagesCrawled, 11);
  assert.equal(fullReport.summary.pagesFailed, 1);
  const checkIds = new Set(fullReport.issues.map((issue) => issue.checkId));
  assert.ok(checkIds.has('http-error-4xx'), 'should flag the 404 fixture page');
  assert.ok(checkIds.has('broken-internal-link'), 'should flag the link to the missing fixture page');
  assert.ok(fullReport.summary.brokenLinks >= 1);
  assert.ok(fullReport.issueGroups.length > 0);
  const groupWith404 = fullReport.issueGroups.find((g) => g.checkId === 'http-error-4xx');
  assert.ok(groupWith404 && groupWith404.affected.some((item) => item.url.endsWith('/missing')));
  step('licensed crawl follows internal links (11 pages), finds the 404 and broken internal link');

  // Bad URL shapes are rejected before consuming usage.
  const badScheme = await api(base, '/api/audit/page', { method: 'POST', body: { url: 'ftp://example.com/', auditId: 'itest-audit-0002' }, token: license1 });
  assert.equal(badScheme.status, 422);
  assert.equal(badScheme.data.error.code, 'invalid_url');
  const creds = await api(base, '/api/audit/page', { method: 'POST', body: { url: 'http://user:pass@example.com/', auditId: 'itest-audit-0002' }, token: license1 });
  assert.equal(creds.status, 422);
  assert.equal(creds.data.error.code, 'invalid_url');
  step('crawler rejects non-HTTP URLs and URLs with embedded credentials');

  // 11. Expiry + late payment inside verification window
  const o3 = await api(base, '/api/orders', { method: 'POST', body: { plan: 'solo' } });
  const order3 = o3.data.order;
  setOrderExpiry(order3.id);
  const expired = await api(base, `/api/orders/${order3.id}`);
  assert.equal(expired.status, 200);
  assert.equal(expired.data.order.status, 'expired');
  assert.match(expired.data.order.message || '', /expired/i);
  assert.equal(expired.data.order.license, undefined);

  mockState.txs.push(makeTx({ id: 9004, address: BTC_ADDRESS, value: order3.amountSats, confirmed: true, blockHeight: 899995 }));
  const latePaid = await api(base, `/api/orders/${order3.id}`);
  assert.equal(latePaid.data.order.status, 'paid');
  assert.match(latePaid.data.order.license || '', /^CHL1\./);
  step('expired invoice is flagged, and a confirming payment inside the 24h window still unlocks it');

  // 12. A different order's amount must not unlock order 2
  const unpaidOrder2 = await api(base, `/api/orders/${order2.id}`);
  assert.equal(unpaidOrder2.data.order.status, 'pending');
  assert.equal(unpaidOrder2.data.order.license, undefined);
  assert.equal(mockState.txs.filter((tx) => tx.vout[0].value === order2.amountSats).length, 0);
  step('unrelated payments never unlock another order');

  console.log(`\nIntegration tests passed: ${passed}`);
}

try {
  await main();
} catch (error) {
  console.error('\nIntegration test FAILED:', error?.stack || error);
  if (workerLog.length) {
    console.error('\n--- Worker log (tail) ---\n' + workerLog.join('').slice(-4000));
  }
  process.exitCode = 1;
} finally {
  killTree(worker);
  if (mockServer) await new Promise((resolve) => mockServer.close(resolve));
  if (fixtureServer) await new Promise((resolve) => fixtureServer.close(resolve));
  await sleep(300);
  try {
    await rm(path.join(ROOT, STATE_DIR), { recursive: true, force: true });
  } catch {
    // ignore cleanup errors
  }
  if (devVarsCreated) {
    try {
      await rm(path.join(ROOT, '.dev.vars'), { force: true });
    } catch {
      // ignore cleanup errors
    }
  }
}
