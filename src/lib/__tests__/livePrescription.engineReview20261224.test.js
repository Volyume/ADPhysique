/** Engine review 2026-12-24, in-workout engine: 3.1, 3.3, 3.8, 3.9, 3.10. */
import fs from 'fs';
import path from 'path';
import {
  assembleEvidencePacket, resolveSetPrescription, explainPrescription, explainRecommendation, prescriptionReasonCopy, PROVENANCE,
} from '../livePrescription';

const DAY = 86400000;
const NOW = 1_700_000_000_000;
const EASE = { reduces: true, loadFactor: 0.95, because: 'athlete_reentry_choice' };

/** history: newest first, [{ days, weight, reps: [...], ...session fields }] */
const packet = (history, { exercise = {}, senior = {}, today = [], band = [8, 12], authored = null } = {}) => assembleEvidencePacket({
  exercise: { id: 'ex1', exerciseType: 'weight_reps', category: 'compound', units: 'kg', ...exercise },
  prescription: { repsMin: band[0], repsMax: band[1] },
  rawHistory: history.map(({ days, weight, reps, ...rest }) => ({
    at: NOW - days * DAY, difficulty: 3, ...rest,
    sets: reps.map((r, i) => ({ exerciseId: 'ex1', setType: 'straight', weight: Array.isArray(weight) ? weight[i] : weight, actualReps: r, setNumber: i + 1, createdAt: NOW - days * DAY + i })),
  })),
  rawToday: today.map(([weight, r], i) => ({ exerciseId: 'ex1', setType: 'straight', weight, actualReps: r, setNumber: i + 1, createdAt: NOW + i })),
  senior: { layoffDays: history[0]?.days ?? null, ...senior }, now: NOW, authored,
});
const rx = (...a) => resolveSetPrescription(packet(...a), 1);

describe('3.9 the ruled return after a break holds past 45 days', () => {
  const after = (days, senior) => rx([{ days, weight: 100, reps: [10, 10, 9] }], { senior });
  test.each([
    [14, 100], [15, 90], [28, 90], [29, 85], [44, 85], [45, 85], [46, 85], [56, 85], [57, 80], [90, 80], [200, 70],
  ])('%i days off from 100 kg gives %f kg', (days, kg) => { expect(after(days).weight).toBe(kg); });

  test('the "I haven\'t trained" easing composes with it and stops at the 20% floor', () => {
    expect(after(40, { readinessTweak: EASE }).weight).toBe(80);
    expect(after(50, { readinessTweak: EASE }).weight).toBe(80);
    expect(after(90, { readinessTweak: EASE }).weight).toBe(80);
  });
  test('a recent lift is unchanged, and so is the fallback for a recent session in another rep range', () => {
    expect(after(7)).toMatchObject({ weight: 100, provenance: PROVENANCE.MATCH_LOAD_ADD_REP });
    const other = rx([{ days: 7, weight: 100, reps: [5, 5] }].map((h) => ({ ...h })), { band: [12, 15] });
    expect(other.weight).toBe(100);
  });
  test('the Exercise info sheet explains it in the wording it already has', () => {
    const copy = prescriptionReasonCopy(explainPrescription(packet([{ days: 90, weight: 100, reps: [10] }])));
    expect(copy.title).toBe('Eased after a break');
    expect(copy.signal).toBe("Last time you used 100 kg. Today's suggestion is 80 kg.");
  });
});

describe('3.10 drops and trims land on real bells', () => {
  const missed = (weight, equipmentCategory, extra) => rx([
    { days: 3, weight, reps: [6] }, { days: 6, weight, reps: [6] },
  ], { exercise: { equipmentCategory, ...extra } });
  test('two misses step to the previous bell', () => {
    expect(missed(12, 'kettlebell').weight).toBe(10);
    expect(missed(20, 'kettlebell').weight).toBe(16);
    expect(missed(10, 'dumbbell').weight).toBe(9);
    expect(missed(22.5, 'dumbbell').weight).toBe(20);
    expect(missed(4, 'kettlebell')).toMatchObject({ weight: 4, provenance: PROVENANCE.HOLD_BUILDING_RANGE });
    expect(missed(100, 'barbell').weight).toBe(97.5);
  });
  test('a set below the range today steps to the previous bell too', () => {
    expect(resolveSetPrescription(packet([{ days: 3, weight: 12, reps: [9] }], { exercise: { equipmentCategory: 'kettlebell' }, today: [[12, 5]] }), 2).weight).toBe(10);
  });
  test('trims snap down to the rack', () => {
    const eased = (weight, equipmentCategory, days, senior) => rx([{ days, weight, reps: [9] }], { exercise: { equipmentCategory }, senior }).weight;
    expect(eased(20, 'kettlebell', 3, { readinessTweak: { reduces: true, loadFactor: 0.9, because: 'sleep' } })).toBe(16);
    expect(eased(22.5, 'dumbbell', 20)).toBe(20);
    expect(eased(22, 'dumbbell', 20)).toBe(18);
    expect(eased(8, 'dumbbell', 20)).toBe(7);
    expect(eased(1, 'dumbbell', 20)).toBe(1);
    expect(eased(24, 'kettlebell', 90)).toBe(20);
    expect(eased(22.5, 'barbell', 20)).toBe(20);
  });
  test('an untrimmed bell and pounds are left alone', () => {
    expect(rx([{ days: 3, weight: 14, reps: [9] }], { exercise: { equipmentCategory: 'kettlebell' } }).weight).toBe(14);
    expect(rx([{ days: 20, weight: 50, reps: [9] }], { exercise: { equipmentCategory: 'dumbbell', units: 'lbs' } }).weight).toBe(45);
  });
});

