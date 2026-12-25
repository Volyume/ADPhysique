/**
 * coachCallOutcome.test.js: the sentence under a past decision in Coaching history (register D319, "What came of the
 * coach's own calls"). Pins that a call is followed up only from saved records, that it is silent
 * when it is too early or the records cannot say, that a call that did not work is said to have not worked, that
 * nothing the safety system owns is ever followed up, and that weight and food go silent under every withheld state.
 */
import { callOutcome } from '../coachCallOutcome';
import { buildCoachContext, SIGNAL } from '../coachContext';
import { buildInterventionRecord, INTERVENTION_KIND } from '../coachIntervention';
import { markApplied } from '../coachApply';
import { coachFiguresWithheld } from '../coachOutput/coachLines';
import { deriveSafetyState, SAFETY_STATE_UNKNOWN } from '../safetyState';
import { checkJargon } from '../whyThisTemplates';
import { R2_BLACKLIST } from '../observability/r2Wording';

// Mondays, the last one after the UK clocks go back (25 October 2026).
const MON = (n) => new Date(2026, 9, 5 + 7 * n).getTime();
const at = (n, day = 6, hour = 10) => new Date(2026, 9, 5 + 7 * n + day, hour).getTime();
const NOW = at(6);
const OPEN = { nowMs: NOW, suppressed: false, figuresWithheld: false, stepFacts: { setsDone: false, planUntil: MON(12) } };

function context({ lifts = 1, energy = 4, rate = -0.5, onTarget = true, target = 2300, goalPhase = 'mild_cut', done = 4, constraint = null } = {}) {
  return buildCoachContext({
    nowMs: NOW,
    training: { sessionsCompleted: done, sessionsPlanned: 4, blockE1rmSlopePct: lifts, physicalConstraint: constraint },
    recovery: { hasCheckin: true, energyScore: energy, sorenessScore: 2 },
    nutrition: { targetKcal: target },
    weight: { ratePctPerWeek: rate, weighInCount: 6, onTarget },
    intent: { goalPhase },
  });
}

// Through JSON, as a saved review is read back.
function review(n, { ctx = {}, ...over } = {}) {
  const c = context(ctx);
  return JSON.parse(JSON.stringify({
    weekStart: MON(n), createdAt: at(n), goalPhase: 'mild_cut', hasEnoughData: true, heldDecisions: [],
    adjustments: { calories: null, training: { signal: 'hold' } }, trend: { onTarget: ctx.onTarget ?? true }, context: c, ...over,
  }));
}

function withSets(week, delta, n, day = 6) {
  return markApplied(week, 'training', {
    volumeDelta: delta, musclesChanged: 5,
    intervention: buildInterventionRecord({
      kind: INTERVENTION_KIND.VOLUME_START, appliedAtMs: at(n, day), direction: Math.sign(delta), magnitude: Math.abs(delta), goalPhase: 'mild_cut',
    }),
    appliedAt: at(n, day),
  });
}

function withCalories(week, change, n, extra = {}) {
  return markApplied({ ...week, adjustments: { ...week.adjustments, calories: { change } } }, 'calories', {
    newKcal: 2300, ...extra,
    intervention: buildInterventionRecord({
      kind: INTERVENTION_KIND.CALORIE_TARGET, appliedAtMs: at(n), direction: Math.sign(change), magnitude: Math.abs(change),
      appliedValue: 2300, goalPhase: 'mild_cut', baseline: { key: 'weight.trend', value: -0.2 },
    }),
  });
}

const sets = (delta, later, opts = {}, week = {}) => {
  const w = withSets(review(0, week), delta, 0);
  return callOutcome({ ...OPEN, week: w, history: [...later, w], decision: 'training', ...opts });
};
const calories = (later, opts = {}, week = review(0), extra = {}) => {
  const w = withCalories(week, -100, 0, extra);
  return callOutcome({ ...OPEN, week: w, history: [...later, w], decision: 'calories', ...opts });
};
const deload = (later, week = {}) => {
  const w = markApplied(review(0, week), 'deload', { appliedAt: at(0) });
  return callOutcome({ ...OPEN, week: w, history: [...later, w], decision: 'deload' });
};
const held = (d, next, opts = {}, week = {}) => {
  const w = review(0, { heldDecisions: [d], ...week });
  return callOutcome({ ...OPEN, week: w, history: next ? [next, w] : [w], decision: 'held', held: d, ...opts });
};
const WAITING = { type: 'calories', code: 'waiting_for_weeks', reason: 'r' };

