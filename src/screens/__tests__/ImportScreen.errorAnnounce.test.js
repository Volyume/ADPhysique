/**
 * AX-08 (launch accessibility audit, d1cd0033-launchaccessibility.md ~line
 * 110): "Errors and status updates are frequently silent to screen
 * readers." ImportScreen inserted its dynamic parse/read error as plain
 * Text with no alert/live-region role and no focus move
 * (src/screens/ImportScreen.js:189 pre-fix) -- a screen-reader user who
 * tapped Pick CSV and hit an error was left on the button with no idea why
 * nothing happened.
 *
 * Fix: the error Text now carries accessibilityRole="alert" +
 * accessibilityLiveRegion="assertive" (mirroring src/components/Toast.js's
 * alert + live-region pattern) plus a best-effort screen-reader focus move
 * onto the error node (same guarded findNodeHandle + setAccessibilityFocus
 * pattern as InfoTooltip's AX-01 fix).
 *
 * This suite mounts the real screen and drives the file-read-failure path
 * (the outer catch in handlePickFile) to assert the rendered error node
 * carries the alert/live-region props, then source-guards the focus-move
 * wiring (findNodeHandle returns null off a native host, so the runtime
 * focus call itself is device-verified -- see the manual checklist).
 */
jest.mock('expo-sqlite');
jest.mock('expo-secure-store');
jest.mock('expo-crypto');
jest.mock('expo-application');
jest.mock('expo-constants');

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    auth: {
      getSession: jest.fn(() => Promise.resolve({ data: { session: null }, error: null })),
      onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: () => {} } } })),
    },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      then: (res) => Promise.resolve({ data: [], error: null }).then(res),
    })),
    channel: jest.fn(() => ({ on: jest.fn().mockReturnThis(), subscribe: jest.fn() })),
  })),
}));

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('id')),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  getAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve([])),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: () => {} })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: () => {} })),
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3, LOW: 2, MIN: 1, NONE: 0 },
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  setUser: jest.fn(),
  setTag: jest.fn(),
  withScope: jest.fn(cb => cb({ setTag: () => {}, setContext: () => {}, setUser: () => {} })),
}));

const mockGetDocumentAsync = jest.fn();
const mockReadAsStringAsync = jest.fn();

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: (...args) => mockGetDocumentAsync(...args),
}));

jest.mock('expo-file-system/legacy', () => ({
  readAsStringAsync: (...args) => mockReadAsStringAsync(...args),
  getInfoAsync: async () => ({ size: 10 }),
  documentDirectory: '/tmp/',
  EncodingType: { UTF8: 'utf8' },
}));

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(),
    addListener: () => () => {}, setOptions: jest.fn(), dispatch: jest.fn(),
    getParent: () => ({ addListener: () => () => {} }),
  }),
  useRoute: () => ({ params: {} }),
  useFocusEffect: jest.fn(),
  useIsFocused: () => true,
  useScrollToTop: jest.fn(),
}));

jest.mock('../../components/Toast', () => ({
  useToast: () => ({ show: jest.fn(), hide: jest.fn() }),
}));

const mockAccessibilityInfo = {
  isScreenReaderEnabled: jest.fn(() => Promise.resolve(false)),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  setAccessibilityFocus: jest.fn(),
};

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import fs from 'fs';
import path from 'path';
import useAppStore from '../../store/useAppStore';
import ImportScreen from '../ImportScreen';

const ReactNative = require('react-native');
ReactNative.AccessibilityInfo = mockAccessibilityInfo;

function makeNav() {
  return {
    navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), push: jest.fn(),
    pop: jest.fn(), popToTop: jest.fn(), reset: jest.fn(), setOptions: jest.fn(),
    setParams: jest.fn(), dispatch: jest.fn(),
    addListener: jest.fn(() => () => {}), removeListener: jest.fn(),
    canGoBack: jest.fn(() => true), isFocused: jest.fn(() => true),
    getState: jest.fn(() => ({ routes: [], index: 0 })),
  };
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  useAppStore.setState({ user: { id: 'u-1', email: 't@e.com', isLocal: false } });
});

describe('ImportScreen dynamic error is announced to screen readers (AX-08)', () => {
  test('a file-read failure renders the error with alert role + assertive live region', async () => {
    mockGetDocumentAsync.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///bad.csv' }],
    });
    mockReadAsStringAsync.mockRejectedValue(new Error('native read failure'));

    let tree;
    await act(async () => {
      tree = TestRenderer.create(
        React.createElement(ImportScreen, { navigation: makeNav(), route: { params: {}, name: 'Import' } }),
      );
    });
    await flush();

    const pickButton = tree.root.findAll(
      (n) => n.props.accessibilityLabel === 'Pick CSV file' || n.props.title === 'Pick CSV file',
    )[0];
    expect(pickButton).toBeTruthy();

    await act(async () => { pickButton.props.onPress(); });
    await flush();

    const alertNode = tree.root.findAll(
      (n) => n.props.accessibilityRole === 'alert' && n.props.accessibilityLiveRegion === 'assertive',
    );
    expect(alertNode.length).toBeGreaterThan(0);
    expect(JSON.stringify(tree.toJSON())).toContain('Could not read that file. Please try again.');

    await act(async () => { tree.unmount(); });
  });
});

