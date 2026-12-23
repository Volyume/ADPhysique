// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * P-15 (ux-copy-polish audit 2026-07-12) — weight/unit typography consistency.
 *
 * Pins the display style guide the founder ruled on: a non-breaking space
 * between a number and its unit (kg/lb/kcal/cm) so the pair never wraps
 * mid-token; the noun phrase "body weight" (two words, not "bodyweight" or
 * "Body-weight") except as an attributive adjective; and en-GB number
 * formatting everywhere, not device-locale `toLocaleString()`.
 *
 * Source-guard style (fs.readFileSync + regex), matching the house
 * convention for copy/contract pins that touch several files at once
 * (SettingsWorkoutScreen.navigation.test.js is the precedent for grouping a
 * Settings-root row with its sub-page in one file).
 */
import fs from 'fs';
import path from 'path';

function read(rel) {
  return fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');
}

const FORMAT = read('lib/format.js');
// LOC-868 (piece 11): the tonnage on a history row is worded in lib/historyGroups.js
// (`sessionFactParts`), the one place the row's facts are written; the screen only draws it.
const WORKOUT_HISTORY = read('lib/historyGroups.js');
const WORKOUT_SUMMARY = read('screens/WorkoutSummaryScreen.js');
const RECAP_PAYLOAD = read('lib/shareCard/recapPayload.js');
// D231: the Athlete profile is retired; its strength-standard ratio line (the "body weight" noun rule) lives on Lift Progress.
const LIFT_PROGRESS = read('screens/LiftProgressScreen.js');
const SETTINGS_ROOT = read('screens/SettingsScreen.js');
const SETTINGS_UNITS = read('screens/SettingsUnitsScreen.js');
const IMPORT_SCREEN = read('screens/ImportScreen.js');
// RE-ANCHORED D214 addendum 4 (Body metrics, lane 7; spec section 6 table:
// `p15UnitDisplayCopy.guard`): WeightTrendCard.js, the dead COMP-004 card this
// file pinned (no render site; only tests imported it), is DELETED. The pin's
// intent, the maintenance estimate printed through the shared en-GB helper
// with an NBSP-joined kcal unit, now stands on the live surface that prints
// it: the Body metrics "Maintenance calories" sentence, built in
// bodyMetricsDisplay.js.
const BODY_METRICS_DISPLAY = read('lib/bodyMetricsDisplay.js');

describe('format.js exposes the central NBSP unit-display helper', () => {
  test('formatWithUnit and NBSP are exported', () => {
    expect(FORMAT).toMatch(/export const NBSP = ' ';/);
    expect(FORMAT).toMatch(/export function formatWithUnit\(formattedValue, unit\)/);
  });
});

