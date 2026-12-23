/**
 * scripts/paper-render/coverageCheck.js
 *
 * The state-coverage index (docs/design/render-coverage/state-coverage.json): what builds it, what checks it and what
 * compares two of them. Pure functions over plain objects, plus a small CLI. No Jest, no React, no app imports, so
 * src/__tests__/renderCoverage.guard.test.js can require it in the normal suite without running the harness.
 *
 *   node scripts/paper-render/coverageCheck.js merge <scratch> <out.json>   results of each appearance -> one index
 *   node scripts/paper-render/coverageCheck.js check [index.json]          is every screen x state x appearance there?
 *   node scripts/paper-render/coverageCheck.js diff <committed> <fresh>    which screen, state and appearance differ
 *
 * An entry is `{ frame: <hash> }` (a picture that differs from the screen's full-account picture, or is that picture)
 * or `{ sameAs: 'full' }` (byte-identical HTML to it, so the state does not change what is drawn there). A mount that
 * failed is `{ mounted: false, error }`, which the check refuses.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const STATE_NAMES = Object.freeze(['full', 'empty', 'loading', 'error', 'offline', 'calm', 'flag', 'paused', 'firstWeek']);
const APPEARANCES = Object.freeze(['dark', 'light', 'fs2']);
const INDEX_PATH = path.resolve(__dirname, '..', '..', 'docs', 'design', 'render-coverage', 'state-coverage.json');

function countsFor(screens, coverage) {
  const perAppearance = {};
  for (const a of APPEARANCES) perAppearance[a] = { frames: 0, sameAsFull: 0, failed: 0 };
  const screensChangedByState = {};
  for (const state of STATE_NAMES) {
    if (state === 'full') continue;
    screensChangedByState[state] = {};
    for (const a of APPEARANCES) screensChangedByState[state][a] = 0;
  }
  for (const screen of screens) {
    for (const state of STATE_NAMES) {
      for (const a of APPEARANCES) {
        const e = coverage[screen]?.[state]?.[a];
        if (!e) continue;
        if (e.frame) perAppearance[a].frames += 1;
        else if (e.sameAs) perAppearance[a].sameAsFull += 1;
        else perAppearance[a].failed += 1;
        if (state !== 'full' && e.frame) screensChangedByState[state][a] += 1;
      }
    }
  }
  return { screens: screens.length, states: STATE_NAMES.length, appearances: APPEARANCES.length, perAppearance, screensChangedByState };
}

/**
 * @param {Array<{appearance: string, screens: string[], results: object}>} runs one per appearance, as the harness wrote them
 * @returns the index. An appearance that was not run has no entries at all (the check then says so).
 */
function buildIndex(runs) {
  const screens = [...new Set(runs.flatMap((r) => r.screens))].sort();
  const coverage = {};
  for (const screen of screens) {
    coverage[screen] = {};
    for (const state of STATE_NAMES) {
      coverage[screen][state] = {};
      for (const a of APPEARANCES) {
        const run = runs.find((r) => r.appearance === a);
        const r = run?.results?.[screen]?.[state];
        if (!r) continue;
        let entry;
        if (!r.mounted) entry = { mounted: false, error: String(r.error || '').split('\n')[0] };
        else if (r.sameAs === 'full') entry = { sameAs: 'full' };
        else entry = { frame: r.hash };
        coverage[screen][state][a] = entry;
      }
    }
  }
  return {
    note: 'Written by scripts/paper-render (state coverage). Do not edit by hand: see scripts/paper-render/README.md, "State coverage".',
    screens,
    summary: countsFor(screens, coverage),
    coverage,
  };
}

