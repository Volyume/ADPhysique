/**
 * Owner order 19 Dec 2026: a chosen box is a thin 1 px edge (amber in dark, ink in light) with the faint tint and the tick; the old 2 px edge pins are re-pointed.
 *
 * WindowChips: the ink-selected variant (D214 addendum 9, census 6.2, 6.3, H4).
 *
 * Plan 7.0 rule 3 is "amber never on a fact; one amber per screen, on the thing
 * to do". The Volume heatmap carries two window controls, the top chips that
 * change what the whole screen shows and the trend card's own chips that change
 * only the card, and both drew the Chip's own amber when selected: two ambers on
 * one screen (and three on Monday morning). The lead's ruling: a selected chip
 * is a control state, so the ONE control that changes what the screen shows
 * keeps the Chip's amber, and the card's chips take an ink-selected variant,
 * through ONE prop on WindowChips whose default leaves every other caller as it
 * was. This suite pins:
 *   - the default is unchanged: the selected chip is the Chip's amber (the
 *     `primary` label, the `primaryBg` fill and `primary` border), which is what
 *     the screen's top control and the exercise lift chart still draw;
 *   - `inkSelected`: the selected chip's label is `textPrimary`, its fill
 *     `surface3` and its border `textPrimary`, and no chip of the row carries an
 *     amber token;
 *   - only the SELECTED chip changes: the unselected chips are the same either way;
 *   - the prop is the only difference: keys, labels, spoken labels and the
 *     handler are the same, so the persisted window key is untouched;
 *   - the Volume heatmap passes it to the trend card's chips and not to the top
 *     control (source guard), and the trend chips read in words.
 */
import '../../__tests__/helpers/lightAppearance';
import fs from 'fs';
const { exerciseDetailSource } = require('../../__tests__/helpers/exerciseDetailSource');
import path from 'path';
import { create, act } from 'react-test-renderer';
import WindowChips from '../WindowChips';
import { VOLUME_WINDOWS } from '../../lib/chartWindows';
import { resolveTheme } from '../../styles/theme';

jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
// PressableCard animates on the UI thread (Reanimated); here it is a host node so
// the style the Chip hands it can be read.
jest.mock('../PressableCard', () => ({ __esModule: true, default: 'PressableCard' }));

const WINDOWS = [{ key: 'a', label: 'One' }, { key: 'b', label: 'Two' }, { key: 'c', label: 'Three' }];

function render(props) {
  let tree;
  act(() => { tree = create(<WindowChips windows={WINDOWS} selectedKey="b" onSelect={() => {}} {...props} />); });
  return tree;
}
const chips = (tree) => tree.root.findAllByType('PressableCard');
// A style prop here is a nest of arrays (the Chip's own entries, then the caller's), later entries
// winning, exactly as React Native resolves it; this jest environment's StyleSheet.flatten does not
// recurse into a nested array, so the nest is merged here.
const merge = (style) => (Array.isArray(style)
  ? style.reduce((acc, entry) => ({ ...acc, ...merge(entry) }), {})
  : (style && typeof style === 'object' ? style : {}));
const chipStyle = (chip) => merge(chip.props.style);
const labelStyle = (chip) => merge(chip.findAllByType('Text')[0].props.style);
// Flag on (4.0.0): the live theme is the one light palette and its `primary` is
// ink (#191B1E), so the Chip's own selected look reads ink too. The static
// `colors` import is the retired dark palette: its amber is what must never
// appear on a chip now.
const live = resolveTheme({ appearance: 'light' }).colors;
// The retired amber chip tokens, written out (the static `colors` now follows the active palette).
const RETIRED = { primary: '#F5A623', primaryBg: 'rgba(245, 166, 35, 0.12)' };
const AMBER = [RETIRED.primary, RETIRED.primaryBg];

