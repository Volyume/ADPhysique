/**
 * ExerciseDetailScreen time-range selector (LOC-742 plan section 3, Step 6;
 * spec docs/design/loc742-step6-progress-spec.md; review item 49).
 *
 * The strength-trend ranges ("1M, 3M, 6M, Y" in the live screen) read as block
 * progress in the samples: the selected range was not identifiable. With the
 * redesign on the screen draws them with the Step 2 SegmentedControl, whose
 * selected segment is ink at weight 600 with an amber underline (pinned for the
 * control itself in components/__tests__/redesignComponents.test.js). This
 * guard pins that the screen uses it, with the same windows and the same
 * handler, and that the old chip row is still what draws with the redesign off.
 * Source-level on purpose: the screen's 1,800 lines cannot be mounted cheaply,
 * and the existing ExerciseDetailScreen suites stay green unedited.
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

describe('Exercise progress time range (review item 49)', () => {
  test('the redesign path draws the range as the Step 2 SegmentedControl over the same windows and handler', () => {
    expect(SRC).toContain("import SegmentedControl from '../components/SegmentedControl';");
    expect(SRC).toMatch(/t\.redesign \? \(\s*\/\/[\s\S]*?<SegmentedControl\s+options=\{TREND_WINDOWS\.map\(w => \(\{ label: WEIGHT_WINDOWS\.find\(x => x\.key === w\.key\)\?\.label \?\? w\.label, value: w\.key \}\)\)\}\s+value=\{chartWindowKey\}\s+onChange=\{selectChartWindow\}/);
  });

  test('with the redesign off the old chip row still draws', () => {
    expect(SRC).toMatch(/\) : \(\s*<WindowChips windows=\{TREND_WINDOWS\} selectedKey=\{chartWindowKey\} onSelect=\{selectChartWindow\}/);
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
    expect(r.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'segment-underline')).toHaveLength(1);
    act(() => { radios[3].props.onPress(); });
    expect(onChange).toHaveBeenCalledWith(TREND_WINDOWS[3].key);
  });

  test('2.0x layout: the hero record is a DisplayFigure (never shrunk to fit) and a record row lets its date drop under it', () => {
    expect(SRC).toContain("import DisplayFigure from '../components/DisplayFigure';");
    expect(SRC).toMatch(/t\.redesign \? \(\s*\/\/[\s\S]*?<DisplayFigure role="big" testID="pr-hero-figure">/);
    // the old shrink-to-fit Text is still what draws with the redesign off
    expect(SRC).toMatch(/\) : \(\s*<Text style=\{\[styles\.prHeroValue, live\.prHeroValue\]\} numberOfLines=\{1\} adjustsFontSizeToFit/);
    // F-250/F-207 port: the redesign path keeps prRowWrap as it was; the old look alone
    // stacks the weight over the reps at 1.3x text and above (prRowStacked).
    expect(SRC).toContain('style={[styles.prRow, t.redesign && styles.prRowWrap, !t.redesign && prRowStacked && styles.prRowStacked]}');
    expect(SRC).toMatch(/prRowWrap: \{ flexWrap: 'wrap' \}/);
  });
});
