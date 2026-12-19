import { create, act } from 'react-test-renderer';
// D104-1 phase 2b (2026-10-09): Text/TextInput are the house primitives
import Text from '../Text';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn() }),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

import BackHeader from '../BackHeader';
import ModalHeader from '../ModalHeader';
import EmptyState from '../EmptyState';
import { resolveTheme } from '../../styles/theme';
import { touchTarget } from '../../styles/layout';

// Flag on: these components read the LIVE light palette, so the expected colours come
// from the same live resolver rather than the static dark export.
const { colors } = resolveTheme({});

const BUTTON = require('fs').readFileSync(
  require('path').resolve(__dirname, '../Button.js'),
  'utf8',
);
const CHIP = require('fs').readFileSync(
  require('path').resolve(__dirname, '../Chip.js'),
  'utf8',
);
const SCREEN_HEADER = require('fs').readFileSync(
  require('path').resolve(__dirname, '../ScreenHeader.js'),
  'utf8',
);
const BRAND_MARK = require('fs').readFileSync(
  require('path').resolve(__dirname, '../BrandMark.js'),
  'utf8',
);
const TAB_BAR = require('fs').readFileSync(
  require('path').resolve(__dirname, '../VolyumeTabBar.js'),
  'utf8',
);

function flatten(style) {
  if (Array.isArray(style)) return Object.assign({}, ...style.filter(Boolean).map(flatten));
  return style || {};
}

describe('shared chrome polish', () => {
  test('BackHeader (flag on) has no divider under it and keeps balanced side targets', () => {
    let tree;
    act(() => { tree = create(<BackHeader title="Details" />); });
    const title = tree.root.findAllByType(Text).find((node) => node.props.children === 'Details');
    const header = title.parent;
    // Redesign: the header is quiet by having no bottom border at all.
    expect(flatten(header.props.style).borderBottomColor).toBeUndefined();
    expect(flatten(header.props.style).borderBottomWidth).toBeUndefined();
    expect(flatten(tree.root.findByProps({ accessibilityLabel: 'Go back' }).props.style).minWidth).toBe(touchTarget.minimum);
  });

  // Design audit 2026-12-19 (#43): one modal header, the left title and the cross with no rule under it, the same
  // quiet language as BackHeader above.
  test('ModalHeader uses the same quiet divider language', () => {
    let tree;
    act(() => { tree = create(<ModalHeader title="Choose date" onClose={() => {}} />); });
    const title = tree.root.findAllByType(Text).find((node) => node.props.children === 'Choose date');
    const header = title.parent;
    expect(flatten(header.props.style).borderBottomWidth).toBeUndefined();
    expect(flatten(header.props.style).justifyContent).toBe('space-between');
    expect(flatten(tree.root.findByProps({ accessibilityLabel: 'Close' }).props.style).width).toBe(touchTarget.minimum);
  });

  test('EmptyState headline is primary, not muted placeholder text', () => {
    let tree;
    act(() => {
      tree = create(<EmptyState icon="barbell-outline" title="No data yet" text="Log one session to start." />);
    });
    const title = tree.root.findAllByType(Text).find((node) => node.props.children === 'No data yet');
    expect(flatten(title.props.style).color).toBe(colors.textPrimary);
  });

  // 'Cardio history is a contained neutral header action' removed
  // 2026-08-06: CardioPlanCard was deleted with the founder's ruling that
  // cardio logging is not a Progress surface. Cardio logging itself was
  // later retired outright (D95, Campaign 4) — LogCardioScreen and its
  // ModalHeader are gone; the boundary is pinned by
  // campaign4.boundaries.test.js and
  // progressAndBrief.founderRulings.guard.test.js.

  test('core chrome uses bundled type roles instead of synthetic Android weights', () => {
    expect(BUTTON).toContain('fontFamily: fontFamily.semibold');
    expect(BUTTON).not.toContain('fontWeight: fontWeight.bold');
    // CP-10 stage 1: Chip/ScreenHeader were migrated from the static
    // `type`/`colors` singletons to the live useTheme() hook (t.type/
    // t.colors), so the type-role usage now reads `t.type.label`/
    // `t.type.h3` instead of the bare `type.label`/`type.h3` — the RULE
    // this test pins (bundled type roles, not a hand-rolled fontWeight) is
    // unchanged, only the source shape moved.
    expect(CHIP).toContain('{ ...t.type.label, color: t.colors.textSecondary }');
    expect(CHIP).not.toContain('fontWeight: fontWeight.semibold');
    // Premium UI pass: the tab-screen title moved h3 -> h1. The rule this
    // line pins is "a bundled type role, not a hand-rolled fontWeight", not
    // which role; h3 had left the five tab roots with no typographic anchor
    // (the page title rendered smaller than the card titles under it).
    expect(SCREEN_HEADER).toContain('...t.type.h1');
    // LOC-861: the deprecated `type.caption` role is no longer used; the label is a bundled body role.
    expect(TAB_BAR).toContain('label: { ...type.bodySm, fontFamily: type.label.fontFamily }');
  });

  test('tab-screen chrome uses the clean compact V, not the splash flare asset', () => {
    const compactIconRequire = [
      'const V_ICON_COMPACT = require',
      "('../../assets/volyume-v-compact.png');",
    ].join('');
    expect(BRAND_MARK).toContain(compactIconRequire);
    expect(BRAND_MARK).toContain('source={V_ICON_COMPACT}');
    // CP-10 stage 1: the V's backing colour is now passed as a prop
    // (`backgroundColor={t.colors.chipInk}`) from ScreenHeader's live theme
    // read, rather than baked inline in a module-scope StyleSheet.create —
    // still the chipInk token, never a raw hex.
    expect(SCREEN_HEADER).toContain('backgroundColor={t.colors.chipInk}');
  });
});
