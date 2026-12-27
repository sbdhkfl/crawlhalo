// CrawlHalo API: orders + Bitcoin verification, license issuance/validation, and the
// license-gated page crawler used by the browser app.

import { PLANS, FREE_MAX_PAGES, getPlan } from '../public/js/plans.js';
import {
  PRODUCT_NAME,
  PRODUCT_VERSION,
  getBtcAddress,
  getInvoiceTtlSeconds,
  getCheckIntervalSeconds,
  getVerifyWindowSeconds,
  getRequiredConfirmations,
  getSupportUrl,
  getAllowedOrigins,
} from './lib/config.js';
import {
  randomHex,
  normalizeEmail,
  isValidEmail,
} from './lib/util.js';
import {
  isValidBitcoinAddress,
  usdToBaseSats,
  satsToBtcString,
  buildBitcoinUri,
  chooseInvoiceAmount,
  fetchBtcUsd,
  verifyInvoicePayment,
} from './lib/btc.js';
import { signLicense, verifyLicenseToken, publicKeyFingerprint } from './lib/license.js';
import { extractPage, CrawlError, validateCrawlUrl } from './lib/crawl.js';

const MAX_BODY_CHARS = 16_384;

class ApiError extends Error {
  constructor(status, code, message, extra = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function getCorsHeaders(request, env) {
  const origin = request.headers.get('origin') || '';
  const allowed = getAllowedOrigins(env);
  if (allowed.includes('*')) return { 'access-control-allow-origin': '*' };
  if (origin && allowed.includes(origin)) {
    return { 'access-control-allow-origin': origin, vary: 'Origin' };
  }
  return {};
}

function withCors(response, request, env) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(getCorsHeaders(request, env))) headers.set(key, value);
  headers.set('x-content-type-options', 'nosniff');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function preflight(request, env) {
  const headers = {
    ...getCorsHeaders(request, env),
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'Content-Type, Authorization',
    'access-control-max-age': '86400',
  };
  return new Response(null, { status: 204, headers });
}

async function readJson(request) {
  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) throw new ApiError(413, 'body_too_large', 'Request body is too large.');
  if (!text.trim()) return {};
  try {
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('not an object');
    return data;
  } catch {
    throw new ApiError(400, 'invalid_json', 'Request body must be a JSON object.');
  }
}

function extractBearer(request) {
  const auth = request.headers.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
  return match ? match[1].trim() : '';
}

function getPublicKeyB64(env) {
  return String(env?.LICENSE_PUBLIC_JWK_B64 || '').trim();
}

function getPrivateKeyB64(env) {
  return String(env?.LICENSE_PRIVATE_JWK_B64 || '').trim();
}

function publicOrder(row, license, env) {
  const plan = getPlan(row.plan);
  const address = getBtcAddress(env);
  const order = {
    id: row.id,
    plan: row.plan,
    planName: plan?.name || row.plan,
    status: row.status,
    priceUsd: row.price_usd,
    btcUsd: row.btc_usd,
    baseSats: row.base_sats,
    amountSats: row.amount_sats,
    amountBtc: satsToBtcString(row.amount_sats),
    address,
    uri: buildBitcoinUri({ address, amountSats: row.amount_sats }),
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    paidAt: row.paid_at || null,
    txid: row.txid || null,
    confirmations: Number(row.confirmations || 0),
  };
  if (row.status === 'paid' && license && !license.revoked) {
    order.license = license.license_key;
    order.licensePlan = license.plan;
    order.licenseIssuedAt = license.issued_at;
  }
  return order;
}

async function getOrderRow(env, id) {
  return env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
}

async function getLicenseByOrder(env, orderId) {
  return env.DB.prepare('SELECT * FROM licenses WHERE order_id = ?').bind(orderId).first();
}

async function getOrderLicense(env, order) {
  if (order.status !== 'paid') return null;
  const existing = await getLicenseByOrder(env, order.id);
  if (existing) return existing;
  if (!getPrivateKeyB64(env)) throw new Error('LICENSE_PRIVATE_JWK_B64 is not configured');
  const token = await signLicense({
    privateJwkB64: getPrivateKeyB64(env),
    plan: order.plan,
    email: order.email || '',
    orderId: order.id,
    issuedAt: Date.now(),
  });
  await env.DB.prepare(
    'INSERT OR IGNORE INTO licenses (jti, order_id, plan, email, issued_at, revoked, license_key) VALUES (?, ?, ?, ?, ?, 0, ?)',
  )
    .bind(order.id, order.id, order.plan, order.email || null, Date.now(), token)
    .run();
  return getLicenseByOrder(env, order.id);
}

