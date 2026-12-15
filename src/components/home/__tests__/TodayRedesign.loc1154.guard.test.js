/**
 * LOC-855 rulings Q1 to Q4 (CEO, 14 Dec, document loc1116-rulings; rows R33, R156, R216, R225, R232, R287).
 * Each pin fails on b0815d414, where the coach paragraph, the inline weight box, the first-time weight sentence
 * and the two-decimal short-window rate were all still drawn.
 */
const fs = require('fs');
const path = require('path');
const React = require('react');
const { create, act } = require('react-test-renderer');

jest.mock('react-native-svg', () => {
  const R = require('react');
  const mk = (name) => (props) => R.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../../store/useAppStore', () => {
  const fn = (selector) => selector({ accessibility: { reduceMotion: true } });
  return { __esModule: true, default: fn };
});
jest.mock('../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', '..', p), 'utf8');
const text = (r) => JSON.stringify(r.toJSON());

describe('Q1: no coach paragraph on Today; the brief is read from the Coaching section (R33, R232)', () => {
  const rowIds = (r) => r.root.findAll((n) => typeof n.props.testID === 'string' && /^today-(latest-review|next-checkin|coach-note)$/.test(n.props.testID) && typeof n.props.onPress === 'function').map((n) => n.props.testID).filter((id, i, a) => a.indexOf(id) === i);
  test('Coaching draws exactly the frame\'s two rows with a brief, and the brief opens in full from "Latest review" (CEO ruling A)', () => {
    const onDismiss = jest.fn();
    const onReview = jest.fn();
    const { TodayCoaching } = require('../TodayWeek');
    let r;
    act(() => {
      r = create(React.createElement(TodayCoaching, {
        latestReview: { date: '1 Dec', onPress: onReview },
        nextCheckIn: { countdown: 'In 5 days', onPress: () => {} },
        block: { line: 'Training block on track', onPress: () => {} },
        brief: { text: 'Ready. A long coaching paragraph.', onDismiss },
      }));
    });
    expect(r.root.findAll((n) => n.props.testID === 'today-coach-brief')).toHaveLength(0);
    expect(rowIds(r)).toEqual(['today-latest-review', 'today-next-checkin']);
    expect(text(r)).not.toContain("Coach's note\"}"); // only the sheet title may carry it, and the sheet is closed
    const BottomSheet = require('../../BottomSheet').default;
    expect(r.root.findByType(BottomSheet).props.visible).toBe(false);
    const row = r.root.findAll((n) => n.props.testID === 'today-latest-review' && typeof n.props.onPress === 'function')[0];
    act(() => row.props.onPress());
    expect(onReview).not.toHaveBeenCalled();
    expect(r.root.findByType(BottomSheet).props.visible).toBe(true);
    expect(text(r)).toContain('A long coaching paragraph');
    const open = r.root.findAll((n) => n.props.accessibilityLabel === 'Open latest review' && typeof n.props.onPress === 'function')[0];
    act(() => open.props.onPress());
    expect(onReview).toHaveBeenCalledTimes(1);
  });
  test('no brief: two rows, and "Latest review" goes straight to the review', () => {
    const onReview = jest.fn();
    const { TodayCoaching } = require('../TodayWeek');
    let r;
    act(() => {
      r = create(React.createElement(TodayCoaching, { latestReview: { date: '1 Dec', onPress: onReview }, nextCheckIn: { countdown: 'In 5 days', onPress: () => {} }, brief: null }));
    });
    expect(rowIds(r)).toEqual(['today-latest-review', 'today-next-checkin']);
    act(() => r.root.findAll((n) => n.props.testID === 'today-latest-review' && typeof n.props.onPress === 'function')[0].props.onPress());
    expect(onReview).toHaveBeenCalledTimes(1);
  });
  test('the legacy hero no longer draws the paragraph either; the redesign builds it for the row only', () => {
    const home = read('screens/HomeScreen.js');
    expect(home).not.toMatch(/coachBriefLine|Dismiss coaching brief/);
    expect(read('components/home/TodayRedesign.js')).toMatch(/brief=\{activePlan \? brief : null\}/);
  });
});

describe('Q3: "+ Log weight" opens the Morning weight sheet; no inline entry box (R216, R225, R235, R287)', () => {
  const strip = read('components/TodayStrip.js');
  const redesignBranch = strip.slice(strip.indexOf('if (t.redesign) {'), strip.lastIndexOf('// The flag-off layout enters'));
  test('the redesigned strip puts the entry in a BottomSheet and not in the row', () => {
    expect(strip).toMatch(/<BottomSheet visible=\{editing\}/);
    expect(strip).toContain('Save weight');
    // The row itself (Wrap) holds only the row; the entry and its Cancel link are not drawn beside it.
    expect(redesignBranch).toMatch(/<Wrap \{\.\.\.wrapProps\}>\{row\}<\/Wrap>/);
    expect(redesignBranch).not.toContain('Cancel weigh-in');
  });
  test('the same save path: one submitWeight, one onLogWeight', () => {
    expect(strip.match(/onLogWeight\?\.\(kg\)/g)).toHaveLength(1);
    expect(strip).toMatch(/onPress=\{submitWeight\}/);
  });
  test('the flag-off layout has no inline entry box either: its entry is the same sheet (CEO ruling C)', () => {
    const legacyTail = strip.slice(strip.lastIndexOf('if (t.redesign) {'));
    const afterRedesign = legacyTail.slice(legacyTail.indexOf('\n  }\n') + 5);
    expect(afterRedesign).not.toMatch(/renderWeightInputRow\(/);
    expect(afterRedesign).not.toMatch(/if \(editing\)/);
    expect(afterRedesign).toMatch(/\{sheet\}/);
  });
});

describe('Q4: no first-time weight sentence (R232)', () => {
  test('neither the strip nor Today carries the sentence or the history that gated it', () => {
    for (const f of ['components/TodayStrip.js', 'components/home/TodayRedesign.js', 'screens/HomeScreen.js']) {
      const src = read(f);
      expect({ f, hit: /each reading is comparable|Before breakfast, after the bathroom|everLogged|HasEverLoggedWeight/.test(src) }).toEqual({ f, hit: false });
    }
  });
});
