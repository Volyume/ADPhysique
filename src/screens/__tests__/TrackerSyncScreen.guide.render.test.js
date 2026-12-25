/**
 * Tracker sync, the real screen: which tracker is asked first, that app's steps
 * on this platform only, and what is said after Connect.
 */
import { create, act } from 'react-test-renderer';

let mockState;
const mockChoose = jest.fn();
const mockOpenHealth = jest.fn(() => Promise.resolve(true));
let mockRows = [];

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: (sel) => sel({ user: { id: 'u1' } }) }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('../../hooks/useReturnToTab', () => ({ __esModule: true, default: () => {} }));
const mockToast = { show: jest.fn() };
jest.mock('../../components/Toast', () => ({ useToast: () => mockToast }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../lib/food/db', () => ({ getFoodEntriesForDay: jest.fn(() => Promise.resolve(mockRows)) }));
jest.mock('../../lib/food/trackerSync', () => ({
  getTrackerSyncState: jest.fn(() => Promise.resolve(mockState)),
  onTrackerSyncChange: () => () => {},
  chooseTracker: (...a) => mockChoose(...a),
  openHealthSettings: () => mockOpenHealth(),
  connectTracker: jest.fn(), disconnectTracker: jest.fn(), recheckAccess: jest.fn(), syncTrackerIntake: jest.fn(),
}));
jest.mock('../../components/SettingsPrimitives', () => {
  const { View, Text } = require('react-native');
  return {
    SettingsPage: ({ children }) => <View>{children}</View>,
    SettingRow: ({ label }) => <Text>{label}</Text>,
    SectionHeader: ({ title }) => <Text>{title}</Text>,
    settingsStyles: { section: {} },
    useSettingsStyles: () => ({}),
  };
});
jest.mock('../../components/BottomSheet', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/Button', () => {
  const { Text } = require('react-native');
  return { __esModule: true, default: ({ title, onPress }) => <Text testID={`button:${title}`} onPress={onPress}>{title}</Text> };
});
jest.mock('../../components/ChipRow', () => {
  const { Text } = require('react-native');
  return {
    __esModule: true,
    default: ({ options, onChange }) => options.map((o) => (
      <Text key={o.value} testID={`chip:${o.value}`} onPress={() => onChange(o.value)}>{o.label}</Text>
    )),
  };
});
jest.mock('../../components/Card', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: ({ children }) => <View>{children}</View> };
});
jest.mock('../../components/Type', () => {
  const { Text } = require('react-native');
  return { __esModule: true, default: ({ children }) => <Text>{children}</Text> };
});
jest.mock('../../components/EmptyState', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/PanelFootnote', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/PromptCard', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/SectionLabel', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/States', () => ({ SkeletonPage: () => null }));

const guide = require('../../lib/trackerSyncGuide');
const { Platform } = require('react-native');
const TrackerSyncScreen = require('../TrackerSyncScreen').default;

const base = {
  available: true, reason: null, connected: false, elsewhere: false, hasAccess: null, trackers: [], tracker: null,
  trackerLabel: null, needsChoice: false, daysReceived: 0, lastSyncAt: null, lastChangeAt: null, lastError: null,
  macrosMissingDays: 0,
};
const realOS = Platform.OS;
let tree;

async function draw(os, state = {}) {
  Platform.OS = os;
  mockState = { ...base, ...state };
  await act(async () => { tree = create(<TrackerSyncScreen navigation={{ navigate: jest.fn() }} route={{}} />); });
}
const words = () => tree.root.findAll((n) => n.type === 'Text' && typeof n.props.children === 'string').map((n) => n.props.children);
const press = async (testID) => { await act(async () => { tree.root.findAll((n) => n.props.testID === testID && n.props.onPress)[0].props.onPress(); }); };
const stepsSpoken = () => tree.root.findAll((n) => n.type === 'View' && /^\d\. /.test(n.props.accessibilityLabel ?? '')).map((n) => n.props.accessibilityLabel);
const numbered = (lines) => lines.map((l, i) => `${i + 1}. ${l}`);

afterEach(() => {
  act(() => tree.unmount());
  Platform.OS = realOS;
  mockRows = [];
  jest.clearAllMocks();
});

describe.each(['ios', 'android'])('before connecting on %s', (os) => {
  test.each(['cronometer', 'mfp'])('%s: asked first, then only its steps, stored nowhere', async (tracker) => {
    await draw(os);
    expect(words()).toContain(guide.CHOOSE_TITLE);
    expect(stepsSpoken()).toEqual([]);
    await press(`chip:${tracker}`);
    expect(stepsSpoken()).toEqual([
      ...numbered(guide.trackerSteps(tracker, os)), ...numbered(guide.volyumeSteps(os)),
    ]);
    const shown = words();
    expect(shown.indexOf(guide.CHOOSE_TITLE)).toBeLessThan(shown.indexOf(guide.trackerStepsTitle(tracker)));
    expect(shown).toContain(guide.timingLine(os));
    expect(shown.filter((w) => /^Open (Cronometer|MyFitnessPal)$/.test(w))).toEqual([]);
    expect(mockChoose).not.toHaveBeenCalled();
  });
});

describe.each(['ios', 'android'])('after connecting on %s', (os) => {
  test('no check finished yet: waiting, with no checklist', async () => {
    await draw(os, { connected: true });
    await press('chip:cronometer');
    expect(words()).toContain('Waiting for food from Cronometer');
    expect(words()).toContain(guide.WAITING_LINE);
    expect(words()).not.toContain(guide.CHECKLIST_TITLE);
  });

  test('checked and nothing there: the checklist in order, with a button on Android only', async () => {
    await draw(os, { connected: true, lastSyncAt: 1 });
    await press('chip:mfp');
    expect(words()).toContain('Waiting for food from MyFitnessPal');
    expect(stepsSpoken()).toEqual(numbered(guide.waitingChecklist('mfp', os).map((i) => i.text)));
    const open = tree.root.findAll((n) => n.type === 'Text' && n.props.testID === 'button:Open Health Connect');
    expect(open).toHaveLength(os === 'android' ? 1 : 0);
    if (os === 'android') {
      await press('button:Open Health Connect');
      expect(mockOpenHealth).toHaveBeenCalled();
    }
  });

  const receiving = { connected: true, tracker: 'cronometer', trackerLabel: 'Cronometer', daysReceived: 2, lastSyncAt: 1 };

  test('today\'s food arrived', async () => {
    mockRows = [{ food_ref: 'quick:sync:cronometer', kcal: 500 }];
    await draw(os, receiving);
    expect(words()).toContain("Found today's food from Cronometer");
  });

  test('earlier days only: connected, without claiming today', async () => {
    await draw(os, receiving);
    expect(words()).toContain('Connected. Food from Cronometer will appear in your diary.');
    expect(words()).not.toContain("Found today's food from Cronometer");
  });
});
