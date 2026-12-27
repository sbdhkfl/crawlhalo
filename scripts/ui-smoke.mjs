// Local UI smoke test driven through Chrome DevTools Protocol (no extra dependencies).
// Requires `npm run dev` (8787), `npm run dev:static` (4173), and a local .dev.vars signing key.
// It also simulates a paid order by updating the LOCAL D1 database (never run against remote D1).
// Usage: npm run test:ui   (set CHROME_PATH if Chrome is not in a standard location)
import { spawn, execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { writeFile, rm, mkdir } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import assert from 'node:assert/strict';

const ROOT = process.cwd();
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
const CHROME = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
if (!CHROME) {
  console.error('Chrome was not found. Set CHROME_PATH to your Chrome/Chromium executable and retry.');
  process.exit(1);
}
const STATIC = 'http://localhost:4173';
const ARTIFACTS = path.join(ROOT, 'test-results', 'ui-smoke');
const PROFILE = path.join(ARTIFACTS, 'profile');
const SHOTS = path.join(ARTIFACTS, 'shots');
const ORDER_EMAIL = 'ui-smoke@example.com';

await mkdir(SHOTS, { recursive: true });
await rm(PROFILE, { recursive: true, force: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

function d1(command) {
  return execFileSync(
    process.execPath,
    [path.join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js'), 'd1', 'execute', 'crawlhalo-db', '--local', '--command', command],
    { cwd: ROOT, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.seq = 0;
    this.pending = new Map();
    this.events = [];
    this.errors = [];
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message} (${JSON.stringify(msg.error.data || '')})`));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        this.errors.push(`exception: ${d.exception?.description || d.text}`);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        this.errors.push(`console.error: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
      } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        this.errors.push(`log: ${msg.params.entry.text}`);
      }
      this.events.push(msg);
    });
  }
  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const result = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) {
      throw new Error(`Page evaluation failed: ${result.exceptionDetails.exception?.description || result.exceptionDetails.text}\nExpression: ${expression.slice(0, 300)}`);
    }
    return result.result.value;
  }
  async waitFor(expression, { timeout = 20000, label = expression, interval = 200 } = {}) {
    const deadline = Date.now() + timeout;
    let lastError = null;
    while (Date.now() < deadline) {
      try {
        const value = await this.eval(expression);
        if (value) return value;
      } catch (error) {
        lastError = error;
      }
      await sleep(interval);
    }
    let snapshot = '';
    try {
      snapshot = JSON.stringify(await this.eval(`({url: location.href, view: ['startView','progressView','reportView','orderView','chooseView'].filter(id => { const el = document.getElementById(id); return el && !el.hidden; }), text: document.body.innerText.slice(0, 500)})`));
    } catch {}
    throw new Error(`Timed out waiting for: ${label}\nSnapshot: ${snapshot}\nLast error: ${lastError?.message || 'n/a'}`);
  }
  async navigate(url) {
    await this.send('Page.navigate', { url });
    await sleep(150);
    await this.waitFor(`document.readyState === 'complete'`, { timeout: 20000, label: `load ${url}` });
  }
  async shot(name) {
    const data = await this.send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(SHOTS, name);
    await writeFile(file, Buffer.from(data.data, 'base64'));
    return file;
  }
  async setViewport(width, height) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  }
}

let chrome = null;
let cdp = null;