describe('3.8 an assistance machine inverts the direction', () => {
  const A = { loadSemantics: 'assisted' };
  const as = (history, o = {}) => packet(history, { exercise: A, ...o });
  const w = (p, pos = 1) => resolveSetPrescription(p, pos).weight;

  test('topping the range takes help away; two misses add it', () => {
    expect(w(as([{ days: 3, weight: 40, reps: [12, 12] }]))).toBe(38.75);
    expect(w(as([{ days: 3, weight: 40, reps: [6] }, { days: 6, weight: 40, reps: [6] }]))).toBe(41.25);
    expect(w(as([{ days: 3, weight: 1, reps: [12] }]))).toBeGreaterThanOrEqual(0);
    expect(w(as([{ days: 3, weight: 0, reps: [12] }]))).toBe(0);
  });
  test('easing gives more help, up to 20%', () => {
    expect(w(as([{ days: 20, weight: 40, reps: [10] }]))).toBe(45);
    expect(w(as([{ days: 30, weight: 40, reps: [10] }]))).toBe(47.5);
    expect(w(as([{ days: 90, weight: 40, reps: [10] }]))).toBe(47.5);
    expect(w(as([{ days: 30, weight: 40, reps: [10] }], { senior: { readinessTweak: EASE } }))).toBe(47.5);
    expect(w(as([{ days: 3, weight: 40, reps: [10] }], { senior: { readinessTweak: EASE } }))).toBe(42.5);
  });
  test('the set with the least help is the one judged', () => {
    // 30 kg of help for 9 is the hard set; the easier 40 kg sets do not earn the step.
    expect(w(as([{ days: 3, weight: [30, 40, 40], reps: [9, 12, 12] }]))).toBe(30);
    // The same back-off twice is kept: set 2 with more help than set 1.
    expect(w(as([{ days: 3, weight: [30, 40], reps: [9, 10] }, { days: 6, weight: [30, 40], reps: [9, 10] }]), 2)).toBe(40);
  });
  test('today: well over the range takes help away once, under it adds help', () => {
    const h = [{ days: 3, weight: 40, reps: [10] }];
    expect(w(as(h, { today: [[40, 15]] }), 2)).toBe(38.75);
    expect(w(as(h, { today: [[40, 15], [38.75, 15]] }), 3)).toBe(38.75);
    expect(w(as(h, { today: [[40, 5]] }), 2)).toBe(41.25);
  });
  test('an authored plan steps the same way', () => {
    expect(w(as([{ days: 3, weight: 40, reps: [12, 12] }], { authored: { phase: 'growth', kind: 'compound', increment: 5 } }))).toBe(35);
  });
  test('no sentence claims the opposite of what the number did', () => {
    const lines = (p) => JSON.stringify(explainRecommendation(p, 1));
    for (const p of [
      as([{ days: 3, weight: 40, reps: [12] }]), as([{ days: 20, weight: 40, reps: [10] }]),
      as([{ days: 3, weight: 40, reps: [10] }], { senior: { readinessTweak: EASE } }),
    ]) {
      expect(lines(p)).not.toMatch(/Increase|Reduce|reduced|Ease|step/);
      // Ruled 2026-12-24: the break is now explained, in words for assistance.
      expect(prescriptionReasonCopy(explainPrescription(p))?.signal ?? '').not.toMatch(/down from/);
    }
    expect(lines(as([{ days: 3, weight: 40, reps: [10] }]))).toMatch(/Keep 40 kg and add a rep/);
  });
});

describe('3.1 and 3.3 the logger stamps the block week on history', () => {
  test('recovery-week sessions leave the progression where it was', () => {
    const r = [{ days: 2, weight: 100, reps: [7, 7] }, { days: 5, weight: 100, reps: [7, 7] }].map((h) => ({ ...h, isDeload: true }));
    expect(rx([...r, { days: 9, weight: 100, reps: [10, 10, 9] }])).toMatchObject({ weight: 100, repsTarget: 11 });
    expect(rx([...r, { days: 9, weight: 100, reps: [12, 12, 12] }]).weight).toBe(102.5);
  });
  test('Hard in a one-rep-in-reserve week earns the increase', () => {
    const h = { days: 3, weight: 100, reps: [12, 12, 12], difficulty: 4 };
    expect(rx([{ ...h, weekRir: 1 }]).weight).toBe(102.5);
    expect(rx([{ ...h, weekRir: 2 }]).weight).toBe(100);
  });
  test('the logger reads both from the session\'s own block week, and passes the load meaning', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../screens/ActiveWorkoutScreen.js'), 'utf8');
    const reads = fs.readFileSync(path.join(__dirname, '../loggerHistory.js'), 'utf8');
    const loop = reads.slice(reads.indexOf('const rawHistory = [];'), reads.indexOf('let stampedHistory = rawHistory;'));
    expect(loop).toMatch(/getMesocycleWeekById\(/);
    expect(loop).toMatch(/weekRir: /);
    expect(loop).toMatch(/isDeload: isRecoverySession/);
    expect(loop).not.toMatch(/isDeload: false/);
    expect(src).toMatch(/loadSemantics: exercise\?\.loadSemantics \?\? exercise\?\.load_semantics \?\? null,/);
  });
});
