/**
 * explainRecommendation: the on-demand "Why this target" copy (logger
 * enhancements brief section 10, decision 4). One test per PROVENANCE branch
 * the engine can produce, plus the no-evidence and not-applicable cases. Each
 * asserts that the text carries the packet's own numbers and that the
 * recommendation it names is the one resolveSetPrescription returns, so the
 * explanation can never drift from the engine.
 */
const {
  assembleEvidencePacket,
  resolveSetPrescription,
  explainRecommendation,
  PROVENANCE,
  WHY_NO_RECOMMENDATION_TITLE,
} = require('../livePrescription');

const NOW = 1_700_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

function row({ weight, reps, setType = 'straight', pos = 1, at = NOW }) {
  return { exerciseId: 'ex1', setType, weight, actualReps: reps, setNumber: pos, targetRepsMin: 8, targetRepsMax: 12, createdAt: at };
}
function hSession(daysAgo, sets, difficulty = 2) {
  const at = NOW - daysAgo * DAY;
  return { at, difficulty, sets: sets.map((s, i) => row({ ...s, pos: i + 1, at: at + i * 1000 })) };
}
function sets3(weight, a, b, c) {
  return [{ weight, reps: a }, { weight, reps: b }, { weight, reps: c }];
}
function packet({ rawHistory = [], rawToday = [], prescription = { repsMin: 8, repsMax: 12 }, senior = {}, exercise = {}, overrideLoad = null, authored = null } = {}) {
  return assembleEvidencePacket({
    exercise: { id: 'ex1', exerciseType: 'weight_reps', category: 'compound', units: 'kg', ...exercise },
    prescription, senior, rawHistory, rawToday, overrideLoad, overrideReps: null, now: NOW, authored,
  });
}
const today = (weight, reps, pos) => row({ weight, reps, pos, at: NOW + pos * 1000 });
const text = (ex) => [ex.title, ...ex.sections.flatMap((s) => [s.heading || '', ...s.lines])].join('\n');
const section = (ex, heading) => ex.sections.find((s) => s.heading === heading);