async function main() {
  const port = await freePort();
  chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${PROFILE}`,
      '--window-size=1280,1000',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  let version = null;
  for (let i = 0; i < 60; i += 1) {
    try {
      version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      if (version.webSocketDebuggerUrl) break;
    } catch {}
    await sleep(250);
  }
  if (!version?.webSocketDebuggerUrl) throw new Error('Chrome remote debugging did not start');

  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('No page target found');

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  cdp = new CDP(ws);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.setViewport(1280, 1000);

  // ---------- Checkout: choose plan -> create invoice ----------
  await cdp.navigate(`${STATIC}/checkout.html`);
  await cdp.waitFor(`document.querySelectorAll('#planOptions .plan-option').length === 2`, { label: 'plan options render' });
  assert.equal(await cdp.eval(`document.querySelector('#summaryPrice').textContent`), '$29');
  await cdp.eval(`document.querySelector('input[name="plan"][value="agency"]').click(); true`);
  await cdp.waitFor(`document.querySelector('#summaryPrice').textContent === '$79' && document.querySelector('#summaryPlan').textContent === 'Agency'`, { label: 'agency summary' });
  await cdp.eval(`(() => { const e = document.querySelector('#emailInput'); e.value = ${JSON.stringify(ORDER_EMAIL)}; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await cdp.eval(`document.querySelector('#createOrderBtn').click(); true`);
  await cdp.waitFor(
    `!document.querySelector('#orderView').hidden && !document.querySelector('#invoicePanel').hidden && document.querySelector('#statusText').textContent.includes('Awaiting')`,
    { timeout: 30000, label: 'invoice view' },
  );
  const invoice = await cdp.eval(`(() => {
    const orderId = new URL(location.href).searchParams.get('order');
    return {
      orderId,
      sats: document.querySelector('#satsValue').textContent,
      address: document.querySelector('#addressValue').textContent,
      btc: document.querySelector('#btcValue').textContent,
      usd: document.querySelector('#amountUsd').textContent,
      qrPathCount: document.querySelectorAll('#qrSvg path').length,
      qrPathLength: document.querySelector('#qrSvg path')?.getAttribute('d')?.length || 0,
      qrViewBox: document.querySelector('#qrSvg').getAttribute('viewBox'),
      copyButtons: document.querySelectorAll('[data-copy-target]').length,
      steps: [...document.querySelectorAll('.checkout-step')].map((e) => e.className),
      countdown: document.querySelector('#countdown').textContent,
      orderDetails: document.querySelector('#orderDetails').innerText,
    };
  })()`);
  assert.match(invoice.orderId, /^[0-9a-f]{32}$/);
  assert.equal(invoice.address, 'bc1qah8knkscfxfv6r3cuwfz40a4mx8hhfufxf0jue');
  assert.match(invoice.sats, /^\d{5,6}$/);
  assert.ok(Number(invoice.sats) > 150000, 'agency invoice should be worth roughly $79 in sats');
  assert.equal(invoice.btc, (Number(invoice.sats) / 1e8).toFixed(8));
  assert.equal(invoice.qrPathCount, 1);
  assert.ok(invoice.qrPathLength > 1500, 'QR code path should contain many module segments');
  assert.match(invoice.qrViewBox, /^0 0 \d+ \d+$/);
  assert.ok(invoice.copyButtons >= 4);
  assert.ok(invoice.steps[1].includes('active'));
  assert.match(invoice.countdown, /^Invoice expires in \d+:\d{2}$/);
  assert.ok(invoice.orderDetails.includes(invoice.orderId));
  await cdp.shot('checkout-invoice.png');
  console.log('  \u2713 checkout creates an invoice with QR, address, exact sats, BTC amount, countdown, and step state');

  // Simulate the on-chain payment by marking the order paid in local D1, then use "Check payment now".
  const now = Date.now();
  d1(`UPDATE orders SET status='paid', txid='${'a'.repeat(64)}', confirmations=1, paid_at=${now}, last_checked_at=${now} WHERE id='${invoice.orderId}'`);
  await cdp.eval(`document.querySelector('#checkNowBtn').click(); true`);
  await cdp.waitFor(`!document.querySelector('#successCard').hidden && document.querySelector('#licenseValue').value.startsWith('CHL1.')`, {
    timeout: 30000,
    label: 'success view after payment',
  });
  const success = await cdp.eval(`({
    license: document.querySelector('#licenseValue').value,
    plan: document.querySelector('#successPlanName').textContent,
    stored: localStorage.getItem('crawlhalo.license'),
    lastOrder: localStorage.getItem('crawlhalo.lastOrder'),
    step3: document.querySelector('#stepLicense').className,
    invoiceHidden: document.querySelector('#invoicePanel').hidden,
    heading: document.querySelector('#orderHeading').textContent,
  })`);
  assert.match(success.license, /^CHL1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  assert.equal(success.plan, 'Agency');
  assert.equal(success.stored, success.license);
  assert.equal(success.lastOrder, invoice.orderId);
  assert.ok(success.step3.includes('active'));
  assert.equal(success.invoiceHidden, true);
  assert.match(success.heading, /own CrawlHalo/i);
  await cdp.shot('checkout-success.png');
  console.log('  \u2713 confirmed payment unlocks the licence, stores it, and advances checkout to step 3');

  // ---------- App: restored licence, agency controls ----------
  await cdp.navigate(`${STATIC}/app.html`);
  await cdp.waitFor(
    `document.querySelector('#licensePill').classList.contains('active') && document.querySelector('#licensePillText').textContent.includes('Agency')`,
    { timeout: 20000, label: 'licence restored in app' },
  );
  const startState = await cdp.eval(`({
    pill: document.querySelector('#licensePillText').textContent,
    options: [...document.querySelectorAll('#maxPagesSelect option')].map((o) => o.value),
    selected: document.querySelector('#maxPagesSelect').value,
    disabled: document.querySelector('#maxPagesSelect').disabled,
    planTitle: document.querySelector('#planPanel h3')?.textContent,
    planDesc: document.querySelector('#planPanel .plan-panel-top span')?.textContent,
    buyHidden: document.querySelector('#buyBtn').hidden,
    buyText: document.querySelector('#buyBtn').textContent,
  })`);
  assert.match(startState.pill, /Agency · 1,000 pages/);
  assert.equal(startState.selected, '1000');
  assert.equal(startState.disabled, false);
  assert.ok(startState.options.includes('250') && startState.options.includes('1000'));
  assert.equal(startState.planTitle, 'Agency licence');
  assert.equal(startState.buyHidden, true);
  await cdp.shot('app-start-agency.png');
  console.log('  \u2713 app restores the verified licence, exposes agency page limits, and updates plan panel/header');

  // Run a real crawl of example.com (1 page) under the licence.
  await cdp.eval(`(() => {
    const sel = document.querySelector('#maxPagesSelect');
    sel.value = '10';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    const input = document.querySelector('#urlInput');
    input.value = 'example.com';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#startAuditBtn').click();
    return true;
  })()`);
  await cdp.waitFor(`!document.querySelector('#progressView').hidden || !document.querySelector('#reportView').hidden`, { timeout: 15000, label: 'crawl starts' });
  const progressSeen = await cdp.eval(`({ progressVisible: !document.querySelector('#progressView').hidden, title: document.querySelector('#progressTitle').textContent, planTag: document.querySelector('#progressPlanTag').textContent })`);
  assert.equal(progressSeen.progressVisible, true);
  assert.match(progressSeen.title, /Crawling example\.com/);
  assert.match(progressSeen.planTag, /Agency licence/);
  await cdp.waitFor(`!document.querySelector('#reportView').hidden`, { timeout: 90000, label: 'report view after crawl' });
  await cdp.waitFor(`document.querySelector('#scoreCard .score-ring-text b') && document.querySelectorAll('#priorityList .priority-item').length > 0`, { label: 'report rendered' });

  const reportState = await cdp.eval(`({
    title: document.querySelector('#reportSiteTitle').textContent,
    score: document.querySelector('#scoreCard .score-ring-text b').textContent,
    grade: document.querySelector('#scoreCard .score-ring-text span').textContent,
    statCards: document.querySelectorAll('#statGrid .stat-card').length,
    severityChips: document.querySelectorAll('#severityRow .sev-chip').length,
    groups: document.querySelectorAll('#priorityList .priority-item').length,
    issuesCount: document.querySelector('#issuesCount').textContent,
    pagesCount: document.querySelector('#pagesCount').textContent,
    planMeta: document.querySelector('#reportPlanMeta').textContent,
    upgradeHidden: document.querySelector('#upgradeBanner').hidden,
    brandingHidden: document.querySelector('#brandingFields').hidden,
    kvRows: document.querySelectorAll('#overviewKv .kv-row').length,
    categoryBars: document.querySelectorAll('#categoryBars .cat-bar-track').length,
    lastReportSaved: Boolean(localStorage.getItem('crawlhalo.lastReport')),
  })`);
  assert.equal(reportState.title, 'example.com');
  assert.match(reportState.score, /^\d+$/);
  assert.match(reportState.grade, /Grade [A-F]/);
  assert.equal(reportState.statCards, 4);
  assert.ok(reportState.severityChips >= 4);
  assert.ok(reportState.groups > 0, 'example.com should produce issues');
  assert.equal(reportState.pagesCount, '1');
  assert.match(reportState.planMeta, /Agency licence/);
  assert.equal(reportState.upgradeHidden, true);
  assert.equal(reportState.brandingHidden, false);
  assert.equal(reportState.kvRows, 10);
  assert.equal(reportState.categoryBars, 4);
  assert.equal(reportState.lastReportSaved, true);
  await cdp.shot('app-report-overview.png');
  console.log('  \u2713 browser crawls example.com with the licence, builds the report, and saves it locally');

  // Agency branding fields
  await cdp.eval(`(() => {
    const a = document.querySelector('#agencyNameInput');
    a.value = 'Smoke Agency';
    a.dispatchEvent(new Event('input', { bubbles: true }));
    const c = document.querySelector('#clientNameInput');
    c.value = 'Example Client';
    c.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  const branding = await cdp.eval(`({ agency: localStorage.getItem('crawlhalo.agencyName'), client: localStorage.getItem('crawlhalo.clientName') })`);
  assert.equal(branding.agency, 'Smoke Agency');
  assert.equal(branding.client, 'Example Client');

  // Issues tab: groups, expand, filter, priority jump
  await cdp.eval(`document.querySelector('.tab-btn[data-tab="issues"]').click(); true`);
  await cdp.waitFor(`!document.querySelector('#tab-issues').hidden && document.querySelectorAll('#issueList .issue-group').length > 0`, { label: 'issues tab' });
  const issuesBefore = await cdp.eval(`({
    groups: document.querySelectorAll('#issueList .issue-group').length,
    chips: document.querySelectorAll('#severityChips .filter-chip').length,
    categories: document.querySelectorAll('#categoryFilter option').length,
    openBefore: document.querySelectorAll('#issueList .issue-group.open').length,
  })`);
  assert.ok(issuesBefore.groups > 0 && issuesBefore.chips >= 5 && issuesBefore.categories === 5);
  assert.equal(issuesBefore.openBefore, 0);
  await cdp.eval(`document.querySelector('#issueList .issue-group-head').click(); true`);
  await cdp.waitFor(`document.querySelector('#issueList .issue-group.open') && document.querySelector('#issueList .issue-group.open .affected-item')`, { label: 'issue group expands' });
  const expanded = await cdp.eval(`({ affected: document.querySelectorAll('#issueList .issue-group.open .affected-item').length, fix: document.querySelector('#issueList .issue-group.open .issue-fix p').textContent.length })`);
  assert.ok(expanded.affected > 0 && expanded.fix > 20);
  await cdp.shot('app-report-issues.png');
  await cdp.eval(`document.querySelector('#severityChips [data-severity="low"]').click(); true`);
  await cdp.waitFor(`document.querySelector('#severityChips .filter-chip.active')?.dataset.severity === 'low'`, { label: 'low severity filter' });
  const lowState = await cdp.eval(`({ groups: document.querySelectorAll('#issueList .issue-group').length, badges: [...document.querySelectorAll('#issueList .severity-badge')].map((b) => b.textContent.trim()) })`);
  assert.ok(lowState.groups > 0, 'example.com should have low-severity issues');
  assert.ok(lowState.badges.every((b) => b === 'Low'), 'filtered groups should only show Low items');
  await cdp.eval(`(() => { const s = document.querySelector('#issueSearch'); s.value = 'zzzz-no-match-zzzz'; s.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await cdp.waitFor(`document.querySelector('#issueList .empty-state')?.textContent.includes('No matching issues')`, { label: 'empty search state' });
  await cdp.eval(`(() => { const s = document.querySelector('#issueSearch'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#severityChips [data-severity="all"]').click(); return true; })()`);
  await cdp.waitFor(`document.querySelector('#severityChips .filter-chip.active')?.dataset.severity === 'all'`, { label: 'reset severity filter' });
  console.log('  \u2713 issues tab expands fix guidance + affected URLs, filters by severity, and handles empty searches');

  // Priority item jump sets the check scope and opens the group.
  await cdp.eval(`document.querySelector('.tab-btn[data-tab="overview"]').click(); true`);
  await cdp.waitFor(`!document.querySelector('#tab-overview').hidden && document.querySelectorAll('#priorityList .priority-item').length > 0`, { label: 'overview again' });
  await cdp.eval(`document.querySelector('#priorityList .priority-item').click(); true`);
  await cdp.waitFor(`!document.querySelector('#tab-issues').hidden && !document.querySelector('#issueScopeBar').hidden && document.querySelectorAll('#issueList .issue-group.open').length === 1`, { label: 'priority jump' });
  const scoped = await cdp.eval(`({ label: document.querySelector('#checkFilterLabel').textContent, groups: document.querySelectorAll('#issueList .issue-group').length, scopeHidden: document.querySelector('#issueScopeBar').hidden })`);
  assert.equal(scoped.groups, 1);
  assert.equal(scoped.scopeHidden, false);
  assert.ok(scoped.label.length > 3);
  await cdp.eval(`document.querySelector('#clearCheckFilter').click(); true`);
  await cdp.waitFor(`document.querySelector('#issueScopeBar').hidden && document.querySelectorAll('#issueList .issue-group').length > 1`, { label: 'clear check scope' });
  console.log('  \u2713 priority items jump to a scoped issue view and clear cleanly');

  // Pages tab: table, filters, sorting, pagination controls
  await cdp.eval(`document.querySelector('.tab-btn[data-tab="pages"]').click(); true`);
  await cdp.waitFor(`!document.querySelector('#tab-pages').hidden && document.querySelectorAll('#pagesBody tr').length > 0`, { label: 'pages tab' });
  const pagesState = await cdp.eval(`({
    rows: document.querySelectorAll('#pagesBody tr').length,
    shown: document.querySelector('#pagesShown').textContent,
    prevDisabled: document.querySelector('#pagesPrevBtn').disabled,
    nextDisabled: document.querySelector('#pagesNextBtn').disabled,
    link: document.querySelector('#pagesBody tr a')?.href,
    status: document.querySelector('#pagesBody .status-code')?.textContent,
  })`);
  assert.equal(pagesState.rows, 1);
  assert.match(pagesState.shown, /Showing 1–1 of 1 pages/);
  assert.equal(pagesState.prevDisabled, true);
  assert.equal(pagesState.nextDisabled, true);
  assert.match(pagesState.link, /^https?:\/\//);
  await cdp.eval(`document.querySelector('.data-table thead th[data-sort="url"]').click(); true`);
  await cdp.waitFor(`document.querySelector('.data-table thead th[data-sort="url"]').textContent.includes('↑')`, { label: 'sort indicator' });
  await cdp.eval(`(() => { const s = document.querySelector('#pageSearch'); s.value = 'no-such-page-xyz'; s.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await cdp.waitFor(`document.querySelector('#pagesBody').textContent.includes('No pages match')`, { label: 'pages empty filter' });
  await cdp.eval(`(() => { const s = document.querySelector('#pageSearch'); s.value = 'example'; s.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await cdp.waitFor(`document.querySelectorAll('#pagesBody tr').length === 1`, { label: 'pages search restore' });
  await cdp.shot('app-report-pages.png');
  console.log('  \u2713 pages tab renders the table, supports sorting, search, and pagination state');

  // New audit -> last audit panel -> reopen report
  await cdp.eval(`document.querySelector('#newAuditBtn').click(); true`);
  await cdp.waitFor(`!document.querySelector('#startView').hidden && !document.querySelector('#lastAuditPanel').hidden`, { label: 'last audit panel' });
  const lastAudit = await cdp.eval(`({ text: document.querySelector('#lastAuditText').textContent, panelHidden: document.querySelector('#lastAuditPanel').hidden })`);
  assert.equal(lastAudit.panelHidden, false);
  assert.match(lastAudit.text, /example\.com/);
  assert.match(lastAudit.text, /score \d+\/100/);
  await cdp.eval(`document.querySelector('#openLastAuditBtn').click(); true`);
  await cdp.waitFor(`!document.querySelector('#reportView').hidden && document.querySelector('#scoreCard .score-ring-text b')`, { label: 'reopened last audit' });
  console.log('  \u2713 last audit is saved locally and can be reopened from the start screen');

  // Licence dialog + remove + recover
  await cdp.eval(`document.querySelector('#licensePill').click(); true`);
  await cdp.waitFor(`document.querySelector('#licenseDialog').open === true`, { label: 'licence dialog open' });
  const dialog = await cdp.eval(`({
    title: document.querySelector('#licenseStatusTitle').textContent,
    detail: document.querySelector('#licenseStatusDetail').textContent,
    statusHidden: document.querySelector('#licenseStatusCard').hidden,
    removeHidden: document.querySelector('#removeLicenseBtn').hidden,
    inputStarts: document.querySelector('#licenseInput').value.startsWith('CHL1.'),
  })`);
  assert.equal(dialog.statusHidden, false);
  assert.match(dialog.title, /Agency licence — active/);
  assert.match(dialog.detail, /Up to 1,000 pages per audit/);
  assert.equal(dialog.removeHidden, false);
  assert.equal(dialog.inputStarts, true);
  const dialogShotTarget = await cdp.shot('app-license-dialog.png');
  await cdp.eval(`document.querySelector('#removeLicenseBtn').click(); true`);
  await cdp.waitFor(`!document.querySelector('#licensePill').classList.contains('active') && document.querySelector('#licensePillText').textContent.includes('Free scan')`, { label: 'licence removed' });
  const removed = await cdp.eval(`({ stored: localStorage.getItem('crawlhalo.license'), options: [...document.querySelectorAll('#maxPagesSelect option')].map((o) => o.value), disabled: document.querySelector('#maxPagesSelect').disabled, planTitle: document.querySelector('#planPanel h3')?.textContent })`);
  assert.equal(removed.stored, null);
  assert.deepEqual(removed.options, ['5']);
  assert.equal(removed.disabled, true);
  assert.equal(removed.planTitle, 'Free scan');

  // Recover from checkout?recover=1 (order ID and email are prefilled from local storage).
  await cdp.navigate(`${STATIC}/checkout.html?recover=1`);
  await cdp.waitFor(`document.querySelectorAll('#planOptions .plan-option').length === 2`, { label: 'checkout recover view' });
  const recoverPrefill = await cdp.eval(`({ orderId: document.querySelector('#recoverOrderId').value, email: document.querySelector('#recoverEmail').value })`);
  assert.equal(recoverPrefill.orderId, invoice.orderId);
  assert.equal(recoverPrefill.email, ORDER_EMAIL);
  await cdp.eval(`document.querySelector('#recoverBtn').click(); true`);
  await cdp.waitFor(`!document.querySelector('#recoverResult').hidden && document.querySelector('#recoveredLicense').value.startsWith('CHL1.')`, { timeout: 20000, label: 'licence recovery' });
  const recovered = await cdp.eval(`({ license: document.querySelector('#recoveredLicense').value, stored: localStorage.getItem('crawlhalo.license'), message: document.querySelector('#recoverMessage').hidden })`);
  assert.equal(recovered.license, success.license);
  assert.equal(recovered.stored, success.license);
  assert.equal(recovered.message, true);
  await cdp.shot('checkout-recovered.png');
  await cdp.navigate(`${STATIC}/app.html`);
  await cdp.waitFor(`document.querySelector('#licensePill').classList.contains('active') && document.querySelector('#licensePillText').textContent.includes('Agency')`, { timeout: 20000, label: 'app after recovery' });
  console.log('  \u2713 licence dialog shows status, remove resets the app, and recovery restores the key');

  // Guest free scan in a fresh profile state (remove licence) -> browser-side 5-page cap.
  await cdp.eval(`localStorage.removeItem('crawlhalo.license'); location.reload(); true`);
  await cdp.waitFor(`document.querySelector('#licensePillText').textContent.includes('Free scan') && document.querySelector('#planPanel h3')?.textContent === 'Free scan' && document.querySelectorAll('#maxPagesSelect option').length === 1`, { timeout: 15000, label: 'guest mode reload' });
  const guestStart = await cdp.eval(`({ options: [...document.querySelectorAll('#maxPagesSelect option')].map((o) => o.value), disabled: document.querySelector('#maxPagesSelect').disabled, planTitle: document.querySelector('#planPanel h3')?.textContent })`);
  assert.deepEqual(guestStart.options, ['5']);
  assert.equal(guestStart.disabled, true);
  assert.equal(guestStart.planTitle, 'Free scan');
  console.log('  \u2713 removing the licence returns the app to guest mode with the 5-page cap');

  if (cdp.errors.length) {
    console.log('Browser errors captured:\n' + cdp.errors.map((e) => '  - ' + e).join('\n'));
  } else {
    console.log('  \u2713 no browser console errors or exceptions during the smoke run');
  }
  assert.equal(cdp.errors.length, 0, 'browser console should stay clean');
  console.log('\nUI smoke checks passed.');
}

try {
  await main();
} catch (error) {
  console.error('\nUI smoke FAILED:', error?.stack || error);
  if (cdp) {
    try {
      const file = await cdp.shot('ui-smoke-failure.png');
      console.error('Failure screenshot:', file);
      console.error('Browser errors:', cdp.errors);
    } catch {}
  }
  process.exitCode = 1;
} finally {
  try {
    cdp?.ws?.close();
  } catch {}
  try {
    if (chrome && chrome.exitCode === null) {
      if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
      else chrome.kill('SIGTERM');
    }
  } catch {}
  await sleep(300);
  try {
    await rm(PROFILE, { recursive: true, force: true });
  } catch {}
}
