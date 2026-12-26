/**
 * A session eased on purpose is not evidence of what the lifter can do, and an unrated session is enough
 * to step up on the way back after a break (lead's rulings, 24 Dec 2026). Real assembler and resolver.
 */
import {
  assembleEvidencePacket, buildEvidencePacket, resolveSetPrescription, explainRecommendation, explainPrescription, prescriptionReasonCopy,
  decisionEvidence, preBreakLoad, PROVENANCE,
} from '../livePrescription';
import { READINESS_RULES } from '../sessionAdjustments';

jest.mock('../database', () => ({
  getLastNWorkoutSets: jest.fn(),
  getWorkoutById: jest.fn(),
  getMesocycleWeekById: jest.fn(async () => null),
  stampCapabilityConstrainedSessions: jest.fn(async (_u, _e, sessions) => sessions),
}));

const DAY = 86_400_000;
const T0 = 1_700_000_000_000;
const lb = (n) => Math.round(n * 0.45359237 * 1000) / 1000;
const TOP = [8, 8, 8];
const E = { eased: true };
const TIRED = { readinessTweak: { reduces: true, loadFactor: 0.95, because: 'low_readiness' } };
const { LOAD_ADVANCE_RANGE_TOPPED: STEP, LOAD_ADVANCE_AFTER_BREAK: CLIMB, HOLD_EFFORT_UNKNOWN: UNRATED } = PROVENANCE;

const session = (day, weight, reps = TOP, extra = {}) => ({
  at: T0 + day * DAY,
  difficulty: 2,
  ...extra,
  sets: reps.map((r, i) => ({
    exerciseId: 'e', setType: 'straight', weight, actualReps: r, setNumber: i + 1, targetRepsMin: 6, targetRepsMax: 8, createdAt: T0 + day * DAY + i,
  })),
});
const packetFor = (history, day, { exercise = {}, senior = {}, authored = null, band = [6, 8], rawToday = [], reads = 3 } = {}) => {
  // As the logger reads: up to three sessions that are neither eased nor a recovery week, six in all.
  const rawHistory = [];
  let counted = 0;
  for (const s of [...history].sort((a, b) => b.at - a.at).slice(0, 6)) {
    if (counted === reads) break;
    if (!s.isDeload && !s.eased) counted += 1;
    rawHistory.push(s);
  }
  return assembleEvidencePacket({
    exercise: { id: 'e', category: 'compound', units: 'kg', ...exercise },
    prescription: { repsMin: band[0], repsMax: band[1] },
    rawHistory,
    rawToday,
    senior: { layoffDays: Math.floor((T0 + day * DAY - rawHistory[0].at) / DAY), ...senior },
    authored,
    now: T0 + day * DAY,
  });
};
const ask = (history, day, opts, pos = 1) => resolveSetPrescription(packetFor(history, day, opts), pos);
const got = (...args) => { const r = ask(...args); return [r.weight, r.repsTarget, r.provenance]; };
const why = (packet) => explainRecommendation(packet, 1).sections.find((s) => s.heading === 'Why').lines;
const GOOD = [session(0, 100), session(4, 100)];

