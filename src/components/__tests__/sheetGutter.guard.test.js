/**
 * sheetGutter.guard.test.js: a header and the body under it share one edge (LOC-975, D12, review round 2).
 *
 * Round 1 gave a bare stack or sheet header the page token (24) but left the body under it on a fixed 16:
 * every Community bottom sheet bleeds its `ModalHeader` by the sheet's gutter, and `BottomSheet`'s gutter was
 * `spacing.lg`, so the header sat 8 px right of the rows. The approved sheet pads 24. Now `BottomSheet`'s body and
 * scroll gutters come from `useBodySide()` (the page token with the redesign on, 16 with it off), and each sheet
 * bleeds its header by that same number, read from the same hook.
 *
 * Fails before the fix: the mount asserts the header's content edge equals the body's at 412 and 360, and the
 * source guards fail on a typed `-spacing.lg` bleed or a fixed 16 page padding in the listed files.
 */
import fs from 'fs';
import path from 'path';
import { Text, Dimensions, StyleSheet } from 'react-native';
import { create, act } from 'react-test-renderer';
import { BottomSheetView } from '@gorhom/bottom-sheet';

jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ goBack: jest.fn() }) }));
const mockStore = { accessibility: { reduceMotion: true } };
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: (selector) => selector(mockStore) }));
let mockWidth = 412;
let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => {
  const actual = jest.requireActual('../../hooks/useTheme');
  const { resolveTheme } = jest.requireActual('../../styles/theme');
  return { __esModule: true, ...actual, default: () => resolveTheme({ theme: 'light', redesign: mockRedesign, width: mockWidth }) };
});

import MenuSheet from '../community/MenuSheet';
import { redesignTokens, spacing } from '../../styles/theme';

require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

beforeEach(() => {
  const real = Dimensions.get.bind(Dimensions);
  jest.spyOn(Dimensions, 'get').mockImplementation((k) => (k === 'window' ? { width: mockWidth, height: 800, fontScale: 1, scale: 2 } : real(k)));
});
afterEach(() => { jest.restoreAllMocks(); });

const flat = (n) => StyleSheet.flatten(n.props.style) || {};
/** The side from the sheet edge to the header's content, and to the body's content, in one mount. */
function edges() {
  let tree;
  act(() => {
    tree = create(<MenuSheet visible onClose={() => {}} title="Options" rows={[{ icon: 'flag-outline', label: 'Report', onPress: () => {} }]} />);
  });
  const body = tree.root.findByType(BottomSheetView);
  const bodySide = flat(body).paddingHorizontal;
  const title = tree.root.findAll((n) => n.type === Text && n.props.children === 'Options')[0];
  // Walk up from the title: every ancestor's horizontal padding and margin adds to the header's edge.
  let headerEdge = 0;
  for (let n = title.parent; n; n = n.parent) {
    if (n === body || n.type === 'BottomSheetView') break;
    // Host nodes only: a composite carrying the same style prop would count it twice.
    const s = typeof n.type === 'string' ? flat(n) : {};
    headerEdge += (s.paddingHorizontal || 0) + (s.marginHorizontal || 0);
  }
  return { bodySide, headerEdge: bodySide + headerEdge };
}

describe('a sheet header and the rows under it share one edge (redesign on)', () => {
  beforeEach(() => { mockRedesign = true; });
  test.each([[412, 24], [360, 16]])('at %i wide the body pads %i and the header content starts at the same edge', (width, side) => {
    mockWidth = width;
    const { bodySide, headerEdge } = edges();
    expect(bodySide).toBe(side);
    expect(bodySide).toBe(redesignTokens.space.pageSide(width));
    expect(headerEdge).toBe(bodySide);
  });
});

describe('with the redesign off the old sheet keeps its 16 and the header still lines up', () => {
  test('body 16, header content at 16', () => {
    mockRedesign = false;
    mockWidth = 412;
    const { bodySide, headerEdge } = edges();
    expect(bodySide).toBe(spacing.lg);
    expect(headerEdge).toBe(bodySide);
  });
});

const SRC = path.resolve(__dirname, '../..');
const code = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

describe('the eight Community sheets bleed their header by the sheet gutter, read from the producer', () => {
  const SHEETS = ['ConnectSheet', 'ChallengeSheet', 'GroupInviteSheet', 'PeopleFiltersSheet', 'MenuSheet', 'ReportSheet', 'GymDetailSheet', 'SessionSheet'];
  test.each(SHEETS)('%s reads useBodySide and types no -spacing.lg bleed', (name) => {
    const src = code(`components/community/${name}.js`);
    expect(src).toMatch(/useBodySide\(\)/);
    expect(src).toMatch(/marginHorizontal: -side/);
    expect(src).not.toMatch(/marginHorizontal:\s*-spacing\./);
  });
  test('BottomSheet pads its body and scroll content from useBodySide, not a typed number', () => {
    const src = code('components/BottomSheet.js');
    expect(src).toMatch(/useBodySide\(\)/);
    expect((src.match(/paddingHorizontal: gutter/g) || []).length).toBe(2);
    expect(src).not.toMatch(/(?:body|scrollContent): \{[^}]*paddingHorizontal/);
  });
});

describe('no fixed 16 page padding is left in the screens and sheets that sit under a page-token header', () => {
  // Page-level containers only: the styles the review named. A fixed `paddingHorizontal: spacing.lg` in one of
  // them is a second producer of the page side.
  const CASES = [
    ['screens/CommunitySearchScreen.js', ['controls', 'skeleton', 'recentRow']],
    ['screens/CommunityGroupScreen.js', ['skeletonScreen', 'summary', 'bandPad', 'chatLine']],
    ['screens/CommunityProfileScreen.js', ['hero', 'skeletonHero']],
    ['components/ProgressScanTrend.js', ['subheaderRow', 'ladderRow', 'content']],
    ['components/ExerciseConflictSheet.js', ['intro', 'list', 'footnote']],
    ['components/BeforeAfterShareSheet.js', ['content']],
  ];
  test.each(CASES)('%s: %j do not pad by spacing.lg', (rel, keys) => {
    const src = code(rel);
    for (const k of keys) {
      const m = new RegExp(`\\n\\s*${k}: \\{([^}]*)\\}`).exec(src.slice(src.indexOf('StyleSheet.create')));
      if (!m) continue; // the style was removed: the container no longer pads itself
      expect({ rel, k, fixed: /padding(Horizontal)?:\s*spacing\.lg/.test(m[1]) }).toEqual({ rel, k, fixed: false });
    }
  });
  test('the three components read the page token for what they draw', () => {
    for (const rel of ['components/ProgressScanTrend.js', 'components/ExerciseConflictSheet.js', 'components/BeforeAfterShareSheet.js']) {
      expect(code(rel)).toMatch(/useBodySide\(\)/);
    }
  });
});

// D255 lane A: the conflict sheet does not slide when reduce motion is on.
test('ExerciseConflictSheet honours reduce motion', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'ExerciseConflictSheet.js'), 'utf8');
  expect(src).toContain("animationType={reduceMotion ? 'none' : 'slide'}");
});