describe('the last screen says what the imported history shows', () => {
  const importer = require('../../lib/importExternal');
  const handoverLib = require('../../lib/importHandover');
  const undoLib = require('../../lib/importUndo');
  const safetyLib = require('../../lib/safetyState');
  const CSV = 'title,start_time,end_time,exercise_title,set_index,set_type,weight_kg,reps\nPush,"5 Oct 2026, 18:00","5 Oct 2026, 19:00",Bench Press (Barbell),0,normal,80,8\n';
  const HANDOVER = {
    strong: [{ key: 'b', title: 'Barbell Bench Press', sub: 'Intermediate. Best estimated max 116 kg.' }],
    moving: [{ key: 'r', title: 'Barbell Row', sub: 'Estimated max up 8% across 6 workouts in the last 8 weeks.' }],
    stalled: [],
    plan: 'PLAN LINE',
  };
  const KNOWN = { known: true, edFlagOpen: false, readFailed: false, calm: false, suppressed: false, scoffPositive: false };
  afterEach(() => jest.restoreAllMocks());

  async function finishImport(load, safety = KNOWN) {
    jest.spyOn(importer, 'analyzeImport').mockResolvedValue({ workoutCount: 1, setCount: 1, mappedCount: 1, unmappedCount: 0, unmappedNames: [], alreadyImported: 0 });
    jest.spyOn(importer, 'runImport').mockResolvedValue({ workouts: 1, sets: 1, exercisesCreated: 0, skipped: 0 });
    jest.spyOn(undoLib, 'rememberImport').mockResolvedValue(null);
    jest.spyOn(undoLib, 'lastImport').mockResolvedValue(null);
    jest.spyOn(safetyLib, 'readSafetyState').mockResolvedValue(safety);
    jest.spyOn(handoverLib, 'loadImportHandover').mockImplementation(load);
    mockGetDocumentAsync.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///hevy.csv' }] });
    mockReadAsStringAsync.mockResolvedValue(CSV);
    let tree;
    await act(async () => {
      tree = TestRenderer.create(React.createElement(ImportScreen, { navigation: makeNav(), route: { params: {}, name: 'Import' } }));
    });
    await flush();
    for (const title of ['Pick CSV file', 'Import 1 workout']) {
      await act(async () => { tree.root.findAll((n) => n.props.title === title)[0].props.onPress(); });
      await flush();
    }
    const text = JSON.stringify(tree.toJSON());
    await act(async () => { tree.unmount(); });
    expect(text).toContain('Import complete');
    return text;
  }

  test('the groups with something true, then the one line about the next workouts', async () => {
    const text = await finishImport(async () => HANDOVER);
    for (const words of ['What your history says', 'Where you are strong', 'Best estimated max 116 kg', 'What has been moving', 'PLAN LINE']) expect(text).toContain(words);
    expect(text).not.toContain('What has stalled');
  });

  test('strength stays in calm mode and goes under an open flag or a concerning score', async () => {
    expect(await finishImport(async () => HANDOVER, { ...KNOWN, calm: true, suppressed: true })).toContain('Where you are strong');
    for (const held of [{ edFlagOpen: true }, { scoffPositive: true }, { readFailed: true }]) {
      const text = await finishImport(async () => HANDOVER, { ...KNOWN, ...held });
      expect(text).not.toContain('Where you are strong');
      expect(text).toContain('What has been moving');
    }
  });

  test('nothing to say, or a failed read, leaves the screen as it was', async () => {
    expect(await finishImport(async () => ({ ...HANDOVER, strong: [], moving: [] }))).not.toMatch(/What your history says|PLAN LINE/);
    expect(await finishImport(async () => { throw new Error('read failed'); })).not.toContain('What your history says');
  });
});

describe('ImportScreen screen-reader focus-move wiring (source guard)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'ImportScreen.js'), 'utf8');

  test('a best-effort findNodeHandle + setAccessibilityFocus move targets the error node, guarded like InfoTooltip\'s AX-01 fix', () => {
    // D104-1 phase 2b (2026-10-09): Text/TextInput are the house primitives
    expect(src).toMatch(/import \{\s*\n?\s*View, StyleSheet, ScrollView, ActivityIndicator, AccessibilityInfo, findNodeHandle,/);
    expect(src).toContain('const errorRef = useRef(null);');
    expect(src).toMatch(/const node = findNodeHandle\(errorRef\.current\);\s*\n\s*if \(node != null\) AccessibilityInfo\.setAccessibilityFocus\(node\);/);
    expect(src).toContain('ref={errorRef}');
  });
});