describe('a session eased on purpose does not become the base for the next one', () => {
  test('eased, then a normal day: what was due before', () => {
    expect(ask(GOOD, 8, { senior: TIRED }).weight).toBe(95);
    expect(got([...GOOD, session(8, 95, TOP, E)], 12)).toEqual([102.5, 6, STEP]);
  });

  test('without the marker the ordinary rules read the same session', () => {
    expect(ask([...GOOD, session(8, 95)], 12).weight).toBe(97.5);
  });

  test('a second and a third day below par ease what was due, never the eased weight', () => {
    const once = [...GOOD, session(8, 95, TOP, E)];
    expect(ask(once, 12, { senior: TIRED }).weight).toBe(95);
    const twice = [...once, session(12, 95, TOP, E)];
    expect(ask(twice, 16, { senior: TIRED }).weight).toBe(95);
    expect(got(twice, 16)).toEqual([102.5, 6, STEP]);
  });

  test('the bottom of the range on every set is enough', () => {
    expect(ask([...GOOD, session(8, 95, [6, 6, 6], E)], 12).weight).toBe(102.5);
  });

  test('a set below the range at the eased weight is read by the ordinary rules: a miss holds it, and 5, 5, 5 is dropped by the off-day rule', () => {
    // 95 kg for 5 is more than 10% under the usual estimated max, so the off-day rule leaves it out, eased or not.
    for (const [reps, weight] of [[[8, 8, 5], 95], [[8, 5, 5], 95], [[5, 5, 5], 102.5]]) {
      const bad = ask([...GOOD, session(8, 95, reps, E)], 12);
      expect(bad).toEqual(ask([...GOOD, session(8, 95, reps)], 12));
      expect(bad.weight).toBe(weight);
    }
    // A clean eased day after it goes back to that one, not past it.
    expect(ask([session(0, 100), session(4, 95, [5, 5], E), session(8, 90, TOP, E)], 12).weight).toBe(95);
  });

  test('every session read was eased: the ordinary rules, as now', () => {
    const run = (extra) => [session(0, 95, TOP, extra), session(4, 95, TOP, extra), session(8, 95, TOP, extra)];
    expect(ask(run(E), 12)).toEqual(ask(run({}), 12));
    expect(ask(run(E), 12).weight).toBe(97.5);
    expect(ask([session(0, 95, TOP, E)], 4).weight).toBe(97.5);
  });

  test('a hold and a drop that were due are still due', () => {
    expect(got([session(0, 100, [7, 7, 7]), session(4, 95, TOP, E)], 8)).toEqual([100, 8, PROVENANCE.MATCH_LOAD_ADD_REP]);
    const missed = [session(0, 100, [5, 5]), session(4, 100, [5, 5])];
    expect(got([...missed, session(8, 92.5, TOP, E)], 12)).toEqual([97.5, 6, PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS]);
    expect(ask([session(0, 100, TOP, { difficulty: 5 }), session(4, 95, TOP, E)], 8).provenance).toBe(PROVENANCE.HOLD_EFFORT_VERY_HARD);
  });

  test('two unrated topped sessions still count as two with an eased one between them', () => {
    const u = { difficulty: null };
    expect(got([session(0, 100, TOP, u), session(4, 95, TOP, { ...E, ...u }), session(8, 100, TOP, u)], 12)).toEqual([102.5, 6, STEP]);
  });

  test('below par but the full weight was lifted anyway: that weight counts', () => {
    expect(ask([...GOOD, session(8, 102.5, TOP, E)], 12).weight).toBe(105);
    expect(ask([session(0, lb(225)), session(4, lb(230), TOP, E)], 8)).toEqual(ask([session(0, lb(225)), session(4, lb(230))], 8));
  });

  test('joint pain reported on the eased day still holds that weight', () => {
    const r = got([...GOOD, session(8, 95, TOP, { ...E, jointDiscomfort: 2 })], 12);
    expect([r[0], r[2]]).toEqual([95, PROVENANCE.HOLD_BUILDING_RANGE]);
  });

  test('pounds', () => {
    const history = [session(0, lb(225)), session(4, lb(225))];
    const due = ask(history, 8).weight;
    const eased = ask(history, 8, { senior: TIRED }).weight;
    expect(eased).toBe(lb(215));
    for (const exercise of [{}, { loadUnits: 'lbs' }]) {
      expect(ask([...history, session(8, eased, TOP, E)], 12, { exercise }).weight).toBe(due);
      expect(ask([...history, session(8, eased, TOP, E)], 12, { exercise, senior: TIRED }).weight).toBe(eased);
    }
  });

  test('an assistance machine: more help on the tired day, then the help that was due', () => {
    const opts = { exercise: { loadSemantics: 'assisted' } };
    const history = [session(0, 30), session(4, 30)];
    const due = ask(history, 8, opts).weight;
    const eased = ask(history, 8, { ...opts, senior: TIRED }).weight;
    expect(due).toBeLessThan(30);
    expect(eased).toBeGreaterThan(due);
    const after = [...history, session(8, 35, TOP, E)];
    expect(ask(after, 12, opts).weight).toBe(due);
    expect(why(packetFor(after, 12, opts))[0]).toBe('Last time was eased on purpose, so your coach works from the session before it: 30 kg of assistance.');
  });

  test('bells: a day one bell down does not lose the bell that was due', () => {
    const opts = { exercise: { equipmentCategory: 'kettlebell' } };
    // 16 kg for the 15 reps that earn it, 20 kg due (a quarter more), eased back to 16 kg and only held there.
    expect(ask([session(0, 16, [15, 10, 10]), session(4, 16, [7, 7, 7], E)], 8, opts).weight).toBe(20);
  });

  test('bodyweight: there is no weight to lower, so nothing is set aside', () => {
    for (const exercise of [{ exerciseType: 'reps_only' }, {}]) {
      const run = (extra) => packetFor([session(0, 0, [7, 7, 7]), session(4, 0, [6, 6], extra)], 8, { exercise });
      expect(resolveSetPrescription(run(E), 1)).toEqual(resolveSetPrescription(run({}), 1));
      expect(explainRecommendation(run(E), 1)).toEqual(explainRecommendation(run({}), 1));
    }
  });

  test('an authored plan steps by its own increment from the session before', () => {
    expect(ask([...GOOD, session(8, 97.5, TOP, E)], 12, { authored: { phase: 'growth', kind: 'compound' } }).weight).toBe(105);
  });

  test('a new rep range starts from the session that was not eased', () => {
    const band = [10, 15];
    expect(ask([...GOOD, session(8, 95, TOP, E)], 12, { band }).weight).toBe(ask(GOOD, 12, { band }).weight);
  });

  test('sets logged today still decide the rest of today', () => {
    const rawToday = session(12, 102.5, [8]).sets;
    expect(ask([...GOOD, session(8, 95, TOP, E)], 12, { rawToday }, 2).weight).toBe(102.5);
  });

  test('the reference row still shows the last set actually done', () => {
    expect(ask([...GOOD, session(8, 95, [8, 7, 7], E)], 12, {}, 2).reference).toEqual({ weight: 95, reps: 7 });
  });
});

