/**
 * What the engine answers for a person in kilograms, pinned, and proof of whom the loadable-weight rules left alone.
 *
 * Fixed-seed random packets for a lifter in kilograms (some with loads logged in pounds), and a digest of every weight,
 * rep target and reason the engine gave them. A pound rule that leaks into kilograms changes a digest. A deliberate
 * change to the kilogram rules does too: check it is meant, then renew them.
 *
 * The first five were taken on 25 Dec 2026, after every kilogram target became a weight the kit can be loaded with
 * (loadable.js): they pin that behaviour and say nothing about the one before it. The last four were taken on the commit
 * before it (2458e6315): with no kit named, or a person who loads in pounds, nothing moved but a kettlebell's easing.
 * Renewed from that same commit later that day from the packets where no protective hold applies (`isProtected`): joint
 * pain, a break, a recovery week and a finished block stopped asking for more than was lifted last, for everybody. The authored plans' two
 * are from it as well: such a plan is answered as it always was, joint pain apart.
 */
import { assembleEvidencePacket, resolveSetPrescription, preBreakLoad } from '../livePrescription';

const DAY = 86_400_000;
const NOW = 1_750_000_000_000;

const seeded = (seed) => {
  let s = seed;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

function randomInput(r) {
  const pick = (a) => a[Math.floor(r() * a.length)];
  const loadUnits = pick(['kg', 'kg', null]);
  const kilos = pick([1, 2.5, 5, 8, 12, 16, 20, 24, 42.5, 60, 80, 100, 102.5, 140, 180]);
  const pounds = pick([5, 8, 15, 25, 45, 62.5, 95, 135, 137, 185, 225, 315]);
  const load = () => (loadUnits && r() < 0.25 ? Math.round(pounds * 453.59237) / 1000 : Math.max(1, kilos + pick([0, 0, 0, 2.5, -2.5, 1.25])));
  const sets = (weights, reps, at) => weights.map((weight, k) => ({
    exerciseId: 'e', setType: 'straight', weight, actualReps: reps(), setNumber: k + 1, targetRepsMin: pick([8, 8, 8, 5]), targetRepsMax: 12, createdAt: at + k,
  }));
  let at = NOW - Math.floor(r() * 5) * DAY;
  const rawHistory = Array.from({ length: Math.floor(r() * 5) }, () => {
    at -= pick([3, 4, 7, 7, 20, 40, 100]) * DAY;
    const w = load();
    const after = r() < 0.2 ? Math.round(w * 0.85 * 4) / 4 : w;
    return {
      at, difficulty: pick([null, 2, 3, 3, 4, 5]), jointDiscomfort: pick([null, null, null, 2]), eased: r() < 0.1, isDeload: r() < 0.05,
      weekRir: pick([null, 1, 3]), sets: sets([w, after, after], () => pick([4, 6, 8, 10, 12, 12, 12, 13]), at),
    };
  });
  const todayLoad = load();
  const isDeload = r() < 0.08;
  return {
    exercise: {
      id: 'e', exerciseType: r() < 0.03 ? 'reps_only' : 'weight_reps', category: pick(['compound', 'isolation', 'accessory']),
      incrementKg: pick([null, 1.25, 2.5, 5]), equipmentCategory: pick(['barbell', 'dumbbell', 'kettlebell', 'machine', 'cable', null]),
      loadSemantics: r() < 0.1 ? 'assisted' : null, units: 'kg', ...(loadUnits ? { loadUnits } : {}),
    },
    prescription: { repsMin: 8, repsMax: 12, startingWeight: pick([null, 20, 40]) },
    rawHistory,
    rawToday: sets(pick([[], [], [], [todayLoad], [todayLoad, todayLoad]]), () => pick([5, 8, 10, 12, 15]), NOW),
    overrideLoad: r() < 0.05 ? load() : null,
    senior: {
      isDeload, deloadTargets: isDeload ? [{ weight: load(), reps: 6 }] : null, blockFinished: r() < 0.08,
      layoffDays: rawHistory.length ? Math.floor((NOW - rawHistory[0].at) / DAY) : null,
      readinessTweak: r() < 0.15 ? { reduces: true, loadFactor: pick([0.9, 0.95]), because: pick(['athlete_reentry_choice', 'below_par']) } : null,
    },
    authored: r() < 0.08 ? { phase: pick(['growth', 'ramp', 'reduction']), kind: 'compound', repsFirst: r() < 0.5 } : null,
    now: NOW,
  };
}

const answers = (engine, input) => {
  const packet = engine.assembleEvidencePacket(input);
  return JSON.stringify([[1, 2, 3].map((i) => engine.resolveSetPrescription(packet, i)), engine.preBreakLoad(packet)]);
};

function digest(engine, seed, count, change = (input) => input, skip = () => false) {
  const r = seeded(seed);
  let h = 0x811C9DC5;
  for (let kept = 0; kept < count;) {
    const input = change(randomInput(r));
    if (skip(input)) continue;
    kept += 1;
    const text = answers(engine, input);
    for (let k = 0; k < text.length; k += 1) h = Math.imul(h ^ text.charCodeAt(k), 0x01000193);
  }
  return (h >>> 0).toString(16);
}

test.each([
  [1, '37efc04b'], [2, '32615132'], [3, '33da6042'], [4, '82f7ca68'], [5, 'c9a8a52b'],
])('2,000 kilogram packets, seed %i: the answers pinned on 25 Dec 2026', (seed, expected) => {
  expect(digest({ assembleEvidencePacket, resolveSetPrescription, preBreakLoad }, seed, 2000)).toBe(expected);
});

const withExercise = (over) => (input) => ({ ...input, exercise: { ...input.exercise, ...over } });
// All but kettlebells, whose easing in pounds changed with it: to a real bell (35 lb to 26 lb), not to 30 or 22.5 lb.
const inPounds = (input) => withExercise({ loadUnits: 'lbs', ...(input.exercise.equipmentCategory === 'kettlebell' ? { equipmentCategory: 'cable' } : {}) })(input);

// Where the engine is meant to differ from that commit, whatever the kit or the unit.
const isSore = (input) => {
  const packet = assembleEvidencePacket(input);
  return !!(packet.history[0]?.jointFlag || packet.soreRecovery);
};
const wentBadly = (session) => session.difficulty >= 4 || session.working.some((w) => w.reps < (session.band?.min ?? 8));
// A step up in pounds of more than a tenth now waits for the reps: under 110 lb a 5 kg step is one, and so can a climb back be.
const mayStepFar = (packet, read) => read.some((x) => x.afterBreak)
  || [...read, packet.today].some(({ working }) => working.length > 0 && Math.max(...working.map((w) => w.weight)) < 50);
const isProtected = (input) => {
  const packet = assembleEvidencePacket(input);
  // The engine may set the newest session aside (an eased day, an off day) and read the one before it.
  const read = packet.history.slice(0, 2);
  return isSore(input) || read.some((x) => x.jointFlag) || packet.senior.blockFinished || packet.senior.isDeload || packet.senior.layoffDays > 14
    || (input.exercise.loadUnits === 'lbs' && (packet.today.working.some((w) => w.reps < 8) || read.some(wentBadly) || mayStepFar(packet, read)));
};
const authoredOnly = (input) => ({ ...input, authored: { increment: [null, { kg: 5 }, { kg: 2.5 }][input.rawHistory.length % 3], phase: ['growth', 'ramp', 'reduction'][input.rawHistory.length % 3], kind: 'compound', repsFirst: input.rawToday.length === 0 } });

test.each([
  ['no kit named', withExercise({ equipmentCategory: null }), 1, '31e68069', isProtected],
  ['no kit named', withExercise({ equipmentCategory: null }), 2, 'fab61b53', isProtected],
  ['loads in pounds', inPounds, 3, 'c866529', isProtected],
  ['loads in pounds', inPounds, 4, '5037f4b2', isProtected],
  ['an authored plan', authoredOnly, 5, 'a54604a2', isSore],
  ['an authored plan', authoredOnly, 6, '459c69d0', isSore],
  ['an authored plan in pounds', (input) => authoredOnly(withExercise({ loadUnits: 'lbs' })(input)), 7, 'd10bddbb', isSore],
])('%s, seed %#: exactly as on 2458e6315', (_name, change, seed, expected, skip) => {
  expect(digest({ assembleEvidencePacket, resolveSetPrescription, preBreakLoad }, seed, 2000, change, skip)).toBe(expected);
});
