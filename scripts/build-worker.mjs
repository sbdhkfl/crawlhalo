// Bundles the Cloudflare Worker (src/worker.js + src/app.js + src/lib/*) into dist/worker.js
// so `wrangler deploy` can ship a single self-contained ES module.
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
import { statSync } from 'node:fs';

await mkdir('dist', { recursive: true });
const result = await build({
  entryPoints: ['src/worker.js'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  conditions: ['worker', 'browser'],
  outfile: 'dist/worker.js',
  legalComments: 'none',
  logLevel: 'warning',
  metafile: true,
});

if (result.warnings.length) {
  for (const warning of result.warnings) console.warn(`[build:worker] warning: ${warning.text}`);
}
const size = statSync('dist/worker.js').size;
console.log(`[build:worker] dist/worker.js built (${(size / 1024).toFixed(1)} KB)`);
