/**
 * The check at the tap, through the app's real reading of age, height and weight (founder 25 Dec 2026): whoever the row
 * is drawn for must not be turned away when they open it, and whoever may not be answered must be.
 */
import { deriveSafetyState } from '../../safetyState';
import { mayAskCoach, openAskCoach } from '../client';

const mockState = { userProfile: {}, healthConsent: true };
jest.mock('../../../store/useAppStore', () => ({ __esModule: true, default: { getState: () => mockState } }));
jest.mock('../../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../safetyState', () => ({ ...jest.requireActual('../../safetyState'), readSafetyState: jest.fn() }));
const mockProfile = jest.fn();
const mockWeights = jest.fn();
jest.mock('../../database', () => ({
  getUserBodyProfile: (...a) => mockProfile(...a), getMorningWeights: (...a) => mockWeights(...a), getCurrentMesocycleWeek: async () => null,
}));

const open = () => openAskCoach({ surface: 'coach', userId: 'u1', decision: { volumeSignal: 1 } });

beforeEach(() => {
  require('../../safetyState').readSafetyState.mockResolvedValue(deriveSafetyState({ mode: 'normal', edFlag: null, scoffScore: 0 }));
  mockProfile.mockResolvedValue(null);
  mockWeights.mockResolvedValue([]);
});

test.each([
  ['an age only', { age: 30 }],
  ['a date of birth only', { dateOfBirth: '1990-05-01' }],
  ['height and weight as well', { age: 30, heightCm: 180, weightKg: 80 }],
])('%s: the row is drawn and the sheet opens', async (_name, profile) => {
  mockState.userProfile = profile;
  expect(await mayAskCoach('u1')).toBe(true);
  expect((await open()).candidates.length).toBeGreaterThan(0);
});

test.each([
  ['no age anywhere', {}, null, []],
  ['under 18', { age: 17 }, null, []],
  ['a stored birthday under 18, whatever the phone holds', { age: 30 }, { dateOfBirth: `${new Date().getFullYear() - 15}-01-01` }, []],
  ['a latest weigh-in under the floor', { age: 30, heightCm: 180, weightKg: 80 }, null, [{ weightKg: 50, loggedAt: 1 }]],
])('%s: withheld', async (_name, profile, stored, weights) => {
  mockState.userProfile = profile;
  mockProfile.mockResolvedValue(stored);
  mockWeights.mockResolvedValue(weights);
  expect(await open()).toEqual({ withheld: true });
});
