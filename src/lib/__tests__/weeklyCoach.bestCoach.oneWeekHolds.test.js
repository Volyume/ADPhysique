/**
 * Best coach 2.3 (D269), 2.10 (D272), 2.13 (D273) and 5.1 item 7 (D274): the one-week holds on a
 * calorie reduction, and the words they show.
 */
import { runWeeklyCoach } from '../weeklyCoach';
import { intakePattern, intakePatternReason } from '../bestCoach/weekdayPatterns';
import { samePointRatePct } from '../bestCoach/samePointInCycle';
import { shouldAskWeekChanged, recentHoldTypes, WEEK_CHANGED_NOTE } from '../bestCoach/weekChanged';
import { stripAutoNotes } from '../checkinDerive';
import { buildEarlyWarnings } from '../coachOutput/coachLines';

const DAY = 86400000;
const NOW = Date.UTC(2026, 10, 9, 8);
const checkin = (over = {}) => ({ energyScore: 3, sorenessScore: 3, calsAdherence: 'hit', ...over });
// A cut that is losing far too slowly for three weeks: without a hold, calories come down.
const run = (over = {}) => runWeeklyCoach({
  nowMs: NOW, checkin: checkin(), stepsEnabled: false,
  morningWeights: Array.from({ length: 35 }, (_, i) => ({ weightKg: 80, loggedAt: NOW - (34 - i) * DAY })),
  sessionsCompleted: 4, sessionsPlanned: 4, goalPhase: 'mild_cut', weeksInPhase: 10, bodyweightKg: 80, sex: 'male', ageYears: 30, heightCm: 180,
  currentCalTarget: 2300, currentMaintenanceKcal: 2650, consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 99, priorWeekRates: [0, 0], ...over,
});
const change = (o) => o.adjustments.calories?.change ?? 0;
const types = (o) => o.heldDecisions.map((h) => h.type);

const week = (offset, kcalFor) => Array.from({ length: 7 }, (_, i) => {
  const d = new Date(2026, 9, 5 + offset * 7 + i); // Monday 5 October 2026
  const pad = (n) => String(n).padStart(2, '0');
  return { entryDate: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, kcalTotal: kcalFor(d.getDay()) };
});
const weekends = [0, 1, 2, 3].map((w) => week(w, (wd) => ([5, 6].includes(wd) ? 2900 : 2140)));
const pattern = intakePattern({ weeks: weekends, targetKcal: 2150 });

test('the fixture lowers calories, so each hold below is the thing that stops it', () => {
  expect(change(run())).toBeLessThan(0);
});

describe('2.3 the weekday pattern', () => {
  test('finds the two days and both averages', () => {
    expect(pattern).toEqual({ days: ['Fridays', 'Saturdays'], highAvgKcal: 2900, otherAvgKcal: 2140, targetKcal: 2150 });
  });
  test.each([
    ['only two of four weeks', [weekends[0], weekends[1], week(2, () => 2150), week(3, () => 2150)]],
    ['a thin week', [weekends[0].slice(0, 4), weekends[1], weekends[2], weekends[3]]],
    ['three high days', [0, 1, 2, 3].map((w) => week(w, (wd) => ([0, 5, 6].includes(wd) ? 2900 : 2140)))],
    ['the other days over too', [0, 1, 2, 3].map((w) => week(w, (wd) => ([5, 6].includes(wd) ? 2900 : 2400)))],
    ['a planned higher day inside the same weekly total', [0, 1, 2, 3].map((w) => week(w, (wd) => (wd === 6 ? 2650 : 2067)))],
  ])('%s is no pattern', (_n, weeks) => { expect(intakePattern({ weeks, targetKcal: 2150 })).toBeNull(); });
  test('holds the reduction for one week and says why in their numbers', () => {
    const o = run({ intakePattern: pattern });
    expect(change(o)).toBe(0);
    expect(o.heldDecisions.find((h) => h.type === 'weekday_pattern').reason).toBe(
      'Calorie target stays the same. Over the last four weeks your Fridays and Saturdays averaged about 2,900 kcal and your other days about 2,140 kcal, against a target of 2,150 kcal. Those two days explain the gap, so it is worth bringing them nearer your target before your coach lowers the number.');
    expect(types(o)).not.toContain('calories');
    expect(change(run({ intakePattern: pattern, recentHoldTypes: ['weekday_pattern'] }))).toBeLessThan(0);
  });
  test.each([
    ['calm mode', { calmMode: true }], ['an open flag', { edPatternOpen: true }], ['a positive screener', { scoffPositive: true }],
    ['under 18', { ageYears: 16 }], ['a low BMI', { heightCm: 215 }],
  ])('nothing about it is said under %s', (_n, over) => {
    const o = run({ intakePattern: pattern, checkin: checkin({ notes: WEEK_CHANGED_NOTE }), ...over });
    expect(types(o)).not.toEqual(expect.arrayContaining(['weekday_pattern']));
    expect(types(o)).not.toEqual(expect.arrayContaining(['week_changed']));
    expect(JSON.stringify(o.heldDecisions)).not.toMatch(/Fridays/);
  });
  test('one day reads as one day', () => {
    expect(intakePatternReason({ ...pattern, days: ['Saturdays'] })).toMatch(/That one day explains the gap, so it is worth bringing it nearer/);
  });
});