async function markOrderPaid(env, order, payment, now) {
  await env.DB.prepare(
    "UPDATE orders SET status = 'paid', txid = ?, confirmations = ?, paid_at = COALESCE(paid_at, ?), last_checked_at = ? WHERE id = ? AND status != 'refunded'",
  )
    .bind(payment.txid, payment.confirmations, now, now, order.id)
    .run();
  // Issue the licence only after the order is marked paid, so a signing failure can be retried
  // on the next poll instead of leaving a paid order without a key.
  await getOrderLicense(env, { ...order, status: 'paid' });
}

/**
 * Re-checks the chain for an unpaid order (throttled) and advances pending -> confirming -> paid.
 * Expired invoices are still watched until the verification window closes, so a payment sent
 * just before expiry but confirmed after it still unlocks the license.
 */
async function reconcileOrder(env, order) {
  const now = Date.now();
  const verifyWindowMs = getVerifyWindowSeconds(env) * 1000;
  const intervalMs = getCheckIntervalSeconds(env) * 1000;
  const verifyUntil = order.created_at + verifyWindowMs;

  let status = order.status;
  let txid = order.txid ?? null;
  let confirmations = Number(order.confirmations || 0);
  let lastChecked = Number(order.last_checked_at || 0);
  let checkFailed = false;

  if (status === 'pending' && order.expires_at <= now) status = 'expired';

  if (now <= verifyUntil && now - lastChecked >= intervalMs) {
    try {
      const payment = await verifyInvoicePayment(order, env);
      lastChecked = now;
      if (payment.status === 'paid') {
        await markOrderPaid(env, order, payment, now);
        return { order: await getOrderRow(env, order.id), checkFailed: false };
      }
      if (payment.status === 'confirming') {
        status = 'confirming';
        txid = payment.txid;
        confirmations = payment.confirmations;
      } else {
        txid = null;
        confirmations = 0;
        status = order.expires_at <= now ? 'expired' : 'pending';
      }
    } catch (error) {
      checkFailed = true;
      console.error('Order reconciliation failed:', error?.message || error);
    }
  } else if (now > verifyUntil && status !== 'expired') {
    status = 'expired';
  }

  if (
    status !== order.status ||
    txid !== (order.txid ?? null) ||
    confirmations !== Number(order.confirmations || 0) ||
    lastChecked !== Number(order.last_checked_at || 0)
  ) {
    await env.DB.prepare(
      "UPDATE orders SET status = ?, txid = ?, confirmations = ?, last_checked_at = ? WHERE id = ? AND status NOT IN ('paid', 'refunded')",
    )
      .bind(status, txid, confirmations, lastChecked, order.id)
      .run();
  }

  const fresh = (await getOrderRow(env, order.id)) || {
    ...order,
    status,
    txid,
    confirmations,
    last_checked_at: lastChecked,
  };
  return { order: fresh, checkFailed };
}

async function authenticateLicense(env, token) {
  const publicKeyB64 = getPublicKeyB64(env);
  if (!publicKeyB64) throw new ApiError(500, 'server_config_error', 'License verification is not configured.');
  const verified = await verifyLicenseToken(token, publicKeyB64);
  if (!verified.valid) {
    throw new ApiError(401, 'invalid_license', 'That license key is not valid. Check for missing characters and try again.');
  }
  const license = await env.DB.prepare('SELECT * FROM licenses WHERE jti = ? AND revoked = 0').bind(verified.payload.jti).first();
  if (!license) {
    throw new ApiError(401, 'invalid_license', 'That license key is not active. It may belong to a refunded order.');
  }
  const plan = getPlan(license.plan);
  if (!plan || verified.payload.plan !== license.plan) {
    throw new ApiError(401, 'invalid_license', 'That license key is not active.');
  }
  return { license, plan };
}

