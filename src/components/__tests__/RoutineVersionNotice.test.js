/**
 * RoutineVersionNotice: the plan notice on the workout's own screen (the list
 * of changes and the two actions), shown only while the routine's stored
 * previous version says so, and Restore asks once before running. The start
 * line it used to draw on Today is gone (the owner, 25 Dec 2026).
 */
import { create, act } from 'react-test-renderer';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const mockToast = jest.fn();
jest.mock('../Toast', () => ({ useToast: () => ({ show: mockToast }) }));
const mockAlert = jest.fn();
jest.mock('../AppAlert', () => ({ appAlert: (...a) => mockAlert(...a) }));
const mockRestore = jest.fn(async () => ({ restored: true }));
jest.mock('../../lib/routineStructureSave', () => ({ restorePreviousVersion: (...a) => mockRestore(...a) }));
const mockPlan = { programmeId: null };
jest.mock('../../lib/database', () => ({
  getRoutineById: jest.fn(async (id) => ({ id, programmeId: mockPlan.programmeId })),
  getProgrammeById: jest.fn(async () => ({ createdAt: 1 })),
  getActiveBlock: jest.fn(async () => ({ id: 'm1' })),
}));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(), impactAsync: jest.fn(), notificationAsync: jest.fn(),
  ImpactFeedbackStyle: {}, NotificationFeedbackType: {},
}));

const AsyncStorage = require('@react-native-async-storage/async-storage').default
  ?? require('@react-native-async-storage/async-storage');
const RoutineVersionNotice = require('../RoutineVersionNotice').default;
const snap = require('../../lib/routineVersionSnapshot');
const useSessionVersionNotice = require('../../hooks/useSessionVersionNotice').default;
const useAppStore = require('../../store/useAppStore').default;
const openSession = () => useAppStore.getState().activeWorkout;

const text = (r) => JSON.stringify(r.toJSON());
async function mount(props) {
  let r;
  await act(async () => { r = create(<RoutineVersionNotice userId="u1" routineId="rt" routineName="Push" {...props} />); });
  return r;
}
const seed = (extra = {}) => snap.saveSnapshot('u1', {
  ...snap.buildSnapshot({ routineId: 'rt', rows: [], changes: ['Added Cable fly', 'New exercise order'], savedAt: Date.UTC(2026, 11, 16, 12) }),
  ...extra,
});

beforeEach(async () => { jest.clearAllMocks(); await AsyncStorage.clear(); mockPlan.programmeId = null; });

describe('RoutineVersionNotice', () => {
  test('shows nothing without a stored previous version', async () => {
    expect((await mount({})).toJSON()).toBeNull();
  });
  test('plan notice names the day and offers both actions, started since or not', async () => {
    await seed();
    await snap.markSnapshotStarted('u1', 'rt');
    const t = text(await mount({}));
    expect(t).toContain('Updated after your workout on 16 Dec');
    expect(t).toContain('Restore previous version');
    expect(t).toContain('Keep this version');
  });
  test('restore asks once, then restores and clears the notice', async () => {
    await seed();
    const r = await mount({});
    const btn = r.root.findAll((n) => n.props.accessibilityLabel === 'Restore previous version' && typeof n.props.onPress === 'function')[0];
    await act(async () => { await btn.props.onPress(); });
    expect(mockAlert).toHaveBeenCalledTimes(1);
    expect(mockRestore).not.toHaveBeenCalled();
    const restore = mockAlert.mock.calls[0][2].find((b) => b.text === 'Restore');
    await act(async () => { await restore.onPress(); });
    expect(mockRestore).toHaveBeenCalledWith({ userId: 'u1', routineId: 'rt' });
  });
  test('a version from a plan that has moved on is not offered and is cleared quietly', async () => {
    await seed({ identity: { programmeId: 'p1', programmeCreatedAt: 1, mesocycleId: 'm0' } });
    mockPlan.programmeId = 'p1';
    expect((await mount({})).toJSON()).toBeNull();
    expect(await snap.loadSnapshot('u1', 'rt')).toBeNull();
  });
  test('a version from the plan the routine is in still shows', async () => {
    await seed({ identity: { programmeId: 'p1', programmeCreatedAt: 1, mesocycleId: 'm1' } });
    mockPlan.programmeId = 'p1';
    expect(text(await mount({}))).toContain('Updated after your workout');
  });
  test('a restore that only partly worked keeps the notice with an honest line', async () => {
    await seed({ partialRestore: ['Added Cable fly'] });
    expect(text(await mount({}))).toContain('Only partly restored. Not restored: Added Cable fly.');
  });
  test('restore reports a partial result in the toast', async () => {
    await seed();
    mockRestore.mockResolvedValueOnce({ restored: false, partial: true, notRestored: ['Added Cable fly'] });
    const r = await mount({});
    const btn = r.root.findAll((n) => n.props.accessibilityLabel === 'Restore previous version' && typeof n.props.onPress === 'function')[0];
    await act(async () => { await btn.props.onPress(); });
    const restore = mockAlert.mock.calls[0][2].find((b) => b.text === 'Restore');
    await act(async () => { await restore.onPress(); });
    expect(mockToast.mock.calls[0][0]).toBe('Previous version only partly restored. Not restored: Added Cable fly. The saved version is kept, so you can try again.');
  });
  test('keep discards the saved version', async () => {
    await seed();
    const r = await mount({});
    const keep = r.root.findAll((n) => n.props.accessibilityLabel === 'Keep this version' && typeof n.props.onPress === 'function')[0];
    await act(async () => { await keep.props.onPress(); });
    expect(await snap.loadSnapshot('u1', 'rt')).toBeNull();
    expect(r.toJSON()).toBeNull();
  });
});

