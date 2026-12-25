/**
 * functionsRegion.guard.test.js - EU data rule: every Edge Function call names
 * the region. Without it Supabase runs the function nearest the caller, which
 * for someone outside Europe is outside the EU.
 *
 * Source is read as text. Each call's argument text (up to the matching closing
 * bracket) must carry the shared constant. A raw request to the functions path
 * would need the x-region header instead; the app has none, and one is refused
 * here until it sends that header.
 */
const fs = require('fs');
const path = require('path');
const { FUNCTIONS_REGION } = require('../lib/functionsRegion');

const SRC = path.resolve(__dirname, '..');
const CALL = /functions\s*\??\.\s*invoke\s*\(/g;

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(full);
    return entry.name.endsWith('.js') && !entry.name.endsWith('.test.js') ? [full] : [];
  });
}

/** The text between the bracket just before `start` and the one that closes it. */
function argumentText(source, start) {
  let depth = 1;
  let i = start;
  for (; i < source.length && depth > 0; i += 1) {
    if (source[i] === '(') depth += 1;
    else if (source[i] === ')') depth -= 1;
  }
  return source.slice(start, i - 1);
}

const FILES = sourceFiles(SRC).map((full) => ({
  name: `src/${path.relative(SRC, full).split(path.sep).join('/')}`,
  source: fs.readFileSync(full, 'utf8'),
}));

test('the region is in the EU (London and Zurich are not)', () => {
  expect(['eu-west-1', 'eu-west-3', 'eu-central-1']).toContain(FUNCTIONS_REGION);
});

test('every Edge Function call names the region', () => {
  let calls = 0;
  const offenders = [];
  for (const { name, source } of FILES) {
    for (const match of source.matchAll(CALL)) {
      calls += 1;
      const args = argumentText(source, match.index + match[0].length);
      if (!/\bregion:\s*FUNCTIONS_REGION\b/.test(args)) {
        const line = source.slice(0, match.index).split('\n').length;
        offenders.push(`${name}:${line} lacks region: FUNCTIONS_REGION`);
      }
    }
  }
  expect(calls).toBeGreaterThan(0);
  expect(offenders).toEqual([]);
});

test('a raw request to the functions path sends x-region', () => {
  const offenders = FILES
    .filter(({ source }) => source.includes('functions/v1'))
    .filter(({ source }) => !/['"]x-region['"]\s*:\s*FUNCTIONS_REGION\b/.test(source))
    .map(({ name }) => `${name} calls functions/v1 without 'x-region': FUNCTIONS_REGION`);
  expect(offenders).toEqual([]);
});
