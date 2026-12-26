// RE-POINTED (lead ruling 2026-12-24): coach text says "workout", not "session"; the wording pins below follow.
/**
 * A3: the coach ledger must count against the SAME published thresholds the
 * check-in gate enforces (MIN_WEIGH_INS / FIRST_CHECKIN_MIN_DAYS, single
 * source of truth in trialActivation.js), never show weigh-in counts under an
 * open ED flag, and name an unlock date the gate will actually honour.
 */
import {
  buildCoachLedger,
  buildHoldReceipt,
  formatUnlockDate,
  formatCheckinCountdown,
  CHECKIN_OPEN_LINE,
} from '../coachLedger';
import {
  MIN_WEIGH_INS,
  FIRST_CHECKIN_MIN_DAYS,
  firstReviewUnlockDate,
} from '../trialActivation';

const DAY = 86400000;
// A fixed Wednesday 10:00 local so weekday maths is deterministic.
const WED = new Date(2026, 5, 24, 10, 0, 0, 0).getTime(); // 24 June 2026

describe('buildCoachLedger: rows vs published thresholds', () => {
  test('day 1, nothing logged: every row open, counts at zero', () => {
    const l = buildCoachLedger({ now: WED });
    expect(l.variant).toBe('full');
    expect(l.rows).toHaveLength(3);
    const byKey = Object.fromEntries(l.rows.map(r => [r.key, r]));
    expect(byKey.weighIns.done).toBe(false);
    expect(byKey.weighIns.label).toBe(`0 of ${MIN_WEIGH_INS} mornings with a weigh-in in the last 7 days`);
    expect(byKey.days.done).toBe(false);
    expect(byKey.days.label).toBe('First morning weight starts the clock');
    expect(byKey.sessions.done).toBe(false);
  });

  test('counts tick up and complete exactly at the gate thresholds', () => {
    const l = buildCoachLedger({
      weighIns7d: MIN_WEIGH_INS,
      completedSessions: 2,
      firstWeightAt: WED - FIRST_CHECKIN_MIN_DAYS * DAY,
      now: WED,
    });
    expect(l.rows.every(r => r.done)).toBe(true);
    expect(l.rows.find(r => r.key === 'sessions').label).toBe('2 workouts logged');
  });

  test('one short of each threshold stays open (gate parity)', () => {
    const l = buildCoachLedger({
      weighIns7d: MIN_WEIGH_INS - 1,
      firstWeightAt: WED - (FIRST_CHECKIN_MIN_DAYS - 1) * DAY,
      now: WED,
    });
    expect(l.rows.find(r => r.key === 'weighIns').done).toBe(false);
    expect(l.rows.find(r => r.key === 'days').done).toBe(false);
  });

  test('over-achievement never renders past the threshold (no "5 of 3")', () => {
    const l = buildCoachLedger({ weighIns7d: 7, now: WED });
    expect(l.rows.find(r => r.key === 'weighIns').label)
      .toBe(`${MIN_WEIGH_INS} of ${MIN_WEIGH_INS} mornings with a weigh-in in the last 7 days`);
  });

  test('day counter is 1-based for humans, capped at the threshold', () => {
    const day1 = buildCoachLedger({ firstWeightAt: WED - 1000, now: WED });
    expect(day1.rows.find(r => r.key === 'days').label)
      .toBe(`Day 1 of ${FIRST_CHECKIN_MIN_DAYS} days of data`);
    const day9 = buildCoachLedger({ firstWeightAt: WED - 9 * DAY, now: WED });
    expect(day9.rows.find(r => r.key === 'days').label)
      .toBe(`Day ${FIRST_CHECKIN_MIN_DAYS} of ${FIRST_CHECKIN_MIN_DAYS} days of data`);
  });
});

describe('buildCoachLedger: ED-flag neutral variant', () => {
  test('open flag: no rows, no weigh-in counts anywhere', () => {
    const l = buildCoachLedger({
      weighIns7d: 2,
      completedSessions: 1,
      firstWeightAt: WED - 2 * DAY,
      edFlagOpen: true,
      now: WED,
    });
    expect(l.variant).toBe('neutral');
    expect(l.rows).toHaveLength(0);
    expect(JSON.stringify(l)).not.toMatch(/weigh/i);
  });
});

describe('buildCoachLedger: unlock date parity with the check-in gate', () => {
  test('the named date is exactly firstReviewUnlockDate', () => {
    const firstWeightAt = WED - 2 * DAY;
    const l = buildCoachLedger({ firstWeightAt, checkinDay: 0, now: WED });
    const expected = firstReviewUnlockDate(firstWeightAt, 0, WED);
    expect(l.unlockDate?.getTime()).toBe(expected.getTime());
    expect(l.unlockLabel).toBe(formatUnlockDate(expected));
  });

  test('no first weight yet: no promised date', () => {
    const l = buildCoachLedger({ now: WED });
    expect(l.unlockDate).toBeNull();
    expect(l.unlockLabel).toBeNull();
  });
});

describe('formatUnlockDate', () => {
  test('British long form, no year', () => {
    expect(formatUnlockDate(new Date(2026, 6, 5))).toBe('Sunday 5 July');
    expect(formatUnlockDate(null)).toBeNull();
  });
});