describe('sets', () => {
  test('a step up that went well', () => {
    expect(sets(1, [review(2), review(1)])).toBe('Two weeks later your lifts were going up and your check-in showed good recovery.');
  });
  test('misses are owned, each by what was seen', () => {
    expect(sets(1, [review(2, { ctx: { energy: 2 } }), review(1)])).toBe('That step up was too much: two weeks later your check-in showed low energy or high soreness.');
    expect(sets(1, [review(2, { ctx: { lifts: -1 } }), review(1)])).toBe('That step up had not paid off yet: two weeks later your lifts were not going up.');
    expect(sets(-1, [review(2, { ctx: { energy: 2 } }), review(1)], {}, { ctx: { energy: 2 } })).toBe('Easing off was not enough: two weeks later your check-in still showed low energy or high soreness.');
    expect(sets(-1, [review(2, { ctx: { lifts: -1 } })])).toBe('Two weeks later your check-in showed good recovery, but your lifts were not going up yet.');
  });
  test('low recovery that was there before the step is not blamed on it', () => {
    expect(sets(1, [review(2, { ctx: { energy: 2 } })], {}, { ctx: { energy: 2 } })).toBe('Two weeks later your check-in showed low energy or high soreness.');
  });
  test('sets taken back out, or added again', () => {
    expect(sets(1, [withSets(review(1), -1, 1)])).toBe('That step up did not hold: your coach took sets out again at the next check-in.');
    expect(sets(1, [withSets(review(2), -2, 2), review(1)])).toBe('That step up did not hold: your coach took sets out again two weeks later.');
    expect(sets(-1, [withSets(review(1), 1, 1)])).toBe('Your coach started adding sets again at the next check-in.');
  });
  test('the added sets were done: said until the step can be judged, and never as a no', () => {
    const done = { stepFacts: { setsDone: true, planUntil: MON(12) } };
    expect(sets(1, [review(1)], done)).toBe('The added sets were all done the week after.');
    expect(sets(1, [review(2)], done)).toMatch(/^Two weeks later/);
    expect(sets(1, [review(1)])).toBeNull();
    expect(sets(-1, [review(1)], done)).toBeNull();
  });
  test('too early', () => {
    expect(sets(1, [])).toBeNull();
    expect(sets(1, [review(1)])).toBeNull();
    // Two calendar weeks on, but the check-in was made before the two weeks were up.
    expect(sets(1, [review(2, { createdAt: at(2, 3) })])).toBeNull();
  });
  test.each([
    ['another step before it was judged', [review(2), withSets(review(1), 1, 1)]],
    ['a recovery week before it was judged', [review(2), markApplied(review(1), 'deload', {})]],
    ['no review until much later', [review(5)]],
    ['too few workouts done', [review(2, { ctx: { done: 1 } })]],
    ['the goal changed', [review(2, { ctx: { goalPhase: 'bulk' } })]],
    ['no check-in answers', [review(2, { context: { ...context(), recovery: { systemic: { signal: SIGNAL.UNKNOWN } } } })]],
    ['a review saved without its facts', [review(2, { context: null })]],
    ['pain or illness that week', [review(2, { safetyHold: true, ctx: { energy: 2 } })]],
    ['a temporary limitation that week', [review(2, { ctx: { lifts: -1, constraint: { active: true } } })]],
    ['sets taken out because of illness', [withSets(review(1, { noteFlags: { illness: true } }), -1, 1)]],
  ])('cannot tell: %s', (_why, later) => { expect(sets(1, later)).toBeNull(); });
  test('cannot tell once the plan it was made for has ended, or is not known', () => {
    expect(sets(1, [review(2)], { stepFacts: { planUntil: at(2, 0) } })).toBeNull();
    expect(sets(1, [withSets(review(1), -1, 1)], { stepFacts: { planUntil: at(1, 0) } })).toBeNull();
    expect(sets(1, [review(2)], { stepFacts: undefined })).toBeNull();
  });
  test('a decision that was never applied has no outcome', () => {
    const w = review(0, { volumeSignal: 1, adjustments: { training: { signal: 'push', note: 'n' } } });
    expect(callOutcome({ ...OPEN, week: w, history: [review(2), w], decision: 'training' })).toBeNull();
  });
});

