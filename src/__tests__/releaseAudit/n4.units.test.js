/**
 * RELEASE AUDIT N4: units.
 *
 * Approved rules cited:
 *  - gymLoad.js header (owner ruling 18 Dec 2026): gym weights are kilograms for everyone; pounds are an explicit
 *    separate choice (profile gymUnits); storage is ALWAYS kilograms; pounds exist only at the edge of the logger.
 *  - gymLoad.js ROUND TRIP: pounds typed to one decimal at most, stored as kilograms to three decimals, shown back
 *    rounded to one decimal, "so kg -> lb -> kg returns the stored value and a set edited and saved again never drifts".
 *  - gymLoad.entryTextToStoredKg: a box whose text is exactly what the stored load showed keeps the stored kilograms.
 *  - plateCaption.js: no caption rather than a wrong one.
 *
 * Constants by hand: 1 lb = 0.45359237 kg.
 *   100 kg -> 100 / 0.45359237 = 220.46226 lb -> shown 220.5 lb (one decimal).
 *   225 lb -> 225 * 0.45359237 = 102.05828325 kg -> stored 102.058 (three decimals);
 *             102.058 / 0.45359237 = 224.99938 lb -> shown 225 lb.
 *   225.5 lb -> 102.285079435 kg -> stored 102.285 -> 225.49998 lb -> shown 225.5 lb.
 */
const fs = require('fs');
const path = require('path');
import {
  lbToKg, kgToEntryText, entryTextToKg, entryTextToStoredKg, showLoad, showSet, gymUnitFor,
} from '../../lib/gymLoad';
import { kgToLb, loadTotal } from '../../lib/format';
import { plateCaption } from '../../lib/plateCaption';
import { barKgFor } from '../../lib/warmupRamp';
import { formatLoad } from '../../lib/displayFormat';
import { buildCoachReportHtml } from '../../lib/coachReport';
import { buildChartModel } from '../../lib/exerciseDetailModel';

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '../../..', rel), 'utf8');
const plain = (s) => String(s).replace(/[\u00a0\u2009\u202f]/g, ' ');

describe('N4 kg shown to a pounds user and back', () => {
  test('100 kg is shown as 220.5 lb to a pounds user and as 100 kg to a kilos user', () => {
    expect(plain(showLoad(100, 'lbs'))).toBe('220.5 lb');
    expect(plain(showLoad(100, 'kg'))).toBe('100 kg');
    expect(kgToEntryText(100, 'lbs')).toBe('220.5');
    expect(plain(showSet(100, 5, 'lbs'))).toBe('220.5 lb × 5');
  });

  test('the owner ruling: an absent or unknown gym unit is kilograms, never derived from the body-weight unit', () => {
    expect(gymUnitFor(undefined)).toBe('kg');
    expect(gymUnitFor('st')).toBe('kg');
    expect(gymUnitFor('lbs')).toBe('lbs');
  });

  test('a kilos set shown in pounds and left untouched is stored as the SAME 100 kg, not 100.017', () => {
    // Hand: 220.5 lb * 0.45359237 = 100.017 kg if it went through display rounding. The box text equals the text the
    // stored load shows ("220.5"), so the stored kilograms are kept.
    expect(kgToEntryText(100, 'lbs')).toBe('220.5');
    expect(entryTextToStoredKg('220.5', 'lbs', 100)).toBe(100);
    // Without the stored value a real typed 220.5 lb is 100.017 kg.
    expect(entryTextToKg('220.5', 'lbs')).toBe(100.017);
  });
});

