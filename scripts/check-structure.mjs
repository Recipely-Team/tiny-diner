// Structure gate (docs/architecture.md): Clean Architecture layers, the same idea as the Recipely app.
//   domain          pure rules and data — no three.js, no DOM, imports only domain
//   application     state and use cases — ports for the outside world, imports domain + application
//   infrastructure  adapters (HTTP, WebSocket, postMessage, Web Audio, localStorage) — implements ports
//   presentation    three.js world, HUD, screens, input, loop — reaches infrastructure only through
//                   the composition root (src/composition.ts)
// Run: node scripts/check-structure.mjs (npm run check:structure). Exit 1 on any violation.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC = new URL('../src/', import.meta.url).pathname;
const LAYERS = ['domain', 'application', 'infrastructure', 'presentation'];
const MAY_IMPORT = {
  domain: ['@domain/'],
  application: ['@domain/', '@application/'],
  infrastructure: ['@domain/', '@application/'],
  presentation: ['@domain/', '@application/', '@presentation/', '@root/composition', 'three', '@fontsource/'],
};
/** Browser and engine globals the inner layers must not touch (timers are fine). */
const IMPURE = /\b(window|document|localStorage|sessionStorage|fetch|location|navigator|requestAnimationFrame|WebSocket|THREE)\b/;
const MAX_LINES = 300;
/** Files allowed over MAX_LINES — this list only shrinks (emptied 2026-11-23 by the Diner split). */
const KNOWN_DEBT = new Set([]);

const files = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : f.endsWith('.ts') ? [join(dir, f)] : []));
const problems = [];
for (const path of files(SRC)) {
  const rel = relative(SRC, path);
  const layer = rel.split('/')[0];
  const text = readFileSync(path, 'utf8');
  const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const imports = [...code.matchAll(/(?:from|import)\s+'([^']+)'/g)].map((m) => m[1]);
  for (const spec of imports) {
    if (spec.startsWith('../')) problems.push(`${rel}: relative parent import '${spec}' — use the layer alias`);
    if (!LAYERS.includes(layer) || spec.startsWith('./')) continue;
    if (!MAY_IMPORT[layer].some((ok) => spec === ok || spec.startsWith(ok))) problems.push(`${rel}: ${layer} may not import '${spec}'`);
  }
  // String contents (i18n keys such as 'hint.fetch') are not code.
  const bare = code.replace(/'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g, "''");
  if ((layer === 'domain' || layer === 'application') && IMPURE.test(bare)) problems.push(`${rel}: ${layer} must stay pure (found ${bare.match(IMPURE)[0]})`);
  const lines = text.split('\n').length;
  if (layer === 'presentation' && !rel.startsWith('presentation/i18n/locales/') && lines > MAX_LINES && !KNOWN_DEBT.has(rel)) problems.push(`${rel}: ${lines} lines (max ${MAX_LINES}) — split it`);
  if (KNOWN_DEBT.has(rel) && lines <= MAX_LINES) problems.push(`${rel}: now under ${MAX_LINES} lines — remove it from KNOWN_DEBT`);
}
if (problems.length > 0) {
  console.error(`check:structure — ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log('check:structure — ok');