describe('2.10 a week with an illness', () => {
  test('holds a reduction, and says what next week looks like', () => {
    const o = run({ checkin: checkin({ notes: 'Had the flu since Tuesday' }) });
    expect(change(o)).toBe(0);
    expect(types(o)).toContain('unwell');
    expect(buildEarlyWarnings({ output: o, nowMs: NOW }).map((w) => w.key)).toContain('unwell');
  });
  test('the line carries no weight or food, so it is the same for everyone', () => {
    const [line] = buildEarlyWarnings({ output: { noteFlags: { illness: true } } });
    expect(line.text).not.toMatch(/calorie|kcal|weight trend|kg/);
  });
});

describe('2.13 the one question', () => {
  const T0 = NOW - 7 * DAY;
  const off = (i, over = {}) => ({ weekStart: NOW - i * 7 * DAY, trend: { onTarget: false, offTargetDirection: 1, ...over } });
  const due = (over = {}) => shouldAskWeekChanged({
    history: [off(1), off(2), off(3)], weekStart: NOW, targetKcal: 2000, withheld: false,
    intakes: [2010, 1980, 2050].map((avgKcal) => ({ avgKcal, daysLogged: 6 })), ...over,
  });
  test('is asked only after three off-plan weeks with the diary on target', () => {
    expect(due()).toBe(true);
    expect(due({ withheld: true })).toBe(false);
    expect(due({ history: [off(1), off(2)] })).toBe(false);
    expect(due({ history: [off(1), off(2, { offTargetDirection: -1 }), off(3)] })).toBe(false);
    expect(due({ history: [off(1), off(3), off(4)] })).toBe(false);
    expect(due({ intakes: [2010, 1980, 2300].map((avgKcal) => ({ avgKcal, daysLogged: 6 })) })).toBe(false);
    expect(due({ intakes: [2010, 1980, 2000].map((avgKcal) => ({ avgKcal, daysLogged: 3 })) })).toBe(false);
  });
  test('yes holds one reduction once, and is not read as the person\'s own note', () => {
    const yes = checkin({ notes: WEEK_CHANGED_NOTE });
    expect(types(run({ checkin: yes }))).toContain('week_changed');
    expect(change(run({ checkin: yes, recentHoldTypes: ['week_changed'] }))).toBeLessThan(0);
    expect(stripAutoNotes(`Slept badly. ${WEEK_CHANGED_NOTE}`)).toBe('Slept badly.');
  });
  test('recent holds are read from the last four weeks only', () => {
    const h = (weekStart, type) => ({ weekStart, heldDecisions: [{ type }] });
    expect(recentHoldTypes([h(NOW, 'a'), h(T0, 'b'), h(NOW - 35 * DAY, 'c')], NOW)).toEqual(['b']);
  });
});

