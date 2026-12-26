/**
 * The sessions after an eased return from a break. The first session back is light
 * because the coach asked for it, so it is evidence to step on from, never an off day.
 * Real assembler and resolver; the days off are read from the dates, as the logger does.
 */
import {
  assembleEvidencePacket, resolveSetPrescription, explainRecommendation, explainPrescription, prescriptionReasonCopy,
  discountOutliers, prevKettlebellLoadKg, prevDumbbellLoadKg, PROVENANCE,
} from '../livePrescription';

const DAY = 86_400_000;
const T0 = 1_700_000_000_000;

const session = (day, weight, reps, extra = {}) => ({
  at: T0 + day * DAY,
  difficulty: 3,
  ...extra,
  sets: reps.map((r, i) => ({
    exerciseId: 'e', setType: 'straight', weight, actualReps: r, setNumber: i + 1,
    targetRepsMin: 6, targetRepsMax: 8, createdAt: T0 + day * DAY + i,
  })),
});
// The logger reads up to three sessions that are not recovery weeks, newest first.
const packetFor = (history, day, { exercise = {}, senior = {}, authored = null, reads = 3 } = {}) => {
  const newest = [...history].sort((a, b) => b.at - a.at);
  const raw = [];
  let counted = 0;
  for (const s of newest) {
    if (counted === reads) break;
    if (!s.isDeload) counted += 1;
    raw.push(s);
  }
  const now = T0 + day * DAY;
  return assembleEvidencePacket({
    exercise: { id: 'e', category: 'compound', units: 'kg', ...exercise },
    prescription: { repsMin: 6, repsMax: 8 },
    rawHistory: raw,
    senior: { layoffDays: newest.length ? Math.floor((now - newest[0].at) / DAY) : null, ...senior },
    authored,
    now,
  });
};
const ask = (history, day, opts) => resolveSetPrescription(packetFor(history, day, opts), 1);
const PRE = [session(-3, 100, [8, 7, 7]), session(0, 100, [8, 8, 7])];
const DONE = [8, 8, 7];

// Every session done as asked, four days apart, from the first one back.
const chain = (pre, gap, count, opts) => {
  const history = [...pre];
  const asked = [];
  for (let i = 0; i < count; i += 1) {
    const day = gap + i * 4;
    const { weight } = ask(history, day, opts);
    asked.push(weight);
    history.push(session(day, weight, DONE));
  }
  return asked;
};