describe('a session set aside does not use up one of the three', () => {
  const U = { difficulty: null };
  test.each([
    ['inside the climb after a break', [session(0, 100), session(30, 85), session(34, 87.5, TOP, E), session(38, 87.5, TOP, E)], 42, [92.5, 6, CLIMB]],
    ['a drop after two misses', [session(0, 100, [5, 5]), session(4, 100, [5, 5]), session(8, 92.5, TOP, E), session(12, 92.5, TOP, E)], 16, [97.5, 6, PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS]],
    ['two unrated topped sessions', [session(0, 100, TOP, U), session(4, 100, TOP, U), session(8, 97.5, TOP, { ...E, ...U }), session(12, 97.5, TOP, { ...E, ...U })], 16, [102.5, 6, STEP]],
  ])('%s', (_name, history, day, wanted) => {
    expect(got(history, day)).toEqual(wanted);
  });

  test('a session older than three that count is still not worked from', () => {
    const older = [session(-4, 100), ...GOOD, session(8, 100)];
    expect(packetFor(older, 12).history.length + (packetFor(older, 12).older?.length ?? 0)).toBe(3);
    // Handed over with an eased session, the fourth takes the free place: 97.5 while the window stayed at three.
    expect(ask([session(-4, 100), ...GOOD, session(8, 95, TOP, E)], 12, { reads: 6 }).weight).toBe(102.5);
  });

  test('another rep range: the same limit, and the same reach', () => {
    const high = (day, kg, extra) => { const s = session(day, kg, [15, 15], extra); s.sets.forEach((x) => { x.targetRepsMin = 12; x.targetRepsMax = 15; }); return s; };
    const asideAt = (history, day) => decisionEvidence(packetFor(history, day)).easedAside?.map((s) => s.sets?.[0]?.weight ?? s.working[0].weight) ?? [];
    expect(asideAt([high(0, 75), high(20, 67.5, E)], 40)).toEqual([67.5]);
    expect(asideAt([high(0, 75), high(20, 67.5, E)], 47)).toEqual([]);
    expect(asideAt([high(0, 75), high(14, 67.5, E), high(24, 67.5, E)], 34)).toEqual([67.5, 67.5]);
  });

  test('one, two, three or four eased days, before or between, change nothing', () => {
    for (const reps of [TOP, [7, 7, 7], [5, 5]]) {
      for (const extra of [{}, U]) {
        const a = session(0, 100, reps, extra);
        const b = session(20, 100, reps, extra);
        const c = session(10, 100, reps, extra);
        const plain = got([a, c, b], 34);
        for (const days of [[24], [24, 26], [24, 26, 28], [5, 24, 26], [5, 14, 24]]) {
          expect(got([a, c, b, ...days.map((d) => session(d, 90, TOP, { ...E, ...extra }))], 34)).toEqual(plain);
        }
        const two = [session(6, 100, reps, extra), session(12, 100, reps, extra)];
        expect(got([...two, ...[14, 16, 18, 20].map((d) => session(d, 90, TOP, E))], 24)).toEqual(got(two, 24));
      }
    }
  });
});

