/** Engine review 2026-12-24: 4.7 (joint pain, a mistyped load), the kettlebell rulings, assistance wording, 3.13. */
import {
  assembleEvidencePacket, resolveSetPrescription, explainPrescription, explainRecommendation, prescriptionReasonCopy,
  nextKettlebellLoadKg, JOINT_PAIN_HOLD_LINE,
} from '../livePrescription';
import { detectPR, withoutMistypedLoads, shouldDeload, buildLast4WeekDeloadBuckets } from '../algorithms';
import fs from 'fs';
import path from 'path';

const DAY = 86400000;
const NOW = 1_700_000_000_000;
const packet = (history, { exercise = {}, senior = {}, today = [], authored = null } = {}) => assembleEvidencePacket({
  exercise: { id: 'ex1', exerciseType: 'weight_reps', category: 'compound', units: 'kg', ...exercise },
  prescription: { repsMin: 8, repsMax: 12 },
  rawHistory: history.map(({ days, weight, reps, ...rest }) => ({
    at: NOW - days * DAY, difficulty: 3, ...rest,
    sets: reps.map((r, i) => ({ exerciseId: 'ex1', setType: 'straight', weight: Array.isArray(weight) ? weight[i] : weight, actualReps: r, setNumber: i + 1, createdAt: NOW - days * DAY + i })),
  })),
  rawToday: today.map(([weight, r], i) => ({ exerciseId: 'ex1', setType: 'straight', weight, actualReps: r, setNumber: i + 1, createdAt: NOW + i })),
  senior: { layoffDays: history[0]?.days ?? null, ...senior }, now: NOW, authored,
});
const rx = (...a) => resolveSetPrescription(packet(...a), 1);
const topped = { days: 3, weight: 100, reps: [12, 12, 12] };

describe('4.7 joint pain reported last time holds the weight', () => {
  test('the increase is held at moderate or worse, and only then', () => {
    expect(rx([topped]).weight).toBe(102.5);
    expect(rx([{ ...topped, jointDiscomfort: 1 }]).weight).toBe(102.5);
    for (const jointDiscomfort of [2, 3]) expect(rx([{ ...topped, jointDiscomfort }]).weight).toBe(100);
    const authored = { phase: 'growth', kind: 'compound' };
    expect(rx([topped], { authored }).weight).toBe(105);
    expect(rx([{ ...topped, jointDiscomfort: 3 }], { authored }).weight).toBe(100);
  });
  test('it does not step up inside the session either, and never blocks a drop', () => {
    expect(resolveSetPrescription(packet([topped], { today: [[100, 15]] }), 2).weight).toBe(102.5);
    expect(resolveSetPrescription(packet([{ ...topped, jointDiscomfort: 3 }], { today: [[100, 15]] }), 2).weight).toBe(100);
    const missed = { weight: 100, reps: [6], jointDiscomfort: 3 };
    expect(rx([{ days: 3, ...missed }, { days: 6, ...missed }]).weight).toBeLessThan(100);
  });
  test('it clears after a session without it, and the reason is the coach\'s own sentence', () => {
    expect(rx([topped, { ...topped, days: 6, jointDiscomfort: 3 }]).weight).toBe(102.5);
    const why = explainRecommendation(packet([{ ...topped, jointDiscomfort: 2 }]), 1);
    expect(why.title).toBe('Keep 100 kg');
    expect(why.sections.find((s) => s.heading === 'Why').lines).toEqual([JOINT_PAIN_HOLD_LINE]);
    const read = (f) => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');
    expect(read('lib/weeklyCoach.js')).toContain(JOINT_PAIN_HOLD_LINE);
    // The logger builds its own packet, so it must carry the answer too.
    expect(read('screens/ActiveWorkoutScreen.js')).toMatch(/jointDiscomfort: workout\?\.jointDiscomfort \?\? workout\?\.joint_discomfort \?\? null,\n\s+isDeload: isRecoverySession/);
  });
});

describe('4.7 a mistyped load is not the next suggestion and blocks no record', () => {
  const usual = { days: 6, weight: 100, reps: [10, 10, 10] };
  test('1,000 kg for one set or for all of them: the suggestion stays with the real sets', () => {
    expect(rx([{ days: 3, weight: [1000, 100, 100], reps: [8, 9, 9] }, usual]).weight).toBe(100);
    expect(rx([{ days: 3, weight: 1000, reps: [8, 8, 8] }, usual]).weight).toBe(100);
    expect(rx([{ days: 3, weight: [1000, 100, 100], reps: [8, 9, 9] }]).weight).toBe(100);
    expect(rx([{ days: 60, weight: 1000, reps: [8] }, { ...usual, days: 63 }]).weight).toBe(80);
  });
  test('typed today, the next set does not repeat it', () => {
    expect(resolveSetPrescription(packet([usual], { today: [[1000, 8]] }), 2).weight).toBe(100);
  });
  test('the last-time row still shows what was logged', () => {
    expect(rx([{ days: 3, weight: [1000, 100, 100], reps: [8, 9, 9] }, usual]).reference).toEqual({ weight: 1000, reps: 8 });
  });
  test('a real jump is believed: every set at it, or the next time it is done', () => {
    expect(rx([{ days: 3, weight: 40, reps: [9, 9, 9] }, { ...usual, weight: 20 }]).weight).toBe(40);
    expect(rx([{ days: 3, weight: [170, 100, 100], reps: [8, 9, 9] }, usual]).weight).toBe(100);
    expect(rx([{ days: 3, weight: [170, 100, 100], reps: [8, 9, 9] }, { ...usual, weight: 170 }]).weight).toBe(170);
  });
  test('records: one 1,000 kg set in the history no longer hides a real best', () => {
    const past = [90, 95, 97.5, 1000].map((weight) => ({ weight, actualReps: 8, setType: 'straight' }));
    expect(detectPR({ weight: 100, actualReps: 8, setType: 'straight' }, past, {}).map((p) => p.type)).toContain('heaviest_weight');
    expect(detectPR({ weight: 97.5, actualReps: 8, setType: 'straight' }, past, {})).toEqual([]);
    const real = [60, 80, 100, 140].map((weight) => ({ weight, actualReps: 8 }));
    expect(withoutMistypedLoads(real)).toHaveLength(4);
  });
});

