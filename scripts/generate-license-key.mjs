#!/usr/bin/env node
// Generates an ECDSA P-256 (ES256) key pair for signing CrawlHalo licenses.
//
// Usage:
//   node scripts/generate-license-key.mjs                    # print JSON (contains the PRIVATE key)
//   node scripts/generate-license-key.mjs --write-dev-vars   # write fresh dev keys to .dev.vars
//
// The private key is a bearer secret: anyone who has it can mint licenses. Keep it out of git.
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const args = new Set(process.argv.slice(2));
const encode = (value) => Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');

const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const publicJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
const publicB64 = encode(publicJwk);
const privateB64 = encode(privateJwk);

if (args.has('--write-dev-vars')) {
  const target = path.resolve('.dev.vars');
  if (existsSync(target) && !args.has('--force')) {
    console.error('.dev.vars already exists. Re-run with --force to overwrite it (this invalidates local dev licenses).');
    process.exit(1);
  }
  writeFileSync(
    target,
    [
      '# Local development only. Never commit this file. Generate with: node scripts/generate-license-key.mjs --write-dev-vars --force',
      `LICENSE_PRIVATE_JWK_B64=${privateB64}`,
      `LICENSE_PUBLIC_JWK_B64=${publicB64}`,
      '',
    ].join('\n'),
    'utf8',
  );
  console.log(`Wrote .dev.vars with a fresh dev signing key (key id ${publicJwk.x.slice(0, 12)}).`);
  console.log(`Public key (for reference): ${publicB64}`);
} else {
  console.log(JSON.stringify({ privateB64, publicB64, publicJwk }, null, 2));
}