async function handleHealth(env) {
  try {
    await env.DB.prepare('SELECT 1 AS ok').first();
  } catch (error) {
    console.error('Health check DB failure:', error?.message || error);
    return json({ ok: false, error: { code: 'db_unavailable', message: 'Database unavailable.' } }, 503);
  }
  return json({
    ok: true,
    service: 'crawlhalo-api',
    version: PRODUCT_VERSION,
    time: new Date().toISOString(),
    bitcoinAddressValid: isValidBitcoinAddress(getBtcAddress(env)),
    licenseKeysConfigured: Boolean(getPrivateKeyB64(env) && getPublicKeyB64(env)),
    paymentConfirmationsRequired: getRequiredConfirmations(env),
  });
}

function handleConfig(env) {
  const publicKeyB64 = getPublicKeyB64(env);
  return json({
    ok: true,
    product: PRODUCT_NAME,
    version: PRODUCT_VERSION,
    network: 'bitcoin',
    btcAddress: getBtcAddress(env),
    freeMaxPages: FREE_MAX_PAGES,
    plans: PLANS,
    requiredConfirmations: getRequiredConfirmations(env),
    invoiceTtlSeconds: getInvoiceTtlSeconds(env),
    verifyWindowSeconds: getVerifyWindowSeconds(env),
    checkIntervalSeconds: getCheckIntervalSeconds(env),
    supportUrl: getSupportUrl(env),
    licensePublicKeyB64: publicKeyB64,
    licenseKeyId: publicKeyB64 ? publicKeyFingerprint(publicKeyB64) : '',
  });
}

async function handleCreateOrder(request, env) {
  const body = await readJson(request);
  const plan = getPlan(String(body.plan || '').trim().toLowerCase());
  if (!plan) throw new ApiError(400, 'invalid_plan', 'Choose a valid plan (solo or agency).');
  const email = normalizeEmail(body.email);
  if (email && !isValidEmail(email)) {
    throw new ApiError(400, 'invalid_email', 'Enter a valid email address, or leave it blank.');
  }

  const address = getBtcAddress(env);
  if (!isValidBitcoinAddress(address)) {
    throw new ApiError(500, 'server_config_error', 'The Bitcoin receiving address is not configured correctly.');
  }

  let price;
  try {
    price = await fetchBtcUsd(env);
  } catch (error) {
    console.error('Price lookup failed:', error?.message || error);
    throw new ApiError(503, 'price_unavailable', 'The Bitcoin price is temporarily unavailable. Please try again in a minute.');
  }

  const baseSats = usdToBaseSats(plan.priceUsd, price.usd);
  const now = Date.now();
  const ttlMs = getInvoiceTtlSeconds(env) * 1000;
  const expiresAt = now + ttlMs;

  await env.DB.prepare("UPDATE orders SET status = 'expired' WHERE status = 'pending' AND expires_at <= ?").bind(now).run();

  const usedWindowMs = Math.max(getVerifyWindowSeconds(env), 86400) * 1000;
  const usedRows = await env.DB.prepare('SELECT amount_sats FROM orders WHERE created_at > ?').bind(now - usedWindowMs).all();
  const usedAmounts = new Set((usedRows.results || []).map((row) => Number(row.amount_sats)));

  for (let attempt = 0; attempt < 6; attempt += 1) {
    let amountSats;
    try {
      amountSats = chooseInvoiceAmount(baseSats, usedAmounts);
    } catch (error) {
      if (error?.code === 'invoice_slots_exhausted') throw new ApiError(503, 'invoice_slots_exhausted', error.message);
      throw error;
    }
    const id = randomHex(16);
    try {
      await env.DB.prepare(
        "INSERT INTO orders (id, plan, email, price_usd, btc_usd, base_sats, amount_sats, status, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)",
      )
        .bind(id, plan.id, email || null, plan.priceUsd, price.usd, baseSats, amountSats, now, expiresAt)
        .run();
      const row = await getOrderRow(env, id);
      return json({ ok: true, order: publicOrder(row, null, env) }, 201);
    } catch (error) {
      const message = String(error?.message || '');
      if (/unique|constraint/i.test(message)) {
        usedAmounts.add(amountSats);
        continue;
      }
      throw error;
    }
  }
  throw new ApiError(503, 'invoice_busy', 'Could not allocate a unique invoice amount right now. Please try again in a moment.');
}

