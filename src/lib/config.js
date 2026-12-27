import { clampInt } from './util.js';

export const PRODUCT_NAME = 'CrawlHalo';
export const PRODUCT_VERSION = '1.0.0';
export const TOKEN_PREFIX = 'CHL1';
export const DEFAULT_BTC_ADDRESS = 'bc1qah8knkscfxfv6r3cuwfz40a4mx8hhfufxf0jue';
export const DEFAULT_SUPPORT_URL = 'https://github.com/sbdhkfl/crawlhalo/issues';
export const DEFAULT_ESPLORA_BASES = 'https://mempool.space/api,https://blockstream.info/api';
export const DEFAULT_FETCH_TIMEOUT_MS = 15000;
export const MAX_HTML_BYTES = 3_000_000;
export const INVOICE_VERIFY_GRACE_SECONDS = 86400;

export function envNumber(env, key, fallback, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  return clampInt(env?.[key], min, max, fallback);
}

export function getBtcAddress(env) {
  return String(env?.BTC_ADDRESS || DEFAULT_BTC_ADDRESS).trim();
}

export function getInvoiceTtlSeconds(env) {
  return envNumber(env, 'INVOICE_TTL_SECONDS', 3600, { min: 30, max: 7 * 86400 });
}

export function getCheckIntervalSeconds(env) {
  return envNumber(env, 'CHECK_INTERVAL_SECONDS', 5, { min: 0, max: 3600 });
}

export function getVerifyWindowSeconds(env) {
  return envNumber(env, 'VERIFY_WINDOW_SECONDS', INVOICE_VERIFY_GRACE_SECONDS, { min: 60, max: 30 * 86400 });
}

export function getRequiredConfirmations(env) {
  return envNumber(env, 'REQUIRED_CONFIRMATIONS', 1, { min: 1, max: 12 });
}

export function getSupportUrl(env) {
  return String(env?.SUPPORT_URL || DEFAULT_SUPPORT_URL).trim();
}

export function getEsploraBases(env) {
  return String(env?.ESPLORA_BASES || DEFAULT_ESPLORA_BASES)
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function getAllowedOrigins(env) {
  return String(env?.ALLOWED_ORIGINS || '*')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}
