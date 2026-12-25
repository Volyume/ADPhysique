/**
 * A workout opened on another day (25 Dec 2026): what the text calls it, and what it says comes next.
 *
 * Three cases, decided once by feedbackWorkout.whenDone. Today: unchanged (buildFeedbackPrompt.test.js holds that text).
 * Another day with nothing done since: "this workout", its age, and the next weights the engine gives for the real gap.
 * Trained since: nothing about what comes next.
 */
import { buildFeedbackPrompt } from '../buildFeedbackPrompt';
import { PROVENANCE, assembleEvidencePacket, resolveSetPrescription } from '../../livePrescription';
import {
  ANOTHER_DAY, loadText, nextDecisionFromPacket, nextSentence, reasonSentence,
} from '../reasons';
import {
  CASES, DAY, START, lift, rows,
} from './fixtures';

const at = (name, when, daysAgo, over = {}) => {
  const input = CASES[name]();
  return buildFeedbackPrompt({ ...input, ...over, session: { ...input.session, ...over.session, when, daysAgo, asOf: START + daysAgo * DAY } });
};
const NAMES = Object.keys(CASES);
const FALLBACK = 'since this workout. The coach will set the next weights when I next train.';
const SINCE = 'I have trained since this workout, so what came next has already happened.';

test.each(NAMES)('%s, done today: exactly the text with no timing given', (name) => {
  expect(at(name, 'today', 0)).toEqual(buildFeedbackPrompt(CASES[name]()));
});

describe('another day, nothing done since', () => {
  test.each(NAMES)('%s: "this workout" everywhere, its age once, early', (name) => {
    const { text, preview } = at(name, 'earlier', 12);
    const all = `${text} ${preview.sections.map((s) => s.title).join(' ')}`;
    expect(all).not.toMatch(/\btoday\b/i);
    expect(text.split('This workout was 12 days ago.')).toHaveLength(2);
    expect(preview.sections[0].text).toMatch(/\nThis workout was 12 days ago\.$/);
    expect(text.replace('12 days ago', '')).not.toMatch(/\bago\b/);
    expect(text).toContain('and what would help next time?');
  });
  test('one day is one day', () => { expect(at('normal', 'earlier', 1).text).toContain('This workout was 1 day ago.'); });

  test('each sentence and heading that names the day', () => {
    const { text, preview } = at('normal', 'earlier', 3, { lifts: [{ ...CASES.normal().lifts[0], setDelta: -1 }] });
    expect(text).toContain('Purpose of this workout: normal training, week 3 of 5');
    expect(text).toContain('My question: given what this workout was meant to do, how well did I carry it out, and what would help next time?');
    expect(text).toContain('Judge it against what this workout was for, not as an all-out workout.');
    expect(text).toContain('Personal bests in this workout: Bench press');
    expect(text).toContain('The coach took off 1 set for this workout.');
    expect(text).toContain('60 kg x 10, 10, 10 (7 days before) | 60 kg x 10, 9, 9 (14 days before)');
    expect(preview.sections.find((s) => s.key === 'purpose').title).toBe('What this workout was for');
    expect(at('poor', 'earlier', 3).text).not.toMatch(/today/);
  });
  test.each([
    ['recovery', 'Purpose of this workout: planned recovery week'], ['easedReturn', 'Purpose of this workout: ease back in after a break'],
    ['newLifter', 'Purpose of this workout: first time on these lifts'],
  ])('%s: its purpose', (name, line) => { expect(at(name, 'earlier', 3).text).toContain(line); });
  test('the two purposes no case above has', () => {
    const plan = { ...CASES.normal().plan, recovery: 'adaptive' };
    expect(at('normal', 'earlier', 3, { plan }).text).toContain('Purpose of this workout: a lighter session');
    const lowered = { readinessTweak: { reduces: true, loadFactor: 0.95 } };
    const lifts = [lift('Row', { past: [[7, 60, [9, 9, 9]]], sets: [57.5, [9, 9, 9]], senior: lowered })];
    expect(at('normal', 'earlier', 3, { lifts }).text).toMatch(/Purpose of this workout: normal training.*, a little lighter on purpose/);
  });
  test('a session from earlier the same day', () => {
    const l = CASES.normal().lifts[0];
    const lifts = [{ ...l, history: [{ at: START - 3600000, sets: rows(50, [8]) }] }];
    expect(at('normal', 'earlier', 3, { lifts }).text).toContain('(earlier that day)');
  });

  test.each([
    [{ code: PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED, weightKg: 62.5, fromWeightKg: 60, repsMin: 8 }, "move to 62.5 kg, the normal step on from this workout's 60 kg, starting at 8 reps."],
    [{ code: PROVENANCE.HOLD_EFFORT_UNKNOWN, weightKg: 60 }, 'keep 60 kg, or a step harder if I rate this workout moderate or easier.'],
    [{ code: PROVENANCE.HOLD_EFFORT_VERY_HARD, weightKg: 60, rated: 4 }, 'keep 60 kg, because I rated this workout hard.'],
    [{ code: PROVENANCE.HOLD_EFFORT_VERY_HARD, weightKg: 60 }, 'keep 60 kg, because of my effort rating for this workout.'],
    [{ easedAside: 1, weightKg: 60 }, 'ask for 60 kg, worked out from an earlier session because this workout was eased on purpose.'],
    [{ code: PROVENANCE.SENIOR_RECOVERY_HOLD, weightKg: 55, fromWeightKg: 60, layoffDays: 30 }, 'ease to 55 kg, because of the break since I last did this lift.'],
    [{ code: PROVENANCE.SENIOR_RECOVERY_HOLD, weightKg: 60, fromWeightKg: 60, layoffDays: 15 }, 'keep 60 kg, because of the break since I last did this lift.'],
  ])('next time: %o', (d, said) => { expect(nextSentence(d, 'kg', { day: ANOTHER_DAY })).toBe(said); });
  test('the weight I chose, and easing back in', () => {
    const d = { code: PROVENANCE.MATCH_LOAD_ADD_REP, weightKg: 30, fromWeightKg: 30 };
    expect(nextSentence(d, 'kg', { plannedKg: 31.5, day: ANOTHER_DAY })).toBe('the coach works from the 30 kg I used in this workout, not the planned 31.5 kg, so keep 30 kg and add reps.');
    expect(reasonSentence({ eased: 'reentry' }, 'kg', ANOTHER_DAY)).toBe('I asked to ease back in, so it made this workout a little lighter on purpose.');
  });

  test('the block has moved on: no next weights, and one line that says so', () => {
    const { text, omitted } = at('normal', 'earlier', 30, { plan: { ...CASES.normal().plan, nextUnsure: true } });
    expect(text).not.toContain('Next normal session');
    expect(text.split(`It has been 30 days ${FALLBACK}`)).toHaveLength(2);
    expect(omitted.some((o) => o.key === 'next')).toBe(false);
  });
  test('it is never said beside a next weight, a recovery week or a workout with no plan', () => {
    for (const name of ['normal', 'recovery', 'blank']) expect(at(name, 'earlier', 30).text).not.toContain(FALLBACK);
    expect(at('recovery', 'earlier', 30).text).toContain('full training returns after this lighter spell');
  });
});

