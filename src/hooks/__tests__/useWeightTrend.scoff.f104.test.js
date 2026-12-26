/**
 * LOC-1214 (s2, F-104; owner answer 11 Dec 2026, register: "hidden under the
 * wider chain (calm, positive SCOFF, open flag, failed read)"): the Progress
 * Bodyweight figure comes from this hook. Calm, an open flag and a failed
 * read already withheld it; a positive SCOFF score did not. Pins against the
 * REAL hook (I/O mocked):
 *  1. a SCOFF score of 2 or more (from the body profile, or the store when
 *     that read gives none) withholds the figure and the rate, with the calm
 *     line, which names no reason;
 *  2. a score under 2 changes nothing (control);
 *  3. an open flag with a positive score keeps the flag's own line.
 */
import { useEffect } from 'react';
import { create, act } from 'react-test-renderer';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const R = require('react'); R.useEffect(cb, [cb]); },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => 'unspecified'), setItem: jest.fn(async () => {}) },
}));
jest.mock('../../lib/database', () => ({
  getMorningWeights: jest.fn(async () => []),
  getNutritionTargets: jest.fn(async () => null),
  getOpenEdPatternFlag: jest.fn(async () => null),
  getLatestCoachOutput: jest.fn(async () => null),
  getUserBodyProfile: jest.fn(async () => null),
  getLatestBodyComposition: jest.fn(async () => null),
}));
jest.mock('../../lib/food/db', () => ({ getRecentIntakeSummary: jest.fn(async () => null) }));
jest.mock('../../lib/effectiveMaintenanceService', () => ({
  resolveEffectiveMaintenanceForUser: jest.fn(async () => ({ resolved: { source: 'formula_prior' } })),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMorningWeights, getOpenEdPatternFlag, getUserBodyProfile } from '../../lib/database';
import { CALM_INSIGHT } from '../../lib/weightTrend';
import { BODY_METRICS_FLAG_LINE } from '../../lib/bodyMetricsPolicy';
import { bodyweightSection } from '../../lib/progress/progressHome';
import useAppStore from '../../store/useAppStore';
import useWeightTrend from '../useWeightTrend';

function twentyWeighIns() {
  const now = Date.now();
  return Array.from({ length: 20 }, (_, i) => ({ loggedAt: now - (19 - i) * 86400000, weightKg: 80 - i * 0.05 }));
}

let latest = null;
function Probe() {
  const vm = useWeightTrend('u1');
  useEffect(() => { latest = vm; });
  return null;
}
async function mountAndSettle() {
  latest = null;
  await act(async () => { create(<Probe />); });
  await act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
  return latest;
}

beforeEach(() => {
  jest.clearAllMocks();
  AsyncStorage.getItem.mockResolvedValue('unspecified');
  getMorningWeights.mockResolvedValue(twentyWeighIns());
  getOpenEdPatternFlag.mockResolvedValue(null);
  getUserBodyProfile.mockResolvedValue(null);
  useAppStore.setState({ userProfile: null });
});

test('control: a SCOFF score under 2 shows the figure', async () => {
  getUserBodyProfile.mockResolvedValue({ scoffScore: 1 });
  const vm = await mountAndSettle();
  expect(vm.ewmaNow).not.toBeNull();
  expect(bodyweightSection(vm, 'kg').figure).not.toBeNull();
});

test('a positive SCOFF score on the body profile withholds the figure and the rate', async () => {
  getUserBodyProfile.mockResolvedValue({ scoffScore: 2 });
  const vm = await mountAndSettle();
  expect(vm.ewmaNow).toBeNull();
  expect(vm.showRate).toBe(false);
  expect(vm.insight).toBe(CALM_INSIGHT);
  const section = bodyweightSection(vm, 'kg');
  expect(section.figure).toBeNull();
  expect(section.withheld).toBe(true);
});

test('a positive SCOFF score in the store withholds when the profile read gives none', async () => {
  useAppStore.setState({ userProfile: { scoffScore: 3 } });
  const vm = await mountAndSettle();
  expect(vm.ewmaNow).toBeNull();
  expect(bodyweightSection(vm, 'kg').figure).toBeNull();
});

// ux-review item 42 (founder 24 Dec 2026): raised while the surface is mounted, with no second read.
test('a score, then a flag, raised after the read withholds on the mounted surface', async () => {
  const { markEdFlagOpened, markEdFlagClosed } = require('../../lib/safetyRaised');
  expect((await mountAndSettle()).ewmaNow).not.toBeNull();
  const reads = getMorningWeights.mock.calls.length;
  act(() => { useAppStore.setState({ userProfile: { scoffScore: 2 } }); });
  expect(latest.ewmaNow).toBeNull();
  expect(latest.insight).toBe(CALM_INSIGHT);
  act(() => { markEdFlagOpened('u1'); });
  expect(latest.insight).toBe(BODY_METRICS_FLAG_LINE);
  expect(bodyweightSection(latest, 'kg').figure).toBeNull();
  expect(getMorningWeights.mock.calls.length).toBe(reads);
  act(() => { markEdFlagClosed('u1'); });
});

test('an open flag with a positive score keeps the flag line', async () => {
  getUserBodyProfile.mockResolvedValue({ scoffScore: 4 });
  getOpenEdPatternFlag.mockResolvedValue({ id: 'f1' });
  const vm = await mountAndSettle();
  expect(vm.insight).toBe(BODY_METRICS_FLAG_LINE);
  expect(bodyweightSection(vm, 'kg').figure).toBeNull();
});

// The central hook reads the store's score only; one that went missing there comes back from the row.
// The score repair loads this large file on first use; loading it here keeps that out of the test's time limit.
require('../../lib/sync');

test('useSafetyState: row positive, store score missing at start, scoffPositive once it has been filled in', async () => {
  const { restoreMissingScoffScore } = require('../../lib/scoffScoreRaise');
  const useSafetyState = require('../useSafetyState').default;
  getUserBodyProfile.mockResolvedValue({ scoffScore: 3 });
  useAppStore.setState({ user: { id: 'u1' }, userProfile: { firstName: 'Sam' }, userProfileOwnerId: 'u1' });
  let state = null;
  const SafetyProbe = () => { state = useSafetyState(); return null; };
  await act(async () => { create(<SafetyProbe />); });
  expect(state).toMatchObject({ known: true, scoffPositive: false });
  await act(async () => { await restoreMissingScoffScore('u1'); });
  expect(state).toMatchObject({ known: true, scoffPositive: true });
  useAppStore.setState({ user: null, userProfileOwnerId: null });
});

test('a 3 in the store withholds even when the body profile row still holds a lower score', async () => {
  getUserBodyProfile.mockResolvedValue({ scoffScore: 0 });
  useAppStore.setState({ userProfile: { scoffScore: 3 } });
  expect((await mountAndSettle()).ewmaNow).toBeNull();
  // The read itself took the higher score: it does not lean on the live store watch (useRaisedSafety).
  act(() => { useAppStore.setState({ userProfile: null }); });
  expect(latest.ewmaNow).toBeNull();
});

// D324 item 5 with Hide numbers on: the plan verdict is silent.
test('Hide numbers: no plan verdict is read from the saved target', async () => {
  const { getNutritionTargets } = require('../../lib/database');
  getNutritionTargets.mockResolvedValue({ targetRateKgPerWeek: -0.4 });
  const shownVm = await mountAndSettle();
  expect(shownVm.verdictLine).toBeTruthy();
  useAppStore.setState({ userProfile: { hideNumbers: true } });
  const hidden = await mountAndSettle();
  expect(hidden.verdictLine).toBeNull();
  expect(hidden.planLine).toBeNull();
  getNutritionTargets.mockResolvedValue(null);
});

test('a target only in the phone mirror still gives the plan verdict, as Body metrics does', async () => {
  AsyncStorage.getItem.mockImplementation(async (key) => (key === '@volyume_nutrition_targets' ? JSON.stringify({ targetRateKgPerWeek: -0.4 }) : 'unspecified'));
  const vm = await mountAndSettle();
  expect(vm.verdictLine).toBeTruthy();
});
