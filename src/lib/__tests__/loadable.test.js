/**
 * Every weight the coach suggests can be loaded (loadable.js), in kilograms and in pounds.
 *
 * The check is written apart from the rule it checks: a bar weight counts when the plate line can spell it out, the rest
 * by the sizes the kit is made in.
 */
import { kitFor, loadableAround, nextLoadable, prevLoadable, platePair } from '../loadable';
import { assembleEvidencePacket, resolveSetPrescription, explainRecommendation, PROVENANCE } from '../livePrescription';
import { nearestLoad, plateCaption } from '../plateCaption';
import { smartWarmup } from '../smartWarmup';
import { decisionFromPacket, nextSentence } from '../askForFeedback/reasons';

const DAY = 86_400_000;
const NOW = 1_750_000_000_000;
const lbKg = (lb) => Math.round(lb * 453.59237) / 1000;
const multiple = (w, step) => Math.abs(w / step - Math.round(w / step)) < 1e-6;

const isReal = {
  barbell: (w, _inc, bar = 20) => w === bar || plateCaption(w, bar) != null || (w < bar && multiple(w, 2.5)),
  smith: (w) => multiple(w, 2.5),
  machine_plate_loaded: (w, inc) => multiple(w, inc ?? 2.5),
  machine_selectorised: (w, inc) => multiple(w, inc ?? 2.5),
  cable: (w, inc) => multiple(w, inc ?? 2.5),
  dumbbell: (w) => multiple(w, 2.5) || multiple(w, w < 10 ? 1 : 2),
  kettlebell: (w) => w >= 4 && multiple(w, 2),
};
// Pounds (ruled 25 Dec 2026): 5 lb steps from 25 lb, 2.5 lb below that, whole pounds under the lightest step; a
// kettlebell is a kilogram bell read in whole pounds (16 kg is 35 lb).
const isRealPounds = (kg, kit) => {
  const lb = kg / 0.45359237;
  const on = (step) => Math.abs(lb - Math.round(lb / step) * step) < 0.012;
  if (kit === 'kettlebell') return on(1);
  return on(lb < 12.4 ? 0.5 : (lb < 24.9 ? 2.5 : 5));
};

