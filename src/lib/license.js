import { TOKEN_PREFIX } from './config.js';
import { b64urlEncodeJson, bytesToB64url, b64urlToStr, b64urlDecodeJson, b64urlToBytes, strToB64url } from './util.js';

const encoder = new TextEncoder();

function decodeJwk(b64) {
  if (!b64) throw new Error('License key material is not configured');
  return JSON.parse(b64urlToStr(String(b64).trim()));
}

export async function importSigningKey(privateJwkB64) {
  const jwk = decodeJwk(privateJwkB64);
  return crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
}

export async function importVerifyKey(publicJwkB64) {
  const jwk = decodeJwk(publicJwkB64);
  return crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
}

export function publicKeyFingerprint(publicJwkB64) {
  const jwk = decodeJwk(publicJwkB64);
  return String(jwk.x || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 12);
}

/**
 * Lifetime license token: CHL1.<base64url(payload)>.<base64url(ES256 signature)>.
 * The Worker is authoritative; the browser can verify the same token against the public key.
 */
export async function signLicense({ privateJwkB64, plan, email, orderId, issuedAt }) {
  const key = await importSigningKey(privateJwkB64);
  const payload = {
    v: 1,
    jti: orderId,
    plan,
    sub: email || '',
    order: orderId,
    iat: Math.floor(issuedAt / 1000),
    iss: 'crawlhalo',
  };
  const signingInput = `${TOKEN_PREFIX}.${b64urlEncodeJson(payload)}`;
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encoder.encode(signingInput));
  return `${signingInput}.${bytesToB64url(new Uint8Array(signature))}`;
}

export async function verifyLicenseToken(token, publicJwkB64) {
  if (typeof token !== 'string') return { valid: false, reason: 'missing' };
  const trimmed = token.trim();
  if (trimmed.length < 40 || trimmed.length > 2048) return { valid: false, reason: 'malformed' };
  const parts = trimmed.split('.');
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) return { valid: false, reason: 'malformed' };

  let payload;
  try {
    payload = b64urlDecodeJson(parts[1]);
  } catch {
    return { valid: false, reason: 'malformed' };
  }
  if (!payload || payload.v !== 1 || payload.iss !== 'crawlhalo' || typeof payload.jti !== 'string' || !payload.jti) {
    return { valid: false, reason: 'malformed' };
  }

  try {
    const key = await importVerifyKey(publicJwkB64);
    const signature = b64urlToBytes(parts[2]);
    if (signature.length !== 64) return { valid: false, reason: 'bad_signature' };
    const ok = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      signature,
      encoder.encode(`${parts[0]}.${parts[1]}`),
    );
    if (!ok) return { valid: false, reason: 'bad_signature' };
  } catch {
    return { valid: false, reason: 'bad_signature' };
  }

  return { valid: true, payload };
}

// Kept for tests and for callers that want to build the signing input without signing.
export function licenseSigningInput(payload) {
  return `${TOKEN_PREFIX}.${strToB64url(JSON.stringify(payload))}`;
}