describe('with a break', () => {
  test('a break after the eased day is eased from the full weight, once', () => {
    const history = [...GOOD, session(8, 95, TOP, E)];
    for (const [gap, weight] of [[14, 102.5], [15, 90], [30, 85], [41, 85]]) expect(ask(history, 8 + gap).weight).toBe(weight);
    const packet = packetFor(history, 38);
    expect(why(packet)[0]).toBe('Last time was eased on purpose, so your coach works from the session before it: 100 kg.');
    expect(why(packet)[1]).toContain('It has been 30 days since you last did this exercise. The weight is capped at what you used in that session (100 kg)');
  });

  test('once the full weight is past the 45-day limit, the eased session is the evidence and is what is named', () => {
    const history = [...GOOD, session(8, 95, TOP, E)];
    for (const [day, weight] of [[50, 80], [68, 77.5]]) {
      const packet = packetFor(history, day);
      expect(resolveSetPrescription(packet, 1).weight).toBe(weight);
      expect(resolveSetPrescription(packet, 1)).toEqual(resolveSetPrescription(packetFor([...GOOD, session(8, 95)], day), 1));
      expect(prescriptionReasonCopy(explainPrescription(packet)).signal).toBe(`Last time you used 95 kg. Today's suggestion is ${weight} kg.`);
    }
  });

  test('no older weight is reached for past the limit in normal training either', () => {
    const high = session(12, 75, [15, 15]);
    high.sets.forEach((x) => { x.targetRepsMin = 12; x.targetRepsMax = 15; });
    const between = [high, session(24, 60, [6, 6], { isDeload: true }), session(36, 95, TOP, E)];
    const packet = packetFor([session(0, 100), ...between], 47);
    expect(resolveSetPrescription(packet, 1).weight).toBe(97.5);
    expect(JSON.stringify(explainRecommendation(packet, 1))).not.toContain('eased');
    expect(ask([session(0, 100), ...between], 45).weight).toBe(102.5); // two days sooner it is inside
    // Two eased days after it: neither is looked past.
    expect(ask([session(0, 100), high, session(20, 95, TOP, E), session(33, 95, TOP, E)], 47).weight).toBe(97.5);
  });

  test('then the climb is towards the full weight', () => {
    const history = [session(4, 100), session(8, 95, TOP, E), session(38, 85)];
    expect(preBreakLoad(decisionEvidence(packetFor(history, 42)))).toBe(100);
    expect(got(history, 42)).toEqual([92.5, 6, CLIMB]);
  });

  test('an eased day inside the climb: the step that was due is still due', () => {
    const history = [session(0, 100), session(30, 85)];
    expect(ask(history, 34).weight).toBe(92.5);
    const eased = ask(history, 34, { senior: TIRED }).weight;
    expect(eased).toBe(87.5);
    const after = [...history, session(34, eased, TOP, E)];
    expect(got(after, 38)).toEqual([92.5, 6, CLIMB]);
    expect(ask(after, 38, { senior: TIRED }).weight).toBe(87.5);
  });

  test('the first session back is never set aside, eased by an answer or not: the climb starts from it', () => {
    const history = [session(-4, 100), session(0, 100), session(30, 85, TOP, E)];
    expect(got(history, 34)).toEqual([92.5, 6, CLIMB]);
    expect(why(packetFor(history, 34)).join(' ')).not.toContain('eased on purpose');
  });

  test('the 80% floor holds, measured from the weight the coach works from', () => {
    for (const kg of [20, 42.5, 60, 100, 142.5]) {
      const history = [session(0, kg, [7, 7, 7]), session(4, Math.floor((kg * 0.95) / 1.25) * 1.25, [7, 7, 7], E)];
      for (const gap of [4, 20, 40, 60, 90]) {
        const { weight } = ask(history, 4 + gap, { senior: { readinessTweak: { reduces: true, loadFactor: 0.9, because: 'low_readiness' } } });
        const from = 4 + gap <= 45 ? kg : history[1].sets[0].weight; // past the limit, the eased session's own
        expect(weight).toBeGreaterThanOrEqual(Math.floor(from * 0.8 * 4) / 4);
        expect(weight).toBeLessThan(kg);
      }
    }
  });
});

