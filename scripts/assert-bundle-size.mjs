// Fails when the built JavaScript outgrows its budget (gzip bytes), so a heavy import is noticed
// in the PR that adds it, not by players on a phone. Run after `vite build`.
// Raising BUDGET_GZIP_KB is allowed, as a stated decision in the PR that needs it.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET_GZIP_KB = Number(process.argv[2]);
const DIR = 'dist/assets';
const KB = 1024;

if (!Number.isFinite(BUDGET_GZIP_KB)) {
  console.error('usage: node scripts/assert-bundle-size.mjs <budget gzip KB>');
  process.exit(2);
}
const files = readdirSync(DIR).filter((f) => f.endsWith('.js'));
const total = files.reduce((sum, f) => sum + gzipSync(readFileSync(join(DIR, f))).length, 0);
const kb = Math.round(total / KB);
console.log(`JS ${kb} KB gzip across ${files.length} file(s), budget ${BUDGET_GZIP_KB} KB`);
if (kb > BUDGET_GZIP_KB) {
  console.error(`over budget by ${kb - BUDGET_GZIP_KB} KB`);
  process.exit(1);
}
