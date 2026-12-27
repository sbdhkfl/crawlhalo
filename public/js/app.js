import { api, ApiError } from './api.js';
import { FREE_MAX_PAGES, getPlan, STORAGE_KEYS, storageGet, storageSet, storageRemove } from './config.js';
import { runAudit, SEVERITY_ORDER } from './audit-engine.js';
import { buildIssuesCsv, buildPrintReportHtml } from './exporters.js';
import {
  qsa,
  escapeHtml,
  escapeAttr,
  formatNumber,
  formatMs,
  formatDateTime,
  hostOf,
  shortUrl,
  truncate,
  severityLabel,
  toast,
  withButtonBusy,
  downloadFile,
  slugifyHost,
} from './ui.js';

const LAST_REPORT_KEY = 'crawlhalo.lastReport';
const LICENSE_INFO_KEY = 'crawlhalo.licenseInfo';
const START_BUTTON_HTML = 'Run audit <span class="arrow">→</span>';
const CHECK_ICON =
  '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SEVERITY_COLORS = { critical: '#ff5d73', high: '#ff9a52', medium: '#f2ce62', low: '#6cb8ff', info: '#96a3b7' };
const SKIP_EXTENSION =
  /\.(?:jpe?g|png|gif|webp|svg|ico|bmp|avif|tiff?|pdf|zip|rar|7z|gz|tgz|tar|css|js|mjs|map|json|xml|rss|atom|mp4|webm|mov|avi|mkv|mp3|wav|ogg|flac|m4a|woff2?|ttf|otf|eot|docx?|xlsx?|pptx?|csv|ics)$/i;

const $id = (id) => document.getElementById(id);

const els = {
  startView: $id('startView'),
  progressView: $id('progressView'),
  reportView: $id('reportView'),
  urlInput: $id('urlInput'),
  startAuditBtn: $id('startAuditBtn'),
  startError: $id('startError'),
  maxPagesSelect: $id('maxPagesSelect'),
  planUsageNote: $id('planUsageNote'),
  crawlFootnote: $id('crawlFootnote'),
  planPanel: $id('planPanel'),
  lastAuditPanel: $id('lastAuditPanel'),
  lastAuditText: $id('lastAuditText'),
  openLastAuditBtn: $id('openLastAuditBtn'),
  progressTitle: $id('progressTitle'),
  progressSubtitle: $id('progressSubtitle'),
  progressPlanTag: $id('progressPlanTag'),
  progressBar: $id('progressBar'),
  progressFill: $id('progressFill'),
  statCrawled: $id('statCrawled'),
  statQueued: $id('statQueued'),
  statFailed: $id('statFailed'),
  progressLog: $id('progressLog'),
  cancelAuditBtn: $id('cancelAuditBtn'),
  progressNote: $id('progressNote'),
  upgradeBanner: $id('upgradeBanner'),
  upgradeBannerText: $id('upgradeBannerText'),
  upgradeBannerActions: $id('upgradeBannerActions'),
  reportEyebrow: $id('reportEyebrow'),
  reportSiteTitle: $id('reportSiteTitle'),
  reportDate: $id('reportDate'),
  reportPagesMeta: $id('reportPagesMeta'),
  reportChecksMeta: $id('reportChecksMeta'),
  reportPlanMeta: $id('reportPlanMeta'),
  newAuditBtn: $id('newAuditBtn'),
  exportCsvBtn: $id('exportCsvBtn'),
  exportJsonBtn: $id('exportJsonBtn'),
  printBtn: $id('printBtn'),
  scoreCard: $id('scoreCard'),
  statGrid: $id('statGrid'),
  severityRow: $id('severityRow'),
  brandingFields: $id('brandingFields'),
  agencyNameInput: $id('agencyNameInput'),
  clientNameInput: $id('clientNameInput'),
  issuesCount: $id('issuesCount'),
  pagesCount: $id('pagesCount'),
  tabOverview: $id('tab-overview'),
  tabIssues: $id('tab-issues'),
  tabPages: $id('tab-pages'),
  priorityList: $id('priorityList'),
  categoryBars: $id('categoryBars'),
  overviewKv: $id('overviewKv'),
  severityChips: $id('severityChips'),
  issueSearch: $id('issueSearch'),
  categoryFilter: $id('categoryFilter'),
  issueScopeBar: $id('issueScopeBar'),
  clearCheckFilter: $id('clearCheckFilter'),
  checkFilterLabel: $id('checkFilterLabel'),
  issueList: $id('issueList'),
  pageSearch: $id('pageSearch'),
  pageStatusFilter: $id('pageStatusFilter'),
  pagesBody: $id('pagesBody'),
  pagesShown: $id('pagesShown'),
  pagesPrevBtn: $id('pagesPrevBtn'),
  pagesNextBtn: $id('pagesNextBtn'),
  licensePill: $id('licensePill'),
  licensePillText: $id('licensePillText'),
  buyBtn: $id('buyBtn'),
  year: $id('year'),
  licenseDialog: $id('licenseDialog'),
  closeLicenseBtn: $id('closeLicenseBtn'),
  licenseStatusCard: $id('licenseStatusCard'),
  licenseStatusTitle: $id('licenseStatusTitle'),
  licenseStatusDetail: $id('licenseStatusDetail'),
  licenseInput: $id('licenseInput'),
  licenseError: $id('licenseError'),
  activateLicenseBtn: $id('activateLicenseBtn'),
  removeLicenseBtn: $id('removeLicenseBtn'),
};

const state = {
  config: null,
  licenseToken: null,
  license: null,
  branding: {
    agencyName: storageGet(STORAGE_KEYS.agencyName) || '',
    clientName: storageGet(STORAGE_KEYS.clientName) || '',
  },
  view: 'start',
  run: null,
  report: null,
  reportMeta: null,
  activeTab: 'overview',
  issueFilter: { severity: 'all', category: 'all', search: '', checkId: null, open: new Set() },
  pageFilter: { search: '', status: 'all', page: 1, pageSize: 25, sortKey: 'issueCount', sortDir: 'desc' },
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function isLicensed() {
  return Boolean(state.licenseToken && state.license && getPlan(state.license.plan));
}

function canWhiteLabel() {
  return isLicensed() && state.license.plan === 'agency';
}

function currentPlanCap() {
  if (!isLicensed()) return FREE_MAX_PAGES;
  const plan = getPlan(state.license.plan);
  return Math.max(1, Math.min(Number(state.license.maxPages) || plan.pages, plan.pages));
}

function clearLicenseStorage() {
  state.licenseToken = null;
  state.license = null;
  storageRemove(STORAGE_KEYS.license);
  storageRemove(LICENSE_INFO_KEY);
}

function setLicense(token, info) {
  state.licenseToken = token;
  state.license = info;
  storageSet(STORAGE_KEYS.license, token);
  storageSet(LICENSE_INFO_KEY, JSON.stringify(info));
}

function b64urlToBytes(value) {
  let text = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
  while (text.length % 4) text += '=';
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function verifyLicenseLocally(token) {
  const publicKeyB64 = state.config?.licensePublicKeyB64;
  if (!publicKeyB64) return { checked: false, valid: true };
  try {
    const parts = String(token || '').trim().split('.');
    if (parts.length !== 3 || parts[0] !== 'CHL1') return { checked: true, valid: false };
    const jwk = JSON.parse(new TextDecoder().decode(b64urlToBytes(publicKeyB64)));
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const signature = b64urlToBytes(parts[2]);
    if (signature.length !== 64) return { checked: true, valid: false };
    const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, signature, data);
    return { checked: true, valid: ok };
  } catch {
    return { checked: true, valid: false };
  }
}

function generateId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID().replace(/-/g, '');
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '#';
  } catch {
    return '#';
  }
}

