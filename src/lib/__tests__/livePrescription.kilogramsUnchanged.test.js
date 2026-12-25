/**
 * A person in kilograms is asked for exactly what they were before pound targets came in (25 Dec 2026).
 *
 * Fixed-seed random packets for a lifter in kilograms (some with loads logged in pounds), and a digest of every weight,
 * rep target and reason the engine gave them on the commit before that change (07ea16c5a). A pound rule that leaks into
 * kilograms changes a digest. A deliberate change to the kilogram rules does too: check it is meant, then renew them.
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

function digest(engine, seed, count) {
  const r = seeded(seed);
  let h = 0x811C9DC5;
  for (let i = 0; i < count; i += 1) {
    const text = answers(engine, randomInput(r));
    for (let k = 0; k < text.length; k += 1) h = Math.imul(h ^ text.charCodeAt(k), 0x01000193);
  }
  return (h >>> 0).toString(16);
}

test.each([
  [1, '3711f77c'], [2, 'c1508cb'], [3, '7ddb044d'], [4, '842c32bc'], [5, '9cac4ddd'],
])('2,000 kilogram packets, seed %i: every answer as before', (seed, expected) => {
  expect(digest({ assembleEvidencePacket, resolveSetPrescription, preBreakLoad }, seed, 2000)).toBe(expected);
});