// P1-07: these two screens now also import the shared set and separator helpers
// from format.js, so the import line may carry more names; the rule pinned (the
// central formatter, never a bare toLocaleString) is unchanged.
describe('Workout History tonnage chip uses the central formatter (P-15)', () => {
  // RE-POINTED (LOC-1117, CEO ruling c, R297): the All sessions row no longer prints the load lifted (it stays on the
  // session summary, pinned below), so the history list may print no weight at all; the P-15 rule (never a bare
  // toLocaleString + no-space unit) is unchanged and still asserted.
  test('the history row prints no load, and never a bare toLocaleString + no-space "kg"', () => {
    expect(WORKOUT_HISTORY).not.toMatch(/`[^`]*lifted`/);
    expect(WORKOUT_HISTORY).not.toMatch(/\{Math\.round\(tonnage\)\.toLocaleString\('en-GB'\)\}kg lifted/);
  });
});

describe('Workout Summary hero tonnage uses the central formatter (P-15)', () => {
  // RE-PINNED (Campaign 24 Wave A, WAVE-A-FINDINGS.md UNIT_DEFECT; commit
  // 909fbd76): the hero stat's hard-coded 'kg' was the exact defect that
  // wave fixed — the unit now follows the user's display setting, matching
  // the screen's own R8/M5 share-card path. The P-15 rule this suite pins
  // (central formatter, never bare toLocaleString + no-space unit) is
  // unchanged and still asserted.
  test('routes through formatNumber + formatWithUnit, matching Workout History and the recap', () => {
    // F-174: the one producer (format.loadTotal) groups with the en-GB formatter and joins the unit with
    // formatWithUnit, converting stored kilograms for a pound reader.
    expect(WORKOUT_SUMMARY).toMatch(/import \{ loadTotal(?:, \w+)* \} from '\.\.\/lib\/format';/);
    expect(WORKOUT_SUMMARY).toMatch(/value=\{loadTotal\(tonnage \|\| 0, units === 'lbs' \? 'lbs' : 'kg'\)\}/);
    expect(WORKOUT_SUMMARY).not.toMatch(/\$\{Math\.round\(tonnage \|\| 0\)\.toLocaleString\('en-GB'\)\} kg/);
  });
});

describe('Recap share-card payload aligns tonnage/count formatting to the shared helper (P-15)', () => {
  test('imports and uses formatNumber for every stat value, no direct toLocaleString', () => {
    expect(RECAP_PAYLOAD).toMatch(/import \{ formatNumber, isPoundUnit, loadIn, unitLabel \} from '\.\.\/format';/);
    expect(RECAP_PAYLOAD).not.toMatch(/toLocaleString/);
    // Share-card audit R8/M5: the tonnage stat used to hard-code 'kg lifted'
    // regardless of the user's chosen unit; it now threads `units` (kg|lbs)
    // through buildRecapMilestoneData, so every occurrence reads the
    // templated unit label instead of a bare 'kg' string.
    expect(RECAP_PAYLOAD).not.toMatch(/label: 'kg lifted'/);
    expect(RECAP_PAYLOAD.match(/label: `\$\{u\} lifted`/g)?.length).toBe(3);
  });

  test('defaults to kg lifted when no unit is supplied (unchanged default behaviour)', () => {
    // eslint-disable-next-line global-require
    const { buildRecapMilestoneData } = require('../lib/shareCard/recapPayload');
    const data = { totalSessions: 4, tonnage: 1000, totalSets: 20, uniqueExercises: 3, yearStart: 0, yearEnd: 0 };
    const yearCard = buildRecapMilestoneData(data, { variant: 'year' });
    expect(yearCard.stats.find((s) => s.label.endsWith('lifted'))).toMatchObject({ label: 'kg lifted' });
    const lbsCard = buildRecapMilestoneData(data, { variant: 'year', units: 'lbs' });
    expect(lbsCard.stats.find((s) => s.label.endsWith('lifted'))).toMatchObject({ label: 'lb lifted' });
  });

  test('does not add or expose any field beyond what was already on the card (GDPR share-card rule)', () => {
    const text = RECAP_PAYLOAD;
    expect(text).not.toMatch(/bodyweight|body fat|weightKg|bodyFat|measurements|notes/i);
  });
});

describe('Lift Progress uses the noun form "body weight", not compounded "bodyweight" (P-15)', () => {
  // Re-pointed under D231 from the retired Athlete profile: the same rule
  // (two words, "x ... body weight") on the screen that now
  // carries the strength-standard ratio line. Its own wording keeps "your".
  // LOC-868 (F-243): the ratio is written in ONE format. The old pair, "x your
  // body weight" at one and above and "% of your body weight" below, was
  // mixed in one list ("1.95x ..." beside "72% ..."), so only the "x" form
  // is pinned now; the noun form ("body weight", two words) is unchanged.
  test('strength-standard ratio line reads "x your body weight", one format', () => {
    expect(LIFT_PROGRESS).toMatch(/\$\{level\.ratio\.toFixed\(2\)\}x your body weight/);
    expect(LIFT_PROGRESS).not.toMatch(/% of your body weight/);
    expect(LIFT_PROGRESS).not.toMatch(/x bodyweight/);
    expect(LIFT_PROGRESS).not.toMatch(/x your bodyweight/);
    expect(LIFT_PROGRESS).not.toMatch(/% bodyweight/);
    expect(LIFT_PROGRESS).not.toMatch(/% of your bodyweight/);
  });
});

describe('Settings body-weight-unit preference reads "Body weight unit" (P-15)', () => {
  test('Settings root row sub-copy drops the hyphen', () => {
    // LOC-1018 (S1): the approved wording again (tag loc742-samples).
    expect(SETTINGS_ROOT).toMatch(/sub="Workout length, default rest timer and rest alerts"/);
    // Re-pinned 2026-12-20: usability round one (B8): the Units page also holds the gym weights, so the row says so.
    expect(SETTINGS_ROOT).toMatch(/sub="Gym weights, body weight and food energy"/);
    expect(SETTINGS_ROOT).not.toMatch(/Body-weight unit/);
  });

  test('the body-weight preference label, now on SettingsUnitsScreen, drops the hyphen too (same setting, same defect)', () => {
    // RE-ANCHORED (owner order 19 Dec 2026): the label is the section's SectionHeader, drawn above the panel.
    expect(SETTINGS_UNITS).toMatch(/<SectionHeader title="Body weight" \/>\s*<View style=\{\[styles\.section, live\.section\]\}>/);
    expect(SETTINGS_UNITS).not.toMatch(/Body-weight unit/);
  });
});

describe('Import and Weight Trend numbers use en-GB, not device-locale toLocaleString() (P-15)', () => {
  test('ImportScreen stat value formats through the shared en-GB helper', () => {
    expect(IMPORT_SCREEN).toMatch(/import \{ formatNumber \} from '\.\.\/lib\/format';/);
    expect(IMPORT_SCREEN).toMatch(/\{formatNumber\(value\)\}/);
    expect(IMPORT_SCREEN).not.toMatch(/\.toLocaleString\(\)/);
  });

  test('the Body metrics maintenance estimate formats through the shared en-GB helper with an NBSP-joined energy unit', () => {
    expect(BODY_METRICS_DISPLAY).toMatch(
      /import \{ formatNumber, formatWithUnit, toEnergy, energyUnitLabel \} from '\.\/format';/,
    );
    expect(BODY_METRICS_DISPLAY).toMatch(
      /formatWithUnit\(formatNumber\(toEnergy\(kcal, energyUnit\)\), energyUnitLabel\(energyUnit\)\)/,
    );
    expect(BODY_METRICS_DISPLAY).not.toMatch(/\.toLocaleString\(\)/);
  });
});