function normalizeStartUrl(raw) {
  let text = String(raw || '').trim();
  if (!text) throw new Error('Enter a website URL to audit.');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = `https://${text}`;
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new Error('That does not look like a valid URL. Try example.com or https://example.com.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Only http:// and https:// pages can be audited.');
  }
  const host = url.hostname;
  if (!host || (!host.includes('.') && host !== 'localhost' && !/^\[?[0-9a-f:]+\]?$/i.test(host))) {
    throw new Error('Enter a full domain like example.com or https://example.com.');
  }
  url.hash = '';
  return url.href;
}

function queueKey(href) {
  try {
    const url = new URL(href);
    url.hash = '';
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, '') || '/';
    return url.href;
  } catch {
    return null;
  }
}

function isQueueable(href, startHost) {
  try {
    const url = new URL(href);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    if (hostOf(url.href) !== startHost) return false;
    if (SKIP_EXTENSION.test(url.pathname)) return false;
    return true;
  } catch {
    return false;
  }
}

function syntheticFailedPage(url, message, code) {
  return {
    requestedUrl: url,
    finalUrl: url,
    status: 0,
    responseTimeMs: 0,
    contentType: '',
    isHtml: false,
    tooLarge: false,
    redirects: [],
    error: message || 'Page could not be fetched.',
    errorCode: code || 'fetch_failed',
  };
}

function dateStamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
}

function reportWithBranding(report = state.report) {
  if (!report) return null;
  const wl = canWhiteLabel();
  return {
    ...report,
    agencyName: wl ? String(state.branding.agencyName || '').trim().slice(0, 80) : '',
    clientName: wl ? String(state.branding.clientName || '').trim().slice(0, 80) : '',
  };
}

// ---------------------------------------------------------------------------
// Config + licence
// ---------------------------------------------------------------------------

async function loadConfig() {
  try {
    state.config = await api.getConfig();
  } catch {
    state.config = null;
  }
}

async function restoreLicense() {
  const token = (storageGet(STORAGE_KEYS.license) || '').trim();
  if (!token) return;
  const local = await verifyLicenseLocally(token);
  if (local.checked && !local.valid) {
    clearLicenseStorage();
    toast('The saved licence key failed its signature check. Paste a valid key in the licence dialog.', { error: true, duration: 6000 });
    return;
  }
  try {
    const data = await api.verifyLicense(token);
    setLicense(token, data.license);
  } catch (error) {
    if (error instanceof ApiError && [400, 401, 403, 404].includes(error.status)) {
      clearLicenseStorage();
      toast('Your saved licence is no longer active. Enter a current key or contact support.', { error: true, duration: 6000 });
      return;
    }
    let cached = null;
    try {
      cached = JSON.parse(storageGet(LICENSE_INFO_KEY) || 'null');
    } catch {
      cached = null;
    }
    if (cached && cached.plan && getPlan(cached.plan) && local.valid) {
      state.licenseToken = token;
      state.license = cached;
    }
  }
}

function refreshHeader() {
  const licensed = isLicensed();
  els.licensePill.classList.toggle('active', licensed);
  if (licensed) {
    const plan = getPlan(state.license.plan);
    els.licensePillText.textContent = `${plan.name} · ${formatNumber(state.license.maxPages || plan.pages)} pages`;
    els.buyBtn.hidden = plan.id === 'agency';
    els.buyBtn.textContent = 'Upgrade to Agency';
    els.buyBtn.href = 'checkout.html?plan=agency';
  } else {
    els.licensePillText.textContent = `Free scan · ${FREE_MAX_PAGES} pages`;
    els.buyBtn.hidden = false;
    els.buyBtn.textContent = 'Buy licence';
    els.buyBtn.href = 'checkout.html';
  }
}

function renderPlanPanel() {
  if (!isLicensed()) {
    const features = [
      'Crawl up to 5 pages once, no account',
      'All 42 technical checks on every page',
      'Interactive report in your browser',
      'CSV and JSON exports included',
    ];
    els.planPanel.innerHTML = `
      <div class="plan-panel-top">
        <div><h3>Free scan</h3><span>${FREE_MAX_PAGES} pages · no account needed</span></div>
        <span class="tag tag-lime">Free</span>
      </div>
      <ul class="plan-panel-list">${features.map((f) => `<li>${CHECK_ICON}${escapeHtml(f)}</li>`).join('')}</ul>
      <a class="btn btn-primary btn-block" href="checkout.html?plan=solo">Unlock full crawls — from $29</a>
      <div style="height:8px"></div>
      <button class="btn btn-secondary btn-block" type="button" data-open-license>I have a licence key</button>`;
    return;
  }
  const plan = getPlan(state.license.plan);
  const maxPages = state.license.maxPages || plan.pages;
  const upgrade =
    plan.id === 'solo'
      ? '<a class="btn btn-secondary btn-block" href="checkout.html?plan=agency" style="margin-top:8px">Need 1,000 pages? Agency — $79</a>'
      : '';
  els.planPanel.innerHTML = `
    <div class="plan-panel-top">
      <div><h3>${escapeHtml(plan.name)} licence</h3><span>Active · up to ${formatNumber(maxPages)} pages per audit</span></div>
      <span class="tag tag-lime">Active</span>
    </div>
    <ul class="plan-panel-list">${plan.features.map((f) => `<li>${CHECK_ICON}${escapeHtml(f)}</li>`).join('')}</ul>
    <button class="btn btn-secondary btn-block" type="button" data-open-license>Manage licence</button>${upgrade}`;
}

function updatePageSelect() {
  const licensed = isLicensed();
  const cap = currentPlanCap();
  let values;
  if (licensed) {
    values = [10, 25, 50, 100, 250, 500, 1000].filter((value) => value < cap);
    values.push(cap);
  } else {
    values = [FREE_MAX_PAGES];
  }
  const previous = Number(els.maxPagesSelect.value);
  els.maxPagesSelect.innerHTML = values
    .map(
      (value) =>
        `<option value="${value}">${formatNumber(value)} page${value === 1 ? '' : 's'}${licensed && value === cap ? ' (licence max)' : ''}</option>`,
    )
    .join('');
  els.maxPagesSelect.value = values.includes(previous) ? String(previous) : String(values[values.length - 1]);
  els.maxPagesSelect.disabled = !licensed;
  if (licensed) {
    const plan = getPlan(state.license.plan);
    els.planUsageNote.textContent = `${plan.name} licence · up to ${formatNumber(cap)} pages per audit`;
    els.crawlFootnote.textContent = 'Crawl runs in this tab (about 1–3 seconds per page). Keep the tab open until the report appears.';
  } else {
    els.planUsageNote.textContent = `Free scan · ${FREE_MAX_PAGES} pages per audit`;
    els.crawlFootnote.textContent = `Free scans crawl ${FREE_MAX_PAGES} pages. Upgrade once for 250 or 1,000 pages per audit.`;
  }
}