describe('5.1 item 7 the same point in the cycle', () => {
  // On plan across four weeks (0.4% a week), with 1.2 kg of water building through the last three.
  const weights = Array.from({ length: 42 }, (_, i) => {
    const ago = 41 - i;
    const water = ago >= 28 ? 1.2 * Math.max(0, 1 - Math.abs(ago - 31) / 4) + 0.9 : (ago >= 21 ? 0 : 1.4 * (1 - ago / 21));
    return { weightKg: 80 - 0.0457 * i + water, loggedAt: NOW - ago * DAY };
  });
  test('compares the same seven days four weeks apart', () => {
    const steady = Array.from({ length: 42 }, (_, i) => ({ weightKg: 80 - 0.05 * i, loggedAt: NOW - (41 - i) * DAY }));
    expect(samePointRatePct(steady, NOW)).toBeCloseTo(-0.44, 1);
    expect(samePointRatePct(steady.slice(-20), NOW)).toBeNull();
  });
  test('holds the reduction only for someone who turned cycle tracking on', () => {
    const on = { morningWeights: weights, sex: 'female', heightCm: 170, priorWeekRates: [0.1, 0.1] };
    const plain = run(on);
    expect(change(plain)).toBeLessThan(0);
    const o = run({ ...on, cycleTrackingEnabled: true });
    expect(change(o)).toBe(0);
    expect(types(o)).toContain('same_cycle_point');
  });
});

describe('the safety gates are senior, and speak for themselves', () => {
  const WITHHELD = [
    ['calm mode', { calmMode: true }], ['an open flag', { edPatternOpen: true }], ['a positive screener', { scoffPositive: true }],
    ['under 18', { ageYears: 16 }], ['a low BMI', { heightCm: 215 }],
  ];
  const CYCLE = { sex: 'female', cycleTrackingEnabled: true, heightCm: 170, priorWeekRates: [0.1, 0.1] };
  const flat = Array.from({ length: 42 }, (_, i) => {
    const ago = 41 - i;
    const water = ago >= 28 ? 1.2 * Math.max(0, 1 - Math.abs(ago - 31) / 4) + 0.9 : (ago >= 21 ? 0 : 1.4 * (1 - ago / 21));
    return { weightKg: 80 - 0.0457 * i + water, loggedAt: NOW - ago * DAY };
  });
  test.each(WITHHELD)('illness and the cycle say nothing about weight under %s, and calories never come down', (_n, over) => {
    for (const o of [
      run({ checkin: checkin({ notes: 'Had the flu since Tuesday' }), ...over }),
      run({ ...CYCLE, morningWeights: flat, ...over }),
    ]) {
      expect(change(o)).toBeGreaterThanOrEqual(0);
      expect(JSON.stringify(o.heldDecisions)).not.toMatch(/moves scale weight|water from your cycle/);
      for (const h of o.heldDecisions.filter((x) => ['unwell', 'same_cycle_point'].includes(x.type))) {
        expect(h.reason).toBe('Calorie target stays the same this week.');
      }
    }
  });
  test.each([
    ['illness', { checkin: checkin({ notes: 'Had the flu since Tuesday' }) }],
    ['the weekday pattern', { intakePattern: pattern }],
    ['a changed week', { checkin: checkin({ notes: WEEK_CHANGED_NOTE }) }],
  ])('%s never replaces the energy floor hold', (_n, over) => {
    const low = { recentIntakeAvgKcal: 1500, recentIntakeDaysLogged: 6, currentCalTarget: 1500 };
    const o = run({ ...low, ...over });
    expect(o.ffmFloorHeld).toBe(true);
    expect(types(o)).toContain('ffm_floor');
    expect(types(o)).not.toEqual(expect.arrayContaining(['unwell']));
    expect(change(o)).toBe(0);
  });
});

test('no hold touches a protective increase', () => {
  const o = run({
    morningWeights: Array.from({ length: 28 }, (_, i) => ({ weightKg: 80 - 0.2 * i, loggedAt: NOW - (27 - i) * DAY })),
    checkin: checkin({ energyScore: 1, notes: `Had flu. ${WEEK_CHANGED_NOTE}` }), intakePattern: pattern,
  });
  expect(o.rapidLossCorrectionApplied).toBe(true);
  expect(change(o)).toBeGreaterThan(0);
});