async function handleGetOrder(env, id) {
  if (!/^[0-9a-f]{32}$/.test(id)) throw new ApiError(404, 'order_not_found', 'Order not found.');
  let row = await getOrderRow(env, id);
  if (!row) throw new ApiError(404, 'order_not_found', 'Order not found.');

  let checkFailed = false;
  if (row.status !== 'paid' && row.status !== 'refunded') {
    const result = await reconcileOrder(env, row);
    row = result.order;
    checkFailed = result.checkFailed;
  }

  const license = row.status === 'paid' ? await getOrderLicense(env, row) : null;
  const order = publicOrder(row, license, env);
  if (row.status === 'expired') {
    order.message =
      'This invoice has expired. If you sent BTC for it within the last 24 hours, keep this page open or contact support with your transaction ID.';
  }
  if (checkFailed) order.verification = 'unavailable';
  return json({ ok: true, order });
}

async function handleLicenseVerify(request, env) {
  const body = await readJson(request);
  const token = extractBearer(request) || (typeof body.license === 'string' ? body.license.trim() : '');
  if (!token) throw new ApiError(400, 'missing_license', 'Enter a license key.');
  const { license, plan } = await authenticateLicense(env, token);
  return json({
    ok: true,
    valid: true,
    license: {
      plan: plan.id,
      planName: plan.name,
      maxPages: plan.pages,
      email: license.email || '',
      issuedAt: license.issued_at,
      orderId: license.order_id,
      licenseId: license.jti,
    },
  });
}

async function handleLicenseRecover(request, env) {
  const body = await readJson(request);
  const orderId = String(body.orderId || '').trim().toLowerCase();
  const email = normalizeEmail(body.email);
  if (!/^[0-9a-f]{32}$/.test(orderId) || !isValidEmail(email)) {
    throw new ApiError(400, 'invalid_input', 'Enter both the order ID and the email used at checkout.');
  }
  const order = await env.DB.prepare('SELECT * FROM orders WHERE id = ? AND email = ?').bind(orderId, email).first();
  if (!order || order.status !== 'paid') {
    throw new ApiError(404, 'not_found', 'No active license matches that order ID and email.');
  }
  // Self-heal: if a paid order is missing its licence (for example after an operator clears
  // licences to re-sign them with a rotated key), issue it on demand before returning.
  const license = await getOrderLicense(env, order);
  if (!license || license.revoked) {
    throw new ApiError(404, 'not_found', 'No active license matches that order ID and email.');
  }
  return json({ ok: true, license: license.license_key, plan: license.plan, issuedAt: license.issued_at });
}

async function handleScanStart(env) {
  const scanId = randomHex(16);
  const now = Date.now();
  await env.DB.prepare(
    "INSERT INTO crawl_usage (audit_id, principal, pages_used, max_pages, created_at) VALUES (?, 'guest', 0, ?, ?)",
  )
    .bind(scanId, FREE_MAX_PAGES, now)
    .run();
  return json({ ok: true, scanId, maxPages: FREE_MAX_PAGES }, 201);
}

function getPlanCap(env, plan) {
  const raw = Number(env?.TEST_PAGE_CAP);
  return Number.isFinite(raw) && raw > 0 ? Math.min(plan.pages, Math.floor(raw)) : plan.pages;
}