describe('after an eased return the weight steps up from the eased weight', () => {
  test('the reported case: 100 kg, 30 days off, 85 kg done, then 92.5 kg and not 102.5 kg', () => {
    expect(ask(PRE, 30).weight).toBe(85);
    const history = [...PRE, session(30, 85, DONE)];
    for (const later of [2, 4, 7, 10]) {
      const rx = ask(history, 30 + later);
      expect([rx.weight, rx.repsTarget, rx.provenance]).toEqual([92.5, 6, PROVENANCE.LOAD_ADVANCE_AFTER_BREAK]);
    }
    const { title, sections } = explainRecommendation(packetFor(history, 34), 1);
    expect(title).toBe('Increase to 92.5 kg');
    expect(sections.find((x) => x.heading === 'Why').lines).toEqual([
      'Stepping back up after your break: 92.5 kg today, towards the 100 kg you lifted before.',
      'You reached the top of your rep range at 85 kg last time, so you are ready for it. Your reps restart from 6 at the new weight.',
    ]);
  });

  test.each([
    [14, [102.5, 105, 107.5]], // not a break: ordinary progression
    [15, [90, 95, 97.5, 100, 102.5]],
    [21, [90, 95, 97.5, 100, 102.5]],
    [28, [90, 95, 97.5, 100, 102.5]],
    [29, [85, 92.5, 95, 97.5, 100, 102.5]],
    [30, [85, 92.5, 95, 97.5, 100, 102.5]],
    [60, [80, 90, 95, 97.5, 100, 102.5]],
  ])('%i days off, each session done as asked', (gap, weights) => {
    expect(chain(PRE, gap, weights.length)).toEqual(weights);
  });

  test.each([21, 30, 60])('%i days off, the eased session falls short: the eased weight is held', (gap) => {
    const eased = ask(PRE, gap).weight;
    const rx = ask([...PRE, session(gap, eased, [5])], gap + 4);
    expect([rx.weight, rx.provenance]).toEqual([eased, PROVENANCE.HOLD_BUILDING_RANGE]);
  });

  test('the eased session is skipped: the return stays eased', () => {
    expect(ask(PRE, 34).weight).toBe(85);
  });

  test('a second break eases from the weight last used, not from before the first one', () => {
    const history = [...PRE, session(20, 90, DONE)];
    expect(ask(history, 40).weight).toBe(80);
  });

  test('a return eased further by the "I have not trained" answer is kept too', () => {
    const senior = { readinessTweak: { reduces: true, loadFactor: 0.95, because: 'athlete_reentry_choice' } };
    const eased = ask(PRE, 21, { senior }).weight;
    expect(eased).toBe(85);
    expect(ask([...PRE, session(21, eased, DONE)], 25).weight).toBe(92.5);
  });

  test('unrated, very hard and joint-pain returns hold the eased weight', () => {
    for (const extra of [{ difficulty: null }, { difficulty: 5 }, { jointDiscomfort: 2 }]) {
      expect(ask([...PRE, session(30, 85, DONE, extra)], 34).weight).toBe(85);
    }
  });

  test('dumbbells per side step to the next bell', () => {
    const opts = { exercise: { loadSemantics: 'per_side', equipmentCategory: 'dumbbell' } };
    const pre = [session(-3, 30, [8, 7, 7]), session(0, 30, DONE)];
    expect(chain(pre, 30, 4, opts)).toEqual([25, 27.5, 30, 32.5]);
  });

  test('an assistance machine takes help away a step at a time', () => {
    const opts = { exercise: { loadSemantics: 'assisted' } };
    const pre = [session(-3, 30, [8, 7, 7]), session(0, 30, DONE)];
    expect(chain(pre, 30, 4, opts)).toEqual([35, 32.5, 30, 28.75]);
  });

  test('a return done far below the weight asked is believed: the next session builds from what was lifted', () => {
    expect(ask([...PRE, session(30, 40, [6, 5])], 34).weight).toBe(40);
  });

  test('an old weight on the plates is matched before it is passed', () => {
    const pre = [session(-3, 97.5, [8, 7, 7]), session(0, 97.5, DONE)];
    expect(chain(pre, 30, 6)).toEqual([82.5, 90, 92.5, 95, 97.5, 100]);
  });

  test('the limit: once no session from before the break is among the three read, a step can pass an old weight between plates', () => {
    const pre = [session(-3, 101.25, [8, 7, 7]), session(0, 101.25, DONE)];
    expect(chain(pre, 30, 6)).toEqual([85, 92.5, 95, 97.5, 100, 102.5]);
  });

  test('no step is more than a tenth of the old weight, however long the break', () => {
    expect(chain(PRE, 200, 7)).toEqual([70, 80, 90, 92.5, 95, 97.5, 100]);
  });

  test('a caller that reads six sessions keeps the old weight in view until it is matched', () => {
    expect(chain(PRE, 200, 7, { reads: 6 })).toEqual([70, 80, 90, 95, 97.5, 100, 102.5]);
    expect(chain(PRE, 30, 6, { reads: 6 })).toEqual([85, 92.5, 95, 97.5, 100, 102.5]);
    const pre = [session(-3, 101.25, [8, 7, 7]), session(0, 101.25, DONE)];
    expect(chain(pre, 30, 7, { reads: 6 })).toEqual([85, 92.5, 95, 97.5, 100, 101.25, 103.75]);
    // Matched once, then a lighter day: the ordinary rules, not the climb.
    const matched = [...PRE, session(30, 100, DONE), session(34, 97.5, DONE)];
    expect(ask(matched, 38, { reads: 6 }).provenance).toBe(PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED);
  });

  test('a brand-new lift is untouched', () => {
    expect(ask([], 0).provenance).toBe(PROVENANCE.FIRST_TIME_BAND);
    expect(ask([session(0, 60, DONE)], 4).weight).toBe(62.5);
  });
});