describe('calories', () => {
  const off = (rate) => review(2, { ctx: { rate, onTarget: false } });
  test('each outcome, with no figure', () => {
    expect(calories([review(2), review(1)])).toBe('Two weeks later your weight trend was moving at the planned rate.');
    expect(calories([review(2, { trend: { onTarget: true, inBand: false } })])).toBe('Two weeks later your weight trend was close to the planned rate.');
    expect(calories([off(-0.3)])).toBe('That change had not done its job yet: two weeks later your weight trend was still not at the planned rate.');
    expect(calories([off(0.1)])).toBe('That change did not work: two weeks later your weight trend had gone the other way.');
  });
  test('too early, or the records cannot say', () => {
    expect(calories([review(1)])).toBeNull();
    expect(calories([review(2, { ctx: { target: 2500 } })])).toBeNull();
    expect(calories([review(2, { ctx: { target: null } })])).toBeNull();
    expect(calories([review(2), withCalories(review(1), -100, 1)])).toBeNull();
    expect(calories([review(2), markApplied(review(1), 'dietBreak', {})])).toBeNull();
    expect(calories([review(2, { context: { ...context(), weight: { trend: { signal: SIGNAL.UNKNOWN } } } })])).toBeNull();
  });
  test('a later check-in that week replaced the decision: why it was made is no longer known', () => {
    const w = { ...withCalories(review(0), -100, 0), adjustments: { calories: null } };
    expect(callOutcome({ ...OPEN, week: w, history: [review(2), w], decision: 'calories' })).toBeNull();
  });
  test.each([
    { rapidWeightLossFlag: true }, { rapidLossCorrectionApplied: true }, { ffmFloorHeld: true },
    { heldDecisions: [{ type: 'ed_pattern_lockout' }] }, { heldDecisions: [{ type: 'ed_pattern_cleared' }] },
  ])('silent when the safety system spoke that week, the week it is judged, or in between: %j', (over) => {
    expect(calories([review(2)], {}, review(0, over))).toBeNull();
    expect(calories([review(2, over)])).toBeNull();
    expect(calories([review(2), review(1, over)])).toBeNull();
    expect(held(WAITING, review(1, over))).toBeNull();
    expect(held(WAITING, review(1), {}, over)).toBeNull();
  });
  test('silent when the change was limited to the floor', () => {
    expect(calories([review(2)], {}, review(0), { clampedToFloor: true })).toBeNull();
  });
});

describe('recovery week', () => {
  test('good, and not enough', () => {
    expect(deload([review(2), review(1)])).toBe('After the recovery week, your check-in showed good recovery.');
    expect(deload([review(2, { ctx: { energy: 1 } })])).toBe('That recovery week was not enough: after it, your check-in showed low energy or high soreness.');
  });
  test('too early, cannot tell, or never taken', () => {
    expect(deload([review(1)])).toBeNull();
    expect(deload([review(3)])).toBeNull();
    expect(deload([review(2, { noteFlags: { illness: true }, ctx: { energy: 1 } })])).toBeNull();
    const w = review(0, { deloadSuggested: true, deloadNote: 'n' });
    expect(callOutcome({ ...OPEN, week: w, history: [review(2), w], decision: 'deload' })).toBeNull();
  });
});

describe('holds', () => {
  test('waiting on the weight trend, answered the week after', () => {
    expect(held(WAITING, review(1))).toBe('The week after, your weight trend was moving at the planned rate.');
    const off = review(1, { trend: { onTarget: false } });
    expect(held(WAITING, off)).toBe('The week after, your weight trend was still not at the planned rate.');
    expect(held(WAITING, withCalories(off, -100, 1))).toBe('The week after, your weight trend was still not at the planned rate, and your calorie target was changed.');
  });
  test('a training hold ends when sets are added', () => {
    const d = { type: 'training_volume_held', reason: 'r' };
    expect(held(d, withSets(review(1), 1, 1))).toBe('The hold ended at the next check-in, when your coach added sets.');
    expect(held(d, review(1))).toBeNull();
  });
  test('too early, a missed week, no trend or a changed goal', () => {
    expect(held(WAITING, null)).toBeNull();
    expect(held(WAITING, review(2))).toBeNull();
    expect(held(WAITING, review(1, { trend: {} }))).toBeNull();
    expect(held(WAITING, review(1, { goalPhase: 'bulk' }))).toBeNull();
    expect(held(WAITING, review(1, { hasEnoughData: false }))).toBeNull();
  });
  test('a hold the safety system made is never followed up', () => {
    for (const d of [
      { type: 'ed_pattern_lockout' }, { type: 'ed_pattern_cleared' }, { type: 'ffm_floor' }, { type: 'intake_read_failed' }, { type: 'rapid_loss_corrected' },
      { type: 'calories', reason: 'Calories held. Wellbeing screen flagged restriction concerns.' }, { type: 'calories', reason: 'safe minimum' },
      { type: 'unwell' }, { type: 'same_cycle_point' }, { type: 'declined_last_time' },
    ]) expect(held(d, withSets(withCalories(review(1), -100, 1), 1, 1))).toBeNull();
  });
});

