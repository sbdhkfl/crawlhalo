import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { signLicense, verifyLicenseToken, publicKeyFingerprint } from '../../src/lib/license.js';
import { b64urlEncodeJson, b64urlToBytes, strToB64url } from '../../src/lib/util.js';

function makeKeys() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  return {
    privateJwkB64: b64urlEncodeJson(privateKey.export({ format: 'jwk' })),
    publicJwkB64: b64urlEncodeJson(publicKey.export({ format: 'jwk' })),
  };
}

test('signs and verifies a lifetime ES256 license token', async () => {
  const keys = makeKeys();
  const token = await signLicense({
    privateJwkB64: keys.privateJwkB64,
    plan: 'agency',
    email: 'buyer@example.com',
    orderId: 'a'.repeat(32),
    issuedAt: 1_800_000_000_000,
  });
  assert.match(token, /^CHL1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);

  const result = await verifyLicenseToken(token, keys.publicJwkB64);
  assert.equal(result.valid, true);
  assert.equal(result.payload.v, 1);
  assert.equal(result.payload.plan, 'agency');
  assert.equal(result.payload.sub, 'buyer@example.com');
  assert.equal(result.payload.jti, 'a'.repeat(32));
  assert.equal(result.payload.iat, 1_800_000_000);
  assert.equal(result.payload.iss, 'crawlhalo');
  assert.equal(result.payload.exp, undefined, 'licenses are lifetime and must not expire');
  assert.equal(publicKeyFingerprint(keys.publicJwkB64).length, 12);
});

test('rejects tampered, truncated, malformed, and wrong-key tokens', async () => {
  const keys = makeKeys();
  const other = makeKeys();
  const token = await signLicense({
    privateJwkB64: keys.privateJwkB64,
    plan: 'solo',
    email: '',
    orderId: 'b'.repeat(32),
    issuedAt: Date.now(),
  });
  const [prefix, payloadPart, sigPart] = token.split('.');

  const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
  const upgraded = { ...payload, plan: 'agency' };
  const tamperedPayload = `${prefix}.${strToB64url(JSON.stringify(upgraded))}.${sigPart}`;
  assert.equal((await verifyLicenseToken(tamperedPayload, keys.publicJwkB64)).valid, false);

  const badSig = `${prefix}.${payloadPart}.${sigPart.slice(0, -2)}AA`;
  assert.equal((await verifyLicenseToken(badSig, keys.publicJwkB64)).valid, false);
  assert.equal((await verifyLicenseToken(token.slice(0, -4), keys.publicJwkB64)).valid, false);
  assert.equal((await verifyLicenseToken(token, other.publicJwkB64)).valid, false);
  assert.equal((await verifyLicenseToken('', keys.publicJwkB64)).valid, false);
  assert.equal((await verifyLicenseToken('CHL1.abc.def', keys.publicJwkB64)).valid, false);
  assert.equal((await verifyLicenseToken(null, keys.publicJwkB64)).valid, false);
  assert.equal((await verifyLicenseToken(`${prefix}.${payloadPart}.${bytesToB64(sigPart)}`, keys.publicJwkB64)).valid, false);
});

function bytesToB64(value) {
  // A syntactically valid base64url string of the right length but not a real signature.
  return 'A'.repeat(Math.ceil((value.length * 3) / 4));
}