describe('a step never passes the weight from before the break until it has been matched', () => {
  const authored = { phase: 'growth', kind: 'compound' };
  const pre = [session(-3, 40, [8, 8, 8]), session(0, 40, [8, 8, 8])];

  test('an authored 5 kg step from 37.5 kg stops at the old 40 kg, then carries on', () => {
    expect(ask(pre, 20, { authored }).weight).toBe(35);
    const back = [...pre, session(20, 37.5, [8, 8, 8])];
    const next = ask(back, 24, { authored });
    expect([next.weight, next.provenance]).toEqual([40, PROVENANCE.LOAD_ADVANCE_AFTER_BREAK]);
    expect(ask([...back, session(24, 40, [8, 8, 8])], 28, { authored }).weight).toBe(45);
  });

  test('the same on an assistance machine, where harder is less help', () => {
    const opts = { authored, exercise: { loadSemantics: 'assisted' } };
    expect(ask([...pre, session(20, 44, [8, 8, 8])], 24, opts).weight).toBe(40);
  });
});

describe('a genuinely bad day is still an off day', () => {
  test('in normal training one poor session does not lower the weight', () => {
    const rx = ask([...PRE, session(4, 70, [6, 5, 5])], 8);
    expect([rx.weight, rx.provenance]).toEqual([102.5, PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED]);
  });

  test('during the build back it is dropped and the eased session carries on', () => {
    const rx = ask([...PRE, session(30, 85, DONE), session(34, 60, [6, 5])], 38);
    expect(rx.weight).toBe(92.5); // the eased session topped, half the gap to 100
  });

  test('a recovery week or another rep range in between is training, not a break', () => {
    const recovery = session(8, 60, [6], { isDeload: true });
    expect(ask([...PRE, recovery, session(16, 70, [6, 5])], 20).weight).toBe(102.5);
    const strength = session(8, 120, [2, 2]);
    strength.sets.forEach((s) => { s.targetRepsMin = 1; s.targetRepsMax = 3; });
    const packet = packetFor([session(0, 100, DONE), strength, session(16, 70, [6, 5])], 20);
    expect(packet.history.some((s) => s.afterBreak)).toBe(false);
  });

  test('the exported filter agrees with the resolver on the assembled packet', () => {
    const packet = packetFor([...PRE, session(30, 85, DONE)], 34);
    const kept = discountOutliers(packet.history.filter((s) => s.comparable));
    expect(kept[0].working[0].weight).toBe(85);
  });
});