describe('kettlebells: real bells, and a same-day easing is one bell at most', () => {
  const bell = (weight, history = {}, opts = {}) => rx([{ days: 3, weight, reps: [10, 10], ...history }], { exercise: { equipmentCategory: 'kettlebell' }, ...opts });
  const ease = (loadFactor) => ({ senior: { readinessTweak: { reduces: true, loadFactor, because: 'readiness' } } });
  test('the step above 48 kg is the next bell, 52', () => {
    expect(nextKettlebellLoadKg(48)).toBe(52);
    expect(bell(48, { reps: [12, 12] }).weight).toBe(52);
  });
  test('5% or 10% easier is the bell below, never two below', () => {
    expect(bell(16, {}, ease(0.95)).weight).toBe(12);
    expect(bell(48, {}, ease(0.9)).weight).toBe(44);
    expect(bell(56, {}, ease(0.95)).weight).toBe(52);
    expect(bell(4, {}, ease(0.9)).weight).toBe(4);
  });
  test('the ruled return after a break keeps its own size', () => {
    expect(bell(48, { days: 100 }).weight).toBe(36);
  });
});

describe('assistance machines: plain words for more or less help', () => {
  const machine = { exercise: { loadSemantics: 'assisted' } };
  const why = (history, opts = {}, pos = 1) => explainRecommendation(packet(history, { ...machine, ...opts }), pos);
  const lines = (out) => out.sections.find((s) => s.heading === 'Why').lines;
  test('a step up is less help', () => {
    const out = why([{ days: 3, weight: 50, reps: [12, 12] }]);
    expect(out.available).toBe(true);
    expect(out.title).toMatch(/^Less assistance: /);
    expect(lines(out)[0]).toMatch(/^Use a little less assistance today: [\d.]+ kg, down from 50 kg\.$/);
  });
  test('two misses are more help, in the sheet and in the exercise info', () => {
    const miss = [{ days: 3, weight: 50, reps: [6] }, { days: 6, weight: 50, reps: [6] }];
    expect(lines(why(miss))[0]).toMatch(/^Use a little more assistance today: [\d.]+ kg, up from 50 kg\.$/);
    const copy = prescriptionReasonCopy(explainPrescription(packet(miss, machine)));
    expect(copy.title).toBe('More help to rebuild');
    expect(copy.signal).toMatch(/up from 50 kg/);
  });
  test('a break is more help, inside the 45 days and past them', () => {
    for (const days of [20, 90]) {
      const h = [{ days, weight: 50, reps: [10] }];
      // Past 45 days the sheet already says there are no recent sets to compare.
      if (days === 20) expect(lines(why(h))[0]).toMatch(/^Use a little more assistance today/);
      expect(prescriptionReasonCopy(explainPrescription(packet(h, machine))).signal).toMatch(/up from 50 kg/);
    }
  });
  test('nothing on the sheet calls it a heavier or lighter weight', () => {
    const out = JSON.stringify([why([{ days: 3, weight: 50, reps: [12, 12] }]), why([{ days: 20, weight: 50, reps: [10] }])]);
    expect(out).not.toMatch(/increase|reduced|lighter|heavier|weight steps/i);
  });
});

describe('3.13 a planned rep-range change is not a drop', () => {
  const week = (w, reps, lo, hi) => Array.from({ length: 4 }, (_, i) => ({
    exerciseId: 'ex', weight: 60, actualReps: reps, setType: 'straight', createdAt: NOW - (3 - w) * 7 * DAY - i * 1000 - DAY,
    ...(lo ? { targetRepsMin: lo, targetRepsMax: hi } : {}),
  }));
  const judge = (sets) => shouldDeload(buildLast4WeekDeloadBuckets(sets, [], null, { now: NOW, weeksSinceLastDeloadOverride: 99 }));
  test('12s to 6s because the plan says so raises nothing', () => {
    expect(judge([...week(0, 12, 10, 14), ...week(1, 12, 10, 14), ...week(2, 6, 4, 8), ...week(3, 6, 4, 8)]).deload).toBe(false);
  });
  test('a real drop still does: in the same range, past a planned change, or with no range on file', () => {
    expect(judge([...week(0, 12, 10, 14), ...week(3, 6, 10, 14)]).deload).toBe(true);
    expect(judge([...week(0, 12, 10, 14), ...week(3, 3, 6, 10)]).deload).toBe(true);
    expect(judge([...week(0, 12), ...week(3, 6)]).deload).toBe(true);
  });
});
