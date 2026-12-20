/**
 * Lane P-2 (usability round one, 2026-12-20): the "Resume workout?" rule that
 * now also runs on focus and on return to the foreground. Pins: the 4 hour
 * threshold, once per pause, "Resume" re-arms only after another 4 hours, and
 * the quiet guards (live rest timer, unlogged set row, sheet already open).
 * Fake timers drive the clock; the same decision function the logger calls.
 */
const { shouldOfferResume, STALE_WORKOUT_MS } = require('../staleWorkoutCheck');

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const T0 = 1_700_000_000_000;

describe('shouldOfferResume', () => {
  beforeEach(() => { jest.useFakeTimers(); jest.setSystemTime(T0); });
  afterEach(() => { jest.useRealTimers(); });

  const ask = (over = {}) => shouldOfferResume({ lastActivityAt: T0, now: Date.now(), offeredFor: null, ...over });

  test('threshold is four hours: 4 h 1 min fires, 3 h 59 min does not', () => {
    expect(STALE_WORKOUT_MS).toBe(4 * HOUR);
    jest.setSystemTime(T0 + 3 * HOUR + 59 * MIN);
    expect(ask()).toBe(false);
    jest.setSystemTime(T0 + 4 * HOUR + MIN);
    expect(ask()).toBe(true);
  });

  test('asks once for the same pause (focus then foreground)', () => {
    jest.setSystemTime(T0 + 4 * HOUR + MIN);
    let offeredFor = null;
    const check = () => { const r = ask({ offeredFor }); if (r) offeredFor = T0; return r; };
    expect(check()).toBe(true); // focus
    expect(check()).toBe(false); // foreground straight after
    expect(check()).toBe(false);
  });

  test('keep going stamps new activity and does not ask again for another 4 hours', () => {
    jest.setSystemTime(T0 + 4 * HOUR + MIN);
    expect(ask()).toBe(true);
    const resumedAt = Date.now(); // "Resume" calls updateLastActivity()
    jest.setSystemTime(resumedAt + 3 * HOUR + 59 * MIN);
    expect(ask({ lastActivityAt: resumedAt, offeredFor: T0 })).toBe(false);
    jest.setSystemTime(resumedAt + 4 * HOUR + MIN);
    expect(ask({ lastActivityAt: resumedAt, offeredFor: T0 })).toBe(true);
  });

  test('never during normal logging: recent activity, none stored', () => {
    expect(ask({ lastActivityAt: Date.now() - 5 * MIN })).toBe(false);
    expect(ask({ lastActivityAt: null })).toBe(false);
    expect(ask({ lastActivityAt: undefined })).toBe(false);
  });

  test('quiet while a rest timer is live, a set row holds an unlogged change, or the sheet is open', () => {
    jest.setSystemTime(T0 + 5 * HOUR);
    expect(ask({ restActive: true })).toBe(false);
    expect(ask({ hasUnloggedEntry: true })).toBe(false);
    expect(ask({ sheetOpen: true })).toBe(false);
  });

  test('the mount check keeps its original behaviour (unguarded)', () => {
    jest.setSystemTime(T0 + 5 * HOUR);
    expect(ask({ guarded: false, restActive: true, hasUnloggedEntry: true })).toBe(true);
  });
});

describe('the logger wires the rule to focus and foreground', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'screens', 'ActiveWorkoutScreen.js'), 'utf8');
  test('one rule, three triggers, same sheet', () => {
    expect(src).toMatch(/shouldOfferResume\(/);
    expect(src).toMatch(/staleCheckRef\.current\?\.\('mount'\)/);
    expect(src).toMatch(/staleCheckRef\.current\?\.\('focus'\)/);
    expect(src).toMatch(/nextState === 'active' && loggerFocusedRef\.current[\s\S]{0,120}staleCheckRef\.current\?\.\('foreground'\)/);
    expect(src).toMatch(/setShowStaleModal\(true\)/);
  });
});