describe('an eased weight is one the bar can make', () => {
  const at = (kg, gap, opts) => ask([session(0, kg, DONE)], gap, opts).weight;

  test('kilograms: down to 2.5 kg, and a very light lift to 1.25 kg rather than far below', () => {
    expect([97.5, 90, 100, 60, 42.5].map((w) => at(w, 30))).toEqual([82.5, 75, 85, 50, 35]);
    expect([20, 7.5, 5].map((w) => at(w, 20))).toEqual([17.5, 6.25, 4.5]);
    const easing = { senior: { readinessTweak: { reduces: true, loadFactor: 0.95, because: 'athlete_reentry_choice' } } };
    expect(at(60, 5, easing)).toBe(57.5); // the earned 62.5, less 5% is 59.25
    // Older than the 45-day window it goes through the other path, to the same rule.
    expect(at(97.5, 60)).toBe(80); // 78, and 77.5 is under the 80% floor
  });

  test('a lift with a finer increment of its own rounds to that', () => {
    const cable = { exercise: { category: 'isolation', incrementKg: 1.25, equipmentCategory: 'cable' } };
    expect([12.5, 25, 32.5].map((w) => at(w, 20, cable))).toEqual([11.25, 22.5, 28.75]);
  });

  test('sets already done today at the eased weight are not eased again', () => {
    const senior = { readinessTweak: { reduces: true, loadFactor: 0.95 } };
    const base = { exercise: { id: 'e', category: 'compound', units: 'kg' }, prescription: { repsMin: 6, repsMax: 8 }, rawHistory: [session(0, 100, [7, 7, 7])], senior, now: T0 + 5 * DAY };
    const second = (weight, over = {}) => resolveSetPrescription(assembleEvidencePacket({ ...base, rawToday: session(5, weight, [7]).sets, ...over }), 2).weight;
    expect(resolveSetPrescription(assembleEvidencePacket(base), 1).weight).toBe(95);
    expect(second(95)).toBe(95);
    expect(second(100)).toBe(95); // done at the full weight: the easing still applies, once
    expect(second(80, { overrideLoad: 80 })).toBe(80); // the person's own lighter choice is left alone
  });

  test('the 80% floor holds for every load, kind of kit and easing; the longest breaks keep their own, and a bell with none nearer steps down one', () => {
    const easing = { readinessTweak: { reduces: true, loadFactor: 0.9, because: 'athlete_reentry_choice' } };
    for (const exercise of [{}, { category: 'isolation', incrementKg: 1.25 }, { equipmentCategory: 'dumbbell' }, { equipmentCategory: 'kettlebell' }, { loadSemantics: 'assisted' }]) {
      for (const kg of [4, 5, 7.5, 12, 16, 20, 22, 24, 30, 47.5, 60, 97.5, 101.25, exercise.equipmentCategory === 'kettlebell' ? 48 : 142.5]) {
        for (const gap of [5, 20, 40, 60, 90, 120, 200]) {
          for (const senior of [{}, easing]) {
            const { weight } = ask([session(0, kg, [7, 7, 7])], gap, { exercise, senior });
            const share = gap > 180 ? 0.7 : (gap > 90 ? 0.75 : 0.8);
            if (exercise.loadSemantics === 'assisted') {
              expect(weight).toBeLessThanOrEqual(Math.ceil(kg * (2 - share) * 4) / 4);
              expect(weight).toBeGreaterThanOrEqual(kg);
            } else {
              const floor = Math.floor(kg * share * 4) / 4;
              const below = { kettlebell: prevKettlebellLoadKg, dumbbell: prevDumbbellLoadKg }[exercise.equipmentCategory]?.(kg);
              if (below != null && below < floor) expect(weight === kg ? gap : weight).toBe(weight === kg ? 5 : below);
              else expect(weight).toBeGreaterThanOrEqual(floor);
              // With no break and no easing, a weight no kettlebell comes in is held at the nearest bell.
              const bell = exercise.equipmentCategory === 'kettlebell' && gap === 5 && !senior.readinessTweak ? { 7.5: 8, 47.5: 48 }[kg] : null;
              if (bell) expect(weight).toBe(bell);
              else expect(weight).toBeLessThanOrEqual(kg);
            }
          }
        }
      }
    }
  });

  test('a person who loads in pounds is told in pounds', () => {
    const packet = packetFor([session(0, 102.058, [7, 7, 7])], 30, { exercise: { loadUnits: 'lbs' } });
    expect(explainRecommendation(packet, 1).title.replace(/\u00a0/g, ' ')).toBe('Ease to 190 lb');
  });

  test('pounds: a load no kilogram plate makes, or a caller that says so, rounds to 5 lb', () => {
    const lb = (n) => Math.round(n * 0.45359237 * 1000) / 1000;
    expect(at(lb(225), 30)).toBe(lb(190)); // 191.25 lb
    expect(at(lb(185), 20)).toBe(lb(165)); // 166.5 lb
    expect(at(102, 30, { exercise: { loadUnits: 'lbs' } })).toBe(lb(190)); // 224.9 lb
    const back = [session(0, lb(225), DONE), session(30, lb(190), DONE)];
    expect(ask(back, 34).weight).toBe(lb(205)); // half of 35 lb, rounded down to 15
    expect(at(225, 30, { exercise: { units: 'lbs' } })).toBe(190);
  });
});

