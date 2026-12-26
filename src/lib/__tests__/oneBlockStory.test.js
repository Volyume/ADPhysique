/**
 * oneBlockStory.test.js (founder ruling, 26 Dec 2026): Train and the weekly decision name the same block week, the week
 * before a recovery week never asks for more, a fatigue notice needs falls to be the clear story, and the recovery week
 * is a choice with a coach's view beside it.
 */
import { decisionBlockWeek, decisionWeekLine, blockWeekFacts } from '../blockWeek';
import { blockProgress } from '../trainDisplay';
import { compareMainLifts } from '../blockAdvisor';
import { recoveryChoice, buildWeeksSoFar, ADDED_WEEKS_PER_REMINDER } from '../recoveryChoice';
import { trainingAsDrawn } from '../coachOutput/trainingAsDrawn';
import { decisionAsDrawn, decisionNumbersLine } from '../coachHomeCopy';
import { trainingRow } from '../coachDecisionLabels';
import { coachFacts } from '../askCoach/facts';
import { runWeeklyCoach, RECOVERY_WEEK_NOTE } from '../weeklyCoach';

const DAY = 86400000;
const rows = (n, light = [n]) => Array.from({ length: n }, (_, i) => ({ week_index: i + 1, is_deload: light.includes(i + 1) ? 1 : 0 }));

describe('the block week a decision names', () => {
  const start = new Date(2026, 9, 28, 0, 0).getTime(); // a Wednesday: the block starts mid-week
  const block = { startDate: '2026-10-28', plannedWeeks: 8 };
  test('it is Train\'s week, on every day of a block that starts mid-week and crosses no line of its own', () => {
    for (let d = 0; d < 56; d += 1) {
      const at = new Date(2026, 9, 28 + d, 12).getTime();
      const said = decisionWeekLine('Week 4 \u00b7 Mild cut', decisionBlockWeek(block, rows(8), at));
      expect(said).toBe(`${blockProgress(blockWeekFacts(block, at)).label} \u00b7 Mild cut`);
    }
  });
  test('recovery is the row\'s own flag: an unflagged last week is never called one', () => {
    const at = start + 44 * DAY; // week 7
    expect(decisionBlockWeek(block, rows(8), at)).toEqual({ week: 7, total: 8, recovery: 'next' });
    expect(decisionBlockWeek(block, rows(8, []), at)).toEqual({ week: 7, total: 8, recovery: null });
    expect(decisionBlockWeek(block, rows(8), at + 7 * DAY).recovery).toBe('now');
  });
  test('with no block, a block not begun or one that is over, no number is said', () => {
    expect(decisionBlockWeek(null, [], start)).toBeNull();
    expect(decisionBlockWeek(block, rows(8), start - DAY)).toBeNull();
    expect(decisionBlockWeek(block, rows(8), start + 60 * DAY)).toBeNull();
    expect(decisionWeekLine('Week 4 \u00b7 Mild cut', null)).toBe('Mild cut');
    expect(decisionWeekLine('Week 4', null)).toBe('');
  });
});

describe('the engine before and in a recovery week', () => {
  const inputs = {
    checkin: { weekStart: Date.now() - 7 * DAY, energyScore: 5, sorenessScore: 2, stressScore: 2, calsAdherence: 'hit', trainingPerformance: 'exceeded', jointPain: false },
    morningWeights: Array.from({ length: 35 }, (_, i) => ({ loggedAt: Date.now() - (34 - i) * DAY, weightKg: 85 })),
    sessionsCompleted: 4, sessionsPlanned: 4, prsThisWeek: 13, goalPhase: 'maint', weeksInPhase: 4,
    currentCalTarget: 2400, currentStepsTarget: 8000, bodyweightKg: 85, units: 'kg', blockWeekIndex: 7, blockAccumWeeks: 7,
  };
  test('a good week that would add sets adds none, and nothing it says speaks of more', () => {
    const open = runWeeklyCoach(inputs);
    expect(open.volumeSignal).toBeGreaterThan(0);
    for (const recoveryWeek of ['next', 'now']) {
      const out = runWeeklyCoach({ ...inputs, recoveryWeek });
      expect(out.volumeSignal).toBe(0);
      expect(out.adjustments.training.note).toBe(RECOVERY_WEEK_NOTE[recoveryWeek]);
      expect(JSON.stringify(out)).not.toMatch(/more sets|step up in volume|room for a|more work in the plan|will not add sets/i);
    }
    expect(runWeeklyCoach({ ...inputs, recoveryWeek: null })).toEqual({ ...open, ...(open.generatedAt ? { generatedAt: expect.anything() } : {}) });
  });
});

