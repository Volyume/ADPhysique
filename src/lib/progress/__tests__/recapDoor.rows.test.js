/**
 * recapDoor.rows.test.js - F-240. The Recaps and Year of lifts doors are both
 * always visible. A locked door says what it is waiting for: "N workouts to
 * go". Both producers
 * (CoachProgress and ProgressHome) read ONE helper, so the wording cannot
 * drift between the Coach tab and the Progress tab.
 */
import { recapDoorRows, RECAP_GATE, YEAR_MS } from '../recapDoor';

const FIRST = new Date(2026, 2, 3, 10).getTime(); // 3 Mar 2026
const NOW = new Date(2026, 9, 10, 10).getTime();

const rows = (o = {}) => recapDoorRows({
  sessionsRead: true, sessionCount: 4, earliestWorkoutAt: FIRST, invite: null, now: NOW, ...o,
});

describe('Recaps door', () => {
  // lead ruling 2026-12-23: the screens say "workout".
  test('locked: reads "N workouts to go", singular at one', () => {
    expect(rows({ sessionCount: 4 }).recap.sub).toBe('6 workouts to go');
    expect(rows({ sessionCount: RECAP_GATE - 1 }).recap.sub).toBe('1 workout to go');
    expect(rows({ sessionCount: 0 }).recap.sub).toBe('10 workouts to go');
    expect(rows({ sessionCount: 4 }).recap.unlocked).toBe(false);
  });
  test('locked: a tap explains in one sentence naming the count', () => {
    expect(rows({ sessionCount: 4 }).recap.lockedMessage).toBe('Your first monthly recap is ready after 10 logged workouts. 6 to go.');
  });
  test('unread (loading or failed): no count claimed, the message says only when recaps open', () => {
    const r = rows({ sessionsRead: false, sessionCount: 0 }).recap;
    expect(r.sub).toBeNull();
    expect(r.unlocked).toBe(false);
    expect(r.lockedMessage).toBe('Your first monthly recap is ready after 10 logged workouts.');
  });
  test('unlocked: no gate text; the invitation is the sub line when there is one', () => {
    expect(rows({ sessionCount: 10 }).recap).toEqual(expect.objectContaining({ unlocked: true, sub: null }));
    expect(rows({ sessionCount: 10, invite: 'Your recap is ready' }).recap.sub).toBe('Your recap is ready');
  });
});

describe('Year of lifts door', () => {
  test('is a row in every state: locked rows carry a sub line, never nothing', () => {
    expect(rows().year.sub).toBeTruthy();
    expect(rows({ earliestWorkoutAt: null }).year.sub).toBeTruthy();
  });
  // RE-POINTED (lead ruling 2026-12-24): opens at ten finished workouts, not after a year.
  test('locked: says how many workouts are left, as the Recaps row does', () => {
    const y = rows().year;
    expect(y.unlocked).toBe(false);
    expect(y.sub).toBe('6 workouts to go');
    expect(y.lockedMessage).toBe('Year of lifts opens after 10 finished workouts. 6 to go.');
    expect(rows({ sessionCount: RECAP_GATE - 1 }).year.sub).toBe('1 workout to go');
  });
  test('ten workouts inside the first year: open, and named for the period', () => {
    const y = rows({ sessionCount: RECAP_GATE }).year;
    expect(y.unlocked).toBe(true);
    expect(y.sub).toBe('Your lifting so far');
  });
  test('no workouts at all: ten to go', () => {
    const y = rows({ earliestWorkoutAt: null, sessionCount: 0 }).year;
    expect(y.sub).toBe('10 workouts to go');
    expect(y.unlocked).toBe(false);
  });
  test('a failed or unfinished read claims no count', () => {
    const y = rows({ sessionsRead: false, earliestWorkoutAt: null }).year;
    expect(y.sub).toBeNull();
    expect(y.unlocked).toBe(false);
    expect(y.lockedMessage).toBe('Year of lifts opens after 10 finished workouts.');
  });
  test('unlocked once the first workout is a year old, whatever the count: no sub line', () => {
    const y = rows({ earliestWorkoutAt: NOW - YEAR_MS - 1 }).year;
    expect(y.unlocked).toBe(true);
    expect(y.sub).toBeNull();
  });
});