describe('N4 225 lb in, 225 lb out', () => {
  test('225 lb is stored as 102.058 kg and read back as 225 lb, not 224.9 or 225.1', () => {
    const stored = lbToKg(225);
    expect(stored).toBe(102.058);
    expect(kgToLb(stored)).toBe(225);
    expect(kgToEntryText(stored, 'lbs')).toBe('225');
    expect(plain(showLoad(stored, 'lbs'))).toBe('225 lb');
  });

  test('an edit that leaves the text alone keeps the stored value; an edit to 225.5 round-trips', () => {
    const stored = lbToKg(225);
    // Untouched box: stored kilograms kept exactly (no 102.058 -> 225 -> 102.058 wobble).
    expect(entryTextToStoredKg('225', 'lbs', stored)).toBe(102.058);
    // Changed box: 225.5 lb -> 102.285 kg -> 225.5 lb.
    const edited = entryTextToStoredKg('225.5', 'lbs', stored);
    expect(edited).toBe(102.285);
    expect(kgToEntryText(edited, 'lbs')).toBe('225.5');
  });

  test('a restart-style reload (JSON and SQLite REAL round trip) changes nothing', () => {
    const stored = lbToKg(225);
    const reloaded = JSON.parse(JSON.stringify({ weight: stored })).weight;
    expect(reloaded).toBe(stored);
    expect(kgToEntryText(reloaded, 'lbs')).toBe('225');
    // Edit after reload, saved again twice: no drift.
    const once = entryTextToStoredKg(kgToEntryText(reloaded, 'lbs'), 'lbs', reloaded);
    const twice = entryTextToStoredKg(kgToEntryText(once, 'lbs'), 'lbs', once);
    expect(twice).toBe(102.058);
  });

  test('EVERY pound figure from 0.1 to 1500.0 lb in 0.1 steps survives type -> store -> show unchanged', () => {
    // Hand: the 3-decimal kilogram store loses at most 0.0005 kg = 0.0011 lb, far under the 0.05 lb that would move a
    // one-decimal display, so no value can change. The sweep proves it for every typeable step.
    const bad = [];
    for (let n = 1; n <= 15000; n += 1) {
      const lb = n / 10;
      const back = kgToLb(lbToKg(lb));
      if (back !== lb) bad.push([lb, back]);
    }
    expect(bad).toEqual([]);
  });

  test('typing 225 with a comma-decimal keypad ("225,5") reads as 225.5', () => {
    expect(entryTextToKg('225,5', 'lbs')).toBe(102.285);
  });

  test('mixed history: a kilos set and a pounds-typed set add up in one unit', () => {
    // Hand: sets stored 100 kg x 5 and 102.058 kg x 5 -> 500 + 510.29 = 1010.29 kg.
    // 1010.29 / 0.45359237 = 2227.2 ... computed: 1010.29 / 0.45359237 = 2227.26 -> whole 2227 lb.
    expect(plain(loadTotal(100 * 5 + 102.058 * 5, 'lbs'))).toBe('2,227 lb');
    expect(plain(loadTotal(100 * 5 + 102.058 * 5, 'kg'))).toBe('1,010 kg');
  });

  test('a stored weight compared in pounds: typing exactly what the screen shows does not beat the old record', () => {
    // 100 kg shows as 220.5; re-typing 220.5 with the stored value known keeps 100, so a tie is a tie.
    expect(entryTextToStoredKg('220.5', 'lbs', 100)).toBe(100);
  });
});

describe('N4 plate breakdown line', () => {
  test('kilos: 100 kg on a 20 kg bar is 25 + 15 each side', () => {
    // Hand: (100 - 20) / 2 = 40 per side: 25 (1), left 15; 20 (0); 15 (1), left 0.
    expect(plain(plateCaption(100, 20, 'kg'))).toBe('20 kg bar + 25 + 15 kg each side');
  });

  test('pounds: 225 lb on a 45 lb bar is 2 x 45 each side, built the way the logger builds it', () => {
    // The logger converts the stored kilograms and the bar to pounds first (ActiveWorkoutScreen platesLine).
    // Hand: bar 20 kg -> 44.1 lb -> nearest 5 lb step 45 lb. (225 - 45) / 2 = 90 per side = 2 x 45.
    const barLb = kgToLb(barKgFor(20, 'lbs'));
    expect(barLb).toBe(45);
    expect(plain(plateCaption(kgToLb(lbToKg(225)), barLb, 'lbs'))).toBe('45 lb bar + 2 \u00d7 45 lb each side');
  });

  test('pounds: a weight that no plate pair makes gives NO caption rather than a wrong one', () => {
    // Hand: 100 kg shows as 220.5 lb; (220.5 - 45) / 2 = 87.75 = 45 + 35 + 5 + 2.5 with 0.25 left over -> null.
    expect(plateCaption(kgToLb(100), 45, 'lbs')).toBeNull();
  });
});

