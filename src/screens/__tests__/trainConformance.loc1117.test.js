/**
 * LOC-1117: the operator's rulings on Train questions 1 to 24 (comment 2e1c7128, from the owner's words), pinned
 * as source guards plus one real render. Each rule says what the screen must NOT draw and what it must still
 * open, so a door is never lost for the sake of a quieter screen (R46, R57, R91).
 */
jest.mock('../../lib/haptics', () => ({}));
jest.mock('../../components/Button', () => {
  const { TouchableOpacity, Text } = require('react-native');
  return { __esModule: true, default: ({ title, onPress, accessibilityLabel }) => (
    <TouchableOpacity title={title} onPress={onPress} accessibilityLabel={accessibilityLabel}><Text>{title}</Text></TouchableOpacity>
  ) };
});
jest.mock('../../components/BottomSheet', () => ({ __esModule: true, default: ({ visible, children }) => (visible ? children : null) }));
jest.mock('../../components/Type', () => {
  const { Text } = require('react-native');
  return { __esModule: true, default: ({ children }) => <Text>{children}</Text> };
});
jest.mock('../../components/InfoTooltip', () => () => null);

const fs = require('fs');
const path = require('path');
const React = require('react');
const { create, act } = require('react-test-renderer');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
const PLANS = read('screens/PlansScreen.js');
const DETAIL = read('screens/PlanDetailScreen.js');
const HYT = read('screens/HowYouTrainScreen.js');
const UPDATE = read('screens/PlanUpdateScreen.js');
const VOLUME = read('screens/VolumeHeatmapScreen.js');
const MANUAL = read('screens/ManualBuilderScreen.js');

