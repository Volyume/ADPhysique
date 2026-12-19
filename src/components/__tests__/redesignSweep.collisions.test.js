/**
 * LOC-742 Step 11 (S2): the three collisions the whole-app sweep found at 360
 * wide with 2.0x text, fixed at their source part, each flag on only.
 *
 * With the redesign on a button label is never shrunk or cut (review items 61
 * and 62) and a figure is joined to its unit by a no-break space (item 60), so
 * three places that used to give way by shrinking now needed room:
 *   - ModalHeader's right slot was a fixed 48 dp wide, so a text action such as
 *     "Save" ran past the page edge (Recipe builder, 14 px);
 *   - Recipe builder's "Ingredients" row put a label and "Add ingredient" side
 *     by side with no way to wrap (7 px past);
 *   - the Workout summary's three stat tiles each took a third of the width, so
 *     "58 min" could not wrap in its tile (3 px past); a status badge could
 *     not shrink, so "Holds your size" ran 34 px past.
 *
 * The ModalHeader case renders the real component; the screens are pinned at
 * source (as this repo does for layout rules) because mounting them needs the
 * whole data layer. The picture check (scripts/paper-render/clipCheck.js, 360
 * wide, 2.0x) is the end-to-end proof and is run at Step 11.
 */
import fs from 'fs';
import path from 'path';
import { create } from 'react-test-renderer';
import { StyleSheet, Text as RNText } from 'react-native';

let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' }),
}));

jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');

const ModalHeader = require('../ModalHeader').default;

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

// The header is the one View whose style carries a bottom border; its last
// child is the right slot.
function rightSlot(tree) {
  const header = tree.root.findAll((n) => n.type === 'View' && StyleSheet.flatten(n.props.style)?.borderBottomWidth !== undefined)[0];
  const kids = header.children.filter((c) => typeof c !== 'string');
  return StyleSheet.flatten(kids[kids.length - 1].props.style);
}

describe('ModalHeader right slot', () => {
  const accessory = <RNText>Save</RNText>;

  // Design audit 2026-12-19 (#43, #44): the redesigned sheet header is the one left-title row (no rule under it);
  // the header action is the slot just before the cross.
  test('grows to its content with the flag on, 44 dp at the least', () => {
    mockRedesign = true;
    const tree = create(<ModalHeader title="New recipe" closePosition="left" onClose={() => {}} rightAccessory={accessory} />);
    const save = tree.root.findAll((n) => n.type === RNText && n.props.children === 'Save')[0];
    const slot = StyleSheet.flatten(save.parent.props.style);
    expect(slot.width).toBeUndefined();
    expect(slot.minWidth).toBeGreaterThanOrEqual(44);
  });

  test('keeps the fixed slot with the flag off', () => {
    mockRedesign = false;
    const tree = create(<ModalHeader title="New recipe" closePosition="left" onClose={() => {}} rightAccessory={accessory} />);
    const slot = rightSlot(tree);
    expect(slot.width).toBeGreaterThanOrEqual(44);
  });
});

describe('Recipe builder and Workout summary collision fixes (source)', () => {
  // RE-POINTED (LOC-865 piece 8): the redesign is the only look now, so the row wraps on every path; the rule
  // (at the largest text the action drops under "Ingredients" instead of leaving the page) is unchanged.
  test('the Ingredients row wraps', () => {
    const src = read('screens/RecipeBuilderScreen.js');
    expect(src).toMatch(/ingHeader: \{\s*flexDirection: 'row', flexWrap: 'wrap'/);
  });

  test('the summary stacks its stat tiles from 1.5x text, flag on only', () => {
    const src = read('screens/WorkoutSummaryScreen.js');
    // RE-POINTED (LOC-868): four stats now (Total weight lifted, Time, Sets, Exercises), as cells.
    expect(src).toMatch(/const stackStats = !!t\.redesign && fontScale >= 1\.5;/);
    expect(src).toMatch(/statCellStacked: \{ flex: 0, alignSelf: 'stretch' \}/);
    expect(src.match(/stacked=\{stackStats\}/g)).toHaveLength(4);
  });

  // RE-POINTED (LOC-868, F-212): the pill badge is gone; a muscle's status word sits beside its name
  // and may shrink and wrap (at most half the row) instead of running past the page at 2.0x text.
  test('the summary status word may shrink and wrap, never run off the row', () => {
    const src = read('screens/WorkoutSummaryScreen.js');
    expect(src).toMatch(/statusWrap: \{[^}]*flexShrink: 1, maxWidth: '50%'/);
    expect(src).toMatch(/statusText: \{ flexShrink: 1 \}/);
  });
});