const seeded = (seed) => {
  let s = seed;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const LADDER = [4, 6, 8, 10, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48];
function randomInput(r, equipmentCategory, pounds, bar, load0 = null) {
  const pick = (a) => a[Math.floor(r() * a.length)];
  const incrementKg = pick([1.25, 2.5, 5, null]);
  // What the person has lifted is itself loadable here, unless `load0` says otherwise.
  const load = {
    dumbbell: () => pick([5, 7, 9, 10, 12, 12.5, 15, 20, 22, 22.5, 30, 40]),
    kettlebell: () => pick(LADDER),
    cable: () => (incrementKg ?? 2.5) * pick([1, 2, 4, 7, 10, 20]),
    barbell: () => bar + 2.5 * pick([0, 1, 2, 4, 8, 13, 16, 32, 48]),
  }[equipmentCategory] ?? (() => (/machine/.test(equipmentCategory) ? incrementKg ?? 2.5 : 2.5) * pick([1, 2, 4, 8, 14, 20, 40]));
  const poundSizes = equipmentCategory === 'kettlebell' ? [9, 13, 18, 26, 35, 44, 53, 70, 88] : [5, 10, 15, 22.5, 25, 45, 60, 90, 135, 185, 225, 315];
  const weigh = load0 ? () => load0(pick) : pounds ? () => lbKg(pick(poundSizes)) : load;
  const sets = (w, reps, at) => [0, 1, 2].map((k) => ({
    exerciseId: 'e', setType: 'straight', weight: w, actualReps: reps(), setNumber: k + 1, targetRepsMin: 8, targetRepsMax: 12, createdAt: at + k,
  }));
  let at = NOW - Math.floor(r() * 5) * DAY;
  const rawHistory = Array.from({ length: 1 + Math.floor(r() * 5) }, () => {
    at -= pick([3, 4, 7, 7, 20, 40, 100]) * DAY;
    return {
      at, difficulty: pick([null, 2, 3, 3, 4, 5]), jointDiscomfort: pick([null, null, null, 2]), eased: r() < 0.1, isDeload: r() < 0.05,
      sets: sets(weigh(), () => pick([4, 6, 8, 10, 12, 12, 12, 13]), at),
    };
  });
  const isDeload = r() < 0.08;
  return {
    exercise: {
      id: 'e', exerciseType: 'weight_reps', category: pick(['compound', 'isolation']), incrementKg, equipmentCategory, units: 'kg',
      loadUnits: pounds ? 'lbs' : 'kg', loadSemantics: /machine/.test(equipmentCategory) && r() < 0.2 ? 'assisted' : null, ...(bar === 20 ? {} : { barKg: bar }),
    },
    prescription: { repsMin: 8, repsMax: 12, startingWeight: null },
    rawHistory,
    rawToday: !load0 && r() < 0.3 ? sets(weigh(), () => pick([5, 8, 12, 15]), NOW).slice(0, 1) : [],
    senior: {
      isDeload, deloadTargets: isDeload ? [{ weight: rawHistory[0].sets[0].weight, reps: 6 }] : null, blockFinished: r() < 0.08,
      layoffDays: Math.floor((NOW - rawHistory[0].at) / DAY),
      readinessTweak: r() < 0.2 ? { reduces: true, loadFactor: pick([0.9, 0.95]), because: pick(['athlete_reentry_choice', 'below_par']) } : null,
    },
    now: NOW,
  };
}

describe('every suggested weight can be loaded', () => {
  test.each([...Object.keys(isReal).map((kit) => [kit, 20]), ['barbell', 10], ['barbell', 7.5], ['barbell', 18]])('%s, kilograms (bar %s kg)', (kit, bar) => {
    const r = seeded(7);
    const wrong = [];
    for (let i = 0; i < 1500; i += 1) {
      const input = randomInput(r, kit, false, bar);
      const packet = assembleEvidencePacket(input);
      for (const set of [1, 2, 3]) {
        const { weight, provenance } = resolveSetPrescription(packet, set);
        if (weight != null && !isReal[kit](weight, input.exercise.incrementKg, bar)) wrong.push([weight, provenance, set, i]);
      }
    }
    expect(wrong).toEqual([]);
  });

  test.each(Object.keys(isReal))('%s, pounds', (kit) => {
    const r = seeded(8);
    const wrong = [];
    for (let i = 0; i < 1000; i += 1) {
      const packet = assembleEvidencePacket(randomInput(r, kit, true, 20));
      for (const set of [1, 2, 3]) {
        const { weight, provenance } = resolveSetPrescription(packet, set);
        if (weight != null && !isRealPounds(weight, kit)) wrong.push([weight / 0.45359237, provenance, set, i]);
      }
    }
    expect(wrong).toEqual([]);
  });

  // The fault itself: 104 kg logged on a bar, and the coach asking for 104 again.
  test.each(['barbell', 'dumbbell', 'kettlebell'])('%s: whatever the person logged before, loadable or not', (kit) => {
    const r = seeded(9);
    const wrong = [];
    for (let i = 0; i < 2000; i += 1) {
      const input = randomInput(r, kit, false, 20, (pick) => pick([21, 23, 33.5, 41.25, 61, 84, 104, 118.75, 151]) + pick([0, 0.5, 1]));
      const packet = assembleEvidencePacket(input);
      for (const set of [1, 2, 3]) {
        const { weight, provenance } = resolveSetPrescription(packet, set);
        if (weight != null && !isReal[kit](weight)) wrong.push([weight, provenance, set, i]);
      }
    }
    expect(wrong).toEqual([]);
  });

  test('warm-ups too', () => {
    for (const [kit, name] of [['barbell', 'Bench press'], ['dumbbell', 'Dumbbell press'], ['kettlebell', 'Goblet squat'], ['cable', 'Cable row']]) {
      for (const incrementKg of [1.25, 2.5, 5]) {
        for (const workingKg of [24, 40, 62.5, 100, 140]) {
          const { rows } = smartWarmup({ workingKg, reps: 8, exercise: { name, equipmentCategory: kit, incrementKg, category: 'compound' }, unit: 'kg', barKg: 20 });
          rows.forEach((row) => expect([kit, incrementKg, row.weightKg ?? row.weight, isReal[kit](row.weightKg ?? row.weight, kit === 'cable' ? Math.max(2.5, incrementKg) : incrementKg)]).toEqual([kit, incrementKg, row.weightKg ?? row.weight, true]));
        }
      }
    }
  });
});

describe('how a target is rounded', () => {
  const words = (packet) => JSON.stringify(explainRecommendation(packet, 1)).replace(/\u00a0/g, ' ');
  const ask = (weight, { reps = [12, 12, 12], difficulty = 3, joint = null, days = 4, exercise = {}, senior = {}, today = [], band = [8, 12], before = [], authored = null, sessionIsDeload = false } = {}) => {
    const at = NOW - days * DAY;
    const packet = assembleEvidencePacket({
      exercise: { id: 'e', exerciseType: 'weight_reps', category: 'compound', incrementKg: 2.5, equipmentCategory: 'barbell', units: 'kg', loadUnits: 'kg', ...exercise },
      prescription: { repsMin: band[0], repsMax: band[1] },
      rawHistory: [[weight, reps, difficulty, joint], ...before].map(([kg, list, rated = 3, pain = null], i) => ({
        at: at - i * 4 * DAY, difficulty: rated, jointDiscomfort: pain, isDeload: sessionIsDeload && i === 0,
        sets: list.map((n, k) => ({ exerciseId: 'e', setType: 'straight', weight: kg, actualReps: n, setNumber: k + 1, targetRepsMin: 8, targetRepsMax: 12, createdAt: at - i * 4 * DAY + k })),
      })),
      rawToday: today.map((s, k) => ({ exerciseId: 'e', setType: 'straight', setNumber: k + 1, createdAt: NOW + k, ...s })),
      senior: { layoffDays: days, ...senior },
      authored,
      now: NOW,
    });
    return { ...resolveSetPrescription(packet, today.length + 1), packet };
  };
  const TOPPED = PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED;

  test('a step up is the heaviest loadable weight inside the step, or the next one up when the step is finer than the kit', () => {
    expect(ask(100)).toMatchObject({ weight: 102.5, provenance: TOPPED });
    expect(ask(40)).toMatchObject({ weight: 42.5, provenance: TOPPED }); // 5% is 42 kg
    expect(ask(60, { exercise: { incrementKg: 5, equipmentCategory: 'cable' } })).toMatchObject({ weight: 65, provenance: TOPPED });
  });

  test('a hold stays on a weight that can be loaded, and takes the nearest when it cannot, saying so', () => {
    const smith = { reps: [9, 9, 9], exercise: { equipmentCategory: 'smith' } };
    expect(ask(102.5, smith).weight).toBe(102.5);
    const { weight, packet } = ask(104.25, smith);
    expect(weight).toBe(105);
    expect(words(packet)).toContain("104.25 kg cannot be loaded exactly, so today's weight is 105 kg.");
    expect(ask(103.75, smith).weight).toBe(102.5); // half way: the easier one
  });

  test('a bar is asked for what the bar in Settings and its plates make, as the plate line under the box says', () => {
    const good = { reps: [9, 9, 9] };
    for (const barKg of [20, 18, 15]) {
      for (const kg of [104, 101, 100.5, 21, 63.75]) {
        for (const reps of [good.reps, [6, 6, 6], [12, 12, 12]]) {
          const { weight } = ask(kg, { reps, exercise: { barKg } });
          expect([kg, barKg, weight, weight === barKg || plateCaption(weight, barKg) != null || weight < barKg]).toEqual([kg, barKg, weight, true]);
        }
      }
    }
    // Between sets too, whatever was logged a minute ago.
    for (const actualReps of [5, 10, 14]) {
      const { weight } = ask(104, { ...good, today: [{ weight: 104, actualReps }] });
      expect([actualReps, weight, plateCaption(weight, 20) != null]).toEqual([actualReps, weight, true]);
    }
    expect([ask(104, good).weight, ask(21, good).weight, ask(100.5, good).weight]).toEqual([105, 20, 100]);
    expect(ask(100.5, { ...good, exercise: { barKg: 18 } }).weight).toBe(100.5);
  });

  test('protective targets never round up past themselves', () => {
    const smith = { equipmentCategory: 'smith' };
    const kettlebell = { equipmentCategory: 'kettlebell' };
    // The nearest is 105, and 16 for the 15 kg bell. Pain, missed reps and a session rated 4 or 5 all go under.
    for (const why of [{ joint: 2 }, { joint: 2, reps: [9, 9, 9] }, { reps: [7, 6, 5] }, { reps: [9, 9, 9], difficulty: 5 }, { reps: [9, 9, 9], difficulty: 4 }, { difficulty: 4 }]) {
      expect(ask(104.25, { ...why, exercise: smith }).weight).toBe(102.5);
      expect(ask(15, { ...why, exercise: kettlebell }).weight).toBe(12);
      expect(ask(104, why).weight).toBe(102.5);
    }
    expect(ask(15, { reps: [9, 9, 9], exercise: kettlebell }).weight).toBe(16);
    // Pain, and the plan has moved to another rep range.
    const moved = { joint: 2, reps: [12, 12, 12], band: [3, 5] };
    expect(ask(104.25, { ...moved, exercise: smith }).weight).toBe(102.5);
    expect(ask(104, moved).weight).toBe(102.5);
    expect(ask(20, { senior: { readinessTweak: { reduces: true, loadFactor: 0.95 } } }).weight).toBeLessThanOrEqual(20);
    expect(ask(104, { reps: [9, 9, 9], days: 20 }).weight).toBeLessThanOrEqual(104 * 0.9);
    expect(ask(104, { reps: [9, 9, 9], senior: { blockFinished: true } }).weight).toBeLessThanOrEqual(104);
  });

  test('a recovery week is on the plates too, and never past the weight a sore joint was last lifted with', () => {
    const week = (weight) => ({ senior: { isDeload: true, deloadTargets: [{ weight, reps: 6 }] } });
    expect(ask(100, week(91.25)).weight).toBe(90);
    expect(ask(101, week(101)).weight).toBe(100);
    for (const joint of [2, 3]) {
      expect(ask(100, { joint, ...week(102.5) }).weight).toBe(100);
      expect(ask(27, { joint, ...week(27.5), exercise: { equipmentCategory: 'cable' } }).weight).toBe(27);
      expect(ask(lbKg(220), { joint, ...week(lbKg(225)), exercise: { loadUnits: 'lbs' } }).weight).toBe(lbKg(220));
      expect(ask(100, { joint, ...week(102.5), exercise: { equipmentCategory: null } }).weight).toBe(100);
    }
    // Nothing sore either: no recovery target is above the last lift, in any unit or on kit nobody has described.
    expect(ask(100, week(102.5)).weight).toBe(100);
    expect(ask(100, { ...week(102.5), exercise: { equipmentCategory: null } }).weight).toBe(100);
    expect(ask(lbKg(220), { ...week(lbKg(225)), exercise: { loadUnits: 'lbs' } }).weight).toBe(lbKg(220));
    expect(ask(20, { ...week(15), exercise: { equipmentCategory: 'machine', loadSemantics: 'assisted' } }).weight).toBe(20);
    // A lighter session already done in the recovery week counts as the last lift.
    expect(ask(90, { before: [[100, [12, 12, 12]]], sessionIsDeload: true, ...week(100) }).weight).toBe(90);
    // Lighter than planned today: the next set asks for no more than that. As planned: the plan stands.
    expect(ask(100, { ...week(100), today: [{ weight: 80, actualReps: 6 }] }).weight).toBe(80);
    expect(ask(100, { ...week(100), today: [{ weight: 100, actualReps: 6 }] }).weight).toBe(100);
    const building = { senior: { isDeload: true, deloadTargets: [{ weight: 80, reps: 6 }, { weight: 100, reps: 6 }] } };
    expect(ask(100, { ...building, today: [{ weight: 80, actualReps: 6 }] }).weight).toBe(100);
    expect(ask(100, { ...building, today: [{ weight: 70, actualReps: 6 }] }).weight).toBe(70);
    // Pain reported in the recovery week itself holds the first week after it.
    const after = (extra) => ask(100, { ...extra, before: [[100, [12, 12, 12]], [97.5, [12, 12, 12]]], sessionIsDeload: true });
    expect(after({}).weight).toBe(102.5);
    expect(after({ joint: 2 })).toMatchObject({ weight: 100, provenance: PROVENANCE.HOLD_BUILDING_RANGE });
    expect(decisionFromPacket(after({ joint: 2 }).packet).privateHold).toBe(true);
  });

  test('a weight the person logged today, or lifted with nothing lighter to give, is left alone', () => {
    expect(ask(100, { today: [{ weight: 104, actualReps: 10 }], exercise: { equipmentCategory: 'cable' } }).weight).toBe(104);
    expect(ask(2.5, { reps: [9, 9, 9], exercise: { incrementKg: 5, equipmentCategory: 'cable' } }).weight).toBe(2.5);
    // A stack marked 7, 14, 21 kg, or in pounds, really is set to that.
    expect(ask(21, { reps: [9, 9, 9], exercise: { incrementKg: 2.5, equipmentCategory: 'cable' } }).weight).toBe(21);
  });

  describe('no step of more than a tenth until the reps are there', () => {
    const HOLD = PROVENANCE.HOLD_BUILDING_RANGE;
    const TOP = [12, 12, 12];

    test('20 kg on the bar: held for reps, then 22.5 kg from the bottom of the range', () => {
      const held = ask(20);
      expect(held).toMatchObject({ weight: 20, repsTarget: 14, provenance: HOLD, nextStepKg: 22.5 });
      expect(words(held.packet)).toContain('The next weight this kit loads is 22.5 kg. Add reps first');
      expect(nextSentence(decisionFromPacket(held.packet), 'kg').replace(/\u00a0/g, ' ')).toBe('keep 20 kg and add reps first, because the next weight this kit loads is 22.5 kg.');
      expect(resolveSetPrescription(held.packet, 2)).toMatchObject({ weight: 20, repsTarget: 12 }); // it is the best set that has to show them
      expect(ask(20, { reps: [13, 12, 12] })).toMatchObject({ weight: 20, repsTarget: 14 });
      expect(ask(20, { reps: [14, 12, 11] })).toMatchObject({ weight: 22.5, repsTarget: 8, provenance: TOPPED });
      expect(ask(20, { before: [[20, TOP]] })).toMatchObject({ weight: 22.5, repsTarget: 8, provenance: TOPPED });
      expect(ask(20, { before: [[20, [12, 12, 10]]] }).weight).toBe(20); // that one was not clean
      expect(ask(20, { reps: [12, 9, 12], before: [[20, TOP]] })).toMatchObject({ weight: 20, repsTarget: 14 }); // nor this one
      const cable = { equipmentCategory: 'cable', incrementKg: 2.5 };
      expect(ask(5, { reps: [12, 8, 8], before: [[5, TOP]], exercise: cable })).toMatchObject({ weight: 5, repsTarget: 20, nextStepKg: 7.5 });
      expect(ask(5, { before: [[5, TOP]], exercise: cable }).weight).toBe(5); // two clean sessions are not enough for half as much again
    });

    test.each([
      ['kg', 10, 12.5, 18, 2.5], ['kg', 7.5, 10, 20, 2.5], ['kg', 5, 10, 20, 5], ['kg', 12.5, 15, 16, 2.5], ['lbs', 10, 12.5, 18, null], ['lbs', 15, 17.5, 15, null],
    ])('%s: %d to %d is more than 15 percent, so the best set has to reach %d first', (unit, from, next, needed, incrementKg) => {
      const load = (n) => (unit === 'lbs' ? lbKg(n) : n);
      const exercise = { equipmentCategory: 'cable', incrementKg, ...(unit === 'lbs' ? { loadUnits: 'lbs' } : {}) };
      const say = (packet) => words(packet).replace(/\u00a0/g, ' ');
      for (const reps of [TOP, [14, 14, 14], [needed - 1, 12, 12]]) {
        const held = ask(load(from), { exercise, reps, before: [[load(from), TOP], [load(from), TOP]] });
        expect(held).toMatchObject({ weight: load(from), repsTarget: needed, provenance: HOLD, nextStepKg: load(next) });
        expect(say(held.packet)).toContain(`Reach ${needed} reps first: it steps up once your best set reaches ${needed}.`);
        expect(say(held.packet)).not.toContain('two sessions running');
      }
      expect(ask(load(from), { exercise, reps: [needed, 12, 12] })).toMatchObject({ weight: load(next), repsTarget: 8, provenance: TOPPED });
      // Within the workout the weight holds, with the same figure.
      const during = (actualReps) => ask(load(from), { exercise, reps: [9, 9, 9], today: [{ weight: load(from), actualReps }] });
      const said = (r) => JSON.stringify(explainRecommendation(r.packet, 2)).replace(/\u00a0/g, ' ');
      expect(during(14)).toMatchObject({ weight: load(from), nextStepKg: load(next) });
      expect(said(during(14))).toContain(`Reach ${needed} reps first.`);
      expect(said(during(needed))).toContain('the step up waits for your next workout');
    });

    test('an eased day asks for no more reps than the range, and says both things', () => {
      const eased = ask(20, { senior: { readinessTweak: { reduces: true, loadFactor: 0.95, because: 'low_readiness' } } });
      expect(eased).toMatchObject({ weight: 17.5, repsTarget: 12, provenance: HOLD, nextStepKg: 22.5 });
      expect(words(eased.packet)).toContain('The next weight this kit loads is 22.5 kg. More reps come first');
      expect(words(eased.packet)).not.toContain('below the bottom of your');
    });

    test('another kind of kit and an effort nobody rated keep to it too', () => {
      expect(ask(16, { exercise: { equipmentCategory: 'kettlebell' } })).toMatchObject({ weight: 16, repsTarget: 18, nextStepKg: 20 });
      expect(ask(16, { exercise: { equipmentCategory: 'dumbbell' } })).toMatchObject({ weight: 16, repsTarget: 14, nextStepKg: 18 });
      expect(ask(20, { difficulty: null, before: [[20, TOP, null]] }).weight).toBe(22.5);
      expect(ask(40, { exercise: { equipmentCategory: 'cable', incrementKg: 5 } })).toMatchObject({ weight: 40, nextStepKg: 45 });
      expect(ask(44, { exercise: { equipmentCategory: 'kettlebell' } }).weight).toBe(48); // inside a tenth
    });

    test('in pounds too: 20 lb waits for the reps, 100 lb does not', () => {
      const lbs = { loadUnits: 'lbs', equipmentCategory: 'dumbbell' };
      const lb = (n) => lbKg(n);
      const held = ask(lb(20), { exercise: lbs });
      expect(held).toMatchObject({ weight: lb(20), repsTarget: 14, provenance: HOLD, nextStepKg: lb(22.5) });
      expect(words(held.packet).replace(/\u00a0/g, ' ')).toContain('The next weight this kit loads is 22.5 lb. Add reps first');
      expect(ask(lb(20), { exercise: lbs, reps: [14, 12, 12] })).toMatchObject({ weight: lb(22.5), repsTarget: 8 });
      expect(ask(lb(20), { exercise: lbs, before: [[lb(20), TOP]] }).weight).toBe(lb(22.5));
      expect(ask(lb(20), { exercise: lbs, reps: [12, 9, 12], before: [[lb(20), TOP]] }).weight).toBe(lb(20));
      expect(ask(lb(35), { exercise: { ...lbs, equipmentCategory: 'kettlebell' } })).toMatchObject({ weight: lb(35), nextStepKg: lb(44) });
      expect(ask(lb(100), { exercise: lbs }).weight).toBe(lb(105));
      // Within a workout.
      const mid = (n) => ask(lb(n), { exercise: lbs, reps: [9, 9, 9], today: [{ weight: lb(n), actualReps: 15 }] });
      expect(mid(20)).toMatchObject({ weight: lb(20), nextStepKg: lb(22.5) });
      expect(mid(100).weight).toBe(lb(105));
      expect(ask(lb(20), { exercise: lbs, authored: { phase: 'growth', kind: 'compound', increment: { kg: 2.5 } } }).weight).toBeGreaterThan(lb(22));
    });

    test('an authored plan keeps its own step, however large', () => {
      const authored = { phase: 'growth', kind: 'compound', increment: { kg: 5 } };
      const plain = { exercise: { incrementKg: 5 } };
      expect(ask(40, { authored, ...plain })).toMatchObject({ weight: 45, repsTarget: 8, provenance: TOPPED });
      expect(ask(20, { authored, ...plain })).toMatchObject({ weight: 25, repsTarget: 8, provenance: TOPPED });
      expect(ask(40, { authored, ...plain, joint: 2 }).weight).toBe(40);
    });

    test('within a workout the weight holds, and it says so', () => {
      const r = ask(20, { reps: [9, 9, 9], today: [{ weight: 20, actualReps: 15 }] });
      expect(r).toMatchObject({ weight: 20, nextStepKg: 22.5 });
      expect(JSON.stringify(explainRecommendation(r.packet, 2)).replace(/\u00a0/g, ' ')).toContain('The next weight this kit loads is 22.5 kg. Add reps first.');
      expect(ask(100, { reps: [9, 9, 9], today: [{ weight: 100, actualReps: 15 }] }).weight).toBe(102.5);
    });

    test('back from a long break: the same limit, within the workout and between workouts', () => {
      const machine = { equipmentCategory: 'machine_selectorised', incrementKg: 2.5 };
      expect(ask(10, { days: 60, exercise: machine, today: [{ weight: 7.5, actualReps: 14 }] }).weight).toBe(7.5);
      // Not even an ordinary step on the first day back, in either unit; on any other day it is one.
      for (const exercise of [machine, { equipmentCategory: 'barbell' }, { equipmentCategory: null }]) {
        // 33 kg is no load for a 20 kg bar: the plates under it come first.
        expect(ask(33, { days: 30, exercise, today: [{ weight: 33, actualReps: 14 }] }).weight).toBe(exercise.equipmentCategory === 'barbell' ? 32.5 : 33);
      }
      expect(ask(lbKg(95), { days: 30, exercise: { loadUnits: 'lbs' }, today: [{ weight: lbKg(95), actualReps: 14 }] }).weight).toBe(lbKg(95));
      expect(ask(33, { days: 4, exercise: machine, today: [{ weight: 33, actualReps: 14 }] }).weight).toBe(35);
      // 100 kg before the break, 80 on the way back: a climb used to give 90.
      const climbing = assembleEvidencePacket({
        exercise: { id: 'e', category: 'compound', incrementKg: 2.5, equipmentCategory: 'barbell', units: 'kg' }, prescription: { repsMin: 8, repsMax: 12 }, now: NOW,
        senior: { layoffDays: 4 },
        rawHistory: [[4, 80], [40, 100], [44, 100]].map(([d, w]) => ({ at: NOW - d * DAY, difficulty: 2, sets: TOP.map((n, k) => ({ exerciseId: 'e', setType: 'straight', weight: w, actualReps: n, setNumber: k + 1, targetRepsMin: 8, targetRepsMax: 12, createdAt: NOW - d * DAY + k })) })),
      });
      expect(resolveSetPrescription(climbing, 1)).toMatchObject({ weight: 87.5, provenance: PROVENANCE.LOAD_ADVANCE_AFTER_BREAK });
    });

    // Somebody who does what is asked, session after session, for a year.
    test.each([
      ['barbell', 20, null], ['barbell', 10, null], ['dumbbell', 1, null], ['dumbbell', 16, null], ['kettlebell', 4, null], ['kettlebell', 16, null],
      ['machine_selectorised', 5, 5], ['cable', 2.5, 2.5], ['machine_plate_loaded', 10, 10],
    ])('%s from %s kg never freezes and never jumps early', (equipmentCategory, start, incrementKg) => {
      const r = seeded(start * 7 + 3);
      for (const follows of [(target) => target, () => 12]) { // reaches the target, or only ever the top of the range
        for (const rate of [() => 2, () => null, () => [2, 3, null][Math.floor(r() * 3)]]) {
          let log = [[start, [8, 8, 8], 2]];
          let same = 0;
          for (let n = 0; n < 104; n += 1) {
            const [last, lastReps] = log[0];
            const rx = ask(last, { reps: lastReps, difficulty: log[0][2], before: log.slice(1, 6), exercise: { equipmentCategory, incrementKg } });
            if (rx.weight > last * 1.1 + 1e-6) {
              const clean = log[1]?.[0] === last && log[1][1].every((x) => x >= 12) && lastReps.every((x) => x >= 12);
              const size = rx.weight / last;
              const needed = size > 1.15 ? Math.max(14, Math.min(20, Math.ceil(38 * size - 30 - 1e-6))) : 14;
              expect(Math.max(...lastReps) >= needed || (clean && size <= 1.15)).toBe(true);
              const kit = kitFor({ equipmentCategory, incrementKg });
              expect(nextLoadable(kit, last)).toBe(rx.weight); // nothing nearer to step to
              expect(rx.repsTarget).toBe(8);
            }
            same = rx.weight > last ? 0 : same + 1;
            // Only a lifter who never goes past the range waits, and only before a step of more than 15 percent.
            const waits = follows(20) < 20 && rx.nextStepKg > last * 1.15;
            if (!waits) expect(same).toBeLessThanOrEqual(8);
            log = [[rx.weight, [0, 1, 2].map(() => Math.max(rx.weight > last ? 8 : 0, follows(rx.repsTarget))), rate()], ...log];
          }
          if (follows(20) === 20) expect(log[0][0]).toBeGreaterThan(start * 1.5);
        }
      }
    });
  });

  test('in pounds too: a protective target never passes the last lift, and a hold never rounds up after a miss', () => {
    const r = seeded(21);
    const wrong = [];
    for (let i = 0; i < 6000; i += 1) {
      const kit = Object.keys(isReal)[i % 7];
      const pounds = i % 2 === 0;
      const input = randomInput(r, kit, pounds, 20, i % 3 === 0 ? (pick) => pick([21, 33.5, 42.5, 61.25, 100, 104]) : null);
      const packet = assembleEvidencePacket(input);
      const assisted = input.exercise.loadSemantics === 'assisted';
      const heaviest = (sets) => (assisted ? Math.min : Math.max)(...sets.map((s) => s.weight));
      const [latest] = input.rawHistory;
      const counted = input.rawHistory.find((s) => !s.isDeload && !s.eased);
      const sore = latest.jointDiscomfort >= 2;
      if (!(sore || packet.senior.layoffDays > 14 || packet.senior.blockFinished) || packet.senior.firstBack || (!sore && counted !== latest)) continue;
      const last = heaviest(input.rawToday.length ? input.rawToday : latest.sets);
      for (const set of [1, 2, 3]) {
        const { weight } = resolveSetPrescription(packet, set);
        if (assisted ? weight < last - 1e-6 : weight > last + 1e-6) wrong.push([i, kit, pounds, last, weight]);
      }
    }
    expect(wrong).toEqual([]);
    const lbs = { loadUnits: 'lbs' };
    expect(ask(42.5, { reps: [9, 9, 9], exercise: lbs }).weight).toBe(lbKg(95)); // 93.7 lb
    for (const why of [{ reps: [7, 6, 5] }, { reps: [9, 9, 9], difficulty: 5 }, { joint: 2 }]) expect(ask(42.5, { ...why, exercise: lbs }).weight).toBe(lbKg(90));
  });

  test('kit nobody has described is left as it was', () => {
    expect(ask(20, { exercise: { equipmentCategory: null } }).weight).toBe(21);
    expect(kitFor({ equipmentCategory: 'sled' })).toBeNull();
  });
});

describe('loadableAround', () => {
  test('the plate line and the coach read the same answer', () => {
    for (let kg = 20.5; kg < 200; kg += 0.5) {
      const { under, over } = loadableAround(kitFor({ equipmentCategory: 'barbell' }), kg);
      const line = nearestLoad(kg, 20, 'kg');
      if (line) expect([line.under, line.over]).toEqual([under, over]);
      else expect(under).toBe(kg);
    }
    expect([platePair('kg'), platePair('lbs')]).toEqual([2.5, 5]);
  });

  test('the next one up and down are loadable and strictly apart', () => {
    for (const kit of ['barbell', 'dumbbell', 'kettlebell', 'cable']) {
      for (const kg of [12, 20, 24, 40, 100]) {
        const k = kitFor({ equipmentCategory: kit, incrementKg: 2.5 });
        expect(nextLoadable(k, kg)).toBeGreaterThan(kg);
        expect(prevLoadable(k, kg)).toBeLessThan(kg);
        expect(isReal[kit](nextLoadable(k, kg), 2.5) && isReal[kit](prevLoadable(k, kg), 2.5)).toBe(true);
      }
    }
  });
});