describe('explainRecommendation', () => {
  test('MATCH_LOAD_ADD_REP: hold the weight, add a rep, with the sets that were the evidence', () => {
    const hist = [7, 14].map((d) => hSession(d, sets3(40, 11, 10, 9)));
    const p = packet({ rawHistory: hist, prescription: { repsMin: 8, repsMax: 12 } });
    const rx = resolveSetPrescription(p, 1);
    expect(rx.provenance).toBe(PROVENANCE.MATCH_LOAD_ADD_REP);
    const ex = explainRecommendation(p, 1);
    expect(ex.available).toBe(true);
    expect(ex.title).toBe('Keep 40 kg and add a rep');
    expect(section(ex, 'Target').lines).toEqual([
      'Your prescribed range is 8–12 reps.',
      `Target for set 1: ${rx.repsTarget} reps at 40 kg.`,
    ]);
    expect(section(ex, 'Last time').lines).toEqual(['Set 1: 11 reps at 40 kg', 'Set 2: 10 reps at 40 kg', 'Set 3: 9 reps at 40 kg']);
    expect(text(ex)).toMatch(/Your best sets last time were 11 reps at 40 kg, inside your 8–12 rep range/);
    expect(text(ex)).not.toMatch(/—/);
  });

  test('LOAD_ADVANCE_RANGE_TOPPED: increase, with the step taken from the packet', () => {
    const hist = [7, 14].map((d) => hSession(d, sets3(80, 12, 12, 12), 2));
    const p = packet({ rawHistory: hist });
    const rx = resolveSetPrescription(p, 1);
    expect(rx.provenance).toBe(PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED);
    const ex = explainRecommendation(p, 1);
    expect(ex.title).toBe(`Increase to ${rx.weight} kg`);
    expect(text(ex)).toContain('top of your rep range at 80 kg last time');
    expect(text(ex)).toContain(`step up of ${rx.weight - 80} kg`);
    expect(text(ex)).toContain('reps restart from 8');
  });

  test('LOAD_ADVANCE_RANGE_TOPPED with no rating: the reps are named as the reason, never a recorded effort', () => {
    const hist = [7, 14].map((d) => hSession(d, sets3(80, 12, 12, 12), null));
    const p = packet({ rawHistory: hist });
    const rx = resolveSetPrescription(p, 1);
    expect(rx.provenance).toBe(PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED);
    const ex = explainRecommendation(p, 1);
    expect(text(ex)).toContain('on every set in your last two sessions');
    expect(text(ex)).toContain('No effort rating was recorded');
    expect(text(ex)).toContain(`step up of ${rx.weight - 80} kg`);
    expect(text(ex)).not.toContain('the effort you recorded');
    expect(text(ex)).not.toMatch(/—/);
  });

  test('HOLD_EFFORT_UNKNOWN: topped but no effort recorded', () => {
    const hist = [hSession(7, sets3(80, 12, 12, 12), null)];
    const p = packet({ rawHistory: hist });
    expect(resolveSetPrescription(p, 1).provenance).toBe(PROVENANCE.HOLD_EFFORT_UNKNOWN);
    const ex = explainRecommendation(p, 1);
    expect(ex.title).toBe('Keep 80 kg');
    expect(text(ex)).toContain('no effort rating was recorded');
  });

  test('HOLD_EFFORT_VERY_HARD: topped but recorded very hard, with the rating', () => {
    const hist = [7, 14].map((d) => hSession(d, sets3(80, 12, 12, 12), 4));
    const p = packet({ rawHistory: hist });
    expect(resolveSetPrescription(p, 1).provenance).toBe(PROVENANCE.HOLD_EFFORT_VERY_HARD);
    const ex = explainRecommendation(p, 1);
    expect(ex.title).toBe('Keep 80 kg');
    expect(text(ex)).toContain('you rated it 4 out of 5');
  });

  test('HOLD_BUILDING_RANGE: one session below the range holds the load', () => {
    const hist = [hSession(7, sets3(80, 6, 6, 6)), hSession(14, sets3(80, 10, 9, 9))];
    const p = packet({ rawHistory: hist });
    expect(resolveSetPrescription(p, 1).provenance).toBe(PROVENANCE.HOLD_BUILDING_RANGE);
    const ex = explainRecommendation(p, 1);
    expect(ex.title).toBe('Keep 80 kg and build your reps');
    expect(text(ex)).toContain('6 reps at 80 kg, below the bottom of your 8–12 range');
  });

  test('LOAD_DROP_CONSECUTIVE_MISS: two misses, names both and the step down', () => {
    const hist = [hSession(7, sets3(80, 6, 6, 5)), hSession(14, sets3(80, 7, 6, 6))];
    const p = packet({ rawHistory: hist });
    const rx = resolveSetPrescription(p, 1);
    expect(rx.provenance).toBe(PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS);
    const ex = explainRecommendation(p, 1);
    expect(ex.title).toBe(`Reduce to ${rx.weight} kg`);
    expect(text(ex)).toContain('(6 reps last time and 7 reps the time before)');
    expect(text(ex)).toContain(`steps down by ${80 - rx.weight} kg`);
  });

  test('CURRENT_SESSION_STRONGER: an overshoot today raises the load', () => {
    const hist = [7, 14].map((d) => hSession(d, sets3(40, 10, 9, 8)));
    const p = packet({ rawHistory: hist, rawToday: [today(40, 14, 1)] });
    const rx = resolveSetPrescription(p, 2);
    expect(rx.provenance).toBe(PROVENANCE.CURRENT_SESSION_STRONGER);
    const ex = explainRecommendation(p, 2);
    expect(ex.title).toBe(`Increase to ${rx.weight} kg`);
    expect(text(ex)).toContain('Your last set today was 14 reps at 40 kg');
    expect(section(ex, 'Today so far').lines).toEqual(['Set 1: 14 reps at 40 kg']);
    expect(section(ex, 'Last time')).toBeTruthy();
  });

  test('CURRENT_SESSION_FATIGUE_ADJUST: a miss today steps the load down', () => {
    const hist = [7, 14].map((d) => hSession(d, sets3(40, 10, 9, 8)));
    const p = packet({ rawHistory: hist, rawToday: [today(40, 5, 1)] });
    const rx = resolveSetPrescription(p, 2);
    expect(rx.provenance).toBe(PROVENANCE.CURRENT_SESSION_FATIGUE_ADJUST);
    const ex = explainRecommendation(p, 2);
    expect(ex.title).toBe(`Reduce to ${rx.weight} kg`);
    expect(text(ex)).toContain('5 reps at 40 kg, below the bottom of your 8–12 range');
  });

  test('CURRENT_SESSION_FATIGUE_ADJUST: a large in-band shortfall holds the load and lowers the reps', () => {
    const hist = [7, 14].map((d) => hSession(d, sets3(40, 12, 12, 12)));
    const p = packet({ rawHistory: hist, rawToday: [today(40, 9, 1)] });
    const rx = resolveSetPrescription(p, 2);
    expect(rx.provenance).toBe(PROVENANCE.CURRENT_SESSION_FATIGUE_ADJUST);
    const ex = explainRecommendation(p, 2);
    expect(ex.title).toBe('Keep 40 kg');
    expect(text(ex)).toContain(`rep target is lowered to ${rx.repsTarget}`);
  });

  test('STABLE_BACKOFF_PATTERN: names the pattern and its ratio', () => {
    const mk = (d) => hSession(d, [{ weight: 100, reps: 10 }, { weight: 80, reps: 10 }, { weight: 80, reps: 9 }]);
    const p = packet({ rawHistory: [mk(7), mk(14), mk(21)] });
    const rx = resolveSetPrescription(p, 2);
    expect(rx.provenance).toBe(PROVENANCE.STABLE_BACKOFF_PATTERN);
    const ex = explainRecommendation(p, 2);
    expect(ex.title).toBe(`${rx.weight} kg for set 2`);
    expect(text(ex)).toContain('set 2 was lighter than your top weight of 100 kg, at about 80% of it');
  });

  test('SENIOR_RECOVERY_HOLD: deload week uses the deload plan', () => {
    const p = packet({ rawHistory: [hSession(7, sets3(80, 10, 9, 8))], senior: { isDeload: true, deloadTargets: [{ weight: 60, reps: 8 }] } });
    const rx = resolveSetPrescription(p, 1);
    expect(rx.provenance).toBe(PROVENANCE.SENIOR_RECOVERY_HOLD);
    const ex = explainRecommendation(p, 1);
    expect(ex.title).toBe('Recovery week: 60 kg');
    expect(text(ex)).toContain('recovery week plan: 60 kg for 8 reps');
    expect(section(ex, 'Last time')).toBeUndefined();
  });

  test('SENIOR_RECOVERY_HOLD: layoff names the days, the cap and the trim', () => {
    const p = packet({ rawHistory: [hSession(20, sets3(80, 10, 9, 8)), hSession(27, sets3(80, 10, 9, 8))], senior: { layoffDays: 20 } });
    const rx = resolveSetPrescription(p, 1);
    expect(rx.provenance).toBe(PROVENANCE.SENIOR_RECOVERY_HOLD);
    const ex = explainRecommendation(p, 1);
    expect(ex.title).toBe(`Ease to ${rx.weight} kg`);
    expect(text(ex)).toContain('It has been 20 days since you last did this exercise');
    expect(text(ex)).toContain('(80 kg)');
  });

  test('SENIOR_RECOVERY_HOLD: a finished block holds and restarts the reps', () => {
    const p = packet({ rawHistory: [hSession(7, sets3(80, 10, 9, 8)), hSession(14, sets3(80, 10, 9, 8))], senior: { blockFinished: true } });
    const rx = resolveSetPrescription(p, 1);
    expect(rx.provenance).toBe(PROVENANCE.SENIOR_RECOVERY_HOLD);
    const ex = explainRecommendation(p, 1);
    expect(text(ex)).toContain('Your training block has finished');
    expect(text(ex)).toContain('reps restart from 8');
  });

  test('USER_CHOICE_RESPECTED: names the weight the person chose', () => {
    const p = packet({ rawHistory: [hSession(7, sets3(40, 10, 9, 8))], overrideLoad: 45 });
    expect(resolveSetPrescription(p, 1).provenance).toBe(PROVENANCE.USER_CHOICE_RESPECTED);
    const ex = explainRecommendation(p, 1);
    expect(ex.title).toBe('Your weight: 45 kg');
    expect(text(ex)).toContain('You changed the weight to 45 kg today');
  });

  test('FIRST_TIME_BAND: with a starting weight, names it and the range', () => {
    const p = packet({ prescription: { repsMin: 6, repsMax: 10, startingWeight: 30 } });
    expect(resolveSetPrescription(p, 1).provenance).toBe(PROVENANCE.FIRST_TIME_BAND);
    const ex = explainRecommendation(p, 1);
    expect(ex.available).toBe(true);
    expect(ex.title).toBe('Start at 30 kg');
    expect(section(ex, 'Target').lines[0]).toBe('Your prescribed range is 6–10 reps.');
    expect(section(ex, 'Last time')).toBeUndefined();
  });

  test('FIRST_TIME_BAND without a starting weight: nothing invented', () => {
    const ex = explainRecommendation(packet({}), 1);
    expect(ex.available).toBe(false);
    expect(ex.title).toBe(WHY_NO_RECOMMENDATION_TITLE);
    expect(text(ex)).toContain('no starting weight');
    expect(text(ex)).not.toMatch(/\d+ kg/);
  });

  test('INSUFFICIENT_EVIDENCE: only stale history, so no recommendation to explain', () => {
    const p = packet({ rawHistory: [hSession(90, sets3(80, 10, 9, 8))] });
    expect(resolveSetPrescription(p, 1).provenance).toBe(PROVENANCE.INSUFFICIENT_EVIDENCE);
    const ex = explainRecommendation(p, 1);
    expect(ex.available).toBe(false);
    expect(ex.title).toBe(WHY_NO_RECOMMENDATION_TITLE);
    expect(text(ex)).toContain('no recent sets on this exercise to build a target from');
    expect(text(ex)).not.toContain('80');
  });

  test('suppressed cases: duration, reps-only, a non-working set and a circuit position', () => {
    const hist = [hSession(7, sets3(40, 10, 9, 8))];
    for (const exerciseType of ['duration', 'distance', 'reps_only']) {
      const ex = explainRecommendation(packet({ rawHistory: hist, exercise: { exerciseType } }), 1);
      expect(ex.available).toBe(false);
      expect(ex.title).toBe(WHY_NO_RECOMMENDATION_TITLE);
    }
    const p = packet({ rawHistory: hist });
    expect(explainRecommendation(p, { index: 1, setType: 'warmup' }).available).toBe(false);
    expect(explainRecommendation(p, { index: 1, evidenceClass: 'circuit_ballistic' }).available).toBe(false);
    expect(explainRecommendation(null, 1).available).toBe(false);
  });

  test('readiness easing is named with its percentage and retitles the target', () => {
    const hist = [7, 14].map((d) => hSession(d, sets3(40, 10, 9, 8)));
    const p = packet({ rawHistory: hist, senior: { readinessTweak: { reduces: true, loadFactor: 0.9, because: 'low_readiness' } } });
    const rx = resolveSetPrescription(p, 1);
    const ex = explainRecommendation(p, 1);
    expect(ex.title).toBe(`Ease to ${rx.weight} kg`);
    expect(text(ex)).toContain('Your readiness answer today eased this to 35 kg.');
  });

  // Seen on a phone, 24 Dec 2026: 100 kg topped, a step up decided, a below-par answer, and the sheet read
  // "supported a step up of -5 kg". The step is the decision's, and the readiness line says what came off.
  test('a step up on a below-par day names the step that was decided, never a negative one', () => {
    const hist = [7, 14].map((d) => hSession(d, sets3(100, 12, 12, 12), 2));
    const plain = packet({ rawHistory: hist });
    const decided = resolveSetPrescription(plain, 1);
    expect(decided.provenance).toBe(PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED);
    expect(decided.weight).toBeGreaterThan(100);
    const p = packet({ rawHistory: hist, senior: { readinessTweak: { reduces: true, loadFactor: 0.95, because: 'low_readiness' } } });
    const rx = resolveSetPrescription(p, 1);
    expect(rx.weight).toBeLessThan(100);
    const ex = explainRecommendation(p, 1);
    const said = text(ex);
    expect(ex.title).toBe(`Ease to ${rx.weight} kg`);
    expect(said).toContain(`supported a step up of ${decided.weight - 100} kg.`);
    expect(said).toContain(`Your readiness answer today eased this to ${rx.weight} kg.`);
    expect(said).not.toMatch(/step up of [-\u2212]/);
    // With no cut the sentence is the one it always was.
    expect(text(explainRecommendation(plain, 1))).toContain(`supported a step up of ${decided.weight - 100} kg.`);
  });

  test('authored plan phases are named from the packet', () => {
    const hist = [7, 14].map((d) => hSession(d, sets3(40, 10, 9, 8)));
    const reduction = packet({ rawHistory: hist, authored: { phase: 'reduction', kind: 'compound' } });
    expect(text(explainRecommendation(reduction, 1))).toContain('This is a recovery week in your plan');
    const ramp = packet({ rawHistory: hist, authored: { phase: 'ramp', kind: 'compound' } });
    expect(text(explainRecommendation(ramp, 1))).toContain('This is a ramp week in your plan');
  });

  test('read-only: it neither mutates the packet nor changes what the engine returns', () => {
    const hist = [7, 14].map((d) => hSession(d, sets3(40, 11, 10, 9)));
    const p = packet({ rawHistory: hist, rawToday: [today(40, 12, 1)] });
    const before = JSON.stringify(p);
    const rx1 = resolveSetPrescription(p, 2);
    explainRecommendation(p, 2);
    expect(JSON.stringify(p)).toBe(before);
    expect(resolveSetPrescription(p, 2)).toEqual(rx1);
  });

  test('every branch the engine can produce yields copy, never an empty explanation', () => {
    // The provenance of each fixture above, collected: all 14 codes appear.
    const seen = new Set();
    const cases = [
      packet({ rawHistory: [7, 14].map((d) => hSession(d, sets3(40, 11, 10, 9))) }),
      packet({ rawHistory: [7, 14].map((d) => hSession(d, sets3(80, 12, 12, 12), 2)) }),
      packet({ rawHistory: [hSession(7, sets3(80, 12, 12, 12), null)] }),
      packet({ rawHistory: [7, 14].map((d) => hSession(d, sets3(80, 12, 12, 12), 4)) }),
      packet({ rawHistory: [hSession(7, sets3(80, 6, 6, 6)), hSession(14, sets3(80, 10, 9, 9))] }),
      packet({ rawHistory: [hSession(7, sets3(80, 6, 6, 5)), hSession(14, sets3(80, 7, 6, 6))] }),
      packet({ rawHistory: [7, 14].map((d) => hSession(d, sets3(40, 10, 9, 8))), rawToday: [today(40, 14, 1)] }),
      packet({ rawHistory: [7, 14].map((d) => hSession(d, sets3(40, 10, 9, 8))), rawToday: [today(40, 5, 1)] }),
      packet({ rawHistory: [7, 14, 21].map((d) => hSession(d, [{ weight: 100, reps: 10 }, { weight: 80, reps: 10 }, { weight: 80, reps: 9 }])) }),
      packet({ rawHistory: [hSession(7, sets3(80, 10, 9, 8))], senior: { isDeload: true, deloadTargets: [{ weight: 60, reps: 8 }] } }),
      packet({ rawHistory: [hSession(7, sets3(40, 10, 9, 8))], overrideLoad: 45 }),
      packet({ prescription: { repsMin: 6, repsMax: 10, startingWeight: 30 } }),
      packet({ rawHistory: [hSession(90, sets3(80, 10, 9, 8))] }),
      packet({ rawHistory: [hSession(4, sets3(70, 12, 12, 12), 3), hSession(30, sets3(80, 10, 9, 8))] }),
    ];
    cases.forEach((p, i) => {
      const pos = i === 6 || i === 7 ? 2 : (i === 8 ? 2 : 1);
      seen.add(resolveSetPrescription(p, pos).provenance);
      const ex = explainRecommendation(p, pos);
      expect(ex.title).toBeTruthy();
      expect(ex.sections.length).toBeGreaterThan(0);
    });
    expect(seen.size).toBe(Object.keys(PROVENANCE).length);
  });
});