describe('N4 every place a pounds user could still see "kg" as a literal', () => {
  // Candidate 1: src/lib/coachReport.js:115
  test('coachReport.js:115 "Total lifted": follows the gym unit (R-2, fixed); kilos users are unchanged', () => {
    const args = {
      startMs: 0, endMs: 1, generatedAt: 1, neutral: false,
      recap: { totalSessions: 3, avgSessionsPerWeek: 3, totalSets: 30, tonnage: 10000, uniqueExercises: 5, topExercises: [], topPRs: [] },
      trend: null, targets: null, weeks: null,
    };
    const html = buildCoachReportHtml(args);
    // RE-POINTED (2026-12-24): the unit is written once, beside the figure, not in the label as well.
    expect(html).toMatch(/<td>Total lifted<\/td><td class="n">10,000\s*kg<\/td>/);
    expect(plain(html)).toMatch(/10,000 kg/);
    // Hand: 10000 kg / 0.45359237 = 22046.2 lb -> shown whole as 22,046 lb.
    const lbHtml = buildCoachReportHtml({ ...args, gymUnit: 'lbs' });
    expect(lbHtml).toMatch(/<td>Total lifted<\/td><td class="n">22,046\s*lb<\/td>/);
    expect(plain(lbHtml)).toMatch(/22,046 lb/);
    expect(read('src/lib/coachReport.js')).toMatch(/gymUnitOfProfile/);
  });

  // Candidate 2: src/lib/displayFormat.js:35
  test('displayFormat.js:35 is the kilos branch only; pounds take the line above it (CLEARED)', () => {
    expect(plain(formatLoad(100, 'lbs'))).toBe('220 lb');
    expect(plain(formatLoad(100, 'kg'))).toBe('100 kg');
    // Note: this formatter rounds pounds to a whole number while the logger shows one decimal (222.5 lb reads "222 lb"
    // here). Hand: 100.924 kg / 0.45359237 = 222.4999 lb -> Math.round = 222; the logger's showLoad gives 222.5.
    expect(plain(formatLoad(100.924, 'lbs'))).toBe('222 lb');
    expect(plain(showLoad(100.924, 'lbs'))).toBe('222.5 lb');
    // Its only product use is a placeholder example ("try 84 lb"), never a stored figure.
    const users = ['src/screens/WorkoutSummaryScreen.js'].map(read).join('');
    expect(users).toMatch(/formatLoad\(84, 'lbs'\)/);
  });

  // Candidates 3 and 4: src/lib/exerciseDetailModel.js:106 and :141
  // RELEASE AUDIT FINDING N-07
  // buildChartModel returns `unit: 'kg'` and values in stored kilograms. WorkoutExerciseDetailScreen hands it neither
  // the gym unit nor a converter, and HistoryBody prints `${value} ${chart.unit}` in the tooltip, the caption and the
  // accessibility label. A pounds user reads sets and records in lb on the same screen and the History chart in kg
  // ("100 kg" beside "220.5 lb").
  test('FINDING N-07: the exercise History chart follows the lifter\'s gym unit (repaired)', () => {
    const NOW = Date.UTC(2026, 11, 10, 12);
    const DAY = 86400000;
    const rows = [[100, 30], [100, 20], [100, 10], [100, 2]].map(([w, d], i) => ({
      workoutId: `w${i}`, weight: w, actualReps: 5, createdAt: NOW - d * DAY, setType: 'straight',
    }));
    // Hand: heaviest 100 kg = 100 / 0.45359237 = 220.462 lb -> 220.5 lb (one decimal, as the set rows beside it show).
    const lb = buildChartModel({ sets: rows, now: NOW, rangeKey: 'all', metric: 'heaviest', units: 'lbs' });
    expect(lb.unit).toBe('lb');
    expect(lb.points.map((p) => p.value)).toEqual([220.5, 220.5, 220.5, 220.5]);
    // Kilograms (the default) are exactly as stored; reps are unitless in either unit.
    const kgModel = buildChartModel({ sets: rows, now: NOW, rangeKey: 'all', metric: 'heaviest' });
    expect(kgModel.unit).toBe('kg');
    expect(kgModel.points[0].value).toBe(100);
    // The screen hands the gym unit (never the body-weight unit) to the model.
    const screen = read('src/screens/WorkoutExerciseDetailScreen.js');
    expect(screen).toMatch(/units: unit,/);
    expect(screen).toMatch(/const unit = kind === 'weight_reps' \? gymUnitFor\(gymUnits\) : 'kg'/);
  });

  // Candidate 5: src/lib/settingsSearchIndex.js:45
  test('settingsSearchIndex.js:45 "kg" is a hidden search keyword on Bar weight, never shown (CLEARED)', () => {
    const src = read('src/lib/settingsSearchIndex.js');
    expect(src).toMatch(/id: 'bar-weight', label: 'Bar weight', words: '[^']*\bkg\b/);
    // The words are never rendered (file header), and the units entry carries lb / pounds, so a pounds user still
    // finds Units; the bar-weight entry itself has no "lb" keyword (P3 nit, no user-visible text).
    expect(src).toMatch(/id: 'change-units'[^\n]*\blb\b[^\n]*pounds/);
  });

  // Other literals found by search, listed for the ledger.
  test('Current weight in Nutrition targets is typed in the body weight unit (replaces the kg-only D94 F5 field)', () => {
    const src = read('src/screens/NutritionTargetsScreen.js');
    expect(src).toMatch(/resolveBodyWeightUnit\(bodyWeightUnits\)/);
    expect(src).not.toMatch(/Current weight \(kg\)/);
  });
});
