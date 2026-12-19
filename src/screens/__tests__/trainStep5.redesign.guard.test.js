/**
 * LOC-742 Step 5 (Train, workout logger, summary and share): what the approved
 * design asks of these screens that the live code already does, pinned so a
 * restyle cannot lose it, and what the redesigned branch of each changed screen
 * must read. Source-level guards (fs.readFileSync + regex) like the other
 * founder-rule guards, plus one render of the Volume range control.
 *
 * Pinned here:
 *  - the rest strip is docked OUTSIDE the scrolling sets, so starting a rest
 *    moves no row or tick (review item 14);
 *  - the programme name is one string on every screen that shows it: Train,
 *    Plan detail, the training-blocks screen and the plan library all read it
 *    through planHeadingName, and the redesigned heading of the first three is
 *    the same clamped name (items 11, 43, 47);
 *  - Done is the one primary on the summary and Share is never the filled
 *    primary (item 17);
 *  - each Volume row's spoken label names its band and the range bar is hidden
 *    from screen readers (items 52 and 54: production keeps them as they are);
 *  - the Volume time-range control is a chip row with a selected state, not the
 *    block-progress bar (item 49).
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { planHeadingName } from '../../lib/planDisplay';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

const SRC = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('the rest strip does not move the sets (item 14)', () => {
  const src = read('screens/ActiveWorkoutScreen.js');
  test('RestTimer is rendered after the sets\' ScrollView has closed, never inside it', () => {
    // Anchored to the sets' own ScrollView (the one the session sheet scrolls in, ref={scrollRef}),
    // so a ScrollView added above it cannot make this pass by accident.
    const scrollOpen = src.indexOf('ref={scrollRef}');
    const scrollClose = src.indexOf('</ScrollView>', scrollOpen);
    // RE-PINNED (owner review on the phone, 19 Dec 2026): the element now opens on its own line (it carries a footer).
    const timer = src.search(/<RestTimer\b/);
    expect(scrollOpen).toBeGreaterThan(0);
    expect(scrollClose).toBeGreaterThan(scrollOpen);
    expect(timer).toBeGreaterThan(scrollClose);
    expect(src.match(/<RestTimer\b/g)).toHaveLength(1);
  });

  test('the strip draws nothing while idle, so it is a footer that appears under the list, not a block above it', () => {
    // RE-PINNED (owner review on the phone, 19 Dec 2026): idle with NO footer still draws nothing. Idle WITH a footer (the
    // "Up next" row) draws only that footer in the panel: no clock, no readout, no drain line, no controls.
    const rest = read('components/RestTimer.js');
    const idle = rest.slice(rest.indexOf('if (!restTimerActive && restTimerRemaining === 0 && !showDone) {'));
    const idleBranch = idle.slice(0, idle.indexOf('\n  }\n') + 4);
    // RE-PINNED again (owner review on the phone, 19 Dec 2026, "Why have we got rest under more"): idle, the panel's
    // only addition is the exercise's rest length row (rest's one home). Still no clock readout, drain line or controls.
    expect(idleBranch).toMatch(/if \(!footer && !lengthRow\) return null;/);
    expect(idleBranch).toMatch(/\{footer \? <View style=\{lengthRow \? styles\.footer : styles\.footerAlone\}>\{footer\}<\/View> : null\}/);
    expect(idleBranch).toMatch(/testID="volyume-rest-length"/);
    expect(idleBranch).not.toMatch(/drainTrack|volyume-rest-readout|Adjust|Skip/);
  });
});

describe('one programme name on every screen (items 11, 43, 47)', () => {
  test('a stored name with a frequency and a date suffix is one heading string', () => {
    expect(planHeadingName("Men's Physique Off Season 4×/week, 9 Jul")).toBe("Men's Physique Off Season");
    expect(planHeadingName("Men's Physique Off Season 4x/Week")).toBe("Men's Physique Off Season");
    expect(planHeadingName("Men's Physique Off Season")).toBe("Men's Physique Off Season");
  });

  // LOC-864 (piece 7): Train draws the open programme overview with the clamped name unconditionally (the flag is on
  // for 4.0.0 and the old heading went with the old card), so it has no `t.redesign ?` branch to pin.
  test('Train draws the programme name as a ClampedName of the shared heading string', () => {
    const src = read('screens/PlansScreen.js');
    expect(src).toMatch(/import ClampedName from '\.\.\/components\/ClampedName';/);
    expect(src).toMatch(/name=\{planHeadingName\(activePlan\.name\)\}/);
    expect(src).not.toMatch(/styles\.activePlanName/);
  });

  test.each([
    ['screens/PlanDetailScreen.js', /name=\{planHeadingName\(plan\.name\)\}/],
  ])('%s draws the redesigned heading as a ClampedName of the shared heading string', (file, re) => {
    const src = read(file);
    expect(src).toMatch(/import ClampedName from '\.\.\/components\/ClampedName';/);
    expect(src).toMatch(re);
    expect(src).toMatch(/t\.redesign \? \(/);
  });

  // LOC-1117: Training blocks and the active Plan draw the open approved header unconditionally (the flag is on for
  // 4.0.0), so they have no `t.redesign ?` branch to pin.
  test.each([
    ['screens/PlanDetailScreen.js', /name=\{planHeadingName\(plan\.name\)\}/],
    ['screens/MesocycleBuilderScreen.js', /name=\{planHeadingName\(activePlan\?\.name \?\? activeMeso\.name\)\}/],
    ['screens/MesocycleBuilderScreen.js', /name=\{planHeadingName\(activePlan\.name\)\}/],
  ])('%s draws the open heading as a ClampedName of the shared heading string', (file, re) => {
    const src = read(file);
    expect(src).toMatch(/import ClampedName from '\.\.\/components\/ClampedName';/);
    expect(src).toMatch(re);
  });

  // Today and the mini bar (plan Step 4: "Today and the mini bar are covered there too"). What the live code does,
  // pinned from the code so the claim rests on evidence:
  test('the mini bar names the exercise being done, never a programme', () => {
    const src = read('components/ActiveSessionMiniBar.js');
    expect(src).toMatch(/exerciseName: ex\?\.exercise\?\.name \?\? ex\?\.name \?\? 'Workout in progress'/);
    expect(src).not.toMatch(/planHeadingName|activePlan|plan\.name|programme/i);
  });

  test('Today\'s hero label is the heading string, shortened only for a three-part name', () => {
    const { heroPlanLabel } = require('../../lib/planDisplay');
    const stored = "Men's Physique Off Season 4×/week, 9 Jul";
    expect(heroPlanLabel(stored)).toBe(planHeadingName(stored));
    expect(read('screens/HomeScreen.js')).toMatch(/heroPlanLabel\(activePlan\?\.name\)/);
  });

  // RE-POINTED (LOC-918 rebuild, piece 7b): the plan name is a Type role="label" in a panel row, no longer a Text in a card.
  test('the plan library card reads the same heading string', () => {
    expect(read('screens/PlanLibraryScreen.js')).toMatch(/\{planHeadingName\(plan\.name\)\}<\/Type>/);
  });

  test('Train hands ClampedName the other plans so a look-alike name is told apart', () => {
    expect(read('screens/PlansScreen.js')).toMatch(/siblings=\{\[\.\.\.myPlans, \.\.\.archivedPlans\]\.map\(\(p\) => planHeadingName\(p\.name\)\)\}/);
  });
});

describe('summary: Done is the primary, Share is not (item 17)', () => {
  const src = read('screens/WorkoutSummaryScreen.js');
  test('Done is the one filled primary of the footer', () => {
    expect(src).toMatch(/title=\{saving \? 'Saving' : 'Done'\}\s+variant="primary"/);
  });
  test('Share is a secondary or a text action, never primary', () => {
    // RE-POINTED (LOC-868): the footer Share is always the outlined secondary ("Share workout").
    expect(src).toMatch(/title="Share workout"[\s\S]{0,120}variant="secondary"/);
    const share = src.slice(src.indexOf('title="Share workout"'), src.indexOf('title="Share workout"') + 400);
    expect(share).not.toMatch(/variant="primary"/);
  });
});

describe('Volume rows keep their band words and the legend (items 52 and 54)', () => {
  const src = read('screens/VolumeHeatmapScreen.js');
  test('a row\'s spoken label carries its band name', () => {
    expect(src).toMatch(/judged \? BAND_LABEL\[status\] : null/);
  });
  test('the range bar is hidden from screen readers', () => {
    expect(read('components/RangeBar.js')).toMatch(/importantForAccessibility="no-hide-descendants"|accessibilityElementsHidden/);
  });
});

describe('the Volume time-range control is a selector, not the block bar (item 49)', () => {
  test('WindowChips shows one chip selected, and that chip looks different from the others', () => {
    const WindowChips = require('../../components/WindowChips').default;
    let tree;
    act(() => {
      tree = create(
        <WindowChips
          windows={[{ key: '1', label: 'This week' }, { key: '2', label: '2 weeks' }, { key: '4', label: '4 weeks' }]}
          selectedKey="2"
          onSelect={() => {}}
          inkSelected
        />,
      );
    });
    const chips = tree.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole && n.props.accessibilityState && 'selected' in n.props.accessibilityState);
    expect(chips.length).toBeGreaterThanOrEqual(3);
    expect(chips.filter((c) => c.props.accessibilityState.selected === true)).toHaveLength(1);
    const style = (c) => JSON.stringify(c.props.style);
    const selected = chips.find((c) => c.props.accessibilityState.selected === true);
    const unselected = chips.find((c) => c.props.accessibilityState.selected === false);
    expect(style(selected)).not.toBe(style(unselected));
  });
});
