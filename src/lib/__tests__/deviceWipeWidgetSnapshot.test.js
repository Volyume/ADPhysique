/**
 * Release audit 4.3.0 (trust.md section 1, P2): the home-screen widgets keep
 * the previous account's next routine, weekly count and friends-trained count
 * after sign-out, because the native widget copy (iOS App Group, Android widget
 * preferences) lives outside AsyncStorage. Sign-out, account switch and account
 * deletion all pass through wipeAsyncStorageWithRetry, so that is where the
 * native store is overwritten with the empty signed-out snapshot.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn().mockResolvedValue(undefined),
  clear: jest.fn().mockResolvedValue(undefined),
  getAllKeys: jest.fn().mockResolvedValue([]),
}));

const EMPTY = (() => {
  // eslint-disable-next-line global-require
  const { emptyWidgetSnapshot } = require('../widgets/snapshot');
  return (computedAt) => JSON.stringify(emptyWidgetSnapshot(computedAt));
})();

function freshWipe(os, nativeMock, factory) {
  jest.resetModules();
  jest.doMock('react-native', () => ({ Platform: { OS: os } }));
  jest.doMock(nativeMock, factory);
  // eslint-disable-next-line global-require
  return require('../deviceWipe');
}

function parseWritten(json) {
  const parsed = JSON.parse(json);
  expect(parsed.nextSession).toBeNull();
  expect(parsed.consistency).toBeNull();
  expect(parsed.friends).toBeNull();
  return parsed;
}

describe('device wipe clears the native widget snapshot', () => {
  test('iOS: App Group snapshot is overwritten with the empty snapshot', async () => {
    const writeWidgetSnapshot = jest.fn().mockResolvedValue(true);
    const { wipeAsyncStorageWithRetry } = freshWipe('ios', 'live-activity', () => ({ writeWidgetSnapshot }));
    const res = await wipeAsyncStorageWithRetry();
    expect(res.ok).toBe(true);
    expect(writeWidgetSnapshot).toHaveBeenCalledTimes(1);
    parseWritten(writeWidgetSnapshot.mock.calls[0][0]);
    expect(typeof EMPTY(1)).toBe('string');
  });

  test('Android: widget preferences are overwritten and every widget refreshed', async () => {
    const setWidgetPreferences = jest.fn().mockResolvedValue(undefined);
    const requestWidgetUpdate = jest.fn().mockResolvedValue(undefined);
    const { wipeAsyncStorageWithRetry } = freshWipe('android', 'react-native-android-widget',
      () => ({ setWidgetPreferences, requestWidgetUpdate }));
    const res = await wipeAsyncStorageWithRetry();
    expect(res.ok).toBe(true);
    expect(setWidgetPreferences).toHaveBeenCalledTimes(1);
    parseWritten(setWidgetPreferences.mock.calls[0][0].widget_snapshot_v1);
    expect(requestWidgetUpdate.mock.calls.map((c) => c[0].widgetName).sort())
      .toEqual(['NextSession', 'WeeklyConsistency']);
  });

  test('writes no AsyncStorage copy (the wipe verifies AsyncStorage is empty)', async () => {
    const { wipeAsyncStorageWithRetry } = freshWipe('ios', 'live-activity',
      () => ({ writeWidgetSnapshot: jest.fn().mockResolvedValue(true) }));
    await wipeAsyncStorageWithRetry();
    // eslint-disable-next-line global-require
    expect(require('@react-native-async-storage/async-storage').setItem).not.toHaveBeenCalled();
  });

  test('a throwing native bridge never blocks the wipe', async () => {
    const { wipeAsyncStorageWithRetry } = freshWipe('ios', 'live-activity', () => ({
      writeWidgetSnapshot: jest.fn().mockRejectedValue(new Error('UserDefaults unavailable')),
    }));
    await expect(wipeAsyncStorageWithRetry()).resolves.toMatchObject({ ok: true });
  });

  test('a missing native module never blocks the wipe', async () => {
    const { wipeAsyncStorageWithRetry } = freshWipe('android', 'react-native-android-widget', () => {
      throw new Error('native module unavailable');
    });
    await expect(wipeAsyncStorageWithRetry()).resolves.toMatchObject({ ok: true });
  });
});
