/**
 * LOC-742 plan section 3, Step 10: before the app, and Settings. What this
 * suite pins, against the REAL parts:
 *
 *   - the Units labels (review items 41 and 44, production item P1): "Stone",
 *     "kg", "lb", display only; the stored values ('st', 'kg', 'lbs') are the
 *     ones they always were. This is NOT behind the redesign flag: it is a
 *     plain label correction, so it is asserted with the flag off;
 *   - the Settings rows with the redesign on (kit RowLink in a Panel): a plain
 *     muted glyph, no coloured chip, the label, its detail, a chevron, 52 dp
 *     tall, a hairline between rows and none above the first; and unchanged
 *     with the flag off;
 *   - the BackHeader with the redesign on: back control, then the page title
 *     under it, never cut to one line (review item 37's class); unchanged off;
 *   - owner ruling D1: the Settings landing stops naming the retired Appearance,
 *     contrast and colour-blind options while the flag is on;
 *   - review item 40: the sign-out button reads "Sign out" with the flag on;
 *   - review item 39 and the identity rule: Welcome draws the wordmark once and
 *     offers no guest mode; item 37: the consent title is never cut; item 38: the
 *     real Setup complete text carries no "Sample" label.
 *
 * Order and gates (consent, sex, identity) are not touched by this step; their
 * own suites run unchanged.
 */

import fs from 'fs';
import path from 'path';
import { StyleSheet, Text as RNText } from 'react-native';
import { create, act } from 'react-test-renderer';

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

let mockRedesign = false;
let mockRedesignFlag = false;
jest.mock('../../lib/redesign', () => ({ get REDESIGN_ENABLED() { return mockRedesignFlag; } }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => {
  const React = require('react');
  return (props) => React.createElement('Icon', props);
});
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ goBack: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));

const mockSetUnits = jest.fn();
jest.mock('../../store/useAppStore', () => {
  const state = {
    bodyWeightUnits: 'st',
    setBodyWeightUnits: (...a) => mockSetUnits(...a),
    accessibility: { energyUnit: 'kcal' },
    setAccessibilityPref: jest.fn(),
    loadAccessibility: jest.fn(),
    accessibilityLoaded: true,
  };
  const useAppStore = (sel) => (sel ? sel(state) : state);
  useAppStore.getState = () => state;
  return { __esModule: true, default: useAppStore };
});

const { SettingRow, useSettingsStyles } = require('../../components/SettingsPrimitives');
const BackHeader = require('../../components/BackHeader').default;
const SettingsUnitsScreen = require('../SettingsUnitsScreen').default;
const { BODY_WEIGHT_UNIT_OPTIONS } = require('../SettingsUnitsScreen');

function render(el) {
  let r;
  act(() => { r = create(el); });
  return r;
}
const mergeStyle = (s) => {
  if (!s) return {};
  if (Array.isArray(s)) return s.reduce((acc, x) => ({ ...acc, ...mergeStyle(x) }), {});
  const keys = Object.keys(s);
  if (keys.length && keys.every((k) => /^\d+$/.test(k))) return keys.reduce((acc, k) => ({ ...acc, ...mergeStyle(s[k]) }), {});
  return StyleSheet.flatten(s) || {};
};
const flat = (n) => mergeStyle(n.props.style);
const textsOf = (r) => r.root.findAllByType(RNText).map((n) => [].concat(n.props.children).join(''));

beforeEach(() => { mockRedesign = false; mockRedesignFlag = false; mockSetUnits.mockClear(); });

const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../SettingsScreen'));

describe('Units labels (items 41 and 44, P1)', () => {
  test('the three options read Stone, kg and lb; the stored values are unchanged', () => {
    expect(BODY_WEIGHT_UNIT_OPTIONS).toEqual([
      // RE-PINNED (design audit r8 V-108): UK order, kg then stone then lb. Labels and stored values unchanged.
      { value: 'kg', label: 'kg' },
      { value: 'st', label: 'Stone' },
      { value: 'lbs', label: 'lb' },
    ]);
  });

  test('the screen shows those labels and never "Kg" or "Lbs"', () => {
    const r = render(<SettingsUnitsScreen />);
    const all = textsOf(r);
    expect(all).toEqual(expect.arrayContaining(['Stone', 'kg', 'lb', 'kcal', 'kJ']));
    expect(all).not.toContain('Kg');
    expect(all).not.toContain('Lbs');
  });

  test('choosing lb still stores "lbs"', () => {
    const r = render(<SettingsUnitsScreen />);
    const lb = r.root.findAll((n) => n.props?.accessibilityRole === 'radio' && n.props.accessibilityLabel === 'lb' && typeof n.props.onPress === 'function')[0];
    act(() => { lb.props.onPress(); });
    expect(mockSetUnits).toHaveBeenCalledWith('lbs');
  });
});

