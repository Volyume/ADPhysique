/**
 * LOC-794: weightRemindersAllowedNow, the verdict for the surfaces with no
 * screen (both weigh-in schedulers and the delivery handler). It must agree
 * with mayPromptWeightReminders exactly, read the signed-in user and the
 * profile's screening score from the store, and fail CLOSED on any throw.
 * With nobody signed in there is no person to hold anything back from, as in
 * the two gates it replaced, so that one case answers yes.
 */
const mockGetItem = jest.fn();
jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: { getItem: (k) => (k.startsWith('@volyume_user_profile_') ? Promise.resolve(null) : mockGetItem(k)) } }));
const mockGetFlag = jest.fn();
jest.mock('../database', () => ({ getOpenEdPatternFlag: (...a) => mockGetFlag(...a) }));
const mockGetState = jest.fn();
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: { getState: () => mockGetState() } }));

const { weightRemindersAllowedNow, mayPromptWeightReminders } = require('../safetyState');

beforeEach(() => {
  mockGetItem.mockReset().mockResolvedValue('normal');
  mockGetFlag.mockReset().mockResolvedValue(null);
  mockGetState.mockReset().mockReturnValue({ user: { id: 'u1' }, userProfile: null });
});

describe('weightRemindersAllowedNow', () => {
  test('clear state: yes', async () => {
    await expect(weightRemindersAllowedNow()).resolves.toBe(true);
  });

  test('calm: no', async () => {
    mockGetItem.mockResolvedValue('calm');
    await expect(weightRemindersAllowedNow()).resolves.toBe(false);
  });

  test.each([[0, true], [1, true], [2, false], [4, false]])('screening score %s from the store profile: %s', async (score, expected) => {
    mockGetState.mockReturnValue({ user: { id: 'u1' }, userProfile: { scoffScore: score } });
    await expect(weightRemindersAllowedNow()).resolves.toBe(expected);
  });

  test('an open flag: no', async () => {
    mockGetFlag.mockResolvedValue({ id: 'f1' });
    await expect(weightRemindersAllowedNow()).resolves.toBe(false);
  });

  test('a failed wellbeing read, a failed flag read and a flag read that throws outright: no', async () => {
    mockGetItem.mockRejectedValue(new Error('storage'));
    await expect(weightRemindersAllowedNow()).resolves.toBe(false);
    mockGetItem.mockResolvedValue('normal');
    mockGetFlag.mockRejectedValue(new Error('db'));
    await expect(weightRemindersAllowedNow()).resolves.toBe(false);
    mockGetFlag.mockImplementation(() => { throw new Error('sync throw'); });
    await expect(weightRemindersAllowedNow()).resolves.toBe(false);
  });

  test('a store that throws: no (fail closed)', async () => {
    mockGetState.mockImplementation(() => { throw new Error('store'); });
    await expect(weightRemindersAllowedNow()).resolves.toBe(false);
  });

  test('nobody signed in: yes, and nothing is read', async () => {
    mockGetState.mockReturnValue({ user: null, userProfile: null });
    mockGetItem.mockResolvedValue('calm');
    await expect(weightRemindersAllowedNow()).resolves.toBe(true);
    expect(mockGetFlag).not.toHaveBeenCalled();
  });

  test('it never disagrees with the explicit-argument form for the same inputs', async () => {
    for (const mode of ['unspecified', 'normal', 'calm']) {
      for (const flag of [null, { id: 'f' }]) {
        for (const score of [undefined, 0, 1, 2, 3]) {
          mockGetItem.mockResolvedValue(mode);
          mockGetFlag.mockResolvedValue(flag);
          mockGetState.mockReturnValue({ user: { id: 'u1' }, userProfile: score === undefined ? null : { scoffScore: score } });
          // eslint-disable-next-line no-await-in-loop
          expect(await weightRemindersAllowedNow()).toBe(await mayPromptWeightReminders('u1', { scoffScore: score }));
        }
      }
    }
  });
});
