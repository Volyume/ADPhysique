#!/usr/bin/env node
/**
 * scripts/paper-render/referenceCheck.js (LOC-873, F-385)
 *
 * A stored before-and-after reference for the paper-render harness. A render run
 * writes <phone dir>/manifest.json (phoneSet.js): per screen and variant, what
 * the render shows (state), whether it drew at all (error) and how tall the page
 * is. This turns one run into a small committed reference, and compares a later
 * run with it, so a screen that stopped drawing, went blank, or grew or shrank
 * far more than a change should is named instead of being found by eye.
 *
 *   node scripts/paper-render/referenceCheck.js record  <manifest.json|report-data.json> <reference.json> --set=412
 *   node scripts/paper-render/referenceCheck.js compare <manifest.json|report-data.json> <reference.json> [--tolerance=0.08]
 *
 * The input is either phoneSet.js's manifest.json (after a full run with Chromium) or
 * the Jest stage's own report-data.json (<scratch>/paper-render-work/report-data.json,
 * about four minutes and no Chromium): per screen, did it mount, how tall is the page
 * the converter built, and is it a spinner with nothing behind it. The second is what
 * fits a shared server; the state it can see is the coarser content, loading or error.
 *
 * `--set` names the conditions the run was made under (width, text scale, theme:
 * "412", "360-fs2", "412-light"), written into the reference so a run is never
 * compared with a reference made under other conditions.
 *
 * compare exits 1 when any screen: is in the reference and missing now; drew
 * before and does not now (error appeared); changed state (content -> empty,
 * loading, error); or changed height by more than the tolerance (default 8%).
 * New screens are listed and do not fail. Exit 2 for a bad call or a set mismatch.
 *
 * It compares what the manifest records and nothing else: not a pixel, not a
 * colour, not alignment. It does not replace the pair sheet (production render
 * beside the approved frame) or the clip check (clipCheck.js); it says WHICH
 * screens moved so those are looked at. No performance baseline is stored: render
 * time on this shared server is load, not the app; cold start, keystroke cost and
 * frame timing are measured on a device (register row F-118, piece 18).
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const keyOf = (row) => `${row.screen}|${row.variant || 'default'}`;

/**
 * Rows in the manifest shape, from either file. A report-data.json (an object with a
 * `screens` list) is read the way phoneSet.js's first reading does: not mounted is an
 * error, a spinner with under 120 characters of text is loading, anything else content.
 * @param {any} input the parsed file
 */
function rowsOf(input) {
  if (Array.isArray(input)) return input;
  if (!input || !Array.isArray(input.screens)) throw new Error('Not a manifest.json (an array) or a report-data.json (an object with `screens`).');
  return input.screens.map((s) => {
    const sig = s.signals || { spinners: 0, textLength: 0 };
    let state = 'content';
    if (!s.mounted) state = 'error';
    else if (sig.spinners > 0 && sig.textLength < 120) state = 'loading';
    return {
      screen: s.name, variant: s.variant || 'default', state,
      file: s.mounted ? 'mounted' : null, error: s.mounted ? null : (s.error || 'did not mount'),
      heightPx: s.pageHeightPx == null ? null : s.pageHeightPx,
    };
  });
}

/**
 * @param {Array<{screen:string,variant?:string,state?:string,error?:string|null,heightPx?:number|null,file?:string|null}>} manifest
 * @param {string} set the run's conditions, e.g. "412"
 */
function summarise(manifest, set) {
  const screens = {};
  for (const row of manifest) {
    screens[keyOf(row)] = {
      state: row.state || 'content',
      drew: !!row.file && !row.error,
      heightPx: row.heightPx == null ? null : Math.round(row.heightPx),
    };
  }
  return { set, count: Object.keys(screens).length, screens: Object.fromEntries(Object.entries(screens).sort(([a], [b]) => a.localeCompare(b))) };
}

/**
 * @param {ReturnType<typeof summarise>} now
 * @param {ReturnType<typeof summarise>} reference
 * @param {number} [tolerance] fraction a height may change by
 * @returns {{ failures: string[], added: string[] }}
 */
function compareRuns(now, reference, tolerance = 0.08) {
  const failures = [];
  const added = Object.keys(now.screens).filter((k) => !(k in reference.screens));
  for (const [k, before] of Object.entries(reference.screens)) {
    const after = now.screens[k];
    if (!after) { failures.push(`${k}: in the reference, missing from this run`); continue; }
    if (before.drew && !after.drew) { failures.push(`${k}: drew before, does not draw now`); continue; }
    if (before.state !== after.state) failures.push(`${k}: state ${before.state} -> ${after.state}`);
    if (before.heightPx && after.heightPx) {
      const change = Math.abs(after.heightPx - before.heightPx) / before.heightPx;
      if (change > tolerance) failures.push(`${k}: height ${before.heightPx} -> ${after.heightPx} px (${(change * 100).toFixed(1)}%, over ${(tolerance * 100).toFixed(0)}%)`);
    }
  }
  return { failures, added };
}

function main(argv) {
  const args = argv.slice(2);
  const [cmd, manifestPath, refPath] = args.filter((a) => !a.startsWith('--'));
  const opt = (n) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : null; };
  if (!['record', 'compare'].includes(cmd) || !manifestPath || !refPath) {
    console.error('Usage: referenceCheck.js record|compare <manifest.json> <reference.json> [--set=412] [--tolerance=0.08]');
    return 2;
  }
  const manifest = rowsOf(JSON.parse(fs.readFileSync(manifestPath, 'utf8')));
  if (cmd === 'record') {
    const set = opt('set');
    if (!set) { console.error('record needs --set=<conditions>, e.g. --set=412'); return 2; }
    const ref = summarise(manifest, set);
    fs.mkdirSync(path.dirname(path.resolve(refPath)), { recursive: true });
    fs.writeFileSync(refPath, `${JSON.stringify(ref, null, 2)}\n`);
    console.log(`Recorded ${ref.count} screens for set "${set}" in ${refPath}.`);
    return 0;
  }
  const reference = JSON.parse(fs.readFileSync(refPath, 'utf8'));
  const now = summarise(manifest, opt('set') || reference.set);
  if (now.set !== reference.set) { console.error(`Set mismatch: this run is "${now.set}", the reference is "${reference.set}". Compare like with like.`); return 2; }
  const { failures, added } = compareRuns(now, reference, opt('tolerance') ? Number(opt('tolerance')) : 0.08);
  console.log(`Compared ${Object.keys(reference.screens).length} screens (set "${reference.set}"): ${failures.length} moved, ${added.length} new.`);
  for (const f of failures) console.log(`  ${f}`);
  for (const a of added) console.log(`  new: ${a}`);
  console.log('Compares the manifest only (state, drawn or not, page height): not pixels, colour or alignment.');
  return failures.length ? 1 : 0;
}

if (require.main === module) process.exit(main(process.argv));

module.exports = { summarise, compareRuns, keyOf, rowsOf };
