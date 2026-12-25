/**
 * earlyCheckin.test.js -- LOC-1205 (F-066): the weekly check-in is never refused.
 *
 * Pins: the reason an early check-in carries (pure), that the reason is stored per user and week and can be cleared,
 * that the screen no longer has any wrong_day / too_soon / need_weights / day_late gate, and that the coach still
 * holds the calorie target on thin weights (the safety the old gates sat in front of).
 */
const fs = require('fs');
const path = require('path');

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = {};
  return {
    __esModule: true,
    default: {
      setItem: jest.fn(async (k, v) => { store[k] = v; }),
      getItem: jest.fn(async (k) => (k in store ? store[k] : null)),
      removeItem: jest.fn(async (k) => { delete store[k]; }),
    },
  };
});

const { earlyCheckinReason, earlyCheckinNote, recordEarlyCheckin, getEarlyCheckin } = require('../earlyCheckin');
const { assessDataConfidence } = require('../weeklyCoach');

const base = { todayDay: 0, scheduledDay: 0, dayLate: false, daysToWait: 0, distinctMornings: 5, minWeighIns: 3 };

describe('earlyCheckinReason', () => {
  test('on the day with enough data is not early', () => expect(earlyCheckinReason(base)).toBeNull());
  test('another day is off_day', () => expect(earlyCheckinReason({ ...base, todayDay: 3 })).toBe('off_day'));
  test('a first week is first_week', () => expect(earlyCheckinReason({ ...base, daysToWait: 2 })).toBe('first_week'));
  test('thin weights is few_weights', () => expect(earlyCheckinReason({ ...base, distinctMornings: 2 })).toBe('few_weights'));
  test('one day late with data is day_late', () => expect(earlyCheckinReason({ ...base, todayDay: 1, dayLate: true })).toBe('day_late'));
  test('every reason has a calm note', () => {
    for (const r of ['off_day', 'first_week', 'few_weights', 'day_late']) {
      const n = earlyCheckinNote(r, { dayName: 'Sunday', minWeighIns: 3, firstCheckinMinDays: 5 });
      expect(n).toBeTruthy();
      expect(n).not.toMatch(/—/);
    }
    expect(earlyCheckinNote(null)).toBeNull();
  });
});

describe('the stored reason', () => {
  test('is kept per user and week and can be cleared', async () => {
    expect(await recordEarlyCheckin('u1', 1000, 'off_day')).toBe(true);
    expect(await getEarlyCheckin('u1', 1000)).toBe('off_day');
    expect(await getEarlyCheckin('u1', 2000)).toBeNull();
    expect(await getEarlyCheckin('u2', 1000)).toBeNull();
    await recordEarlyCheckin('u1', 1000, null);
    expect(await getEarlyCheckin('u1', 1000)).toBeNull();
  });
});

describe('the screen has no gate page between the person and their check-in', () => {
  const SRC = fs.readFileSync(path.resolve(__dirname, '../../screens/WeeklyCheckInScreen.js'), 'utf8');
  test.each(['wrong_day', 'too_soon', 'need_weights', 'day_late'])('%s is not a gate state', (g) => {
    expect(SRC).not.toContain(`setGateState('${g}')`);
    expect(SRC).not.toContain(`gateState === '${g}'`);
  });
  test('the early reason is stored on submit', () => {
    expect(SRC).toMatch(/recordEarlyCheckin\(userId, weekStart\.getTime\(\), earlyReason\)/);
  });
});

describe('the coach still holds the calorie target on thin weights', () => {
  test('fewer than three weigh-in days is a data hold, whatever day the check-in was made', () => {
    expect(assessDataConfidence({ weigh_ins: 2, adherenceKnown: true, weeksInPhase: 4, hasUnusualEvent: false }).level).toBe('data_hold');
  });
});

test('a late check-in says it is accepted and what it can still change, and is never called early', () => {
  const n = earlyCheckinNote('off_day', { dayName: 'Tuesday', afterDay: true });
  expect(n).toBe('Your check-in day was Tuesday. You can still check in for this week. A change you accept applies from then on: targets straight away, sets from your next training week. Days already logged stay as they are. If your next check-in is less than six days after this one, it does not count as another week off target.');
  expect(earlyCheckinNote('day_late', { dayName: 'Sunday' })).toContain('Days already logged stay as they are.');
});

