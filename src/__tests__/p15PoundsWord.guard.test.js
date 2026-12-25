/**
 * LOC-872 (LOC-855 piece 15), row F-424, the pounds part: the ONE word a person
 * reads for pounds is "lb", singular and plural ("1 lb", "70 lb"), the word the
 * approved kit writer `formatLoad`, the Settings Units labels and the P-15 style
 * guide (kg/lb/kcal/cm) already use. The STORED unit value stays 'lbs'
 * (database, store, sync, props, `units === 'lbs'` comparisons); only the text a
 * person reads changes.
 *
 * Two layers:
 *  1. Runtime: the shared writers (`kg`, `signedKg`, `kgByReps`, `setParts`,
 *     `formatWithUnit`) and the body-metrics writers print "lb" for a stored
 *     'lbs', never "lbs", and never a plural "lbs" for 1.5 lb or 70 lb.
 *  2. Source guard: no file under src/screens, src/components or src/lib writes
 *     the display word "lbs" inside a string or template (a figure then " lbs",
 *     a label, a placeholder, a plural ternary), while a comparison or a stored
 *     value ('lbs' after ===, !==, value:, in the stored-unit lists) is allowed.
 *     The pattern has its own self-test below, so the guard cannot go blind.
 */
import fs from 'fs';
import path from 'path';

import { kg, signedKg, kgByReps, setParts, formatWithUnit, unitLabel, NBSP } from '../lib/format';
import {
  formatWeightAmount,
  formatWeightRatePerWeek,
  weightChartUnitLabel,
  weightChartTooltipTitle,
} from '../lib/bodyMetricsDisplay';
import { lastWorkoutRow } from '../lib/home/lastWorkoutRow';
import { describeSet } from '../lib/sessionSetFormat';
import { formatBodyWeight, formatBodyWeightShort, formatBodyWeightRate, bodyWeightUnitLabel } from '../lib/units';
import { trainingPillarCopy } from '../lib/progress/pillars';

