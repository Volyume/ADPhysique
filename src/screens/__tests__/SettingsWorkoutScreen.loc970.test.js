/**
 * Owner order 19 Dec 2026: a chosen box is a thin 1 px edge (amber in dark, ink in light) with the faint tint and the tick; the old 2 px edge pins are re-pointed.
 *
 * LOC-970 (D12, owner page 06): Workout settings.
 *
 * The owner's design draws the session length as title and sentence on top and the five choices (30, 45, 60, 75, 90)
 * as five EQUAL full-width choices on their own row, the number alone on each with one "Minutes" caption under the
 * row, the chosen one marked by a border and a fill (no tick); at large text (the app's pairing switch, 1.3) the row
 * wraps three then two at the same widths. The default rest timer is a row with the stepper at its right at normal
 * text and under its sentence at large text. The last panel is "Personal records" with one row, "Manage all
 * records", that opens the management screen (which owns every reset).
 *
 * Written to fail on the screen as it was (ScalePicker boxes reading "45 min" with a tick, the stepper always under
 * its words, no records section). It renders the real screen and reads its structure; widths are checked by the
 * paper render and clipCheck (scripts/paper-render), not by this suite.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), press: jest.fn(), commit: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../lib/notifications/restForeground', () => ({
  canScheduleExactAlarms: jest.fn(async () => true),
  requestExactAlarmAccess: jest.fn(async () => {}),
}));
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const { useEffect } = require('react'); useEffect(() => cb(), [cb]); },
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
}));

const RN = require('react-native');
const useAppStore = require('../../store/useAppStore').default;
const NumericStepper = require('../../components/Stepper').default;
const Icon = require('../../components/Icon').default;
import SettingsWorkoutScreen from '../SettingsWorkoutScreen';

const saveLocalProfile = jest.fn(async () => {});
const setDefaultRestSeconds = jest.fn();
const host = (n) => typeof n.type === 'string';
const flat = (style) => Object.assign({}, ...[].concat(style || []).flat(3).filter(Boolean));

async function mount({ fontScale = 1, width = 360, minutes = 60 } = {}) {
  jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width, height: 800, scale: 2, fontScale });
  useAppStore.mockImplementation((sel) => sel({
    user: { id: 'u-test' },
    userProfile: { sessionLengthMinutes: minutes },
    saveLocalProfile,
    defaultRestSeconds: 90,
    setDefaultRestSeconds,
    autoStartRestTimer: true,
    setAutoStartRestTimer: jest.fn(),
    openRestViewAfterLog: false,
    setOpenRestViewAfterLog: jest.fn(),
    restEndAlertEnabled: true,
    setRestEndAlertEnabled: jest.fn(),
    restSoundsEnabled: true,
    setRestSoundsEnabled: jest.fn(),
    workoutPrefsLoaded: true,
    loadWorkoutPrefs: jest.fn(),
    accessibility: {},
  }));
  let tree;
  await act(async () => { tree = create(<SettingsWorkoutScreen />); });
  return tree;
}

const group = (tree) => tree.root.findAll((n) => host(n) && n.props?.accessibilityRole === 'radiogroup' && n.props.accessibilityLabel === 'Session length')[0];
const radios = (node) => node.findAll((n) => host(n) && n.props?.accessibilityRole === 'radio');
// How many choices sit in each row of the group.
const shape = (tree) => group(tree).children.filter((c) => typeof c !== 'string').map((row) => radios(row).length);
const textIn = (node) => node.findAll((n) => host(n) && n.type === 'Text').map((n) => [].concat(n.props.children).join(''));

beforeEach(() => { jest.clearAllMocks(); });
afterEach(() => { jest.restoreAllMocks(); });

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('session length: five equal choices on their own row', () => {
  test.each([[360], [412]])('at %i wide and normal text all five sit in one row, as a radio group', async (width) => {
    const tree = await mount({ width });
    expect(shape(tree)).toEqual([5]);
    expect(radios(group(tree)).map((r) => r.props.accessibilityLabel)).toEqual(
      [30, 45, 60, 75, 90].map((m) => `Session length ${m} minutes`),
    );
  });

  test('each button shows only the number, and one "Minutes" caption names the unit', async () => {
    const tree = await mount();
    const labels = radios(group(tree)).map((r) => textIn(r).join(''));
    expect(labels).toEqual(['30', '45', '60', '75', '90']);
    const all = textIn(tree.root).join('|');
    expect(all).not.toMatch(/\d\s*min\b/);
    expect(textIn(tree.root).filter((t) => t === 'Minutes')).toHaveLength(1);
  });

  test('the chosen one is announced as checked and carries a border and fill, not a tick', async () => {
    const tree = await mount({ minutes: 45 });
    const rs = radios(group(tree));
    expect(rs.map((r) => r.props.accessibilityState.checked)).toEqual([false, true, false, false, false]);
    expect(group(tree).findAllByType(Icon)).toHaveLength(0); // no tick
    const chosen = flat(rs[1].props.style);
    const other = flat(rs[0].props.style);
    // Owner order 19 Dec 2026: the one chosen-box style (styles/selected.js), a thin edge in both states, the colour and the wash differ.
    expect(chosen.borderWidth).toBe(other.borderWidth);
    expect(chosen.borderColor).not.toBe(other.borderColor);
    expect(chosen.backgroundColor).not.toBe(other.backgroundColor);
    expect(chosen.minHeight).toBeGreaterThanOrEqual(48);
  });

  // Re-pinned 2026-12-19 (design audit round 2, M-011): two to a row at large text, the lone fifth box takes its own row
  // (it was three then two, with a hidden spacer making the short row's boxes as wide as the three above). Layout pin only.
  test.each([[2], [1.3]])('at %sx text the row wraps two, two then one, every box in a row as wide as its neighbour', async (fontScale) => {
    const tree = await mount({ fontScale });
    expect(shape(tree)).toEqual([2, 2, 1]);
    const spacers = group(tree).findAll((n) => host(n) && n.props?.testID === 'volyume-session-length-spacer');
    expect(spacers).toHaveLength(0);
    const widths = radios(group(tree)).map((r) => flat(r.props.style).flex);
    expect(new Set(widths).size).toBe(1);
  });

  test('just under the switch (1.29x) it is still one row', async () => {
    const tree = await mount({ fontScale: 1.29 });
    expect(shape(tree)).toEqual([5]);
  });

  test('choosing a length saves the same value as before; choosing the current one saves nothing', async () => {
    const tree = await mount({ minutes: 60 });
    const rs = radios(group(tree));
    await act(async () => { rs[1].props.onPress(); });
    expect(saveLocalProfile).toHaveBeenCalledTimes(1);
    expect(saveLocalProfile).toHaveBeenCalledWith('u-test', { sessionLengthMinutes: 45 });
    saveLocalProfile.mockClear();
    await act(async () => { rs[2].props.onPress(); });
    expect(saveLocalProfile).not.toHaveBeenCalled();
  });
});

describe('default rest timer: the stepper is at the right at normal text and under its sentence at large text', () => {
  const rowOf = (tree) => tree.root.findAll((n) => host(n) && n.props?.accessibilityLabel === 'Default rest timer' && flat(n.props.style).minHeight != null)[0];
  // LOC-1090 (F-175) adds a second stepper (Bar weight) to this screen, so the default rest stepper is picked by its label.
  const stepper = (tree) => tree.root.findAll((n) => n.type === NumericStepper && n.props.label === 'default rest timer')[0];

  test('normal text: a row with the compact stepper beside its words', async () => {
    const tree = await mount({ fontScale: 1 });
    // Re-pinned 19 Dec 2026 (design audit r13 V-107): the stepper sits UNDER its words at every size (no wrapped label at 360); it stays compact.
    expect(flat(rowOf(tree).props.style).flexDirection).toBe('column');
    expect(stepper(tree).props.size).toBe('compact');
  });

  test('large text: the row stacks and the stepper is full size', async () => {
    const tree = await mount({ fontScale: 2 });
    expect(flat(rowOf(tree).props.style).flexDirection).toBe('column');
    expect(stepper(tree).props.size).toBe('md');
  });

  test('the stepper still writes the same setting', async () => {
    const tree = await mount();
    stepper(tree).props.onChange(105);
    expect(setDefaultRestSeconds).toHaveBeenCalledWith(105);
  });
});

describe('Personal records: the last panel opens the management screen', () => {
  const rowBy = (tree) => tree.root.findAll((n) => host(n) && n.props?.testID === 'volyume-settings-manage-records')[0];

  test('a "Personal records" heading, then the row (no sentence, as PDF p06 draws it), is the last thing on the page', async () => {
    const tree = await mount();
    const texts = textIn(tree.root);
    expect(texts).toContain('Personal records');
    expect(texts).toContain('Manage all records');
    expect(texts.join(' ')).not.toMatch(/Reset or review your personal records/);
    expect(texts.indexOf('Personal records')).toBeGreaterThan(texts.indexOf('Rest timer sounds'));
    expect(texts.indexOf('Manage all records')).toBe(texts.lastIndexOf('Manage all records'));
    expect(texts.join('')).not.toMatch(/—/);
  });

  test('tapping it navigates to ManageRecords, and there is no reset button here', async () => {
    const tree = await mount();
    expect(rowBy(tree).props.accessibilityRole).toBe('button');
    await act(async () => { rowBy(tree).props.onPress(); });
    expect(mockNavigate).toHaveBeenCalledWith('ManageRecords');
    expect(textIn(tree.root).join('|')).not.toMatch(/reset all/i);
  });

  test('the row is at least 48 dp tall', async () => {
    const tree = await mount();
    expect(flat(rowBy(tree).props.style).minHeight).toBeGreaterThanOrEqual(48);
  });
});
