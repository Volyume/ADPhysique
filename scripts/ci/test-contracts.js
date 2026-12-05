#!/usr/bin/env node
/**
 * scripts/ci/test-contracts.js (LOC-873, F-380)
 *
 * "About 890 tests read source files as text and 436 are guard tests, so
 * restructuring a screen breaks many tests that must be re-pointed deliberately
 * (never loosened)." This is the list a restructure starts from: for each source
 * file you name, every test that reads it as text, and every test that imports it.
 *
 *   node scripts/ci/test-contracts.js src/screens/HomeScreen.js
 *   node scripts/ci/test-contracts.js --json src/screens/HomeScreen.js src/components/Press.js
 *
 * A test "reads" a file when it opens it with fs.readFileSync (or readFile) and
 * the file's name or its path appears in the same test. A test "imports" it when
 * it requires or imports it. Guard tests (`*.guard.test.js`) are marked. Run it
 * BEFORE moving code, move each reading test to the new place on purpose, and
 * keep the assertion's strength: a pattern that guarded ED-safety hiding, calm
 * mode or consent stays at least as strict (CLAUDE.md section 2, D231 rule 5).
 *
 * It matches text; it does not run anything. It cannot see a source read through
 * a computed path, a file read by a shared helper, or a test that reads a
 * DIRECTORY of sources. Exit 0 always (it is a report); exit 2 for a bad call.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');

function walkTests(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === '.paperclip' || e.name === '.claude') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkTests(p, out);
    else if (/\.test\.js$/.test(e.name)) out.push(p);
  }
  return out;
}

/** @returns {{ reads: string[], imports: string[] }} test files (repo-relative) that read or import `target` */
function contractsFor(target, tests, root = ROOT) {
  const base = path.basename(target).replace(/\.js$/, '');
  const noExt = target.replace(/\.js$/, '');
  const reads = []; const imports = [];
  const readsFs = /readFileSync|readFile\b|fs\.promises/;
  const nameRe = new RegExp(`['"\`/]${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\.js)?['"\`]`);
  for (const t of tests) {
    const text = fs.readFileSync(t, 'utf8');
    const r = path.relative(root, t).split(path.sep).join('/');
    const importsIt = new RegExp(`(?:from|require\\()\\s*['"][^'"]*/${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`).test(text);
    if (importsIt) imports.push(r);
    if (readsFs.test(text) && (nameRe.test(text) || text.includes(target) || text.includes(noExt))) reads.push(r);
  }
  return { reads: [...new Set(reads)].sort(), imports: [...new Set(imports)].sort() };
}

function main(argv) {
  const args = argv.slice(2);
  const json = args.includes('--json');
  const targets = args.filter((a) => !a.startsWith('--'));
  if (!targets.length) { console.error('Usage: node scripts/ci/test-contracts.js [--json] <source file> [...]'); return 2; }
  const tests = walkTests(path.join(ROOT, 'src'));
  const report = Object.fromEntries(targets.map((t) => [t, contractsFor(t, tests)]));
  if (json) { console.log(JSON.stringify(report, null, 2)); return 0; }
  for (const [t, { reads, imports }] of Object.entries(report)) {
    console.log(`${t}: ${reads.length} test${reads.length === 1 ? '' : 's'} read it as text (${reads.filter((r) => /\.guard\.test\.js$/.test(r)).length} guards), ${imports.length} import it`);
    for (const r of reads) console.log(`  reads    ${r}${/\.guard\.test\.js$/.test(r) ? '  [guard]' : ''}`);
  }
  console.log('\nNot covered: a path built at run time, a source read through a shared helper, a test that reads a whole directory.');
  return 0;
}

if (require.main === module) process.exit(main(process.argv));

module.exports = { contractsFor, walkTests };