describe('formatCheckinCountdown (S3 "since your check-in" runway)', () => {
  test('no date: nothing to say', () => {
    expect(formatCheckinCountdown(null)).toBeNull();
  });

  test('the unlock day and any day past it read as open, the Coach card\'s own words (never a negative count)', () => {
    const today = new Date(WED); today.setHours(0, 0, 0, 0);
    expect(formatCheckinCountdown(today, WED)).toBe('Check-in is open');
    expect(formatCheckinCountdown(today, WED)).toBe(CHECKIN_OPEN_LINE);
    const yesterday = new Date(WED - DAY); yesterday.setHours(0, 0, 0, 0);
    expect(formatCheckinCountdown(yesterday, WED)).toBe('Check-in is open');
  });

  test('tomorrow gets its own grammar, not "1 days"', () => {
    const tomorrow = new Date(WED + DAY); tomorrow.setHours(0, 0, 0, 0);
    expect(formatCheckinCountdown(tomorrow, WED)).toBe('Tomorrow');
  });

  test('further out counts plural days, without repeating the row label', () => {
    const inFour = new Date(WED + 4 * DAY); inFour.setHours(0, 0, 0, 0);
    expect(formatCheckinCountdown(inFour, WED)).toBe('In 4 days');
  });

  test('agrees with the SAME unlockDate the ledger names for an established user', () => {
    // An established user: first weight logged months ago, well past the
    // FIRST_CHECKIN_MIN_DAYS floor, so firstReviewUnlockDate degenerates to
    // "next occurrence of checkinDay" -- the ongoing check-in date.
    const firstWeightAt = WED - 200 * DAY;
    const l = buildCoachLedger({ firstWeightAt, checkinDay: 0, now: WED }); // Sunday
    // WED is Wednesday 24 June 2026; next Sunday is 28 June (4 days out).
    expect(formatCheckinCountdown(l.unlockDate, WED)).toBe('In 4 days');
  });
});

describe('buildHoldReceipt', () => {
  test('prefers the engine hold message as the rule', () => {
    const r = buildHoldReceipt({ dataNote: 'Need at least 3 morning weights.', now: WED });
    expect(r.rule).toBe('Need at least 3 morning weights.');
  });

  test('falls back to the published-threshold rule', () => {
    const r = buildHoldReceipt({ now: WED });
    expect(r.rule).toMatch(new RegExp(`${MIN_WEIGH_INS} morning weigh-ins`));
    expect(r.rule).toMatch(new RegExp(`${FIRST_CHECKIN_MIN_DAYS} days of data`));
    expect(r.rule).toMatch(/week 3 check-in/);
  });

  test('names the readiness date, keep-logging framing (future-conditional)', () => {
    const r = buildHoldReceipt({ firstWeightAt: WED - DAY, checkinDay: 0, now: WED });
    expect(r.unlockLine).toMatch(/^3 more morning weigh-ins and your first coaching review is ready on /);
  });

  test('neutral variant drops the weight ask AND softens the date (no promise the gate can break)', () => {
    const r = buildHoldReceipt({ firstWeightAt: WED - DAY, checkinDay: 0, edFlagOpen: true, now: WED });
    expect(r.unlockLine).toMatch(/^Your first coaching review is ready around /);
    expect(r.unlockLine).not.toMatch(/is ready on /);
    expect(r.ledger.rows).toHaveLength(0);
  });

  test('no data at all: honest no-date line', () => {
    const r = buildHoldReceipt({ now: WED });
    expect(r.unlockLine).toBe('Log your first morning weight and your first review date is set.');
  });
});

describe('one set of check-in words (F-137)', () => {
  const fs = require('fs');
  const path = require('path');
  test('the Coach tab card says "open" with the same constant Today reads, never "today"', () => {
    const you = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'YouScreen.js'), 'utf8');
    expect(you).toMatch(/title: CHECKIN_OPEN_LINE/);
    expect(you).not.toMatch(/title: 'Check-in is open'/);
    const ledger = fs.readFileSync(path.join(__dirname, '..', 'coachLedger.js'), 'utf8');
    expect(ledger).not.toMatch(/Check-in is today|days to your next check-in/);
  });
});

describe('the hold answers "what would change that" in one line', () => {
  const fs = require('fs');
  const path = require('path');
  const engine = fs.readFileSync(path.join(__dirname, '..', 'weeklyCoach.js'), 'utf8');
  const early = engine.match(/'(Your coach reads everything you log from day one\.[^']*)'/)[1];
  const later = engine.match(/'(Keep logging your morning weight\.[^']*)'/)[1];

  test("the engine's early-weeks note waits on time, and no title claims weigh-ins are short", () => {
    const r = buildHoldReceipt({ dataNote: early, weighIns7d: 5, hasEarlierReview: true, nextCheckinDate: 'Thursday 31 December', now: WED });
    expect(r.changeLine).toBe('What would change that: two weeks of weigh-ins to compare, at your week 3 check-in.');
    expect(r.dateLine).toBe('Your next review is on Thursday 31 December.');
    expect(r.title).toBeNull();
  });

  test('otherwise weigh-ins, counted when some are missing', () => {
    const base = { dataNote: later, hasEarlierReview: true, nextCheckinDate: 'Thursday 31 December', now: WED };
    expect(buildHoldReceipt({ ...base, weighIns7d: 1 }).changeLine).toBe('What would change that: 2 more morning weigh-ins, so your coach can read your weight trend.');
    expect(buildHoldReceipt({ ...base, weighIns7d: 4 }).changeLine).toBe('What would change that: weighing in on most mornings, so your coach can read your weight trend.');
  });

  test('under the neutral variant nothing is said about weigh-ins', () => {
    const r = buildHoldReceipt({ dataNote: later, weighIns7d: 1, hasEarlierReview: true, edFlagOpen: true, now: WED });
    expect(r.changeLine).toBeNull();
    expect(r.dateLine).toBeNull();
  });
});

describe('the hold line without an engine note', () => {
  test('claims no wait on weeks and keeps the title', () => {
    const r = buildHoldReceipt({ weighIns7d: 4, hasEarlierReview: true, now: WED });
    expect(r.changeLine).not.toMatch(/week 3/);
    expect(r.title).toBe('Waiting on a few more weigh-ins');
  });
});