describe('the return is not used up by a session the coach cannot learn from', () => {
  test('a recovery week straight after the break: the first normal session is the eased one', () => {
    const recovery = session(30, 60, [6, 6], { isDeload: true });
    const history = [...PRE, recovery];
    const packet = packetFor(history, 37);
    const rx = resolveSetPrescription(packet, 1);
    expect([rx.weight, rx.provenance]).toEqual([85, PROVENANCE.SENIOR_RECOVERY_HOLD]);
    const why = JSON.stringify(explainRecommendation(packet, 1));
    expect(why).toContain('You had a 30-day break from this exercise, and this is your first normal session back in this rep range.');
    expect(prescriptionReasonCopy(explainPrescription(packet)).signal).toBe("Before the break you used 100 kg. Today's suggestion is 85 kg.");
    // Then the climb, as after any other return.
    const back = [...history, session(37, 85, DONE)];
    expect(ask(back, 41).weight).toBe(92.5);
    expect(ask([...back, session(41, 92.5, DONE)], 45).weight).toBe(95);
  });

  test('the same past the 45-day window', () => {
    const history = [...PRE, session(60, 60, [6, 6], { isDeload: true })];
    expect(ask(history, 67).weight).toBe(80);
  });

  const inRange = (day, weight, reps, min, max) => {
    const s = session(day, weight, reps);
    s.sets.forEach((x) => { x.targetRepsMin = min; x.targetRepsMax = max; });
    return s;
  };

  test('back in a higher rep range first: today is still eased from the old weight', () => {
    const history = [...PRE, inRange(30, 60, [15, 14], 12, 15)];
    expect(ask(history, 34).weight).toBe(85);
    expect(ask([...history, session(34, 85, DONE)], 38).weight).toBe(92.5);
  });

  test('back in a lower rep range first: no more than those sets support in this one', () => {
    // 85 kg for 3 is 77.9 kg for 6 by the engine's own estimate.
    expect(ask([...PRE, inRange(30, 85, [3, 3], 2, 4)], 34).weight).toBe(77.5);
    // A strong day in that range does not lift the eased weight.
    expect(ask([...PRE, inRange(30, 110, [3, 3], 2, 4)], 34).weight).toBe(85);
  });

  test('it is not eased twice: only sessions since the break are left to work from', () => {
    const history = [session(0, 100, DONE), ...[20, 30, 40, 50].map((d) => inRange(d, 60, [15, 14], 12, 15))];
    expect(ask(history, 54).weight).toBe(60);
  });
});

