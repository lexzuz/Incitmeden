#!/usr/bin/env node
/**
 * verify-offline-build.mjs
 *
 * Post-build smoke test for offline correctness.  Run it after `pnpm build`:
 *
 *   node scripts/verify-offline-build.mjs
 *
 * It inspects the generated sw.js to confirm the Workbox pre-cache manifest
 * contains every asset class the app needs to start fully offline:
 *   - index.html (app shell entry point)
 *   - At least one JavaScript bundle
 *   - At least one CSS file
 *   - At least one woff2 font (self-hosted Inter — no network required for text)
 *
 * Exit code 0 = all checks pass.  Non-zero = something is missing.
 */

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const SW_PATH = resolve(__dir, '..', 'dist', 'public', 'sw.js');

// ── 1. Service worker file must exist ────────────────────────────────────────
if (!existsSync(SW_PATH)) {
  console.error('✗ dist/public/sw.js not found — run `pnpm build` first');
  process.exit(1);
}

const swSource = readFileSync(SW_PATH, 'utf8');

// ── 2. Extract all pre-cached URLs ───────────────────────────────────────────
// Workbox serialises the manifest as:  {url:"...",revision:"..."}
// The build output is minified, so object keys are unquoted: url:"..."
const urlMatches = [...swSource.matchAll(/\burl:"([^"]+)"/g)].map(m => m[1]);

if (urlMatches.length === 0) {
  console.error('✗ No pre-cache entries found in sw.js — Workbox config may be broken');
  process.exit(1);
}

console.log(`ℹ  Found ${urlMatches.length} pre-cache entries in sw.js\n`);

// ── 3. Required asset checks ──────────────────────────────────────────────────
const checks = [
  {
    label: 'index.html is pre-cached (app shell entry point)',
    pass: urlMatches.some(u => u === 'index.html' || u.endsWith('/index.html')),
  },
  {
    label: 'At least one JavaScript bundle is pre-cached',
    pass: urlMatches.some(u => u.endsWith('.js') && !u.includes('sw.js') && !u.includes('workbox')),
  },
  {
    label: 'At least one CSS file is pre-cached',
    pass: urlMatches.some(u => u.endsWith('.css')),
  },
  {
    label: 'At least one woff2 font is pre-cached (no network needed for text rendering)',
    pass: urlMatches.some(u => u.endsWith('.woff2')),
  },
];

let failed = 0;
for (const { label, pass } of checks) {
  if (pass) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failed++;
  }
}

console.log('');

if (failed > 0) {
  console.error(`${failed} offline-build check(s) failed.`);
  process.exit(1);
} else {
  console.log('All offline-build checks passed — the app shell is ready for offline use.');
}