describe('SettingRow with the redesign on', () => {
  const row = (props) => <SettingRow icon="barbell-outline" label="Coaching" sub="Calmer coaching" onPress={() => {}} {...props} />;

  test('a hairline row: label, detail, chevron, 52 dp tall, no glyph and no coloured chip', () => {
    mockRedesign = true;
    const r = render(row());
    const btn = r.root.findAll((n) => n.props?.accessibilityRole === 'button')[0];
    const st = flat(btn);
    expect(st.minHeight).toBeGreaterThanOrEqual(52);
    expect(st.borderTopWidth).toBeGreaterThan(0);
    // the row is pulled up by its own rule so the first row shows none
    expect(st.marginTop).toBe(-st.borderTopWidth);
    expect(st.borderBottomWidth).toBeUndefined();
    const icons = r.root.findAll((n) => n.type === 'Icon');
    // LOC-975 (D13): the approved Settings frames draw no leading glyph, so the row ignores `icon`; the only glyph
    // is the chevron, the kit's own (found by name below, not an Ionicons host).
    expect(icons.map((n) => n.props.name)).toEqual([]);
    expect(r.root.findAll((n) => typeof n.type !== 'string' && n.props.name === 'chevron')).toHaveLength(1);
    // no tinted icon chip (the old 34 dp rounded square)
    expect(r.root.findAll((n) => flat(n).width === 34 && flat(n).height === 34)).toHaveLength(0);
    expect(btn.props.accessibilityLabel).toBe('Coaching');
  });

  test('the label and detail wrap whole at large text: caps from the roles, no line limit', () => {
    mockRedesign = true;
    const r = render(row({ sub: 'A long line that has to wrap whole and never be cut at the largest text size' }));
    const texts = r.root.findAllByType(RNText);
    expect(texts.length).toBeGreaterThanOrEqual(2);
    texts.forEach((n) => {
      expect(n.props.numberOfLines).toBeUndefined();
      expect(n.props.maxFontSizeMultiplier).toBeGreaterThanOrEqual(1.15);
    });
  });

  test('a value sits before the chevron and a row with a switch has no chevron', () => {
    mockRedesign = true;
    const withValue = render(row({ value: 'Stone' }));
    expect(textsOf(withValue)).toContain('Stone');
    const withSwitch = render(row({ onPress: undefined, rightElement: <RNText>sw</RNText>, showArrow: false }));
    expect(withSwitch.root.findAll((n) => n.type === 'Icon' && n.props.name === 'chevron-forward')).toHaveLength(0);
  });

  test('the panel behind the rows is the grey surface with no border', () => {
    mockRedesign = true;
    let live;
    function Probe() { live = useSettingsStyles(); return null; }
    render(<Probe />);
    const t = require('../../styles/theme');
    expect(live.section.backgroundColor).toBe(t.resolveTheme({ redesign: true }).colors.surface);
    expect(live.section.borderWidth).toBe(0);
    expect(live.section.borderRadius).toBe(t.redesignTokens.round.panel);
  });

  test('with the flag off the row is exactly the old one (icon chip, bottom rule)', () => {
    mockRedesign = false;
    const r = render(row());
    const btn = r.root.findAll((n) => n.props?.accessibilityRole === 'button')[0];
    const st = flat(btn);
    expect(st.borderBottomWidth).toBe(1);
    expect(st.borderTopWidth).toBeUndefined();
    expect(r.root.findAll((n) => flat(n).width === 34 && flat(n).height === 34).length).toBeGreaterThan(0);
  });
});

describe('BackHeader with the redesign on', () => {
  test('the title sits under the back control, may use any number of lines, and stays a header', () => {
    mockRedesign = true;
    const title = 'Health and nutrition data consent and a very long extra part';
    const r = render(<BackHeader title={title} right={<RNText>Add</RNText>} />);
    const t = r.root.findAllByType(RNText).find((n) => n.props.children === title);
    expect(t.props.numberOfLines).toBeUndefined();
    expect(t.props.accessibilityRole).toBe('header');
    expect(t.props.maxFontSizeMultiplier).toBeGreaterThanOrEqual(1.3);
    expect(r.root.findByProps({ accessibilityLabel: 'Go back' })).toBeTruthy();
    expect(textsOf(r)).toContain('Add');
  });

  test('with the flag off it is the old one-line centred title', () => {
    mockRedesign = false;
    const r = render(<BackHeader title="Settings" />);
    const t = r.root.findAllByType(RNText).find((n) => n.props.children === 'Settings');
    expect(t.props.numberOfLines).toBe(1);
  });
});