function refreshBrandingFields() {
  const show = canWhiteLabel() && state.view === 'report' && Boolean(state.report);
  els.brandingFields.hidden = !show;
  if (!show) return;
  if (document.activeElement !== els.agencyNameInput) els.agencyNameInput.value = state.branding.agencyName || '';
  if (document.activeElement !== els.clientNameInput) els.clientNameInput.value = state.branding.clientName || '';
}

function refreshLicenseUi() {
  refreshHeader();
  renderPlanPanel();
  updatePageSelect();
  refreshBrandingFields();
}

function showLicenseError(message) {
  if (!message) {
    els.licenseError.hidden = true;
    els.licenseError.textContent = '';
    return;
  }
  els.licenseError.textContent = message;
  els.licenseError.hidden = false;
}

function openLicenseDialog() {
  showLicenseError('');
  const licensed = isLicensed();
  els.licenseStatusCard.hidden = !licensed;
  els.removeLicenseBtn.hidden = !licensed;
  els.licenseInput.value = state.licenseToken || '';
  if (licensed) {
    const plan = getPlan(state.license.plan);
    els.licenseStatusTitle.textContent = `${plan?.name || state.license.planName || 'Lifetime'} licence — active`;
    const details = [
      `Up to ${formatNumber(state.license.maxPages || plan?.pages || 0)} pages per audit`,
      state.license.issuedAt ? `issued ${formatDateTime(state.license.issuedAt)}` : '',
      state.license.email ? state.license.email : '',
    ].filter(Boolean);
    els.licenseStatusDetail.textContent = details.join(' · ');
  }
  if (!els.licenseDialog.open) els.licenseDialog.showModal();
  setTimeout(() => {
    try {
      els.licenseInput.focus({ preventScroll: true });
    } catch {
      // ignore focus errors
    }
  }, 40);
}

