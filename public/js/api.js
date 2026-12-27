import { API_BASE } from './config.js';

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'request_failed', extra = {} } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

async function request(path, { method = 'GET', body, token, timeoutMs = 30000, signal: callerSignal } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;

  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal = callerSignal && typeof AbortSignal.any === 'function'
    ? AbortSignal.any([timeoutSignal, callerSignal])
    : callerSignal || timeoutSignal;

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (callerSignal?.aborted) {
      throw new ApiError('The request was cancelled.', { code: 'aborted' });
    }
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    throw new ApiError(
      timedOut ? 'The request timed out. Please try again.' : 'Could not reach the CrawlHalo API. Check your connection and try again.',
      { code: 'network_error' },
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // handled below
  }

  if (!response.ok || !data || data.ok === false) {
    const apiError = data?.error || {};
    throw new ApiError(apiError.message || `Request failed (HTTP ${response.status}).`, {
      status: response.status,
      code: apiError.code || 'request_failed',
      extra: apiError,
    });
  }
  return data;
}

export const api = {
  getConfig: () => request('/api/config'),
  health: () => request('/api/health'),
  createOrder: (payload) => request('/api/orders', { method: 'POST', body: payload }),
  getOrder: (orderId) => request(`/api/orders/${encodeURIComponent(orderId)}`),
  startScan: () => request('/api/scan/start', { method: 'POST', body: {} }),
  auditPage: (payload, token, signal) => request('/api/audit/page', { method: 'POST', body: payload, token, timeoutMs: 45000, signal }),
  verifyLicense: (license) => request('/api/license/verify', { method: 'POST', body: { license } }),
  recoverLicense: (orderId, email) => request('/api/license/recover', { method: 'POST', body: { orderId, email } }),
};