describe('one easing a session, on loadable weights, for every set number', () => {
  const lb = (n) => Math.round(n * 0.45359237 * 1000) / 1000;
  const EASE = { readinessTweak: { reduces: true, loadFactor: 0.95, because: 'athlete_reentry_choice' } };
  const READY = { readinessTweak: { reduces: true, loadFactor: 0.95 } };
  // Sets 1 to `count`, each logged at the weight asked before the next is asked for.
  const sets = (history, day, count, opts = {}, log = (w) => w) => {
    const base = packetFor(history, day, opts);
    const working = [];
    const asked = [];
    for (let pos = 1; pos <= count; pos += 1) {
      const { weight } = resolveSetPrescription({ ...base, today: { working: [...working], overrideLoad: null, overrideReps: null } }, pos);
      asked.push(weight);
      working.push({ pos, weight: log(weight, pos), reps: 7, setType: 'straight' });
    }
    return asked;
  };
  const inBand = (s, min, max) => { s.sets.forEach((x) => { x.targetRepsMin = min; x.targetRepsMax = max; }); return s; };

  test.each([50, 60])('%i days off, more sets than last time: the easing is taken once and the floor holds', (gap) => {
    for (const senior of [EASE, READY]) {
      expect(sets([session(0, 100, [7, 7])], gap, 5, { senior })).toEqual([80, 80, 80, 80, 80]);
    }
  });

  test('last time in another rep range: sets past the last count are not eased again', () => {
    const history = [inBand(session(0, 100, [12, 12]), 10, 15)];
    expect(sets(history, 4, 5, { senior: EASE })).toEqual([95, 95, 95, 95, 95]);
    expect(sets(history, 4, 5, { senior: READY })).toEqual([100, 100, 100, 100, 100]);
  });

  test('no history to ease from: the weight picked today is not taken down set after set', () => {
    expect(sets([], 0, 4, { senior: READY }, (w) => w ?? 60)).toEqual([null, 60, 60, 60]);
  });

  test('pounds: a carried-over weight is carried exactly', () => {
    for (const exercise of [{}, { loadUnits: 'lbs' }]) {
      expect(sets([session(0, lb(185), [7, 7, 7])], 20, 4, { exercise })).toEqual([165, 165, 165, 165].map(lb));
    }
  });

  test('pounds: an easing at the 80% floor takes the 5 lb weight above it', () => {
    const senior = { readinessTweak: { reduces: true, loadFactor: 0.9, because: 'athlete_reentry_choice' } };
    expect(sets([session(0, lb(135), [7, 7, 7])], 20, 3, { senior })).toEqual([110, 110, 110].map(lb)); // the floor is 108 lb
  });

  test('pounds: the whole climb stays on the 5 lb grid, with or without the unit passed', () => {
    const pre = [session(-3, lb(225), [8, 7, 7]), session(0, lb(225), DONE)];
    for (const exercise of [{}, { loadUnits: 'lbs' }]) {
      const weights = chain(pre, 20, 5, { exercise, reads: 6 });
      expect(weights).toEqual([200, 210, 215, 220, 225].map(lb));
    }
    // A return stored on the kilogram grid (200.07 lb) still climbs in pounds.
    expect(ask([...pre, session(20, 90.75, DONE)], 24).weight).toBe(lb(210));
  });

  test('a climb asks only for weights the lift can be loaded with', () => {
    const at = (kg) => [session(-3, kg, [8, 8, 8]), session(0, kg, [8, 8, 8])];
    expect(chain(at(20), 30, 2)).toEqual([17.5, 20]);
    const cable = { exercise: { category: 'isolation', incrementKg: 5, equipmentCategory: 'cable' } };
    expect(chain(at(65), 20, 4, { ...cable, reads: 6 })).toEqual([55, 60, 65, 70]); // back at 65 on the third, then an ordinary step up
    for (const exercise of [{}, { category: 'isolation', incrementKg: 1.25 }, { incrementKg: 5 }, { loadSemantics: 'assisted' }]) {
      const step = exercise.incrementKg === 1.25 ? 1.25 : 2.5;
      for (const kg of [10, 17.5, 20, 22.5, 40, 65, 100, 140, 200]) {
        for (const gap of [20, 40, 100, 200]) {
          for (let from = ask(at(kg), gap, { exercise }).weight, i = 0; i < 3 && from !== kg; i += 1) {
            const { weight } = ask([...at(kg), session(gap, from, [8, 8, 8])], gap + 4, { exercise });
            const up = exercise.loadSemantics === 'assisted' ? from - weight : weight - from;
            expect(up).toBeGreaterThan(0);
            expect(exercise.loadSemantics === 'assisted' ? weight >= kg : weight <= kg).toBe(true);
            expect(weight % step).toBe(0);
            from = weight;
          }
        }
      }
    }
  });

  test('lighter back-off sets are eased to loadable weights, the same before and after set 1', () => {
    const structured = (day) => {
      const s = session(day, 100, [7, 7, 7]);
      s.sets.forEach((x, i) => { x.weight = [100, 90, 80][i]; });
      return s;
    };
    const history = [structured(-3), structured(0)];
    expect(sets(history, 20, 3)).toEqual([90, 80, 70]);
    expect([1, 2, 3].map((pos) => resolveSetPrescription(packetFor(history, 20), pos).weight)).toEqual([90, 80, 70]);
    expect(sets(history, 40, 3)).toEqual([85, 75, 67.5]);
    // Two misses in a row and a finer stack: 80, not the 79 no pin makes.
    const missed = [session(0, 100, [5, 4, 4]), session(4, 100, [5, 4, 4])];
    expect(ask(missed, 44, { exercise: { category: 'isolation', incrementKg: 1.25 }, senior: EASE }).weight).toBe(80);
    // Ordinary days are not rounded any differently.
    expect(sets(history, 4, 3)).toEqual([100, 90, 80]);
  });

  test('a cut is described by its weight on every set when rounding moved it', () => {
    const bell = packetFor([session(0, 16, [7, 7, 7])], 20, { exercise: { equipmentCategory: 'kettlebell' } });
    for (const pos of [1, 2, 3]) {
      const why = JSON.stringify(explainRecommendation(bell, pos));
      expect(why).toContain('eased to 12 kg');
      expect(why).not.toContain('about 10%');
    }
  });

  test('a heavier weight than the eased one is named as the change, not the ask', () => {
    const base = packetFor([session(0, 100, [7, 7, 7])], 4, { senior: EASE });
    const today = (kg) => ({ ...base, today: { working: [{ pos: 1, weight: kg, reps: 7, setType: 'straight' }], overrideLoad: kg, overrideReps: null } });
    const { title, sections } = explainRecommendation(today(100), 2);
    expect(title).toBe('Ease to 95 kg');
    expect(sections.find((x) => x.heading === 'Why').lines).toEqual(['You changed the weight to 100 kg today. You chose to ease back in, so the next set is eased to 95 kg.']);
    expect(explainRecommendation(today(80), 2).sections.find((x) => x.heading === 'Why').lines[0]).toContain('You changed the weight to 80 kg today');
  });
});