describe('Q1: no plan yet', () => {
  test('one main button opens the list: the plan built from the answers first, then the library', () => {
    // Re-pinned 2026-12-19: drawn as the screen's own primary Button (EmptyState's action is outline).
    expect(PLANS).toContain('title="Choose plan"');
    const fn = PLANS.slice(PLANS.indexOf('function handleChooseProgramme()'), PLANS.indexOf('async function handleChoosePlanOption'));
    expect(fn.indexOf('handleStartWithPlanPress')).toBeLessThan(fn.indexOf("navigate('PlanLibrary')"));
  });
  test('Start a blank workout is one outline button and no Training blocks row in the empty state', () => {
    expect(PLANS).toMatch(/variant="secondary"[\s\S]{0,120}title="Start a blank workout"/);
    expect(PLANS).not.toMatch(/<NavRow[^>]*label="Start a blank workout"/);
    expect(PLANS).not.toMatch(/\{!activePlan \? \(\s*<NavRow label="Training blocks"/);
  });
  test('Q4: the no-plan rows carry no description', () => {
    expect(PLANS).toContain('label="Create your own" onPress');
  });
});

describe('Q3: a finished block is one short line and one button', () => {
  const Panel = require('../../components/train/BlockDecisionPanel').default;
  test('the face has a single button; the choices are inside the sheet', async () => {
    const onChoose = jest.fn();
    let tree;
    await act(async () => {
      tree = create(React.createElement(Panel, {
        advice: { action: 'post_recovery', headline: 'Your block is done', body: 'Long body', nextBlock: {} },
        decided: { headline: 'Next block' },
        options: [{ intent: 'repeat', label: 'Repeat this block' }, { intent: 'adjust', label: 'Continue with adjustments' }],
        reachableCount: 2, ledgerStory: null, adjustPreview: null, canShowSummary: false, preparing: false,
        onChoose, onChange: jest.fn(), onSummary: jest.fn(), onSnooze: jest.fn(),
      }));
    });
    const buttons = (t) => t.root.findAll((n) => n.props && n.props.title && typeof n.props.onPress === 'function' && n.props.accessibilityLabel);
    const faceTitles = buttons(tree).map((n) => n.props.title);
    expect(faceTitles).toContain('Choose next block');
    const choose = buttons(tree).find((n) => n.props.title === 'Choose next block');
    await act(async () => { choose.props.onPress(); });
    const repeat = buttons(tree).find((n) => n.props.title === 'Repeat this block');
    expect(repeat).toBeTruthy();
    await act(async () => { repeat.props.onPress(); });
    expect(onChoose).toHaveBeenCalledWith('repeat');
  });
});

describe('Q9, Q11: the plan screen', () => {
  // Re-pinned in the 2026-12-19 design pass (item 4): LOC-1117 Q9 asked for plain rows with no panel; the delegated
  // design ruling puts the numbered workout rows in one filled panel split by hairlines. No per-row Start link.
  test('workouts are hairline rows in one filled panel, with no per-row Start link', () => {
    expect(DETAIL).toMatch(/<Card padding="none" style=\{styles\.workoutPanel\} testID="plan-detail-workout-panel">/);
    expect(DETAIL).not.toContain('styles.workoutStart');
    expect(DETAIL).toContain("navigation.navigate('RoutineDetail', { routineId: routine.id })");
  });
  test('"Why this plan" is one row that opens its text', () => {
    // RE-PINNED (layout, design audit r8 V-014): the row is first only when no fixed-plan note stands above it in the same panel.
    expect(DETAIL).toMatch(/<NavRow first=\{!fixedNote\} label="Why this plan, for you" onPress=\{\(\) => setWhyOpen\(true\)\}/);
  });
  test('Archive plan is offered for the active plan too, behind the confirm', () => {
    expect(DETAIL).not.toContain('{!isActive ? <NavRow label="Archive plan"');
    // 2026-12-19 re-pin: the archive row is destructive, last and in its own group (R3).
    expect(DETAIL).toMatch(/<NavRow first destructive label="Archive plan" onPress=\{handleArchive\}/);
    expect(DETAIL).toContain("'Archive plan?'");
    expect(DETAIL).not.toContain('Copy to my plans');
  });
});

describe('Q10: Injuries and limitations', () => {
  test('no intro paragraph; the three Related doors are plain rows that open what they opened', () => {
    expect(HYT).not.toContain('If you have an injury, pain, a long-term condition');
    for (const route of ['TrainingConsiderations', 'SettingsWorkout', 'AvoidedMovements']) {
      expect(HYT).toContain(`navigation.navigate('${route}')`);
    }
    expect(HYT).not.toMatch(/label="Looking for a specific condition or injury\?"/);
  });
});

describe('Q12 to Q16: Adjust training plan', () => {
  test('Goal, Training style and Focus muscles are fields that open their pickers', () => {
    // LOC-1206 (F-141): Goal is a field that opens its picker here and is saved by the shared phase producer.
    // RE-PINNED 2026-12-20 (design round 5, V5-005): Goal is a ValueRow opening a ChoiceSheet that sets the phase.
    expect(UPDATE).toMatch(/<ValueRow[\s\S]{0,80}label="Goal"/);
    expect(UPDATE).toMatch(/title="Goal"[\s\S]{0,400}setSelectedPhase\(k\)/);
    expect(UPDATE).toContain('label="Training style"');
    expect(UPDATE).toContain('label="Focus muscles"');
    expect(UPDATE).toContain('<ArchetypePicker');
    expect(UPDATE).toContain('toggleWeakPoint(muscle)');
  });
  test('no paragraph under the headings', () => {
    expect(UPDATE).not.toContain('How your plan shares out its work');
    expect(UPDATE).not.toContain('Muscles you want to bring up');
    expect(UPDATE).not.toContain('This sets your starting volume');
    expect(UPDATE).not.toContain('What you have access to.');
  });
});

describe('Q17 to Q21: Volume', () => {
  test('the body-map card and the 4-week panel stay; one glyph (the legend), one line under the list', () => {
    expect(VOLUME).toContain('<BodyDiagramHeatmap');
    expect(VOLUME).toContain('Sets a week, last ${trendWeeks} weeks');
    expect(VOLUME).not.toContain('<InfoTooltip');
    expect(VOLUME).not.toContain('Each bar is one week of sets');
    expect((VOLUME.match(/\{PLAN_CEILING_LINE\}/g) || []).length).toBe(1);
  });
});

describe('Q22 to Q24: Create your own', () => {
  test('no intro line, one Goal field pre-filled from the person\'s phase, "Save plan" with no icon', () => {
    expect(MANUAL).not.toContain('Set up the basics, then add your workouts day by day.');
    expect(MANUAL).toMatch(/<Dropdown[^>]*?\s+label="Goal"/);
    expect(MANUAL).toContain('PHASE_TO_GOAL[trainingPhase]');
    expect(MANUAL).toMatch(/title="Save plan"\s+size="lg"/);
    expect(MANUAL).not.toContain('Create plan and add workouts');
  });
});
