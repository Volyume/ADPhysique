/**
 * Release audit 4.3.0 (trust.md section 1, P2): with no signed-in user the
 * home-screen widgets must hold the empty snapshot. The clear lives in
 * RootNavigator's onAuthStateChange listener (not in the pinned device wipe),
 * so it covers sign-out, account switch, account deletion, a session that dies
 * without a clean sign-out (all SIGNED_OUT) and a signed-out cold start
 * (INITIAL_SESSION with no session).
 */
const fs = require('fs');
const path = require('path');

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn().mockResolvedValue(undefined),
}));

const ROOT = fs.readFileSync(path.join(__dirname, '..', 'RootNavigator.js'), 'utf8');

describe('RootNavigator clears the widgets when there is no session', () => {
  const listener = ROOT.slice(ROOT.indexOf('client.auth.onAuthStateChange'));
  const setUserAt = listener.indexOf('setUser(session?.user ?? null);');
  const clearAt = listener.indexOf('clearWidgetSnapshot()');

  test('the listener calls clearWidgetSnapshot after setUser, best effort', () => {
    expect(clearAt).toBeGreaterThan(setUserAt);
    expect(setUserAt).toBeGreaterThan(-1);
    const block = listener.slice(clearAt - 400, clearAt + 200);
    expect(block).toMatch(/!session\?\.user\?\.id/);
    expect(block).toMatch(/event === 'SIGNED_OUT'/);
    expect(block).toMatch(/event === 'INITIAL_SESSION'/);
    expect(block).toMatch(/\.catch\(\(\) => \{\}\)/);
    expect(block).not.toMatch(/await clearWidgetSnapshot/);
  });
});

describe('clearWidgetSnapshot writes the empty snapshot to the native store', () => {
  function load(os, mod, factory) {
    jest.resetModules();
    jest.doMock('react-native', () => ({ Platform: { OS: os } }));
    jest.doMock(mod, factory);
    // eslint-disable-next-line global-require
    return require('../../lib/widgets/storage');
  }
  function expectEmpty(json) {
    const s = JSON.parse(json);
    expect(s.nextSession).toBeNull();
    expect(s.consistency).toBeNull();
    expect(s.friends).toBeNull();
  }

  test('iOS: App Group snapshot overwritten via the live-activity bridge', async () => {
    const writeWidgetSnapshot = jest.fn().mockResolvedValue(true);
    const { clearWidgetSnapshot } = load('ios', 'live-activity', () => ({ writeWidgetSnapshot }));
    await clearWidgetSnapshot();
    expect(writeWidgetSnapshot).toHaveBeenCalledTimes(1);
    expectEmpty(writeWidgetSnapshot.mock.calls[0][0]);
  });

  test('Android: preferences overwritten and both widgets refreshed', async () => {
    const setWidgetPreferences = jest.fn().mockResolvedValue(undefined);
    const requestWidgetUpdate = jest.fn().mockResolvedValue(undefined);
    const { clearWidgetSnapshot } = load('android', 'react-native-android-widget',
      () => ({ setWidgetPreferences, requestWidgetUpdate }));
    await clearWidgetSnapshot();
    expectEmpty(setWidgetPreferences.mock.calls[0][0].widget_snapshot_v1);
    expect(requestWidgetUpdate.mock.calls.map((c) => c[0].widgetName).sort())
      .toEqual(['NextSession', 'WeeklyConsistency']);
  });

  test('never throws when the bridge rejects or is missing', async () => {
    const a = load('ios', 'live-activity', () => ({
      writeWidgetSnapshot: jest.fn().mockRejectedValue(new Error('x')),
    }));
    await expect(a.clearWidgetSnapshot()).resolves.toBe(false);
    const b = load('android', 'react-native-android-widget', () => { throw new Error('absent'); });
    await expect(b.clearWidgetSnapshot()).resolves.toBe(false);
  });
});
