/**
 * ExerciseDetailScreen time-range selector (LOC-742 plan section 3, Step 6;
 * spec docs/design/loc742-step6-progress-spec.md; review item 49).
 *
 * The strength-trend ranges ("1M, 3M, 6M, Y" in the old look) read as block
 * progress in the samples: the selected range was not identifiable. The screen
 * draws them with the Step 2 SegmentedControl, whose selected segment is ink at
 * weight 600 with an amber underline (pinned for the control itself in
 * components/__tests__/redesignComponents.test.js). This guard pins that the
 * screen uses it, with the same windows and the same handler, in words.
 * LOC-868 (F-242): the old chip-row path is gone with the redesign flag's
 * off branch; the words (WEIGHT_WINDOWS) are the one path, over the same stored
 * keys. Source-level on purpose: the mounted behaviour is in
 * ExerciseDetailScreen.loc868.test.js.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
let mockRedesign = true;
const mockThemes = {};
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  // Built once per flag value, as the real hook memoises it: a fresh palette on every call made each
  // render of a screen that calls useTheme in many components slow enough to time out under load.
  default: () => { const k = String(mockRedesign); return (mockThemes[k] = mockThemes[k] || require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' })); },
}));

const SRC = fs.readFileSync(path.join(__dirname, '..', 'ExerciseDetailScreen.js'), 'utf8');
const SegmentedControl = require('../../components/SegmentedControl').default;
const { TREND_WINDOWS, WEIGHT_WINDOWS } = require('../../lib/chartWindows');
const WORDS = TREND_WINDOWS.map((w) => ({ label: WEIGHT_WINDOWS.find((x) => x.key === w.key).label, value: w.key }));

require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('Exercise progress time range (review item 49)', () => {
  test('the range is the Step 2 SegmentedControl over the same windows and handler, and it is the only path', () => {
    expect(SRC).toContain("import SegmentedControl from '../components/SegmentedControl';");
    expect(SRC).toMatch(/<SegmentedControl\s+options=\{TREND_WINDOWS\.map\(w => \(\{ label: WEIGHT_WINDOWS\.find\(x => x\.key === w\.key\)\?\.label \?\? w\.label, value: w\.key \}\)\)\}\s+value=\{chartWindowKey\}\s+onChange=\{selectChartWindow\}/);
    // LOC-868 (F-242): the old "1M 3M 6M Y" chip row is gone with the old look; the words are the one path.
    expect(SRC).not.toContain('WindowChips');
    expect(SRC).not.toMatch(/t\.redesign/);
    // The choice is still stored under the same key, so a saved window still applies.
    expect(SRC).toContain("'@volyume_chart_window_e1rm'");
  });

  test('the four windows are selectable, in words, each with a visible selected state', () => {
    expect(WORDS.map((w) => w.label)).toEqual(['1 month', '3 months', '6 months', '1 year']);
    // Same keys and day counts as the data windows: only the labels are words.
    expect(WEIGHT_WINDOWS.map((w) => [w.key, w.days])).toEqual(TREND_WINDOWS.map((w) => [w.key, w.days]));
    const onChange = jest.fn();
    let r;
    act(() => {
      r = create(<SegmentedControl options={WORDS} value={TREND_WINDOWS[1].key} onChange={onChange} accessibilityLabel="Strength trend window" />);
    });
    const radios = r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'radio');
    expect(radios).toHaveLength(4);
    expect(radios.filter((n) => n.props.accessibilityState?.checked)).toHaveLength(1);
    // RE-PINNED (design pass round 3, 2026-12-19): a time range is the kit chip row (the chosen chip ticked), not the
    // underline, which is kept for a screen's top-level views only.
    expect(r.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'segment-underline')).toHaveLength(0);
    expect(SRC).not.toMatch(/accessibilityLabel="Strength trend window"\s+variant="tabs"/);
    act(() => { radios[3].props.onPress(); });
    expect(onChange).toHaveBeenCalledWith(TREND_WINDOWS[3].key);
  });

  test('2.0x layout: the lead record is a DisplayFigure (never shrunk to fit) and the stats and record rows restack', () => {
    expect(SRC).toContain("import DisplayFigure from '../components/DisplayFigure';");
    expect(SRC).toMatch(/<DisplayFigure role="big" testID="pr-hero-figure"/);
    // no shrink-to-fit text anywhere on the screen
    expect(SRC).not.toMatch(/adjustsFontSizeToFit/);
    // the stat pair and a record row restack from 1.3x text (DetailParts)
    const parts = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'exercise', 'DetailParts.js'), 'utf8');
    expect(parts).toMatch(/statsStacked: \{ flexDirection: 'column' \}/);
    expect(parts).toMatch(/factStacked: \{ flexDirection: 'column'/);
  });
});