describe('withheld states fail closed', () => {
  const ADULT = { ageYears: 30, heightCm: 180, weightKg: 80 };
  const CLEAR = deriveSafetyState({ mode: 'normal', edFlag: null, scoffScore: 0 });
  test('nobody withheld: the lines speak', () => {
    expect(calories([review(2)], { figuresWithheld: coachFiguresWithheld({ safety: CLEAR, ...ADULT }) })).not.toBeNull();
  });
  test.each([
    ['calm mode', deriveSafetyState({ mode: 'calm', edFlag: null }), ADULT],
    ['an open flag', deriveSafetyState({ mode: 'normal', edFlag: { id: 1 } }), ADULT],
    ['a positive Wellbeing check', deriveSafetyState({ mode: 'normal', edFlag: null, scoffScore: 2 }), ADULT],
    ['a failed read', deriveSafetyState({ mode: 'read_failed', edFlag: null }), ADULT],
    ['nothing read yet', SAFETY_STATE_UNKNOWN, ADULT],
    ['under 18', CLEAR, { ...ADULT, ageYears: 17 }],
    ['a low BMI', CLEAR, { ...ADULT, weightKg: 55 }],
  ])('%s: no line about weight or food', (_n, safety, person) => {
    const figuresWithheld = coachFiguresWithheld({ safety, ...person });
    expect(calories([review(2)], { figuresWithheld })).toBeNull();
    expect(held(WAITING, review(1), { figuresWithheld })).toBeNull();
  });
  test('suppressed, or a caller that says nothing: no line at all', () => {
    expect(sets(1, [review(2)], { suppressed: true })).toBeNull();
    const w = withSets(review(0), 1, 0);
    expect(callOutcome({ week: w, history: [review(2), w], decision: 'training', nowMs: NOW, stepFacts: OPEN.stepFacts })).toBeNull();
    expect(calories([review(2)], { figuresWithheld: undefined })).toBeNull();
  });
});

describe('wording', () => {
  test('every sentence is plain, one sentence, with no figure, score, praise or we', () => {
    const src = require('fs').readFileSync(require.resolve('../coachCallOutcome'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
    const lines = src.match(/(['`])[^'`\n]*[A-Za-z]+ [a-z]+ [^'`\n]*\1/g);
    expect(lines.length).toBeGreaterThan(12);
    for (const l of lines) {
      expect(l).not.toMatch(/\b[Ww]e\b|%|\u2014|streak|score|well done|great|\bread\b|signal|landed|engine|session/);
      expect(l.replace(/\$\{[^}]*\}/g, '')).not.toMatch(/\d/);
      for (const re of R2_BLACKLIST) expect(l).not.toMatch(re);
    }
    for (const s of [sets(1, [review(2)]), calories([review(2)]), deload([review(2)]), held(WAITING, review(1))]) {
      expect(checkJargon(s)).toEqual(checkJargon('Plain words.'));
      expect(s.match(/\./g)).toHaveLength(1);
    }
  });
  test('the same records give the same sentence, whatever order they come in', () => {
    const w = withSets(review(0), 1, 0);
    const all = [review(1), w, review(2)];
    const frozen = JSON.stringify(all);
    expect(callOutcome({ ...OPEN, week: w, history: all, decision: 'training' })).toBe(callOutcome({ ...OPEN, week: w, history: [...all].reverse(), decision: 'training' }));
    expect(JSON.stringify(all)).toBe(frozen);
  });
});