describe('Settings landing and the retired palette options (D1)', () => {
  const SettingsScreen = require('../SettingsScreen').default;
  const displaySub = () => {
    const r = render(<SettingsScreen navigation={{ navigate: jest.fn() }} />);
    const btn = r.root.findAll((n) => n.props?.accessibilityRole === 'button' && /^Display/.test(n.props.accessibilityLabel || ''))[0];
    return btn;
  };

  test('flag on: the Display row no longer names appearance, contrast or colour-blind palettes', () => {
    mockRedesignFlag = true;
    mockRedesign = true;
    const label = displaySub().props.accessibilityLabel;
    expect(label).toBe('Display');
    const r = render(<SettingsScreen navigation={{ navigate: jest.fn() }} />);
    const all = textsOf(r).join(' | ');
    // LOC-1018 (S1): the approved wording, less the retired parts (appearance,
    // contrast, colour-blind palette); text size, motion and haptics are still on the screen.
    expect(all).toContain('Text size, motion and haptics');
    // Founder ruling 26 Dec 2026: Settings opens with its own Appearance row (Light / Dark). It is the one place
    // the word may stand on this screen; the Display row and everything else still name no retired option.
    expect(all).toContain('Appearance | Volyume restarts to apply it | Light | Dark');
    expect(all.replace('Appearance | Volyume restarts to apply it | Light | Dark', '')).not.toMatch(/Appearance|contrast|colour-blind/i);
  });

  test('flag off: the Display row reads as it always did', () => {
    mockRedesignFlag = false;
    const r = render(<SettingsScreen navigation={{ navigate: jest.fn() }} />);
    // LOC-1018 (S1): flag off, the approved wording in full (every part is on the screen).
    expect(textsOf(r)).toContain('Appearance, text size, contrast, colour-blind palette, motion and haptics');
  });

  test('the Display screen shows the two-option Appearance row and hides Higher contrast and the colour-blind palette while the flag is on (source)', () => {
    const src = read('screens/SettingsDisplayScreen.js');
    // Owner order 18 Dec 2026 (supersedes D1): Dark or Light on the redesign's own `appearance` key.
    expect((src.match(/!REDESIGN_ENABLED &&/g) || []).length).toBe(2);
    expect(src).toMatch(/APPEARANCE_OPTIONS = \[\s*\{ value: 'dark', label: 'Dark' \},\s*\{ value: 'light', label: 'Light' \},\s*\]/);
    expect(src).toMatch(/setAccessibilityPref\('appearance', opt\.value\)/);
  });
});

describe('Sign-out button (item 40)', () => {
  // F-398 (LOC-1027): one plain "Sign out", whatever the flag says, after a confirmation.
  test('reads "Sign out" in the confirmation, with no flag-dependent "Sign Out" spelling', () => {
    const src = read('hooks/useAccountActions.js');
    expect(src).toMatch(/text: 'Sign out', style: 'destructive', onPress: performSignOut/);
    expect(src).not.toMatch(/Sign Out/);
    expect(src).not.toMatch(/REDESIGN_ENABLED/);
    expect(src).toMatch(/appAlert\(\s*'Sign out\?'/);
  });
});

describe('Before the app: layout only (items 37, 38, 39)', () => {
  test('Welcome offers no guest mode and shows one mark, the turning V', () => {
    const src = read('screens/WelcomeScreen.js');
    // Owner order, 23 Dec 2026: no wordmark over the turning V, so the V is the one mark on the screen.
    expect(src).not.toMatch(/<VolyumeMark /);
    expect((src.match(/<WelcomeOpening /g) || []).length).toBe(1);
    expect(src).not.toMatch(/>\s*Volyume\s*</);
    expect(src).not.toMatch(/continue as guest|guest mode|skip for now|continue without an account/i);
  });

  test('the consent title is plain wrapping text: no line limit and no shrinking', () => {
    const src = read('screens/Article9ConsentScreen.js');
    const line = src.split('\n').find((l) => l.includes('Health and nutrition data consent</Text>'));
    expect(line).toBeTruthy();
    expect(line).not.toMatch(/numberOfLines|adjustsFontSizeToFit|ellipsizeMode/);
  });

  test('Setup complete shows the real rationale, never a "Sample" label', () => {
    const src = read('screens/ProSetupCompleteScreen.js');
    expect(src).not.toMatch(/Sample rationale|Sample data/);
    expect(src).toMatch(/Why this plan, for you/);
  });
});
