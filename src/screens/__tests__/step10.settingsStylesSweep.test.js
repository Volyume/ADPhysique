/**
 * LOC-742 Step 10, review round 1 (reviewer-opus-1, item 1). With the redesign
 * on, `useSettingsStyles()` returned empty `settingRow` and `settingIcon`
 * overrides, so every caller that layers `[settingsStyles.X, live.X]` fell back
 * to the static dark-palette value captured at import: amber `primaryBg` icon
 * chips on Profile and Dietary needs, and a dark `#2E2E2C` rule under the
 * Profile picture row. Amber is a marker, never a chip fill, and the approved
 * Profile frame (`ChoiceBlock`) has a title, a muted line and the control, no
 * chip.
 *
 * This pins the class, not the instance:
 *   - a sweep: every colour-bearing key of the static `settingsStyles` that a
 *     caller layers with `live.X` has a redesign override, so no key can fall
 *     back to a dark-palette colour again;
 *   - the real SettingsProfileScreen and DietaryPreferencesEditor, rendered with
 *     the redesign on, draw no amber (`rgba(245,166,35,…)`) and no `#2E2E2C`
 *     rule, and the icon chip is not displayed.
 */
import { StyleSheet } from 'react-native';
import { create, act } from 'react-test-renderer';

jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => {
  const React = require('react');
  return (props) => React.createElement('Icon', props);
});
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ goBack: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), press: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../lib/database', () => ({
  getUserBodyProfile: jest.fn(async () => null),
  saveUserBodyProfile: jest.fn(async () => 'row-1'),
}));

const useAppStore = require('../../store/useAppStore').default;
const { settingsStyles, useSettingsStyles } = require('../../components/SettingsPrimitives');

const COLOUR_KEYS = ['backgroundColor', 'borderColor', 'borderBottomColor', 'borderTopColor', 'color'];
const AMBER = /245,\s*166,\s*35/;
const DARK_RULE = /#2E2E2C/i;

const mergeStyle = (s) => {
  if (!s) return {};
  if (Array.isArray(s)) return s.reduce((acc, x) => ({ ...acc, ...mergeStyle(x) }), {});
  const keys = Object.keys(s);
  if (keys.length && keys.every((k) => /^\d+$/.test(k))) return keys.reduce((acc, k) => ({ ...acc, ...mergeStyle(s[k]) }), {});
  return StyleSheet.flatten(s) || {};
};

function render(el) {
  let r;
  act(() => { r = create(el); });
  return r;
}
function liveStyles() {
  let live;
  function Probe() { live = useSettingsStyles(); return null; }
  render(<Probe />);
  return live;
}
// Owner order 19 Dec 2026: a chosen box (Chip) is the thin amber edge over the barest amber wash, from
// styles/selected.js. That one pair, edge AND wash together, is the sanctioned selected grammar, not a stale
// amber chip; any other amber fill, or an amber fill without the matching edge, is still flagged.
const SELECTED_BOX = require('../../styles/selected').selectedChoice(
  require('../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }), true,
).box;
const isSelectedBox = (st) => st.backgroundColor === SELECTED_BOX.backgroundColor && st.borderColor === SELECTED_BOX.borderColor;
const staleColours = (r) => {
  const bad = [];
  r.root.findAll((n) => typeof n.type === 'string').forEach((n) => {
    const st = mergeStyle(n.props.style);
    // A node that is not displayed draws nothing, whatever its static fill is.
    if (st.display === 'none') return;
    if (isSelectedBox(st)) return;
    COLOUR_KEYS.forEach((k) => {
      if (typeof st[k] === 'string' && (AMBER.test(st[k]) || DARK_RULE.test(st[k]))) bad.push(`${k}: ${st[k]}`);
    });
  });
  return bad;
};

// Static keys only SettingRow reads (it renders its own redesign branch), or that carry no colour.
const ROW_INTERNAL = new Set(['settingIconDestructive', 'settingLabelDestructive', 'settingValue', 'settingRight']);

const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../SettingsProfileScreen'));

describe('useSettingsStyles with the redesign on: no key falls back to a static dark colour', () => {
  test('every colour-bearing static key a caller layers has a redesign override', () => {
    const live = liveStyles();
    const missing = [];
    Object.entries(settingsStyles).forEach(([key, style]) => {
      if (ROW_INTERNAL.has(key)) return;
      const flat = StyleSheet.flatten(style) || {};
      const carriesColour = COLOUR_KEYS.some((k) => flat[k] !== undefined);
      // an empty override is no override: the static colour would show through
      if (carriesColour && Object.keys(live[key] || {}).length === 0) missing.push(key);
    });
    expect(missing).toEqual([]);
  });

  test('the icon chip is not displayed and the row rule is the panel hairline', () => {
    const live = liveStyles();
    expect(live.settingIcon).toEqual({ display: 'none' });
    expect(live.settingRow.borderBottomColor).toBe(require('../../styles/theme').redesignTokens.color.lineInPanel);
  });
});

describe('Profile and Dietary needs with the redesign on', () => {
  const SettingsProfileScreen = require('../SettingsProfileScreen').default;
  const DietaryPreferencesEditor = require('../../components/food/DietaryPreferencesEditor').default;

  async function mount(el) {
    useAppStore.mockImplementation((sel) => sel({
      user: { id: 'u-test' },
      userProfile: { firstName: 'Alex', sex: 'male', dietPreference: 'omnivore' },
      saveLocalProfile: jest.fn(async () => {}),
      setDietPreference: jest.fn(),
      foodPreferences: {},
      accessibility: {},
    }));
    let tree;
    await act(async () => { tree = create(el); });
    await act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
    return tree;
  }

  test('SettingsProfileScreen draws no amber chip and no dark rule', async () => {
    const r = await mount(<SettingsProfileScreen />);
    expect(staleColours(r)).toEqual([]);
    const chips = r.root.findAll((n) => typeof n.type === 'string' && mergeStyle(n.props.style).display === 'none');
    // RE-ANCHORED (LOC-870, F-046): the diet block is now a Settings row (no icon
    // chip), so the hidden tiles are the avatar-panel's three: sex, height, age.
    // RE-PINNED 19 Dec 2026 (design round 2): the avatar panel's sex, height and age blocks lost their icon tiles (an icon
    // that only decorates a heading is noise at 360 and in large text), so there is no hidden chip left to count. The
    // rule this test protects is unchanged and is the staleColours check above; here the tiles must simply stay gone.
    expect(chips.length).toBe(0);
  });

  test('DietaryPreferencesEditor draws no amber chip and no dark rule', async () => {
    const r = await mount(<DietaryPreferencesEditor />);
    expect(staleColours(r)).toEqual([]);
    // The one amber on the page is the chosen diet's box, drawn in the shared selected grammar.
    const chosen = r.root.findAll((n) => typeof n.type === 'string' && isSelectedBox(mergeStyle(n.props.style)));
    expect(chosen.length).toBeGreaterThanOrEqual(1);
  });
});
