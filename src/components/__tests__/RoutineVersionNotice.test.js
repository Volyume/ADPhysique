/**
 * RoutineVersionNotice: the plan notice (with the list of changes and the two
 * actions) and the one start line, each shown only while the routine's stored
 * previous version says so, and Restore asks once before running.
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
    expect((await mount({ variant: 'plan' })).toJSON()).toBeNull();
    expect((await mount({ variant: 'start' })).toJSON()).toBeNull();
  });
  test('plan notice names the day and offers both actions', async () => {
    await seed();
    const t = text(await mount({ variant: 'plan' }));
    expect(t).toContain('Updated after your workout on 16 Dec');
    expect(t).toContain('Restore previous version');
    expect(t).toContain('Keep this version');
  });
  test('start line is the one sentence and one action, and goes once the routine has been started', async () => {
    await seed();
    const t = text(await mount({ variant: 'start' }));
    expect(t).toContain('This is the version you updated last time.');
    expect(t).toContain('Restore previous version');
    expect(t).not.toContain('Keep this version');
    await snap.markSnapshotStarted('u1', 'rt');
    expect((await mount({ variant: 'start' })).toJSON()).toBeNull();
    expect(text(await mount({ variant: 'plan' }))).toContain('Updated after your workout');
  });
  test('restore asks once, then restores and clears the notice', async () => {
    await seed();
    const r = await mount({ variant: 'start' });
    const btn = r.root.findAll((n) => n.props.accessibilityLabel === 'Restore previous version' && typeof n.props.onPress === 'function')[0];
    await act(async () => { btn.props.onPress(); });
    expect(mockAlert).toHaveBeenCalledTimes(1);
    expect(mockRestore).not.toHaveBeenCalled();
    const restore = mockAlert.mock.calls[0][2].find((b) => b.text === 'Restore');
    await act(async () => { await restore.onPress(); });
    expect(mockRestore).toHaveBeenCalledWith({ userId: 'u1', routineId: 'rt' });
  });
  test('a version from a plan that has moved on is not offered and is cleared quietly', async () => {
    await seed({ identity: { programmeId: 'p1', programmeCreatedAt: 1, mesocycleId: 'm0' } });
    mockPlan.programmeId = 'p1';
    expect((await mount({ variant: 'plan' })).toJSON()).toBeNull();
    expect(await snap.loadSnapshot('u1', 'rt')).toBeNull();
  });
  test('a version from the plan the routine is in still shows', async () => {
    await seed({ identity: { programmeId: 'p1', programmeCreatedAt: 1, mesocycleId: 'm1' } });
    mockPlan.programmeId = 'p1';
    expect(text(await mount({ variant: 'plan' }))).toContain('Updated after your workout');
  });
  test('a restore that only partly worked keeps the notice with an honest line, and drops the start line', async () => {
    await seed({ partialRestore: ['Added Cable fly'] });
    expect(text(await mount({ variant: 'plan' }))).toContain('Only partly restored. Not restored: Added Cable fly.');
    expect((await mount({ variant: 'start' })).toJSON()).toBeNull();
  });
  test('restore reports a partial result in the toast', async () => {
    await seed();
    mockRestore.mockResolvedValueOnce({ restored: false, partial: true, notRestored: ['Added Cable fly'] });
    const r = await mount({ variant: 'plan' });
    const btn = r.root.findAll((n) => n.props.accessibilityLabel === 'Restore previous version' && typeof n.props.onPress === 'function')[0];
    await act(async () => { btn.props.onPress(); });
    const restore = mockAlert.mock.calls[0][2].find((b) => b.text === 'Restore');
    await act(async () => { await restore.onPress(); });
    expect(mockToast.mock.calls[0][0]).toBe('Previous version only partly restored. Not restored: Added Cable fly. The saved version is kept, so you can try again.');
  });
  test('keep discards the saved version', async () => {
    await seed();
    const r = await mount({ variant: 'plan' });
    const keep = r.root.findAll((n) => n.props.accessibilityLabel === 'Keep this version' && typeof n.props.onPress === 'function')[0];
    await act(async () => { await keep.props.onPress(); });
    expect(await snap.loadSnapshot('u1', 'rt')).toBeNull();
    expect(r.toJSON()).toBeNull();
  });
});
