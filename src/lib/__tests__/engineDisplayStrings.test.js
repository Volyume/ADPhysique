/**
 * Engine display strings (LOC-872, F-165). The coach's weight labels
 * (`trend.deltaLabel`, `trend.rateLabel`) and detectPR's record labels were
 * written in the old number format ("+0.5kg", "0.4kg/wk", "80kg × 5 reps").
 * They now read "+0.5 kg", "0.4 kg/wk" and "80 kg × 5 reps" (a figure, a
 * no-break space, its unit; the true minus; the multiplication sign), through
 * the app's one set writer in lib/format.js.
 *
 * This suite pins two things and is written to FAIL if either breaks:
 *  1. TEXT ONLY. A golden file (fixtures/engineDisplayStrings.golden.json)
 *     was recorded by running these same fixtures through the code BEFORE the
 *     change. Every field that is not a label (every number, every decision,
 *     every other string) must still deep-equal it.
 *  2. The new label text, written out in full for each case, including the
 *     "since you last logged regularly" variant, the weight the chip strips.
 *
 * 2026-12-24: two strings in the golden were re-worded by hand, and nothing else in it (lead ruling, "workout" for
 * "session"): "3 of 4 workouts" and "You did 3 of your 4 workouts this week. That is showing up."
 *
 * Regenerate the golden ONLY from code whose numeric output is known good:
 * GEN_GOLDEN=1 env -u NODE_ENV npx jest src/lib/__tests__/engineDisplayStrings.test.js
 */
const fs = require('fs');
const path = require('path');
const { runWeeklyCoach } = require('../weeklyCoach');
const { detectPR, calculate1RM } = require('../algorithms');

const GOLDEN_PATH = path.join(__dirname, 'fixtures', 'engineDisplayStrings.golden.json');
const NOW = Date.UTC(2026, 8, 20, 9, 0, 0);
const DAY = 86400000;

const series = (days, startKg, perWeekKg, endOffsetDays = 0) => {
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    out.push({
      weightKg: Math.round((startKg + ((days - 1 - i) / 7) * perWeekKg) * 100) / 100,
      loggedAt: NOW - (i + endOffsetDays) * DAY,
    });
  }
  return out;
};

const COACH_BASE = {
  nowMs: NOW,
  checkin: { energyScore: 3, sorenessScore: 3, calsAdherence: 'yes', sleepHours: 7, notes: '' },
  sessionsCompleted: 3, sessionsPlanned: 4, prsThisWeek: 1,
  weeksInPhase: 6, currentCalTarget: 2600, bodyweightKg: 82, scoffPositive: false,
};

const COACH_CASES = {
  cutKg: { goalPhase: 'cut', units: 'kg', morningWeights: series(28, 83, -0.4) },
  cutLbs: { goalPhase: 'cut', units: 'lbs', morningWeights: series(28, 83, -0.4) },
  gainKg: { goalPhase: 'lean_gain', units: 'kg', morningWeights: series(28, 80, 0.5) },
  flatKg: { goalPhase: 'maintain', units: 'kg', morningWeights: series(28, 80, 0) },
  smallKg: { goalPhase: 'cut', units: 'kg', morningWeights: series(28, 80, -0.06) },
  afterGapKg: {
    goalPhase: 'lean_gain',
    units: 'kg',
    morningWeights: [
      ...series(21, 80, 0.02, 40),
      ...series(5, 84, 0.1),
    ],
  },
};

const SETS = (rows) => rows.map(([weight, actualReps]) => ({ weight, actualReps }));
const PR_CASES = {
  heaviestKg: { set: { weight: 80, actualReps: 5 }, hist: SETS([[75, 5], [70, 8]]), units: 'kg' },
  heaviestLbs: { set: { weight: 185, actualReps: 5 }, hist: SETS([[175, 5], [155, 8]]), units: 'lbs' },
  plate: { set: { weight: 72.25, actualReps: 6 }, hist: SETS([[70, 6]]), units: 'kg' },
  mostReps: { set: { weight: 60, actualReps: 12 }, hist: SETS([[60, 10], [80, 5]]), units: 'kg' },
  assisted: {
    set: { weight: 30, actualReps: 8 },
    hist: SETS([[40, 8], [35, 6]]),
    units: 'kg',
    exercise: { loadSemantics: 'assisted' },
  },
  assistedReps: {
    set: { weight: 40, actualReps: 10 },
    hist: SETS([[40, 8], [35, 6]]),
    units: 'kg',
    exercise: { loadSemantics: 'assisted' },
  },
};

const LABEL_KEYS = new Set(['label', 'deltaLabel', 'rateLabel']);
/** The same structure with the label fields removed. */
function withoutLabels(value) {
  if (Array.isArray(value)) return value.map(withoutLabels);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) if (!LABEL_KEYS.has(k)) out[k] = withoutLabels(v);
    return out;
  }
  return value;
}

function runAll() {
  const coach = {};
  for (const [name, c] of Object.entries(COACH_CASES)) {
    const out = runWeeklyCoach({ ...COACH_BASE, ...c });
    coach[name] = {
      rest: withoutLabels(out),
      deltaLabel: out.trend?.deltaLabel ?? null,
      rateLabel: out.trend?.rateLabel ?? null,
    };
  }
  const prs = {};
  for (const [name, c] of Object.entries(PR_CASES)) {
    const found = detectPR(c.set, c.hist, c.exercise ?? {}, c.units);
    prs[name] = { rest: withoutLabels(found), labels: found.map((p) => p.label) };
  }
  return { coach, prs };
}