/** @returns {string[]} every problem, one line each; [] when the index covers `registered` completely. */
function checkCoverage(index, registered) {
  const problems = [];
  if (!index || typeof index.coverage !== 'object' || !Array.isArray(index.screens)) return ['the index is missing or is not a state-coverage index'];
  const known = new Set(registered);
  const stale = new Set([...index.screens, ...Object.keys(index.coverage)].filter((s) => !known.has(s)));
  for (const s of stale) problems.push(`${s}: in the index but no longer registered in the navigator`);
  for (const screen of registered) {
    const entry = index.coverage[screen];
    if (!entry || !index.screens.includes(screen)) {
      problems.push(`${screen}: registered in the navigator but missing from the index`);
      continue;
    }
    for (const state of STATE_NAMES) {
      if (!entry[state]) { problems.push(`${screen} / ${state}: no entry for this state`); continue; }
      for (const a of APPEARANCES) {
        const e = entry[state][a];
        const where = `${screen} / ${state} / ${a}`;
        if (!e) problems.push(`${where}: no frame for this appearance`);
        else if (e.mounted === false) problems.push(`${where}: did not mount (${e.error})`);
        else if (typeof e.frame === 'string' && e.frame && e.sameAs === undefined) continue;
        else if (e.sameAs === 'full' && e.frame === undefined && state !== 'full') continue;
        else problems.push(`${where}: neither a frame nor the same as full (${JSON.stringify(e)})`);
      }
    }
  }
  return problems;
}

/** @returns {string[]} every screen x state x appearance whose entry differs between the two indexes. */
function diffIndex(committed, fresh) {
  const out = [];
  const screens = [...new Set([...Object.keys(committed?.coverage || {}), ...Object.keys(fresh?.coverage || {})])].sort();
  const show = (e) => (!e ? 'none' : e.mounted === false ? `failed (${e.error})` : e.sameAs ? 'same as full' : `frame ${e.frame}`);
  for (const screen of screens) {
    for (const state of STATE_NAMES) {
      for (const a of APPEARANCES) {
        const was = show(committed?.coverage?.[screen]?.[state]?.[a]);
        const now = show(fresh?.coverage?.[screen]?.[state]?.[a]);
        if (was !== now) out.push(`${screen} / ${state} / ${a}: committed ${was}, now ${now}`);
      }
    }
  }
  return out;
}

/** One screen per block, one state per line, so a change to the index reads as a short diff. */
function formatIndex(index) {
  const lines = ['{', `  "note": ${JSON.stringify(index.note)},`, `  "screens": ${JSON.stringify(index.screens)},`,
    `  "summary": ${JSON.stringify(index.summary)},`, '  "coverage": {'];
  index.screens.forEach((screen, i) => {
    lines.push(`    ${JSON.stringify(screen)}: {`);
    STATE_NAMES.forEach((state, j) => {
      lines.push(`      ${JSON.stringify(state)}: ${JSON.stringify(index.coverage[screen][state])}${j < STATE_NAMES.length - 1 ? ',' : ''}`);
    });
    lines.push(`    }${i < index.screens.length - 1 ? ',' : ''}`);
  });
  lines.push('  }', '}', '');
  return lines.join('\n');
}

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

function main(argv) {
  const [command, a, b] = argv;
  if (command === 'merge' && a && b) {
    const runs = APPEARANCES.map((x) => path.join(a, 'state-renders', x, 'results.json')).filter((f) => fs.existsSync(f)).map(readJson);
    const partial = runs.filter((r) => r.partial);
    if (partial.length) throw new Error('a run made with PAPER_RENDER_ONLY cannot be merged into an index');
    fs.mkdirSync(path.dirname(path.resolve(b)), { recursive: true });
    const index = buildIndex(runs);
    fs.writeFileSync(b, formatIndex(index), 'utf8');
    console.log(`[coverage] ${b}: ${index.screens.length} screens, appearances ${runs.map((r) => r.appearance).join(', ') || 'none'}`);
    console.log(JSON.stringify(index.summary, null, 2));
    return 0;
  }
  if (command === 'check') {
    const { registeredScreens } = require('./registry');
    const problems = checkCoverage(readJson(a || INDEX_PATH), registeredScreens().screens.map((s) => s.component));
    problems.forEach((p) => console.log(p));
    console.log(`[coverage] ${problems.length} problem(s)`);
    return problems.length ? 1 : 0;
  }
  if (command === 'diff' && a && b) {
    const lines = diffIndex(readJson(a), readJson(b));
    lines.forEach((l) => console.log(l));
    console.log(`[coverage] ${lines.length} difference(s)`);
    return lines.length ? 1 : 0;
  }
  console.error('usage: coverageCheck.js merge <scratch> <out.json> | check [index.json] | diff <committed> <fresh>');
  return 2;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { STATE_NAMES, APPEARANCES, INDEX_PATH, buildIndex, checkCoverage, diffIndex, formatIndex };