describe('the one display word for pounds is "lb" (runtime)', () => {
  test('unitLabel maps the stored value to the display word and leaves everything else alone', () => {
    expect(unitLabel('lbs')).toBe('lb');
    expect(unitLabel('lb')).toBe('lb');
    expect(unitLabel('kg')).toBe('kg');
    expect(unitLabel(undefined)).toBe('kg');
    expect(unitLabel('st')).toBe('st');
  });

  test('kg() and signedKg() print "lb" for stored lbs, singular and plural', () => {
    // F-174: values are STORED kilograms, converted to pounds at the producer (31.751 kg is 70 lb).
    expect(kg(31.751, { units: 'lbs' })).toBe(`70${NBSP}lb`);
    expect(kg(0.4536, { units: 'lbs' })).toBe(`1${NBSP}lb`);
    expect(kg(72.5, { units: 'kg' })).toBe(`72.5${NBSP}kg`);
    expect(signedKg(1.134, { units: 'lbs' })).toBe(`+2.5${NBSP}lb`);
    expect(signedKg(-1.134, { units: 'lbs' })).toBe(`−2.5${NBSP}lb`);
  });

  test('kgByReps() and setParts() print "70 lb × 8" for stored lbs', () => {
    expect(kgByReps(31.751, 8, { units: 'lbs' })).toBe(setParts(31.751, 8, { units: 'lbs' }).text);
    expect(kgByReps(31.751, 8, { units: 'lbs' })).toMatch(/^70\u00A0lb\s?\u00D7\s?8$/);
    const parts = setParts(31.751, 8, { units: 'lbs' });
    expect(parts.unit).toBe('lb');
    expect(parts.text).not.toMatch(/lbs/);
    expect(setParts(40, 8, { units: 'lbs', assisted: true }).unit).toBe('lb assistance');
    expect(setParts(72.5, 8).unit).toBe('kg');
  });

  test('formatWithUnit() writes the display word whatever the caller passed', () => {
    expect(formatWithUnit('12,400', 'lbs')).toBe(`12,400${NBSP}lb`);
    expect(formatWithUnit('12,400', 'kg')).toBe(`12,400${NBSP}kg`);
  });

  test('the body-metrics writers: 1 lb, 82.5 lb and the stone case', () => {
    // 0.45359237 kg is one pound.
    expect(formatWeightAmount(0.45359237, 'lbs')).toBe('1 lb');
    expect(formatWeightAmount(82.5 / 2.2046226218, 'lbs')).toBe('83 lb');
    expect(formatWeightAmount(0.7 / 2.2046226218, 'lbs')).toBe('0.7 lb');
    // A stone or more in stone units keeps its shape: "11 st 4.5 lb".
    const stoneCase = formatWeightAmount((11 * 14 + 4.5) / 2.2046226218, 'st');
    expect(stoneCase).toBe('11 st 4.5 lb');
    expect(formatWeightAmount((11 * 14 + 1) / 2.2046226218, 'st')).toBe('11 st 1 lb');
    expect(formatWeightRatePerWeek(0.3 / 2.2046226218, 'lbs')).toBe('0.3 lb a week');
    expect(formatWeightRatePerWeek(1 / 2.2046226218, 'lbs')).toBe('1 lb a week');
    expect(weightChartUnitLabel('lbs')).toBe('lb');
    expect(weightChartTooltipTitle(82.5 / 2.2046226218, 'lbs')).toBe('82.5 lb');
    expect(weightChartTooltipTitle(80, 'kg')).toBe('80 kg');
  });

  test('the shared body-weight writers in units.js read "lb" too (text only; the conversion is untouched)', () => {
    const kg82 = 82.5 / 2.2046226218;
    expect(formatBodyWeight(kg82, 'lbs')).toBe('83 lb');
    expect(formatBodyWeightShort(kg82, 'lbs')).toBe('83 lb');
    expect(formatBodyWeight((11 * 14 + 4) / 2.2046226218, 'st')).toBe('11 st 4 lb');
    expect(formatBodyWeight((11 * 14 + 1) / 2.2046226218, 'st')).toBe('11 st 1 lb');
    expect(formatBodyWeightRate(0.9 / 2.2046226218, 'lbs')).toBe('+0.9 lb a week');
    expect(bodyWeightUnitLabel('lbs')).toBe('lb');
    expect(bodyWeightUnitLabel('st')).toBe('st / lb');
  });

  test('a logged set and a pillar line read "lb"', () => {
    expect(JSON.stringify(describeSet({ weight: 31.751, reps: 8, id: 's1' }, 'lbs', 'weight_reps'))).not.toMatch(/lbs/);
    expect(JSON.stringify(describeSet({ weight: 31.751, reps: 8, id: 's1' }, 'lbs', 'weight_reps'))).toMatch(/70.{1,8}lb/);
    const pillar = trainingPillarCopy({
      completedWorkoutCount: 3,
      summary: { trainedCount: 2, comparedCount: 2, improvedCount: 1, featuredBest: { exerciseName: 'Bench', weight: 31.751, reps: 5 } },
      lastSessionAt: Date.now(),
      unitsLabel: 'lbs',
    });
    expect(pillar.evidence).toBe('Bench 70 lb for 5 reps, a new personal best.');
  });

  test('the Home last-workout row writes tonnage in "lb"', () => {
    const row = lastWorkoutRow(
      { id: 'w1', startedAt: Date.now(), durationMinutes: 40 },
      Date.now(),
      { tonnage: 5624.545, setCount: 12, units: 'lbs' },
    );
    expect(row.facts).toContain(`12,400${NBSP}lb lifted`);
    expect(row.facts).not.toMatch(/lbs/);
  });
});

// ─── The source guard ──────────────────────────────────────────────────────

const SRC = path.resolve(__dirname, '..');
const ROOTS = ['screens', 'components', 'lib'];

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      if (name === '__tests__' || name === 'node_modules') continue;
      walk(full, out);
    } else if (/\.js$/.test(name) && !/\.test\.js$/.test(name)) {
      out.push(full);
    }
  }
  return out;
}