describe('a decision saved before the plan was changed on Train', () => {
  const NOW = Date.now();
  const held = {
    hasEnoughData: true, weekStart: NOW, volumeSignal: 0, recoveryWeek: 'next', recoveryWeekHeld: 2, blockWeek: { week: 7, total: 8, recovery: 'next' },
    whyThisWeek: 'You trained well this week, so your plan carries on as it is.',
    adjustments: { calories: { change: 0 }, training: { signal: 'hold', note: RECOVERY_WEEK_NOTE.next } },
  };
  const push = { ...held, volumeSignal: 2, recoveryWeek: undefined, recoveryWeekHeld: undefined, blockWeek: { week: 7, total: 9, recovery: null }, adjustments: { calories: { change: 0 }, training: { signal: 'push', note: 'There is room for a step up in sets.' } } };
  const read = (decision, nextWeekIsDeload, offered) => {
    const live = trainingAsDrawn(decision, { autonomy: 'collaborative', nextTrainingWeekId: 'w8', nextWeekIsDeload, liveWeekStartMs: NOW });
    const drawn = decisionAsDrawn(decision, { offered, autonomy: 'collaborative', live });
    return { tab: decisionNumbersLine(drawn, { suppressed: false }), ask: coachFacts(drawn).map((f) => f.value).join(' '), row: trainingRow(decision, { live, offered, autonomy: 'collaborative' })?.label ?? '' };
  };
  test.each([[null], [[]]])('Keep building after a recovery week decision: no reader still says recovery (offered %p)', (offered) => {
    const said = read(held, false, offered);
    expect(Object.values(said).join(' ')).not.toMatch(/recovery week/i);
    expect(said.tab).toContain('Next week is a build week');
  });
  test.each([[null], [['training']]])('Take recovery week after a decision to add sets: no reader still says more (offered %p)', (offered) => {
    const said = read(push, true, offered);
    expect(Object.values(said).join(' ')).not.toMatch(/more sets?/i);
    expect(said.tab).toContain('Next week is your recovery week');
  });
});

describe('how the main lifts moved', () => {
  const NOW = Date.now();
  const s = (id, day, weight, reps = 5, workoutId = `${id}-${day}`) => ({ exerciseId: id, workoutId, weight, actualReps: reps, setType: 'normal', completed: 1, createdAt: NOW - day * DAY });
  const lift = (id, a, b) => [s(id, 9, a), s(id, 2, b)];
  const START = NOW - 50 * DAY;
  test('assisted, distance and timed work is never a fall', () => {
    const ex = new Map([
      ['pull', { exerciseType: 'assisted_bodyweight' }], ['carry', { exerciseType: 'weight_distance' }],
      ['plank', { exerciseType: 'duration' }], ['bench', { exerciseType: 'weight_reps' }],
    ]);
    const got = compareMainLifts([...lift('pull', 40, 20), ...lift('carry', 60, 40), ...lift('plank', 20, 10), ...lift('bench', 100, 80)], START, ex);
    expect(got.falls.map((f) => f.exerciseId)).toEqual(['bench']);
  });
  test('a heavier top set for fewer reps is a rise', () => {
    expect(compareMainLifts([s('bench', 9, 100, 10), s('bench', 2, 105, 6)], START, ['bench'])).toEqual({ falls: [], rises: ['bench'] });
  });
  test('coming back to normal after one unusually good day is not a fall', () => {
    const got = compareMainLifts([s('bench', 23, 100), s('bench', 16, 100), s('bench', 9, 112), s('bench', 2, 100)], START, ['bench']);
    expect(got.falls).toEqual([]);
  });
  test('a lighter week\'s workout is left out', () => {
    const list = [s('bench', 9, 100), s('bench', 2, 70, 5, 'light')];
    expect(compareMainLifts(list, START, ['bench']).falls).toHaveLength(1);
    expect(compareMainLifts(list, START, ['bench'], { lightWorkoutIds: new Set(['light']) }).falls).toEqual([]);
  });
});