if (process.env.GEN_GOLDEN === '1') {
  test('record the golden from the current code', () => {
    fs.writeFileSync(GOLDEN_PATH, `${JSON.stringify(runAll(), null, 1)}\n`);
  });
} else {
  const golden = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf8'));
  const NB = ' ';
  const GAP = ' ';
  const M = '−';
  const set = (w, r, u = 'kg') => `${w}${NB}${u}${GAP}×${GAP}${r} reps`;

  describe('F-165: text only, every other field is byte-identical to the golden', () => {
    const now = runAll();
    test.each(Object.keys(COACH_CASES))('coach output %s: everything but the two labels deep-equals', (name) => {
      // Engine review 2026-12-24 (3.6): the review also carries the off-target run and its direction.
      const { consecutiveOffTargetWeeks, trend: { offTargetDirection, ...trend }, ...rest } = now.coach[name].rest;
      expect({ ...rest, trend }).toEqual(golden.coach[name].rest);
      expect(consecutiveOffTargetWeeks).toBe(0);
      expect(offTargetDirection).toBe({ cutKg: -1, cutLbs: -1, gainKg: 1 }[name] ?? null);
    });
    test.each(Object.keys(PR_CASES))('detectPR %s: everything but the label deep-equals', (name) => {
      expect(now.prs[name].rest).toEqual(golden.prs[name].rest);
    });
    test('the golden was recorded from the old format (the test can fail)', () => {
      expect(golden.coach.cutKg.deltaLabel).toMatch(/^-?\d+(\.\d+)?kg this week$/);
      expect(golden.prs.heaviestKg.labels).toContain('New heaviest weight: 80kg × 5 reps');
    });
  });

  describe('F-165: the labels in the one number format', () => {
    const now = runAll();
    test('delta label: signed figure, space, unit; true minus', () => {
      expect(now.coach.cutKg.deltaLabel).toBe(`${M}${now.coach.cutKg.rest.trend.delta * -1}${NB}kg this week`);
      expect(now.coach.cutKg.deltaLabel).not.toContain('-');
      expect(now.coach.gainKg.deltaLabel).toBe(`+${now.coach.gainKg.rest.trend.delta}${NB}kg this week`);
    });
    test('the small delta keeps both decimals and the unit space', () => {
      expect(now.coach.smallKg.deltaLabel).toMatch(new RegExp(`^${M}0\\.\\d+${NB}kg this week$`));
    });
    test('rate label: figure, space, unit, per week', () => {
      expect(now.coach.cutKg.rateLabel).toBe(`losing ${Math.abs(now.coach.cutKg.rest.trend.delta)}${NB}kg/wk`);
      expect(now.coach.gainKg.rateLabel).toBe(`gaining ${now.coach.gainKg.rest.trend.delta}${NB}kg/wk`);
      expect(now.coach.flatKg.rateLabel).toBe('stable');
    });
    test('the lbs unit is kept as the engine was given it', () => {
      expect(now.coach.cutLbs.deltaLabel).toMatch(new RegExp(`${NB}lb this week$`));
      expect(now.coach.cutLbs.rateLabel).toMatch(new RegExp(`${NB}lb/wk$`));
    });
    test('after a gap the label says so and still uses the new format', () => {
      const d = now.coach.afterGapKg.deltaLabel;
      expect(d).toMatch(new RegExp(`^[+${M}]\\d+(\\.\\d+)?${NB}kg since you last logged regularly$`));
      expect(now.coach.afterGapKg.rateLabel).toMatch(new RegExp(`^(up|down) \\d+(\\.\\d+)?${NB}kg across the gap$`));
    });
    test('the chip strip (CoachOutputScreen) still leaves the signed figure and unit', () => {
      expect(now.coach.gainKg.deltaLabel.replace(/ this week$/, '')).toBe(`+${now.coach.gainKg.rest.trend.delta}${NB}kg`);
    });
    test('no label keeps a figure glued to its unit or a hyphen minus', () => {
      for (const c of Object.values(now.coach)) {
        for (const l of [c.deltaLabel, c.rateLabel].filter(Boolean)) {
          expect(l).not.toMatch(/\d(kg|lbs)/);
          expect(l).not.toMatch(/(^|\s)-\d/);
        }
      }
    });
    test('the Coach weight chip: kg strips " this week" off the new label; the lbs branch writes the true minus', () => {
      const src = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'CoachOutputScreen.js'), 'utf8');
      expect(src).toContain("if (bwu === 'kg') return trend.deltaLabel.replace(/ this week$/, '');");
      expect(src).toContain("trend.delta >= 0 ? '+' : MINUS}${lbs} lb");
      expect(src).not.toContain("trend.delta >= 0 ? '+' : '-'}${lbs}");
    });
    test('record labels', () => {
      expect(now.prs.heaviestKg.labels).toContain(`New heaviest weight: ${set(80, 5)}`);
      expect(now.prs.heaviestLbs.labels).toContain(`New heaviest weight: ${set(407.9, 5, 'lb')}` /* F-174: 185 stored kg read in pounds */);
      expect(now.prs.plate.labels).toContain(`New heaviest weight: ${set(72.25, 6)}`);
      expect(now.prs.mostReps.labels).toContain(`Most reps at 60${NB}kg: 12 reps`);
      expect(now.prs.assisted.labels).toContain(`New best: 30${NB}kg assistance${GAP}×${GAP}8 reps`);
      expect(now.prs.assistedReps.labels).toContain(`Most reps at 40${NB}kg assistance: 10 reps`);
    });
    test('the estimated-max label keeps one decimal and its unit space', () => {
      const e1 = detectPR({ weight: 100, actualReps: 5 }, SETS([[80, 5]]), {}, 'kg');
      const label = e1.find((p) => p.type === '1rm_estimate').label;
      expect(label).toBe(`New estimated max: ${calculate1RM(100, 5).toFixed(1).replace(/\.0$/, '')}${NB}kg`);
    });
  });
}