describe('trained since', () => {
  test.each(NAMES)('%s: one line in place of everything that was still to come', (name) => {
    const { text, omitted } = at(name, 'since', 30);
    expect(text).toContain('This workout was 30 days ago.');
    expect(text.split(SINCE)).toHaveLength(2);
    expect(text).not.toMatch(/\btoday\b|Next normal session|What comes next|full training returns|next time|next train/i);
    expect(omitted.filter((o) => /^next/.test(o.key))).toEqual([]);
  });
  test('nor a recovery week still to come', () => {
    expect(at('normal', 'since', 30, { plan: { ...CASES.normal().plan, nextIsRecovery: true } }).text).not.toContain('my planned recovery week');
  });
  test('the question asks only how well it went', () => {
    expect(at('normal', 'since', 30).text).toContain('My question: given what this workout was meant to do, how well did I carry it out?');
    expect(at('blank', 'since', 30).text).toContain('My question: what is your general read of this workout?');
  });
});

// The proof: the same weight as the engine gives when it is handed the raw sessions, this one included, on the real day.
describe('the next weight is the engine\'s own for the real gap', () => {
  const LIFTS = {
    'reps building': { past: [[7, 72.5, [8, 8, 8]], [14, 70, [10, 10, 10]]], sets: [72.5, [9, 8, 8]] },
    'range topped': { past: [[7, 60, [9, 9, 9]], [14, 60, [9, 8, 8]]], sets: [60, [10, 10, 10]] },
    'a second miss': { past: [[7, 80, [7, 6, 6]], [14, 80, [8, 8, 8]]], sets: [80, [6, 6, 5]] },
    'the first ever': { sets: [40, [9, 9, 8]] },
    'back from a break': { past: [[34, 100, [10, 10, 9]], [41, 100, [9, 9, 9]]], sets: [85, [10, 10, 10]] },
    'less help': { past: [[7, 30, [10, 9, 9]]], sets: [30, [10, 10, 10]], exercise: { loadSemantics: 'assisted' } },
  };
  const raw = ({ past = [], sets }, id) => [[0, ...sets], ...past].map(([d, w, r]) => ({
    at: START - d * DAY, difficulty: 3, sets: rows(w, r, { at: START - d * DAY, id }),
  }));
  const cases = Object.keys(LIFTS).flatMap((name) => [7, 13, 14, 15, 30, 50, 100].map((days) => [name, days]));

  test.each(cases)('%s, %i days on', (name, days) => {
    const spec = LIFTS[name];
    const l = lift(name, spec);
    const now = START + days * DAY + 3600000;
    const rawHistory = raw(spec, name);
    const lastSet = Math.max(...rawHistory[0].sets.map((s) => s.createdAt));
    const engine = resolveSetPrescription(assembleEvidencePacket({
      exercise: l.packet.exercise,
      prescription: l.packet.prescription,
      rawHistory,
      senior: { isDeload: false, layoffDays: Math.floor((now - lastSet) / DAY) },
      now,
    }), 1);
    const d = nextDecisionFromPacket(l.packet, { sets: l.sets, at: START, difficulty: 3, asOf: now });
    expect([d.weightKg, d.repsTarget, d.code]).toEqual([engine.weight, engine.repsTarget, engine.provenance]);

    const { text } = buildFeedbackPrompt({
      ...CASES.normal(), records: [], lifts: [l], session: { startedAt: START, difficulty: 3, when: 'earlier', daysAgo: days, asOf: now },
    });
    const line = text.match(/^Next normal session: (.*)$/m)[1];
    expect(line).toContain(loadText(engine.weight, 'kg'));
    if (days > 14) expect(line).toContain('because of the break since I last did this lift.');
    else expect(line).not.toContain('since I last did');
  });

  test('30 days on is lighter than a week on', () => {
    const l = lift('Row', LIFTS['reps building']);
    const next = (days) => nextDecisionFromPacket(l.packet, { sets: l.sets, at: START, difficulty: 3, asOf: START + days * DAY }).weightKg;
    expect(next(7)).toBe(72.5);
    expect(next(30)).toBeLessThan(72.5);
    expect(next(2)).toBe(next(7)); // before a week is up, a week on is what is meant
  });
});