describe('the recovery choice', () => {
  const at = (currentWeek, totalWeeks = 8) => ({ status: currentWeek === totalWeeks ? 'recovery' : 'active', currentWeek, totalWeeks });
  const standing = (n, from = 7, seen = 0) => rows(n).map((w) => (w.week_index === n ? { ...w, notes: JSON.stringify({ keepBuilding: true, from, seen }) } : w));
  const high = (type, data) => ({ type, severity: 'high', data });
  test('offered in the last build week only', () => {
    for (const w of [1, 5, 6, 8]) expect(recoveryChoice({ blockStatus: at(w), weeks: rows(8) })).toBeNull();
    expect(recoveryChoice({ blockStatus: at(7), weeks: rows(8), checkinRead: true })).toMatchObject({
      keep: true, take: false, recommend: false,
      line: 'Push week, with your recovery week next. Nothing in your check-ins or lifts says you need it yet, so building on is reasonable too.',
    });
    expect(recoveryChoice({ blockStatus: at(7), weeks: rows(8, []) })).toBeNull();
  });
  test('before the planned week any strong sign is a reason to take it, and the choice stays theirs', () => {
    expect(recoveryChoice({ blockStatus: at(7), weeks: rows(8), checkinRead: true, signals: [high('performance_drop', 2)] })).toMatchObject({
      recommend: true, keep: true, coachLine: 'Your coach suggests taking it: your estimated max is down on two of your main lifts.',
    });
  });
  test('while building on, one sign alone does not raise it, two together do, and joint pain that lasts does by itself', () => {
    const say = (signals) => recoveryChoice({ blockStatus: at(8, 10), weeks: standing(10), signals, checkinRead: true });
    expect(say([high('performance_drop', 2)])).toMatchObject({ recommend: false, take: true, line: 'Building on until you take a recovery week.' });
    expect(say([high('performance_drop', 3), high('sustained_fatigue')]).line)
      .toBe('Your coach suggests a recovery week next: your recovery has been low two check-ins running and your estimated max is down on three of your main lifts.');
    expect(say([high('joint_pain_persistent')])).toMatchObject({ recommend: true, line: 'Your coach suggests a recovery week next: you have flagged joint pain two check-ins running.' });
  });
  test('a restriction takes the build option away', () => {
    expect(recoveryChoice({ blockStatus: at(7), weeks: rows(8), restricted: true })).toMatchObject({ keep: false, line: 'Push week, with your recovery week next.' });
  });
  test('the reminder counts added weeks from the last lighter week', () => {
    expect(ADDED_WEEKS_PER_REMINDER).toBe(4);
    expect(buildWeeksSoFar(rows(13), 11, 7)).toEqual({ built: 10, due: 0 });
    expect(buildWeeksSoFar(rows(14), 12, 7)).toEqual({ built: 11, due: 4 });
    expect(buildWeeksSoFar(rows(14, [9, 14]), 12, 7)).toEqual({ built: 2, due: 0 });
  });
  test('no line carries an em dash', () => {
    const all = [7, 8].flatMap((w) => [[], [high('energy')], [high('soreness'), high('sleep')]]
      .map((signals) => recoveryChoice({ blockStatus: at(w, w === 7 ? 8 : 10), weeks: w === 7 ? rows(8) : standing(10), signals })?.line));
    expect(all.join(' ')).not.toMatch(/\u2014/);
  });
});