// The logger's one-off notice: gone for good for that saved version once dismissed, once a set is logged, or once
// restored.
let api;
function Probe(props) {
  api = useSessionVersionNotice({ userId: 'u1', routineId: 'rt', routineName: 'Push', canRestore: () => true, ...props });
  return null;
}
async function mountHook(props = {}) {
  let r;
  await act(async () => { r = create(<Probe hasLoggedSet={false} {...props} />); });
  return r;
}
const seedForLogger = () => snap.saveSnapshot('u1', snap.buildSnapshot({ routineId: 'rt', rows: [], savedAt: Date.UTC(2026, 11, 16, 12) }));
async function confirmRestore() {
  await act(async () => { await api.askRestore(); });
  const button = mockAlert.mock.calls[0][2].find((b) => b.text === 'Restore');
  await act(async () => { await button.onPress(); });
}

describe('useSessionVersionNotice', () => {
  beforeEach(() => {
    mockRestore.mockImplementation(async () => { await snap.clearSnapshot('u1', 'rt'); return { restored: true }; });
  });
  test('nothing without a saved previous version', async () => {
    await mountHook();
    expect(api.visible).toBe(false);
  });

  test('shows even though the start has already been recorded, and stays until one of the three things happens', async () => {
    await seedForLogger();
    await snap.markSnapshotStarted('u1', 'rt');
    const first = await mountHook();
    expect(api.visible).toBe(true);
    act(() => first.unmount());
    await mountHook();
    expect(api.visible).toBe(true);
  });

  // The released build saved no noticeDone field.
  test('a version saved by the released build: seen once the workout was started since, else still shown', async () => {
    await seed({ noticeDone: undefined, startedSince: true });
    const seen = await mountHook();
    expect(api.visible).toBe(false);
    act(() => seen.unmount());
    await seed({ noticeDone: undefined });
    await snap.markSnapshotStarted('u1', 'rt');
    await mountHook();
    expect(api.visible).toBe(true);
  });

  test('dismiss: gone for good, and the previous version is still kept', async () => {
    await seedForLogger();
    await mountHook();
    await act(async () => { await api.dismiss(); });
    expect(api.visible).toBe(false);
    await mountHook();
    expect(api.visible).toBe(false);
    expect(await snap.loadSnapshot('u1', 'rt')).not.toBeNull();
  });

  test('a logged set: gone for good', async () => {
    await seedForLogger();
    const r = await mountHook();
    await act(async () => { r.update(<Probe hasLoggedSet />); });
    expect(api.visible).toBe(false);
    await mountHook();
    expect(api.visible).toBe(false);
  });

  test('restore asks first, says the open workout stays as it is, then restores and clears the notice', async () => {
    await seedForLogger();
    await mountHook();
    await confirmRestore();
    expect(mockAlert.mock.calls[0][1]).toContain('The workout you have open stays as it is');
    expect(mockRestore).toHaveBeenCalledWith({ userId: 'u1', routineId: 'rt' });
    expect(mockToast).toHaveBeenCalledWith('Previous version restored for next time. This workout stays as it is.');
    expect(api.visible).toBe(false);
  });

  test('a restore marks the open session, so finishing does not offer the workout back', async () => {
    useAppStore.setState({ activeWorkout: { id: 'w1', routineId: 'rt' } });
    await seedForLogger();
    await mountHook();
    await confirmRestore();
    expect(openSession().restoredPreviousVersion).toBe(true);
  });

  test('a restore that found nothing, or of another workout, marks no session', async () => {
    useAppStore.setState({ activeWorkout: { id: 'w1', routineId: 'rt' } });
    await seedForLogger();
    await mountHook();
    mockRestore.mockImplementationOnce(async () => ({ restored: false }));
    await confirmRestore();
    expect(openSession().restoredPreviousVersion).toBeUndefined();
    useAppStore.getState().markPreviousVersionRestored('other');
    expect(openSession().restoredPreviousVersion).toBeUndefined();
    useAppStore.setState({ activeWorkout: null });
  });

  test('a restore that failed part-way still marks the session: some of it may have been written', async () => {
    useAppStore.setState({ activeWorkout: { id: 'w1', routineId: 'rt' } });
    await seedForLogger();
    await mountHook();
    mockRestore.mockImplementationOnce(async () => { throw new Error('write failed'); });
    await confirmRestore();
    expect(openSession().restoredPreviousVersion).toBe(true);
    useAppStore.setState({ activeWorkout: null });
  });

  test('restore does nothing if a set has been logged by the time it is confirmed', async () => {
    await seedForLogger();
    await mountHook({ canRestore: () => false });
    await confirmRestore();
    expect(mockRestore).not.toHaveBeenCalled();
  });

  test('a later update brings a fresh notice', async () => {
    await seedForLogger();
    await mountHook();
    await act(async () => { await api.dismiss(); });
    await seedForLogger();
    await mountHook();
    expect(api.visible).toBe(true);
  });
});