// The word as a whole word, so "lbsToKg", "kgToLbs" and "bodyWeightUnits" never match.
const LBS_WORD = /(^|[^A-Za-z0-9_])lbs(?![A-Za-z0-9_])/;
// A literal that is EXACTLY the stored value is fine after these: a comparison,
// a stored `value:`, the lists of stored units, and the normaliser that maps
// anything else to the stored domain (`units === 'lbs' ? 'lbs' : 'kg'`), whose
// result every display site feeds through unitLabel() or a shared writer.
// The text just before and just after an exact 'lbs' literal decide whether it
// is the stored value (allowed) or a label (flagged).
const STORED_BEFORE = [
  /[!=]==?\s*$/,          // units === 'lbs'
  /\bvalue:\s*$/,         // { value: 'lbs' }
  /\bunits:\s*$/,         // { units: 'lbs' } handed to a writer
  /\bbodyWeightUnits:\s*$/,
  /\breturn\s+$/,
  /\(\s*$/,               // setUnits('lbs')
  /\bformatLoad\([^)]*,\s*$/, // formatLoad(84, 'lbs'): the stored value handed to the approved writer
  /\[[^\]]*$/,            // ['st', 'kg', 'lbs']
  // LOC-1090 (F-174): the gym unit the logger hands to the one pounds-conversion helpers (lib/gymLoad.js, lib/plateMath)
  // and the stored `displayUnits` a record carries. The helpers convert kilograms and write "lb" at their producer.
  /\b(?:kgToEntryText|entryTextToKg|kgToUnit|barKgFor|plateCaption|showLoad|showSet|loadFigure)\(.*,\s*$/,
  /\bdisplayUnits:\s*(?:[\w.]+\s*\?\s*)?$/,
];
// units === 'lbs' ? 'lbs' : 'kg': the normaliser that maps anything else into
// the stored domain; its result goes through unitLabel() or a shared writer.
const NORMALISER = { before: /\?\s*$/, after: /^\s*:\s*(?:'kg'|\(|units)/ };
// A normaliser written straight into a slot a person reads is still a label.
const DISPLAY_SLOT = /(?<!\b(?:const|let)\s)\b(?:placeholder|label|title|unit|suffix|accessibilityLabel|caption|text)\s*[=:]\s*\{?\s*\(?\s*[\w.?]+\s*===\s*'lbs'\s*\?\s*'lbs'/;

// A small scanner for one line: every quoted literal, with a template's
// `${...}` expressions removed from its text and scanned in turn (so the
// literals INSIDE an expression are judged on their own, not as prose).
function literalsOf(code, out = []) {
  let i = 0;
  while (i < code.length) {
    const q = code[i];
    if (q !== "'" && q !== '"' && q !== '`') { i += 1; continue; }
    let text = '';
    let j = i + 1;
    while (j < code.length && code[j] !== q) {
      if (code[j] === '\\') { text += code[j + 1] ?? ''; j += 2; continue; }
      if (q === '`' && code[j] === '$' && code[j + 1] === '{') {
        let depth = 1;
        let k = j + 2;
        while (k < code.length && depth > 0) {
          if (code[k] === '{') depth += 1;
          else if (code[k] === '}') depth -= 1;
          k += 1;
        }
        literalsOf(code.slice(j + 2, k - 1), out);
        text += '\u0000';
        j = k;
        continue;
      }
      text += code[j];
      j += 1;
    }
    out.push({ text, raw: code.slice(i, j + 1), before: code.slice(0, i), after: code.slice(j + 1) });
    i = j + 1;
  }
  return out;
}

function isStoredUse({ text, before, after }, code) {
  if (text !== 'lbs') return false;
  if (STORED_BEFORE.some((re) => re.test(before))) return true;
  if (NORMALISER.before.test(before) && NORMALISER.after.test(after)) return !DISPLAY_SLOT.test(code);
  return false;
}

/** The offending literals on one line of source; [] when the line is clean. */
export function lbsDisplayHits(line) {
  // A search-keyword list is typed by the person, never shown to them.
  if (/\bwords:\s*'/.test(line)) return [];
  const code = line.replace(/^\s*(\/\/|\*|\/\*).*$/, '').replace(/\s\/\/\s.*$/, '');
  return literalsOf(code)
    .filter((lit) => LBS_WORD.test(lit.text))
    .filter((lit) => !isStoredUse(lit, code))
    .map(({ raw }) => raw);
}

describe('source guard: no file writes "lbs" as a word a person reads', () => {
  test('the pattern flags a display "lbs" and allows a stored one (self-test)', () => {
    // Display uses: all flagged.
    expect(lbsDisplayHits("const t = `${n} lbs a week`;")).toHaveLength(1);
    expect(lbsDisplayHits("{ label: 'lbs', value: 'lbs' },")).toHaveLength(1);
    expect(lbsDisplayHits("{ label: 'Stone+lbs', value: 'st' },")).toHaveLength(1);
    expect(lbsDisplayHits('placeholder="e.g. 0 lbs"')).toHaveLength(1);
    expect(lbsDisplayHits("placeholder={units === 'lbs' ? 'lbs' : 'kg'}")).toHaveLength(1);
    expect(lbsDisplayHits("return `${stone} st ${rest} ${rest === 1 ? 'lb' : 'lbs'}`;")).toHaveLength(1);
    expect(lbsDisplayHits("unit: 'lbs',")).toHaveLength(1);
    // Stored values and comparisons: allowed.
    expect(lbsDisplayHits("if (units === 'lbs') return 5;")).toEqual([]);
    expect(lbsDisplayHits("{ value: 'lbs', label: 'lb' },")).toEqual([]);
    expect(lbsDisplayHits("const u = units === 'lbs' ? 'lbs' : 'kg';")).toEqual([]);
    expect(lbsDisplayHits("['st', 'kg', 'lbs'].includes(x)")).toEqual([]);
    expect(lbsDisplayHits("setUnits('lb')")).toEqual([]);
    expect(lbsDisplayHits("kgToEntryText(row.weight, 'lbs')")).toEqual([]);
    expect(lbsDisplayHits("plateCaption(kgToLb(w), kgToLb(barKgFor(bar, 'lbs')), 'lbs')")).toEqual([]);
    expect(lbsDisplayHits("displayUnits: loadLb ? 'lbs' : null,")).toEqual([]);
    expect(lbsDisplayHits("label: loadLb ? 'lbs' : null,")).toHaveLength(1);
    expect(lbsDisplayHits("units === 'lbs' ? formatLoad(84, 'lbs') : formatLoad(85, 'kg')")).toEqual([]);
    expect(lbsDisplayHits("const unit = units === 'lbs' ? 'lbs' : 'kg';")).toEqual([]);
    expect(lbsDisplayHits("{ text: `Lifted ${kg(m, { units: units === 'lbs' ? 'lbs' : 'kg' })}` }")).toEqual([]);
    // Names that merely contain the letters are not the word.
    expect(lbsDisplayHits("const w = kgToLbs(x) + lbsToKg(y);")).toEqual([]);
    // A comment is not a display string.
    expect(lbsDisplayHits("// prints \"82.5 lbs\" on a true kg number")).toEqual([]);
    expect(lbsDisplayHits(" * \"0.7 lbs\" is what it used to say")).toEqual([]);
  });

  test('no screen, component or lib file writes the display word "lbs"', () => {
    const offenders = [];
    for (const root of ROOTS) {
      for (const file of walk(path.join(SRC, root))) {
        const lines = fs.readFileSync(file, 'utf8').split('\n');
        lines.forEach((line, i) => {
          // 25 Dec 2026: the one line of COUNTED_WORDS, words an AI answer is refused for and nobody is shown.
          if (/askCoach[\\/]lists\.js$/.test(file) && line.startsWith("  'kg', 'kgs', 'kilo',")) return;
          const hits = lbsDisplayHits(line);
          if (hits.length) offenders.push(`${path.relative(SRC, file)}:${i + 1} ${hits.join(' ')}`);
        });
      }
    }
    expect(offenders).toEqual([]);
  });

  test('the plural-ternary spelling of pounds is gone', () => {
    const bad = /lb\$\{[^}]*\?\s*''\s*:\s*'s'\}|'lb'\s*:\s*'lbs'|'lbs'\s*:\s*'lb'/;
    const offenders = [];
    for (const root of ROOTS) {
      for (const file of walk(path.join(SRC, root))) {
        fs.readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
          if (bad.test(line) && !/^\s*(\/\/|\*)/.test(line)) offenders.push(`${path.relative(SRC, file)}:${i + 1}`);
        });
      }
    }
    expect(offenders).toEqual([]);
  });
});