async function activateFromDialog() {
  showLicenseError('');
  const token = els.licenseInput.value.replace(/\s+/g, '');
  if (!token) {
    showLicenseError('Paste your licence key first.');
    els.licenseInput.focus();
    return;
  }
  await withButtonBusy(els.activateLicenseBtn, 'Verifying…', async () => {
    const local = await verifyLicenseLocally(token);
    if (local.checked && !local.valid) {
      showLicenseError('That key is not a valid CrawlHalo licence (signature check failed). Check that you copied the whole key.');
      return;
    }
    try {
      const data = await api.verifyLicense(token);
      setLicense(token, data.license);
      els.licenseDialog.close();
      refreshLicenseUi();
      const plan = getPlan(data.license.plan);
      toast(`${plan?.name || data.license.planName} licence activated — up to ${formatNumber(data.license.maxPages)} pages per audit.`);
    } catch (error) {
      showLicenseError(error.message || 'That licence key could not be verified. Check your connection and try again.');
    }
  });
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

function showStartError(message) {
  if (!message) {
    els.startError.hidden = true;
    els.startError.textContent = '';
    return;
  }
  els.startError.textContent = message;
  els.startError.hidden = false;
}

function setStartButtonBusy(busy) {
  els.startAuditBtn.disabled = busy;
  els.startAuditBtn.innerHTML = busy ? '<span class="spinner"></span>Starting…' : START_BUTTON_HTML;
}

function renderLastAuditPanel() {
  const bundle = loadLastReport();
  if (!bundle) {
    els.lastAuditPanel.hidden = true;
    return;
  }
  const s = bundle.report.summary;
  els.lastAuditText.textContent = `${hostOf(bundle.report.startUrl)} · score ${s.score}/100 (grade ${s.grade}) · ${formatDateTime(bundle.report.generatedAt)} · ${formatNumber(s.totalIssues)} issue${s.totalIssues === 1 ? '' : 's'}`;
  els.lastAuditPanel.hidden = false;
}

function showStartView() {
  state.view = 'start';
  els.startView.hidden = false;
  els.progressView.hidden = true;
  els.reportView.hidden = true;
  els.cancelAuditBtn.disabled = false;
  els.cancelAuditBtn.textContent = 'Cancel crawl';
  refreshLicenseUi();
  renderLastAuditPanel();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showProgressView(run) {
  state.view = 'progress';
  els.startView.hidden = true;
  els.progressView.hidden = false;
  els.reportView.hidden = true;
  els.progressLog.innerHTML = '';
  els.cancelAuditBtn.disabled = false;
  els.cancelAuditBtn.textContent = 'Cancel crawl';
  els.progressPlanTag.textContent = run.licensed ? `${run.planLabel} licence` : 'Free scan';
  els.progressTitle.textContent = `Crawling ${hostOf(run.startUrl)}…`;
  els.progressSubtitle.textContent = 'Fetching pages and running checks. Keep this tab open.';
  els.progressFill.style.width = '0%';
  els.statCrawled.textContent = '0';
  els.statQueued.textContent = '0';
  els.statFailed.textContent = '0';
  updateProgress();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showReportView() {
  state.view = 'report';
  els.startView.hidden = true;
  els.progressView.hidden = true;
  els.reportView.hidden = false;
  renderReport();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setActiveTab(tab) {
  if (!state.report) return;
  state.activeTab = tab;
  qsa('.tab-btn').forEach((btn) => {
    const on = btn.dataset.tab === tab;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', String(on));
  });
  els.tabOverview.hidden = tab !== 'overview';
  els.tabIssues.hidden = tab !== 'issues';
  els.tabPages.hidden = tab !== 'pages';
  if (tab === 'issues') {
    syncIssueControls();
    renderIssueList();
  } else if (tab === 'pages') {
    renderPages();
  } else {
    renderOverview();
  }
}

// ---------------------------------------------------------------------------
// Crawl orchestration
// ---------------------------------------------------------------------------

function appendLog(page) {
  const line = document.createElement('div');
  line.className = 'log-line';
  const tag = document.createElement('span');
  const status = page.error ? 0 : Number(page.status || 0);
  const ok = status >= 200 && status < 400;
  tag.className = ok ? 'ok' : '';
  if (!ok) tag.style.color = '#ff8f9c';
  tag.textContent = String(status || 'ERR').padEnd(3, ' ');
  const url = document.createElement('span');
  url.className = 'url';
  url.textContent = shortUrl(page.finalUrl || page.requestedUrl, 78);
  line.append(tag, url);
  els.progressLog.prepend(line);
  while (els.progressLog.children.length > 5) els.progressLog.lastElementChild.remove();
}

function updateProgress() {
  const run = state.run;
  if (!run) return;
  const done = run.pages.length;
  const queued = Math.max(0, run.queue.length - run.queueIndex);
  const failed = run.pages.filter((page) => page.error || !page.status || page.status >= 400).length;
  const percent = Math.min(100, Math.round((done / Math.max(1, run.maxPages)) * 100));
  els.statCrawled.textContent = formatNumber(done);
  els.statQueued.textContent = formatNumber(queued);
  els.statFailed.textContent = formatNumber(failed);
  els.progressFill.style.width = `${percent}%`;
  els.progressBar.setAttribute('aria-valuenow', String(percent));
  els.progressNote.textContent = run.licensed
    ? `${formatNumber(done)} of ${formatNumber(run.maxPages)} selected pages`
    : `${formatNumber(done)} of ${FREE_MAX_PAGES} free pages`;
  if (els.progressTitle.textContent !== `Crawling ${hostOf(run.startUrl)}…`) {
    els.progressTitle.textContent = `Crawling ${hostOf(run.startUrl)}…`;
  }
  if (run.cancelled) {
    els.progressSubtitle.textContent = 'Stopping the current request, then building your report…';
  } else if (done === 0) {
    els.progressSubtitle.textContent = 'Fetching the first page and checking robots.txt / sitemap…';
  } else {
    els.progressSubtitle.textContent = `${formatNumber(done)} page${done === 1 ? '' : 's'} done · ${formatNumber(queued)} URL${queued === 1 ? '' : 's'} in queue`;
  }
}

function saveLastReport() {
  if (!state.report || !state.reportMeta) return;
  try {
    const compactPages = state.report.pages.map((page) => ({
      requestedUrl: page.requestedUrl,
      finalUrl: page.finalUrl,
      status: page.status,
      responseTimeMs: page.responseTimeMs,
      contentType: page.contentType,
      isHtml: page.isHtml,
      tooLarge: page.tooLarge,
      error: page.error,
      errorCode: page.errorCode,
      redirectCount: Array.isArray(page.redirects) ? page.redirects.length : 0,
      title: page.title,
      wordCount: page.wordCount || 0,
      isAlias: page.isAlias,
      score: page.score,
      issueCount: page.issueCount,
      pageKey: page.pageKey,
    }));
    const bundle = { v: 1, savedAt: Date.now(), meta: state.reportMeta, report: { ...state.report, pages: compactPages } };
    const json = JSON.stringify(bundle);
    if (json.length > 3_500_000) {
      storageRemove(LAST_REPORT_KEY);
      return;
    }
    storageSet(LAST_REPORT_KEY, json);
  } catch {
    // Storage can be full or unavailable; the report still works in this session.
  }
}

function loadLastReport() {
  try {
    const raw = storageGet(LAST_REPORT_KEY);
    if (!raw) return null;
    const bundle = JSON.parse(raw);
    if (
      bundle &&
      bundle.v === 1 &&
      bundle.meta &&
      bundle.report &&
      Array.isArray(bundle.report.pages) &&
      Array.isArray(bundle.report.issueGroups) &&
      bundle.report.summary
    ) {
      return bundle;
    }
  } catch {
    // corrupt or old cached report
  }
  return null;
}

function openLastAudit() {
  const bundle = loadLastReport();
  if (!bundle) {
    renderLastAuditPanel();
    toast('No saved report was found in this browser.', { error: true });
    return;
  }
  state.report = bundle.report;
  state.reportMeta = bundle.meta;
  showReportView();
}

function runReportBanner() {
  const meta = state.reportMeta || {};
  let text = '';
  let showActions = false;
  if (meta.cancelled) {
    text = `Crawl stopped early${meta.cancelReason ? ` — ${meta.cancelReason}` : ''}. This report covers ${formatNumber(meta.pagesCrawled)} page${meta.pagesCrawled === 1 ? '' : 's'} of the ${formatNumber(meta.maxPages)} selected.`;
    showActions = !meta.licensed;
  } else if (meta.guestLimitHit) {
    text = `Free scan limit reached — this report covers ${formatNumber(meta.pagesCrawled)} pages. Upgrade once to crawl 250 or 1,000 pages per audit and export white-label PDF reports.`;
    showActions = true;
  } else if (meta.hitPlanLimit) {
    text = `This audit reached the ${formatNumber(meta.maxPages)}-page limit you selected and more URLs were still in the queue. Run another audit to cover the rest of the site.`;
    showActions = false;
  }
  els.upgradeBanner.hidden = !text;
  els.upgradeBannerText.textContent = text;
  els.upgradeBannerActions.hidden = !showActions;
}

function finalizeCrawl(run) {
  state.run = null;
  if (!run.pages.length) {
    showStartView();
    if (run.cancelled) toast('Crawl cancelled before any page was fetched.');
    else showStartError(run.limitMessage || 'No pages could be crawled. Check the URL and try again.');
    return;
  }

  const report = runAudit(run.pages, { startUrl: run.startUrl });
  const queueRemaining = run.queueIndex < run.queue.length && run.pages.length >= run.maxPages;
  const guestLimitHit = !run.licensed && (run.hitFreeLimit || (run.pages.length >= FREE_MAX_PAGES && queueRemaining));
  const hitPlanLimit = run.licensed && (run.hitLimit || queueRemaining);
  const meta = {
    id: generateId(),
    createdAt: Date.now(),
    startUrl: run.startUrl,
    licensed: run.licensed,
    plan: run.planId,
    planLabel: run.planLabel,
    maxPages: run.maxPages,
    pagesCrawled: report.pages.length,
    queueRemaining: Math.max(0, run.queue.length - run.queueIndex),
    guestLimitHit,
    hitPlanLimit,
    cancelled: Boolean(run.cancelled),
    cancelReason: run.cancelled ? run.cancelReason || '' : '',
    limitMessage: run.limitMessage || '',
    elapsedMs: Date.now() - run.startedAt,
    queueOverflow: run.queueOverflow,
  };
  state.report = report;
  state.reportMeta = meta;
  showReportView();
  saveLastReport();
}

function handleFatalRun(run) {
  const error = run.fatal || {};
  if (error.code === 'invalid_license' || error.code === 'missing_license') {
    state.run = null;
    showStartView();
    openLicenseDialog();
    showLicenseError(error.message || 'That licence key is no longer valid. Re-enter it or contact support.');
    return;
  }
  if (run.pages.length > 0) {
    run.cancelled = true;
    run.cancelReason = error.message || 'The crawl stopped early.';
    finalizeCrawl(run);
    return;
  }
  state.run = null;
  showStartView();
  showStartError(error.message || 'The crawl could not continue. Please try again.');
}

async function runQueue(run) {
  while (
    state.run === run &&
    !run.cancelled &&
    !run.fatal &&
    run.pages.length < run.maxPages &&
    run.queueIndex < run.queue.length
  ) {
    let target = null;
    while (run.queueIndex < run.queue.length) {
      const candidate = run.queue[run.queueIndex];
      run.queueIndex += 1;
      const key = queueKey(candidate);
      if (!key || run.attempted.has(key)) continue;
      run.attempted.add(key);
      target = candidate;
      break;
    }
    if (!target) break;
    updateProgress();

    const controller = new AbortController();
    run.controller = controller;
    let page = null;
    try {
      const payload = { url: target };
      if (run.licensed) payload.auditId = run.auditId;
      else payload.scanId = run.scanId;
      if (run.pages.length === 0) payload.includeSiteMeta = true;
      const data = await api.auditPage(payload, run.licensed ? run.licenseToken : undefined, controller.signal);
      page = data.page;
    } catch (error) {
      if (state.run !== run) return;
      if (run.cancelled) break;
      if (error instanceof ApiError && error.status === 402 && (error.code === 'free_limit_reached' || error.code === 'page_limit_reached')) {
        run.hitLimit = true;
        run.hitFreeLimit = error.code === 'free_limit_reached';
        run.limitMessage = error.message || '';
        break;
      }
      if (error instanceof ApiError && ['invalid_license', 'missing_license', 'license_required'].includes(error.code)) {
        run.fatal = error;
        break;
      }
      if (error instanceof ApiError && (error.code === 'network_error' || error.code === 'internal_error')) {
        run.fatal = error;
        break;
      }
      page = syntheticFailedPage(target, error.message || 'Page could not be fetched.', error.code || 'fetch_failed');
    } finally {
      run.controller = null;
    }
    if (!page) continue;

    run.pages.push(page);
    appendLog(page);
    if (page.finalUrl) {
      const finalKey = queueKey(page.finalUrl);
      if (finalKey) run.seen.add(finalKey);
    }
    if (page.isHtml && !page.error && page.status >= 200 && page.status < 300) {
      for (const link of page.links || []) {
        if (!link || !link.href) continue;
        if (!isQueueable(link.href, run.startHost)) continue;
        const key = queueKey(link.href);
        if (!key || run.seen.has(key) || run.attempted.has(key)) continue;
        if (run.queue.length >= run.queueCap) {
          run.queueOverflow = true;
          break;
        }
        run.seen.add(key);
        run.queue.push(key);
      }
    }
    updateProgress();
  }
}

async function startCrawl() {
  if (state.run) return;
  showStartError('');
  let startUrl;
  try {
    startUrl = normalizeStartUrl(els.urlInput.value);
  } catch (error) {
    showStartError(error.message);
    els.urlInput.focus();
    return;
  }

  const licensed = isLicensed();
  const plan = licensed ? getPlan(state.license.plan) : null;
  const planCap = currentPlanCap();
  const chosen = Number(els.maxPagesSelect.value) || planCap;
  const maxPages = licensed ? Math.max(1, Math.min(planCap, Math.floor(chosen))) : FREE_MAX_PAGES;
  const firstKey = queueKey(startUrl);
  const run = {
    licensed,
    licenseToken: licensed ? state.licenseToken : null,
    planId: licensed ? state.license.plan : 'free',
    planLabel: licensed ? plan.name : 'Free scan',
    startUrl,
    startHost: hostOf(startUrl),
    maxPages,
    planCap,
    pages: [],
    queue: [firstKey],
    queueIndex: 0,
    seen: new Set([firstKey]),
    attempted: new Set(),
    scanId: null,
    auditId: generateId(),
    cancelled: false,
    cancelReason: '',
    hitLimit: false,
    hitFreeLimit: false,
    limitMessage: '',
    queueCap: Math.max(300, maxPages * 8),
    queueOverflow: false,
    fatal: null,
    controller: null,
    startedAt: Date.now(),
  };
  state.run = run;
  setStartButtonBusy(true);

  try {
    showProgressView(run);
    if (!run.licensed) {
      try {
        const data = await api.startScan();
        if (state.run !== run) return;
        run.scanId = data.scanId;
        if (Number(data.maxPages) > 0) run.maxPages = Math.min(run.maxPages, Number(data.maxPages));
      } catch (error) {
        if (state.run !== run) return;
        state.run = null;
        showStartView();
        showStartError(error.message || 'Could not start a free scan right now. Please try again.');
        return;
      }
    }
    await runQueue(run);
  } finally {
    setStartButtonBusy(false);
  }

  if (state.run !== run) return;
  if (run.fatal) {
    handleFatalRun(run);
    return;
  }
  finalizeCrawl(run);
}

function cancelCrawl() {
  const run = state.run;
  if (!run || run.cancelled) return;
  run.cancelled = true;
  run.cancelReason = 'Cancelled by you';
  els.cancelAuditBtn.disabled = true;
  els.cancelAuditBtn.textContent = 'Cancelling…';
  try {
    run.controller?.abort();
  } catch {
    // ignore abort errors
  }
  updateProgress();
}

// ---------------------------------------------------------------------------
// Report rendering
// ---------------------------------------------------------------------------

function scoreColor(score) {
  if (score >= 80) return '#c8f560';
  if (score >= 60) return '#f2ce62';
  return '#ff5d73';
}

function renderReportBannerAndHero() {
  const report = state.report;
  const s = report.summary;
  const meta = state.reportMeta || {};
  runReportBanner();

  els.reportSiteTitle.textContent = hostOf(report.startUrl) || report.startUrl;
  els.reportDate.textContent = formatDateTime(report.generatedAt);
  els.reportPagesMeta.textContent = `${formatNumber(s.pagesCrawled)} page${s.pagesCrawled === 1 ? '' : 's'} crawled`;
  els.reportChecksMeta.textContent = `${s.checksRun} checks`;
  els.reportPlanMeta.textContent = meta.licensed ? `${meta.planLabel} licence` : 'Free scan';
  els.reportEyebrow.textContent = meta.licensed ? `${meta.planLabel} audit report` : 'Free scan audit report';

  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(100, Number(s.score) || 0));
  const dashOffset = circumference * (1 - progress / 100);
  els.scoreCard.innerHTML = `
    <div class="score-ring">
      <svg viewBox="0 0 148 148" aria-hidden="true">
        <circle cx="74" cy="74" r="${radius}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="10"/>
        <circle cx="74" cy="74" r="${radius}" fill="none" stroke="${scoreColor(progress)}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}"/>
      </svg>
      <div class="score-ring-text"><b>${escapeHtml(s.score)}</b><span>Grade ${escapeHtml(s.grade)}</span></div>
    </div>
    <h3>${escapeHtml(s.gradeLabel)}</h3>
    <p>Site health score · <b>${formatNumber(s.totalIssues)} issue${s.totalIssues === 1 ? '' : 's'}</b> across ${formatNumber(s.pagesCrawled)} page${s.pagesCrawled === 1 ? '' : 's'}</p>`;

  const critical = s.issuesBySeverity?.critical || 0;
  const high = s.issuesBySeverity?.high || 0;
  const stats = [
    { label: 'Priority issues', value: formatNumber(s.totalIssues), sub: `${formatNumber(critical + high)} critical or high` },
    { label: 'Pages with issues', value: formatNumber(s.pagesWithIssues), sub: `${formatNumber(s.pagesFailed)} failed · ${formatNumber(s.pagesSucceeded)} HTML parsed` },
    {
      label: 'Avg. response',
      value: escapeHtml(formatMs(s.avgResponseMs)),
      sub: `Across ${formatNumber(s.pagesCrawled)} fetched URL${s.pagesCrawled === 1 ? '' : 's'}`,
    },
    {
      label: 'Broken internal links',
      value: formatNumber(s.brokenLinks || 0),
      sub: `${formatNumber(s.totalWords)} words crawled`,
    },
  ];
  els.statGrid.innerHTML = stats
    .map(
      (stat) =>
        `<div class="stat-card"><div class="stat-label">${escapeHtml(stat.label)}</div><div class="stat-value">${stat.value}</div><div class="stat-sub">${escapeHtml(stat.sub)}</div></div>`,
    )
    .join('');

  const severities = ['critical', 'high', 'medium', 'low'];
  if ((s.issuesBySeverity?.info || 0) > 0) severities.push('info');
  els.severityRow.innerHTML = severities
    .map((sev) => {
      const count = s.issuesBySeverity?.[sev] || 0;
      return `<span class="sev-chip ${sev}"><span class="sev-dot" style="background:${SEVERITY_COLORS[sev]}"></span>${escapeHtml(severityLabel(sev))} <b>${formatNumber(count)}</b></span>`;
    })
    .join('');

  els.issuesCount.textContent = formatNumber(s.totalIssues);
  els.pagesCount.textContent = formatNumber(s.pagesCrawled);
}

function renderOverview() {
  const report = state.report;
  if (!report) return;
  const s = report.summary;

  const top = report.issueGroups.slice(0, 6);
  els.priorityList.innerHTML = top.length
    ? top
        .map(
          (group) => `<button class="priority-item" type="button" data-priority-check="${escapeAttr(group.checkId)}">
            <span class="severity-badge ${escapeAttr(group.severity)}">${escapeHtml(severityLabel(group.severity))}</span>
            <span class="priority-main"><b>${escapeHtml(group.title)}</b><small>${escapeHtml(group.categoryLabel)}</small></span>
            <span class="priority-count">${formatNumber(group.count)} affected</span>
          </button>`,
        )
        .join('')
    : '<div class="empty-state"><b>Clean sweep</b>No issues were found in the pages crawled. Re-run after your next release to keep it that way.</div>';

  const categories = ['crawlability', 'onpage', 'performance', 'structured'];
  els.categoryBars.innerHTML = categories
    .map((cat) => {
      const count = s.categoryCounts?.[cat] || 0;
      const pct = s.totalIssues ? Math.round((count / s.totalIssues) * 100) : 0;
      return `<div>
        <div class="cat-bar-head"><span>${escapeHtml(s.categoryLabels?.[cat] || cat)}</span><b>${formatNumber(count)} issue${count === 1 ? '' : 's'}</b></div>
        <div class="cat-bar-track"><div class="cat-bar-fill" style="width:${pct}%"></div></div>
      </div>`;
    })
    .join('');

  const siteMeta = s.siteMeta;
  const robots = siteMeta?.robots;
  const sitemap = siteMeta?.sitemap;
  const robotsText = robots
    ? robots.exists
      ? robots.blocksAll
        ? 'Found · blocks all crawlers'
        : 'Found'
      : `Missing${robots.status ? ` (HTTP ${robots.status})` : ''}`
    : 'Not checked';
  const sitemapText = sitemap
    ? sitemap.exists
      ? sitemap.url
      : `Missing${sitemap.status ? ` (HTTP ${sitemap.status})` : ''}`
    : 'Not checked';
  const rows = [
    ['Start URL', report.startUrl],
    ['Pages crawled', `${formatNumber(s.pagesCrawled)} (${formatNumber(s.pagesSucceeded)} HTML parsed, ${formatNumber(s.pagesFailed)} failed)`],
    ['Pages with issues', formatNumber(s.pagesWithIssues)],
    ['Total words crawled', formatNumber(s.totalWords)],
    ['Average response time', formatMs(s.avgResponseMs)],
    ['Broken internal links', formatNumber(s.brokenLinks || 0)],
    ['robots.txt', robotsText],
    ['XML sitemap', sitemapText],
    ['Checks run', `${s.checksRun} of 42`],
    ['Report generated', formatDateTime(report.generatedAt)],
  ];
  els.overviewKv.innerHTML = rows
    .map(([key, value]) => `<div class="kv-row"><dt>${escapeHtml(key)}</dt><dd>${escapeHtml(value)}</dd></div>`)
    .join('');

  refreshBrandingFields();
}

// ---- Issues tab ----

function syncIssueControls() {
  if (!state.report) return;
  const s = state.report.summary;
  const filter = state.issueFilter;

  const chips = ['all', 'critical', 'high', 'medium', 'low'];
  if ((s.issuesBySeverity?.info || 0) > 0) chips.push('info');
  els.severityChips.innerHTML = chips
    .map((sev) => {
      const count = sev === 'all' ? s.totalIssues : s.issuesBySeverity?.[sev] || 0;
      const label = sev === 'all' ? 'All' : severityLabel(sev);
      return `<button class="filter-chip ${filter.severity === sev ? 'active' : ''}" type="button" data-severity="${sev}">${escapeHtml(label)}<small>${formatNumber(count)}</small></button>`;
    })
    .join('');

  els.categoryFilter.innerHTML =
    `<option value="all">All categories (${formatNumber(s.totalIssues)})</option>` +
    ['crawlability', 'onpage', 'performance', 'structured']
      .map(
        (cat) =>
          `<option value="${cat}">${escapeHtml(s.categoryLabels?.[cat] || cat)} (${formatNumber(s.categoryCounts?.[cat] || 0)})</option>`,
      )
      .join('');
  els.categoryFilter.value = filter.category;
  if (document.activeElement !== els.issueSearch && els.issueSearch.value !== filter.search) {
    els.issueSearch.value = filter.search;
  }

  els.issueScopeBar.hidden = !filter.checkId;
  if (filter.checkId) {
    const group = state.report.issueGroups.find((g) => g.checkId === filter.checkId);
    els.checkFilterLabel.textContent = group ? group.title : 'Selected check';
  }
}

function filteredIssueGroups() {
  const filter = state.issueFilter;
  const tokens = filter.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const out = [];
  for (const group of state.report.issueGroups) {
    if (filter.category !== 'all' && group.category !== filter.category) continue;
    if (filter.checkId && group.checkId !== filter.checkId) continue;
    const affected = group.affected.filter((item) => {
      if (filter.severity !== 'all' && item.severity !== filter.severity) return false;
      if (tokens.length) {
        const haystack = `${group.title}\n${group.categoryLabel}\n${group.fix}\n${item.url}\n${item.message}\n${item.detail}\n${item.evidence}`.toLowerCase();
        if (!tokens.every((token) => haystack.includes(token))) return false;
      }
      return true;
    });
    if (!affected.length) continue;
    const worst = SEVERITY_ORDER.find((sev) => affected.some((item) => item.severity === sev)) || group.severity;
    out.push({ ...group, affected, count: affected.length, severity: worst });
  }
  return out;
}

function renderIssueList() {
  if (!state.report) return;
  const filter = state.issueFilter;
  const groups = filteredIssueGroups();

  if (!state.report.issueGroups.length) {
    els.issueList.innerHTML = `<div class="empty-state"><b>No issues found</b>Every page in this crawl passed all ${state.report.checksRun} checks. That is rare — re-run after your next deploy to keep it that way.</div>`;
    return;
  }
  if (!groups.length) {
    els.issueList.innerHTML =
      '<div class="empty-state"><b>No matching issues</b>Try a broader search, or clear the severity / category filters above.</div>';
    return;
  }

  els.issueList.innerHTML = groups
    .map((group) => {
      const open = filter.open.has(group.checkId);
      const shown = group.affected.slice(0, 50);
      const items = shown
        .map(
          (item) => `<div class="affected-item">
            <div class="affected-url">${escapeHtml(item.url)}${item.siteLevel ? ' <span class="muted" style="font-family:var(--font-sans);font-size:10px">site-wide</span>' : ''}</div>
            <div class="affected-detail">${escapeHtml(item.message)}${item.detail ? `<br>${escapeHtml(item.detail)}` : ''}</div>
          </div>`,
        )
        .join('');
      const more =
        group.affected.length > shown.length
          ? `<p class="affected-more">+ ${formatNumber(group.affected.length - shown.length)} more affected URL${group.affected.length - shown.length === 1 ? '' : 's'} — use the CSV export for the complete list.</p>`
          : '';
      return `<div class="issue-group ${open ? 'open' : ''}" data-check-id="${escapeAttr(group.checkId)}">
        <button class="issue-group-head" type="button" data-toggle-check="${escapeAttr(group.checkId)}" aria-expanded="${open}">
          <span class="severity-badge ${escapeAttr(group.severity)}">${escapeHtml(severityLabel(group.severity))}</span>
          <span class="issue-group-title"><b>${escapeHtml(group.title)}</b><small>${escapeHtml(group.categoryLabel)}</small></span>
          <span class="issue-group-count">${formatNumber(group.affected.length)} affected</span>
          <svg class="issue-group-chevron" width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 7.5l5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <div class="issue-group-body">
          <div class="issue-fix"><strong>How to fix</strong><p>${escapeHtml(group.fix)}</p></div>
          <div class="affected-list">${items}</div>
          ${more}
        </div>
      </div>`;
    })
    .join('');
}

function openIssueCheck(checkId) {
  state.issueFilter = { severity: 'all', category: 'all', search: '', checkId, open: new Set([checkId]) };
  setActiveTab('issues');
  const tabs = document.querySelector('.report-tabs');
  if (tabs) {
    const top = tabs.getBoundingClientRect().top + window.scrollY - 84;
    window.scrollTo({ top, behavior: 'smooth' });
  }
}

// ---- Pages tab ----

function pageMatchesFilter(page) {
  const filter = state.pageFilter;
  const query = filter.search.trim().toLowerCase();
  if (query) {
    const haystack = `${page.requestedUrl || ''}\n${page.finalUrl || ''}\n${page.title || ''}\n${page.error || ''}`.toLowerCase();
    if (!query.split(/\s+/).every((token) => haystack.includes(token))) return false;
  }
  const failed = !page.status || Boolean(page.error) || page.status >= 400;
  const redirect = Boolean(page.isAlias) || Number(page.redirectCount || 0) > 0;
  switch (filter.status) {
    case 'issues':
      return Number(page.issueCount || 0) > 0;
    case 'clean':
      return Number(page.issueCount || 0) === 0 && !failed;
    case 'errors':
      return failed;
    case 'redirects':
      return redirect;
    default:
      return true;
  }
}

function sortValue(page, key) {
  switch (key) {
    case 'url':
      return String(page.finalUrl || page.requestedUrl || '').toLowerCase();
    case 'status':
      return Number(page.status || 0);
    case 'score':
      return Number(page.score ?? 0);
    case 'issueCount':
      return Number(page.issueCount || 0);
    case 'wordCount':
      return Number(page.wordCount || 0);
    case 'responseTimeMs':
      return Number(page.responseTimeMs || 0);
    case 'title':
      return String(page.title || page.error || '').toLowerCase();
    default:
      return 0;
  }
}

function filteredPages() {
  const filter = state.pageFilter;
  const direction = filter.sortDir === 'asc' ? 1 : -1;
  return state.report.pages
    .filter(pageMatchesFilter)
    .sort((a, b) => {
      const va = sortValue(a, filter.sortKey);
      const vb = sortValue(b, filter.sortKey);
      let cmp = typeof va === 'string' ? va.localeCompare(vb) : va - vb;
      if (cmp === 0) cmp = String(a.requestedUrl || '').localeCompare(String(b.requestedUrl || ''));
      return cmp * direction;
    });
}

function renderPages() {
  if (!state.report) return;
  const filter = state.pageFilter;
  const pages = filteredPages();
  const total = pages.length;
  const pageCount = Math.max(1, Math.ceil(total / filter.pageSize));
  filter.page = Math.min(Math.max(1, filter.page), pageCount);
  const start = (filter.page - 1) * filter.pageSize;
  const slice = pages.slice(start, start + filter.pageSize);

  qsa('.data-table thead th[data-sort]').forEach((th) => {
    const base = th.dataset.label || th.textContent.replace(/[ ↑↓]+$/, '');
    th.textContent = `${base}${filter.sortKey === th.dataset.sort ? (filter.sortDir === 'asc' ? ' ↑' : ' ↓') : ''}`;
  });

  if (!slice.length) {
    els.pagesBody.innerHTML =
      '<tr><td colspan="7" style="padding:28px;text-align:center;color:var(--muted)">No pages match these filters.</td></tr>';
  } else {
    els.pagesBody.innerHTML = slice
      .map((page) => {
        const url = page.finalUrl || page.requestedUrl || '';
        const status = page.error ? 0 : Number(page.status || 0);
        const statusClass = status >= 200 && status < 300 ? 'ok' : status >= 300 && status < 400 ? 'warn' : 'bad';
        const score = Number(page.score ?? 0);
        const scoreClass = score >= 80 ? '' : score >= 60 ? 'low' : 'bad';
        const sub = page.isAlias
          ? 'Redirect alias — excluded from page checks'
          : page.requestedUrl && page.finalUrl && page.requestedUrl !== page.finalUrl
            ? `↳ ${shortUrl(page.finalUrl, 64)}`
            : page.isHtml
              ? `${formatNumber(page.wordCount || 0)} words`
              : page.contentType || 'Non-HTML response';
        const titleText = page.title || page.error || '—';
        return `<tr>
          <td class="url-cell">
            <a href="${escapeAttr(safeHttpUrl(url))}" target="_blank" rel="noopener noreferrer" title="${escapeAttr(url)}">${escapeHtml(shortUrl(url, 66))}</a>
            <small title="${escapeAttr(page.error || sub)}">${escapeHtml(sub)}</small>
          </td>
          <td><span class="status-code ${statusClass}">${escapeHtml(status || 'ERR')}</span></td>
          <td><span class="score-pill ${scoreClass}">${escapeHtml(score)}</span></td>
          <td>${escapeHtml(formatNumber(page.issueCount || 0))}</td>
          <td>${escapeHtml(page.isHtml ? formatNumber(page.wordCount || 0) : '—')}</td>
          <td>${escapeHtml(status ? formatMs(page.responseTimeMs) : '—')}</td>
          <td style="max-width:260px">${escapeHtml(truncate(titleText, 70))}</td>
        </tr>`;
      })
      .join('');
  }

  els.pagesShown.textContent = total
    ? `Showing ${start + 1}–${Math.min(start + filter.pageSize, total)} of ${formatNumber(total)} pages`
    : 'No pages match these filters';
  els.pagesPrevBtn.disabled = filter.page <= 1;
  els.pagesNextBtn.disabled = filter.page >= pageCount;
}

function renderReport() {
  const report = state.report;
  if (!report) return;
  renderReportBannerAndHero();

  state.issueFilter = { severity: 'all', category: 'all', search: '', checkId: null, open: new Set() };
  state.pageFilter = { ...state.pageFilter, search: '', status: 'all', page: 1 };
  els.issueSearch.value = '';
  els.pageSearch.value = '';
  els.pageStatusFilter.value = 'all';

  refreshBrandingFields();
  setActiveTab('overview');
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

function baseFilename() {
  return `crawlhalo-audit-${slugifyHost(state.report?.startUrl || 'site')}-${dateStamp()}`;
}

function exportCsv() {
  if (!state.report) return;
  downloadFile(`${baseFilename()}-issues.csv`, buildIssuesCsv(state.report), 'text/csv;charset=utf-8');
  toast(`CSV exported — ${formatNumber(state.report.issues.length)} issue${state.report.issues.length === 1 ? '' : 's'}.`);
}

function exportJson() {
  if (!state.report) return;
  const payload = reportWithBranding();
  downloadFile(`${baseFilename()}.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  toast('JSON report exported.');
}

function printReport() {
  if (!state.report) return;
  const win = window.open('', '_blank');
  if (!win) {
    toast('Your browser blocked the report window. Allow pop-ups for this site and try again.', { error: true, duration: 5000 });
    return;
  }
  const html = buildPrintReportHtml(reportWithBranding());
  win.document.open();
  win.document.write(html);
  win.document.close();
  try {
    win.focus();
  } catch {
    // ignore focus errors
  }
  setTimeout(() => {
    try {
      win.print();
    } catch {
      // the report window has its own Print button as a fallback
    }
  }, 500);
}

// ---------------------------------------------------------------------------
// Event wiring + init
// ---------------------------------------------------------------------------

function wireEvents() {
  els.year.textContent = String(new Date().getFullYear());

  // Start view
  els.startAuditBtn.addEventListener('click', startCrawl);
  els.urlInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      startCrawl();
    }
  });
  qsa('.quick-site').forEach((button) => {
    button.addEventListener('click', () => {
      els.urlInput.value = button.dataset.site || '';
      showStartError('');
      els.urlInput.focus();
    });
  });
  els.openLastAuditBtn.addEventListener('click', openLastAudit);

  // Progress view
  els.cancelAuditBtn.addEventListener('click', cancelCrawl);

  // Report view
  els.newAuditBtn.addEventListener('click', showStartView);
  els.exportCsvBtn.addEventListener('click', exportCsv);
  els.exportJsonBtn.addEventListener('click', exportJson);
  els.printBtn.addEventListener('click', printReport);
  qsa('.tab-btn').forEach((button) => {
    button.addEventListener('click', () => setActiveTab(button.dataset.tab));
  });

  els.priorityList.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-priority-check]') : null;
    if (button) openIssueCheck(button.dataset.priorityCheck);
  });

  els.severityChips.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-severity]') : null;
    if (!button) return;
    state.issueFilter.severity = button.dataset.severity;
    syncIssueControls();
    renderIssueList();
  });
  els.categoryFilter.addEventListener('change', () => {
    state.issueFilter.category = els.categoryFilter.value;
    syncIssueControls();
    renderIssueList();
  });
  els.issueSearch.addEventListener('input', () => {
    state.issueFilter.search = els.issueSearch.value;
    renderIssueList();
  });
  els.clearCheckFilter.addEventListener('click', () => {
    state.issueFilter.checkId = null;
    syncIssueControls();
    renderIssueList();
  });
  els.issueList.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-toggle-check]') : null;
    if (!button) return;
    const checkId = button.dataset.toggleCheck;
    const group = button.closest('.issue-group');
    if (!group) return;
    const isOpen = group.classList.toggle('open');
    button.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) state.issueFilter.open.add(checkId);
    else state.issueFilter.open.delete(checkId);
  });

  els.pageSearch.addEventListener('input', () => {
    state.pageFilter.search = els.pageSearch.value;
    state.pageFilter.page = 1;
    renderPages();
  });
  els.pageStatusFilter.addEventListener('change', () => {
    state.pageFilter.status = els.pageStatusFilter.value;
    state.pageFilter.page = 1;
    renderPages();
  });
  document.querySelector('.data-table thead')?.addEventListener('click', (event) => {
    const th = event.target instanceof Element ? event.target.closest('th[data-sort]') : null;
    if (!th) return;
    const key = th.dataset.sort;
    if (state.pageFilter.sortKey === key) {
      state.pageFilter.sortDir = state.pageFilter.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      state.pageFilter.sortKey = key;
      state.pageFilter.sortDir = key === 'url' || key === 'title' ? 'asc' : 'desc';
    }
    state.pageFilter.page = 1;
    renderPages();
  });
  els.pagesPrevBtn.addEventListener('click', () => {
    state.pageFilter.page -= 1;
    renderPages();
  });
  els.pagesNextBtn.addEventListener('click', () => {
    state.pageFilter.page += 1;
    renderPages();
  });

  // Branding
  els.agencyNameInput.addEventListener('input', () => {
    state.branding.agencyName = els.agencyNameInput.value;
    storageSet(STORAGE_KEYS.agencyName, state.branding.agencyName);
  });
  els.clientNameInput.addEventListener('input', () => {
    state.branding.clientName = els.clientNameInput.value;
    storageSet(STORAGE_KEYS.clientName, state.branding.clientName);
  });

  // Licence dialog
  els.licensePill.addEventListener('click', openLicenseDialog);
  document.addEventListener('click', (event) => {
    const trigger = event.target instanceof Element ? event.target.closest('[data-open-license]') : null;
    if (trigger) openLicenseDialog();
  });
  els.closeLicenseBtn.addEventListener('click', () => els.licenseDialog.close());
  els.licenseDialog.addEventListener('click', (event) => {
    if (event.target === els.licenseDialog) els.licenseDialog.close();
  });
  els.activateLicenseBtn.addEventListener('click', activateFromDialog);
  els.removeLicenseBtn.addEventListener('click', () => {
    clearLicenseStorage();
    els.licenseDialog.close();
    refreshLicenseUi();
    toast('Licence removed from this browser.');
  });

  window.addEventListener('beforeunload', (event) => {
    if (state.view === 'progress') {
      event.preventDefault();
      event.returnValue = '';
    }
  });
}

async function init() {
  wireEvents();
  showStartView();
  await loadConfig();
  await restoreLicense();
  refreshLicenseUi();

  const params = new URLSearchParams(location.search);
  if (params.get('report') === 'last') {
    const bundle = loadLastReport();
    if (bundle) {
      state.report = bundle.report;
      state.reportMeta = bundle.meta;
      showReportView();
      return;
    }
  }
  if ((params.get('activate') === '1' || location.hash === '#activate') && !isLicensed()) {
    openLicenseDialog();
  }
}

init();