describe('the default is unchanged: the selected chip is the Chip\'s own primary look', () => {
  // LOC-861 (F-322): with the redesign on the Chip's selected look is the ONE shared grammar
  // (styles/selected.js): ink label in SemiBold, a tick, a 2 px ink edge on the panel fill. The
  // old tint-plus-primary-border pin is replaced; "never amber" below is unchanged.
  test('selected: ink label, panel fill, 2 px ink edge (live theme)', () => {
    const selected = chips(render({}))[1];
    expect(labelStyle(selected).color).toBe(live.primary);
    expect(chipStyle(selected).backgroundColor).toBe(live.markerTint);
    expect(chipStyle(selected).borderColor).toBe(live.primary);
    // Light chosen edge is 2 px (lead ruling, light audit T-002); the suite runs the light palette.
    expect(chipStyle(selected).borderWidth).toBe(2);
    // Flag on: that primary is ink, and the retired amber is nowhere on the chip.
    expect(live.primary).toBe(live.textPrimary);
    expect(labelStyle(selected).color).not.toBe(RETIRED.primary);
    expect(chipStyle(selected).borderColor).not.toBe(RETIRED.primary);
  });
});

describe('inkSelected: the selected chip is ink, never amber', () => {
  test('label textPrimary, fill surface3, border textPrimary', () => {
    const selected = chips(render({ inkSelected: true }))[1];
    expect(labelStyle(selected).color).toBe(live.textPrimary);
    expect(chipStyle(selected).backgroundColor).toBe(live.surface3);
    expect(chipStyle(selected).borderColor).toBe(live.textPrimary);
    // The variant still differs from the default: a solid surface3 fill, not the primaryBg tint.
    expect(chipStyle(selected).backgroundColor).not.toBe(chipStyle(chips(render({}))[1]).backgroundColor);
  });

  test('no chip of the row carries an amber token', () => {
    for (const chip of chips(render({ inkSelected: true }))) {
      expect(AMBER).not.toContain(labelStyle(chip).color);
      expect(AMBER).not.toContain(chipStyle(chip).backgroundColor);
      expect(AMBER).not.toContain(chipStyle(chip).borderColor);
    }
  });

  test('only the selected chip changes: the others read the same with or without it', () => {
    const plain = chips(render({}));
    const ink = chips(render({ inkSelected: true }));
    for (const i of [0, 2]) {
      expect(chipStyle(ink[i])).toEqual(chipStyle(plain[i]));
      expect(labelStyle(ink[i])).toEqual(labelStyle(plain[i]));
    }
  });

  test('the prop is the only difference: the keys, the spoken labels and the handler are the same', () => {
    const onSelect = jest.fn();
    const ink = render({ inkSelected: true, onSelect, accessibilityPrefix: 'volume trend window' });
    const labels = chips(ink).map((c) => c.props.accessibilityLabel);
    expect(labels).toEqual(['volume trend window: One', 'volume trend window: Two', 'volume trend window: Three']);
    act(() => { chips(ink)[2].props.onPress(); });
    expect(onSelect).toHaveBeenCalledWith('c');
    expect(chips(ink)[1].props.accessibilityState).toMatchObject({ selected: true });
  });
});

describe('the Volume heatmap\'s two controls', () => {
  const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', '..', rel), 'utf8');
  const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

  // RE-PINNED (LOC-866, F-431): the Volume heatmap no longer uses WindowChips. Both of its window controls
  // are ScalePicker, which wraps its options (a chip never splits "4 weeks" over two lines) and draws the
  // chosen option in the one shared selected grammar (ink, a tick), so there is no amber chip to keep and no
  // ink variant to hand the second one. WindowChips and its inkSelected variant stay for the other charts.
  test('the heatmap\'s two window controls are ScalePicker, each keeping its spoken prefix', () => {
    const src = code(read('screens/VolumeHeatmapScreen.js'));
    expect(src).not.toContain('<WindowChips');
    expect(src).toContain('accessibilityLabel: `volume window: ${w.label}`');
    expect(src).toContain('accessibilityLabel: `volume trend window: ${w.label}`');
  });

  test('the trend chips read in words, and the persisted keys are the old ones (a chosen window survives)', () => {
    expect(VOLUME_WINDOWS.map((w) => w.label)).toEqual(['4 weeks', '8 weeks', '3 months', '6 months']);
    expect(VOLUME_WINDOWS.map((w) => w.key)).toEqual(['4W', '8W', '3M', '6M']);
    expect(VOLUME_WINDOWS.map((w) => w.weeks)).toEqual([4, 8, 13, 26]);
  });

  test('no other caller passes the prop, so the exercise lift chart is unchanged', () => {
    expect(code(exerciseDetailSource())).not.toContain('inkSelected');
  });
});