describe('it says so', () => {
  const once = [...GOOD, session(8, 95, TOP, E)];

  test('one eased session', () => {
    const { title, sections } = explainRecommendation(packetFor(once, 12), 1);
    expect(title).toBe('Increase to 102.5 kg');
    expect(sections.find((s) => s.heading === 'Why').lines).toEqual([
      'Last time was eased on purpose, so your coach works from the session before it: 100 kg.',
      'You reached the top of your rep range at 100 kg in that session, and the effort you recorded supported a step up of 2.5 kg. Your reps restart from 6 at the new weight.',
    ]);
    expect(sections.find((s) => s.heading === 'Session your coach works from').lines[0]).toBe('Set 1: 8 reps at 100 kg');
    expect(sections.some((s) => s.heading === 'Last time')).toBe(false);
  });

  test('two, and below par again today', () => {
    const lines = why(packetFor([...once, session(12, 95, TOP, E)], 16, { senior: TIRED }));
    expect(lines[0]).toBe('Your last two sessions were eased on purpose, so your coach works from the session before them: 100 kg.');
    expect(lines[lines.length - 1]).toMatch(/^Your readiness answer today/);
  });

  test('no line for an eased session further back, and none once today decides', () => {
    expect(why(packetFor([GOOD[0], session(4, 95, TOP, E), session(8, 100)], 12)).join(' ')).not.toContain('eased');
    expect(why(packetFor(once, 12, { rawToday: session(12, 102.5, [8]).sets })).join(' ')).not.toContain('eased');
  });

  test('the exercise info sheet', () => {
    const copy = prescriptionReasonCopy(explainPrescription(packetFor(once, 38)));
    expect(copy.signal).toBe("Last time was eased on purpose, so this works from the 100 kg you used before that. Today's suggestion is 85 kg.");
  });

  test('the info sheet and the "why" after misses never call them the last two sessions', () => {
    const miss = (day, reps = [5, 5]) => session(day, 100, reps);
    const eased = (day) => session(day, 92.5, TOP, E);
    const after = packetFor([miss(0, [4, 4]), miss(4), eased(8)], 12);
    expect(prescriptionReasonCopy(explainPrescription(after))).toMatchObject({
      reason: "The last two sessions your coach counted finished below the rep range, so today's suggestion steps down a little to help you build your reps back up.",
      signal: "Last time was eased on purpose, so this works from the 100 kg you used before that. Today's suggestion is 97.5 kg.",
    });
    expect(explainRecommendation(after, 1).title).toBe('Rebuild at 97.5 kg');
    expect(why(after)[1]).toBe('Your best set at 100 kg fell below the bottom of your 6–8 range in the last two sessions your coach counted (5 reps in the later one and 4 reps in the earlier one). The weight steps down from there by 2.5 kg so you can build your reps back up.');
    const between = packetFor([miss(0, [4, 4]), eased(4), miss(8)], 12);
    expect(why(between)).toEqual(['Your best set at 100 kg fell below the bottom of your 6–8 range in the last two sessions your coach counted (5 reps in the later one and 4 reps in the earlier one). The weight steps down by 2.5 kg so you can build your reps back up.']);
    expect(prescriptionReasonCopy(explainPrescription(between))).toMatchObject({ reason: expect.stringContaining('The last two sessions your coach counted finished'), signal: "Last time you used 100 kg. Today's suggestion is 97.5 kg." });
    const help = (packet) => prescriptionReasonCopy(explainPrescription(packet));
    const machine = { exercise: { loadSemantics: 'assisted' } };
    const sore = help(packetFor([session(0, 30, [5, 5]), session(4, 30, [5, 5]), session(8, 35, TOP, E)], 12, machine));
    expect(sore.reason).toMatch(/^The last two sessions your coach counted finished/);
    expect(sore.signal).toMatch(/^Last time was eased on purpose, so this works from the 30 kg you used before that\. Today's suggestion is 3\d(\.\d+)? kg of assistance\.$/);
  });

  test('matching sets with an eased day between are not "twice running"', () => {
    const lines = why(packetFor([session(0, 100, [7, 7]), session(4, 95, TOP, E), session(8, 100, [7, 7])], 12));
    expect(lines).toContain('You have matched 100 kg for 7 reps in the last two sessions your coach counted. One more rep on your first set keeps it moving.');
    expect(why(packetFor([session(0, 100, [7, 7]), session(8, 100, [7, 7])], 12)).join(' ')).toContain('twice running');
  });

  test('a new rep range names the session it works from', () => {
    const packet = packetFor([...GOOD, session(8, 95, TOP, E)], 12, { band: [10, 15] });
    const [first, second] = why(packet);
    expect(first).toBe('Last time was eased on purpose, so your coach works from the session before it: 100 kg.');
    expect(second).toContain('In that session you did 8 reps at 100 kg');
    const twice = why(packetFor([...GOOD, session(8, 95, TOP, E), session(12, 95, TOP, E)], 16, { band: [10, 15] }));
    expect(twice[0]).toBe('Your last two sessions were eased on purpose, so your coach works from the session before them: 100 kg.');
    expect(twice[1]).toContain('In that session you did 8 reps at 100 kg');
    expect(why(packetFor(GOOD, 12, { band: [10, 15] }))[0]).toContain('Last time you did 8 reps at 100 kg');
  });

  test('a finished block, and the weight going back up', () => {
    const packet = packetFor(once, 12, { senior: { blockFinished: true } });
    expect(explainRecommendation(packet, 1).title).toBe('Back to 100 kg');
    expect(why(packet)[1]).toBe('Your training block has finished, so the weight is held at no more than you lifted in that session (100 kg) and your reps restart from 6.');
    const held = packetFor([session(0, 100, [7, 7]), session(4, 95, TOP, E)], 8);
    expect(explainRecommendation(held, 1).title).toBe('Back to 100 kg and add a rep');
    const machine = packetFor([session(0, 30), session(4, 35, TOP, E)], 8, { exercise: { loadSemantics: 'assisted' }, senior: { blockFinished: true } });
    expect(explainRecommendation(machine, 1).title).toBe('Assistance today: 30 kg');
    expect(why(machine).slice(1)).toEqual(["Today's assistance is the same as in that session: 30 kg.", 'Your training block has finished, so your next set never asks for more than you did in that session.']);
  });

  test('a recovery week or an off day beside it: neither "last time" nor "the session before it"', () => {
    const recovery = (day) => session(day, 60, [6, 6], { isDeload: true });
    const line = 'A recent session was eased on purpose, so your coach works from an earlier one: 100 kg.';
    expect(why(packetFor([...GOOD, session(8, 95, TOP, E), recovery(12)], 16))[0]).toBe(line);
    expect(why(packetFor([...GOOD, recovery(8), session(12, 95, TOP, E)], 16))[0]).toBe(line);
    expect(why(packetFor([...GOOD, session(8, 95, TOP, E), session(12, 70, [6, 5])], 16))[0]).toBe(line);
  });

  test('no wording claims "last time" for the session before, and none has an em dash', () => {
    const bases = [[8, 8, 8], [7, 7, 7], [5, 5, 5]];
    for (const reps of bases) {
      for (const difficulty of [null, 2, 5]) {
        for (const exercise of [{}, { loadSemantics: 'assisted' }]) {
          for (const day of [12, 40]) {
            for (const senior of [{}, { blockFinished: true }]) {
              const history = [session(0, 100, reps, { difficulty }), session(4, 100, reps, { difficulty }), session(8, exercise.loadSemantics ? 110 : 90, TOP, E)];
              const text = JSON.stringify(explainRecommendation(packetFor(history, day, { exercise, senior }), 1));
              expect(text).toContain('Last time was eased on purpose');
              expect(text.replace('Last time was eased', '')).not.toMatch(/last time|your last two sessions|twice running|\u2014/i);
            }
          }
        }
      }
    }
  });
});

describe('building back after a break without an effort rating', () => {
  const NONE = { difficulty: null };
  const PRE = [session(-7, 100, [8, 8, 7]), session(0, 100, [8, 8, 7])];

  test('one session topped on every set steps up by the after-break rule', () => {
    const history = [...PRE, session(36, 85, TOP, NONE)];
    expect(got(history, 40)).toEqual([92.5, 6, CLIMB]);
    const lines = why(packetFor(history, 40));
    expect(lines[0]).toBe('Stepping back up after your break: 92.5 kg today, towards the 100 kg you lifted before.');
    expect(lines.join(' ')).not.toMatch(/effort|rating|rated/);
  });

  test('not every set at the top, or one missed, still holds', () => {
    expect(got([...PRE, session(36, 85, [8, 8, 7], NONE)], 40).slice(0, 1)).toEqual([85]);
    expect(ask([...PRE, session(36, 85, [8, 8, 5], NONE)], 40).weight).toBe(85);
    const backOff = session(36, 85, [8, 8, 5], NONE);
    backOff.sets[2].weight = 75;
    expect(ask([...PRE, backOff], 40).provenance).toBe(UNRATED);
  });

  test('lighter sets among them hold, whatever their reps', () => {
    for (const reps of [[8, 6, 6], [8, 8, 8]]) {
      const lighter = session(30, 85, reps, NONE);
      lighter.sets[1].weight = 75;
      lighter.sets[2].weight = 75;
      expect(got([session(0, 100), lighter], 34)).toEqual([85, 8, UNRATED]);
    }
  });

  test('very hard and joint pain still hold', () => {
    for (const difficulty of [4, 5]) expect(got([...PRE, session(36, 85, TOP, { difficulty })], 40).slice(0, 1)).toEqual([85]);
    const sore = ask([...PRE, session(36, 85, TOP, { ...NONE, jointDiscomfort: 2 })], 40);
    expect([sore.weight, sore.provenance]).toEqual([85, UNRATED]);
  });

  test('at or above the old weight, and outside a climb, one unrated session holds and two step up', () => {
    expect(got([PRE[1], session(36, 100, TOP, NONE)], 40)[2]).toBe(UNRATED);
    expect(got([PRE[1], session(36, 102.5, TOP, NONE)], 40)[2]).toBe(UNRATED);
    expect(got([session(0, 97.5), session(4, 100, TOP, NONE)], 8)[2]).toBe(UNRATED);
    expect(got([session(0, 100, TOP, NONE), session(4, 100, TOP, NONE)], 8)).toEqual([102.5, 6, STEP]);
  });

  test('a second break after it: the same weight as before, and the reps of a rated session', () => {
    const after = (difficulty) => ask([...PRE, session(36, 85, TOP, { difficulty })], 56);
    expect(after(null)).toEqual(after(3));
    expect([after(null).weight, after(null).repsTarget]).toEqual([75, 6]);
  });

  test('pounds, an assistance machine and an authored plan', () => {
    expect(ask([session(0, lb(225)), session(30, lb(190), TOP, NONE)], 34).weight).toBe(lb(205));
    expect(ask([session(0, 30), session(30, 35, TOP, NONE)], 34, { exercise: { loadSemantics: 'assisted' } }).weight).toBe(32.5);
    expect(ask([session(0, 40), session(20, 37.5, TOP, NONE)], 24, { authored: { phase: 'growth', kind: 'compound' } }).weight).toBe(40);
  });
});

describe('where the marker comes from', () => {
  test('buildEvidencePacket reads the stored readiness answer, and only the answer that lowers weights', async () => {
    const lowering = Object.keys(READINESS_RULES).filter((k) => READINESS_RULES[k].loadFactor < 1);
    expect(lowering).toEqual(['below_par']);
    const db = require('../database');
    const rows = (s, id) => s.sets.map((x) => ({ ...x, workoutId: id }));
    const day = { a: session(0, 100), b: session(4, 95) };
    db.getLastNWorkoutSets.mockResolvedValue([rows(day.b, 'b'), rows(day.a, 'a')]);
    for (const [answer, weight] of [['below_par', 102.5], ['average', 97.5], [null, 97.5]]) {
      db.getWorkoutById.mockImplementation(async (id) => ({ startedAt: day[id].at, sessionDifficulty: 2, preWorkoutIntent: id === 'b' ? answer : null }));
      const packet = await buildEvidencePacket({ exerciseId: 'e', prescription: { repsMin: 6, repsMax: 8 }, senior: { layoffDays: 4 }, now: T0 + 8 * DAY });
      expect(resolveSetPrescription(packet, 1).weight).toBe(weight);
    }
  });
});
