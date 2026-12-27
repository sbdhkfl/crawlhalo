import { PLANS, FREE_MAX_PAGES, getPlan } from './plans.js';

export { PLANS, FREE_MAX_PAGES, getPlan };

const isLocal =
  ['localhost', '127.0.0.1'].includes(location.hostname) ||
  location.hostname.endsWith('.localhost') ||
  location.protocol === 'file:';
const inferredBase = location.hostname.endsWith('.workers.dev')
  ? ''
  : isLocal
    ? 'http://127.0.0.1:8787'
    : 'https://crawlhalo.crawlhalo.workers.dev';

export const API_BASE = String(window.CRAWLHALO_API_BASE ?? inferredBase).replace(/\/+$/, '');
export const SUPPORT_URL = 'https://github.com/sbdhkfl/crawlhalo/issues';

export const STORAGE_KEYS = {
  license: 'crawlhalo.license',
  lastOrder: 'crawlhalo.lastOrder',
  agencyName: 'crawlhalo.agencyName',
  clientName: 'crawlhalo.clientName',
  email: 'crawlhalo.email',
};

export function storageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function storageSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function storageRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore storage failures (private mode, quota)
  }
}
