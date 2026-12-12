/**
 * LOC-877 review finding 1 (F-006): usage-data consent is per PERSON. Sign-out
 * does not reload the app, so the store's `privacy` and the telemetry
 * transport's module flag outlive the account. Before the fix a "yes" given by
 * person A carried to person B on the same phone: B's usage data was sent under
 * B's account id and B's Settings switch read "on", though B never chose.
 *
 * Real store and real transport. Fails on 04a753fd2, passes with the reset.
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../sync', () => ({
  syncAll: jest.fn().mockResolvedValue({ status: 'synced' }),
  bulkUploadLocalData: jest.fn().mockResolvedValue(undefined),
  cancelScheduledSync: jest.fn(),
  notePrefWrite: jest.fn().mockResolvedValue(undefined),
  syncUserPref: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../engineTelemetry', () => ({
  track: jest.fn().mockResolvedValue(undefined),
  flushPendingTelemetry: jest.fn().mockResolvedValue(undefined),
}));

let store;
let transport;
let AsyncStorage;
beforeEach(async () => {
  jest.resetModules();
  // Read after the reset: the store gets this registry's storage, so the test
  // must write to the same instance.
  AsyncStorage = require('@react-native-async-storage/async-storage').default
    ?? require('@react-native-async-storage/async-storage');
  await AsyncStorage.clear();
  store = require('../../store/useAppStore').default;
  transport = require('../telemetry/transport');
  store.setState({ user: { id: 'person-a' } });
});

async function personAGrants() {
  await store.getState().setAnalyticsConsent(true);
  expect(store.getState().privacy.analyticsConsent).toBe(true);
  expect(transport.isTelemetryEnabled()).toBe(true);
}

test('sign-out takes person A\'s consent off the store and the transport', async () => {
  await personAGrants();
  await store.getState().clearAuthStateForSignOut();
  expect(transport.isTelemetryEnabled()).toBe(false);
  expect(store.getState().privacy).toEqual({ analyticsConsent: false });
  expect(store.getState().privacyLoaded).toBe(false);
});

test('person B signs in with no consent row: the re-read keeps it off', async () => {
  await personAGrants();
  await store.getState().clearAuthStateForSignOut();
  store.setState({ user: { id: 'person-b' } });
  // App.js runs this whenever privacyLoaded is false.
  await store.getState().loadPrivacyPrefs();
  expect(store.getState().privacyLoaded).toBe(true);
  expect(store.getState().privacy.analyticsConsent).toBe(false);
  expect(transport.isTelemetryEnabled()).toBe(false);
});

test('person B\'s own earlier "yes", restored by the pull, switches it on for B only', async () => {
  await personAGrants();
  await store.getState().clearAuthStateForSignOut();
  store.setState({ user: { id: 'person-b' } });
  await AsyncStorage.setItem('@volyume_usage_data_consent', JSON.stringify({ granted: true, uid: 'person-b' }));
  await store.getState().loadPrivacyPrefs();
  expect(store.getState().privacy.analyticsConsent).toBe(true);
  expect(transport.isTelemetryEnabled()).toBe(true);
});

test('the cross-account memory reset takes the transport flag with it', async () => {
  await personAGrants();
  store.getState().resetAccountMemoryForTransition();
  expect(transport.isTelemetryEnabled()).toBe(false);
  expect(store.getState().privacy.analyticsConsent).toBe(false);
});

test('a direct switch from person A to person B (no sign-out step between) also resets consent', async () => {
  await personAGrants();
  store.setState({ user: { id: 'person-b' } });
  expect(transport.isTelemetryEnabled()).toBe(false);
  expect(store.getState().privacy.analyticsConsent).toBe(false);
});

test('the same person signing back in gets their own choice back', async () => {
  await personAGrants();
  store.setState({ user: null });
  store.setState({ user: { id: 'person-a' } });
  await store.getState().loadPrivacyPrefs();
  expect(store.getState().privacy.analyticsConsent).toBe(true);
  expect(transport.isTelemetryEnabled()).toBe(true);
});

// Round 2 review, finding 1: the order that defeated the first fix.
describe('the order of events cannot hand A\'s yes to B', () => {
  test('delete-account order: cloud sign-out, App.js reload, THEN the storage wipe, then B signs in', async () => {
    await personAGrants();
    store.setState({ user: null });                  // SIGNED_OUT -> setUser(null)
    await store.getState().loadPrivacyPrefs();        // App.js reload, storage not wiped yet
    expect(transport.isTelemetryEnabled()).toBe(false);
    await store.getState().clearAuthStateForSignOut(); // the wipe, later
    store.setState({ user: { id: 'person-b' } });
    await store.getState().loadPrivacyPrefs();
    expect(store.getState().privacy.analyticsConsent).toBe(false);
    expect(transport.isTelemetryEnabled()).toBe(false);
  });

  test('an outside SIGNED_OUT with no wipe at all: B still starts off', async () => {
    await personAGrants();
    store.setState({ user: null });
    await store.getState().loadPrivacyPrefs();
    // storage is NOT wiped: A's stored yes is still there
    expect(await AsyncStorage.getItem('@volyume_usage_data_consent')).toContain('person-a');
    store.setState({ user: { id: 'person-b' } });
    expect(transport.isTelemetryEnabled()).toBe(false);
    expect(store.getState().privacy.analyticsConsent).toBe(false);
    await store.getState().loadPrivacyPrefs();
    expect(store.getState().privacy.analyticsConsent).toBe(false);
    expect(transport.isTelemetryEnabled()).toBe(false);
  });

  test('nothing is loaded while nobody is signed in, and privacyLoaded stays false', async () => {
    await personAGrants();
    store.setState({ user: null });
    await store.getState().loadPrivacyPrefs();
    expect(store.getState().privacyLoaded).toBe(false);
    expect(store.getState().privacy.analyticsConsent).toBe(false);
  });
});