async function handleAuditPage(request, env) {
  const body = await readJson(request);
  const rawUrl = typeof body.url === 'string' ? body.url : '';
  const allowPrivate = String(env?.ALLOW_PRIVATE_HOSTS || '').toLowerCase() === 'true';
  validateCrawlUrl(rawUrl, { allowPrivate });

  const bearer = extractBearer(request);
  let principal;
  let maxPages;
  let usageRow = null;
  let principalPlan = 'guest';
  let license = null;
  const now = Date.now();

  if (bearer) {
    const auth = await authenticateLicense(env, bearer);
    license = auth.license;
    const auditId = typeof body.auditId === 'string' ? body.auditId.trim() : '';
    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(auditId)) {
      throw new ApiError(400, 'missing_audit_id', 'A valid audit ID is required for licensed crawls.');
    }
    principal = `lic:${license.jti}`;
    maxPages = getPlanCap(env, auth.plan);
    principalPlan = auth.plan.id;
    const result = await env.DB.prepare(
      'INSERT INTO crawl_usage (audit_id, principal, pages_used, max_pages, created_at) VALUES (?, ?, 1, ?, ?) ON CONFLICT(audit_id, principal) DO UPDATE SET pages_used = pages_used + 1 WHERE pages_used < max_pages RETURNING pages_used, max_pages',
    )
      .bind(auditId, principal, maxPages, now)
      .all();
    usageRow = result.results?.[0] || null;
    if (!usageRow) {
      throw new ApiError(402, 'page_limit_reached', `This audit has reached its ${maxPages}-page limit. Start a new audit to continue.`, {
        limit: maxPages,
      });
    }
  } else {
    const scanId = typeof body.scanId === 'string' ? body.scanId.trim().toLowerCase() : '';
    if (!/^[0-9a-f]{32}$/.test(scanId)) {
      throw new ApiError(402, 'license_required', 'Start a free 5-page scan or activate a license to crawl pages.');
    }
    principal = 'guest';
    const result = await env.DB.prepare(
      "UPDATE crawl_usage SET pages_used = pages_used + 1 WHERE audit_id = ? AND principal = 'guest' AND pages_used < max_pages RETURNING pages_used, max_pages",
    )
      .bind(scanId)
      .all();
    usageRow = result.results?.[0] || null;
    if (!usageRow) {
      throw new ApiError(402, 'free_limit_reached', `Free scans cover ${FREE_MAX_PAGES} pages. Unlock full crawls from $29 — one-time.`, {
        limit: FREE_MAX_PAGES,
      });
    }
  }

  const page = await extractPage(rawUrl, env, fetch, { includeSiteMeta: body.includeSiteMeta === true });
  const used = Number(usageRow.pages_used);
  const limit = Number(usageRow.max_pages);
  return json({
    ok: true,
    page,
    usage: {
      used,
      limit,
      remaining: Math.max(0, limit - used),
      plan: principalPlan,
      licensed: Boolean(license),
    },
  });
}

async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') return preflight(request, env);

  if (path === '/api/health') {
    if (method !== 'GET') throw new ApiError(405, 'method_not_allowed', 'Use GET for this endpoint.');
    return handleHealth(env);
  }
  if (path === '/api/config') {
    if (method !== 'GET') throw new ApiError(405, 'method_not_allowed', 'Use GET for this endpoint.');
    return handleConfig(env);
  }
  if (path === '/api/orders') {
    if (method !== 'POST') throw new ApiError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    return handleCreateOrder(request, env);
  }
  const orderMatch = /^\/api\/orders\/([^/]+)$/.exec(path);
  if (orderMatch) {
    if (method !== 'GET') throw new ApiError(405, 'method_not_allowed', 'Use GET for this endpoint.');
    return handleGetOrder(env, decodeURIComponent(orderMatch[1]));
  }
  if (path === '/api/license/verify') {
    if (method !== 'POST') throw new ApiError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    return handleLicenseVerify(request, env);
  }
  if (path === '/api/license/recover') {
    if (method !== 'POST') throw new ApiError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    return handleLicenseRecover(request, env);
  }
  if (path === '/api/scan/start') {
    if (method !== 'POST') throw new ApiError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    return handleScanStart(env);
  }
  if (path === '/api/audit/page') {
    if (method !== 'POST') throw new ApiError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    return handleAuditPage(request, env);
  }
  throw new ApiError(404, 'not_found', 'Endpoint not found.');
}

function errorResponse(error, request, env) {
  let status = 500;
  let code = 'internal_error';
  let message = 'Something went wrong on our side. Please try again.';
  let extra = {};

  if (error instanceof ApiError) {
    status = error.status;
    code = error.code;
    message = error.message;
    extra = error.extra || {};
  } else if (error instanceof CrawlError) {
    status = error.httpStatus || 422;
    code = error.code;
    message = error.message;
  } else {
    console.error('Unhandled API error:', error?.stack || error);
  }

  return withCors(json({ ok: false, error: { code, message, ...extra } }, status), request, env);
}

export async function handleRequest(request, env) {
  try {
    return withCors(await route(request, env), request, env);
  } catch (error) {
    return errorResponse(error, request, env);
  }
}

