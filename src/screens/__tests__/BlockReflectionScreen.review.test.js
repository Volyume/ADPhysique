// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * BlockReflectionScreen.review.test.js - F-245 (LOC-868). The block summary is
 * the approved "Block review": the title says so, the block name is the eyebrow,
 * the facts are stats, "What got stronger" is a hairline list, and there is ONE
 * solid primary ("Choose next block"). The "Done" button is the back header, the
 * narrative no longer restates the stat tiles, a duration is always "55 min",
 * and the estimated-max tooltip is written once (not on every row).
 */
import { create, act } from 'react-test-renderer';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({ user: { id: 'u1' }, units: 'kg' })),
}));
jest.mock('../../components/Skeleton', () => ({ SkeletonCard: () => null }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../components/Button', () => {
  const { Text, TouchableOpacity } = require('react-native');
  return ({ title, onPress, variant, accessibilityLabel }) => (
    <TouchableOpacity accessibilityLabel={accessibilityLabel || title} onPress={onPress} testID={`button-${variant || 'primary'}`}>
      <Text>{title}</Text>
    </TouchableOpacity>
  );
});
jest.mock('../../lib/database', () => ({ getBlockReflectionData: jest.fn() }));

import { getBlockReflectionData } from '../../lib/database';
import { GLOSSARY } from '../../lib/coachGlossary';
import BlockReflectionScreen, { buildNarrative } from '../BlockReflectionScreen';

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}

const DATA = {
  meso: { name: 'Hypertrophy block', plannedWeeks: 6 },
  startDate: new Date(2026, 5, 1).getTime(),
  endDate: new Date(2026, 6, 12).getTime(),
  totalSessions: 5, totalSets: 72, tonnage: 23251, tonnageDelta: 12, avgDuration: 55,
  topExercise: 'Incline press',
  prs: [
    { exerciseName: 'Barbell bench press', recordType: '1rm_estimate', value: 100 },
    { exerciseName: 'Back squat', recordType: '1rm_estimate', value: 140 },
    { exerciseName: 'Deadlift', recordType: '1rm_estimate', value: 180 },
  ],
  bestSession: { volume: 5000, startedAt: new Date(2026, 5, 15).getTime() },
};

async function render() {
  const parent = { navigate: jest.fn() };
  const navigation = { navigate: jest.fn(), goBack: jest.fn(), getParent: () => parent };
  let tree;
  await act(async () => {
    tree = create(<BlockReflectionScreen navigation={navigation} route={{ params: { mesocycleId: 'm1' } }} />);
  });
  await flush();
  return { tree, navigation, parent, text: flattenText(tree.toJSON()) };
}

beforeEach(() => {
  jest.clearAllMocks();
  getBlockReflectionData.mockResolvedValue(DATA);
});

describe('the approved Block review frame', () => {
  test('header says "Block review" (not "Block summary"); the block name is the eyebrow', async () => {
    const { text } = await render();
    expect(text).toContain('Block review');
    expect(text).not.toContain('Block summary');
    expect(text).toContain('Hypertrophy block');
  });

  test('stats: Workouts done and Total weight lifted lead; working sets and average session stay', async () => {
    const { text } = await render();
    expect(text.indexOf('Workouts done')).toBeGreaterThan(-1);
    expect(text.indexOf('Total weight lifted')).toBeGreaterThan(text.indexOf('Workouts done'));
    expect(text).toContain('Working sets');
    expect(text).toContain('Avg workout');
    expect(text).toContain('23,251');
  });

  test('a duration is one format: "55 min", never "55m"', async () => {
    const { text } = await render();
    expect(text).toContain('55 min');
    expect(text).not.toMatch(/\b55m\b/);
  });

  test('"What got stronger" lists the best estimated max per lift as rows', async () => {
    const { text } = await render();
    expect(text).toContain('What got stronger');
    for (const name of ['Barbell bench press', 'Back squat', 'Deadlift']) expect(text).toContain(name);
    expect(text).toContain('140');
  });

  test('the "Est. max" explanation is written once, not on every row', async () => {
    const { tree, text } = await render();
    expect(text).not.toContain('Est. max');
    const estMaxTips = tree.root.findAll((n) => n.props && n.props.text === GLOSSARY.estMax && typeof n.type !== 'string');
    expect(estMaxTips).toHaveLength(1);
  });

  test('the narrative does not restate the stat tiles, and keeps what adds meaning', async () => {
    const lines = buildNarrative(DATA);
    const narrative = lines.join(' ');
    expect(narrative).not.toMatch(/session/i);
    expect(narrative).not.toMatch(/\bsets\b/i);
    expect(narrative).not.toMatch(/lifted in total|minutes/);
    // The missing-article sentence ("across 6-week block") is gone with the sentence it was in.
    expect(narrative).not.toMatch(/across \d+-week/);
    expect(narrative).toContain('climbed 12%');
    expect(narrative).toContain('Incline press was your most-logged exercise');
    const { text } = await render();
    expect(text).not.toMatch(/You completed \d+ workout/);
    expect(text).not.toMatch(/You completed \d+ session/);
    expect(text).not.toMatch(/That is [\d,]+ sets/);
    expect(text).not.toMatch(/average workout lasted/);
    expect(text).not.toMatch(/average session lasted/);
    for (const line of lines) expect(text).toContain(line);
  });

  test('a block with nothing else to say still gets one plain line, not an empty gap', () => {
    expect(buildNarrative({ meso: { name: 'Base' }, tonnageDelta: null, topExercise: null })).toEqual(['Block "Base" is finished.']);
  });

  test('the ledger and the best session are still there', async () => {
    const { text } = await render();
    expect(text).toContain('Best workout');
    expect(text).toContain('5,000');
  });

  test('ONE solid primary "Choose next block"; no competing "Done" button', async () => {
    const { tree, parent } = await render();
    const buttons = tree.root.findAll((n) => typeof n.type === 'string' && /^button-/.test(n.props.testID || ''));
    expect(buttons).toHaveLength(1);
    expect(buttons[0].props.accessibilityLabel).toBe('Choose next block');
    expect(tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Done')).toHaveLength(0);
    await act(async () => { buttons[0].props.onPress(); });
    expect(parent.navigate).toHaveBeenCalledWith('PlansTab', { screen: 'Plans', initial: false });
  });

  test('the back header replaces Done: it goes back', async () => {
    const { tree, navigation } = await render();
    const back = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Go back' && typeof n.props.onPress === 'function');
    expect(back.length).toBeGreaterThan(0);
    await act(async () => { back[0].props.onPress(); });
    expect(navigation.goBack).toHaveBeenCalled();
  });

  // RE-POINTED (kit pass 2, finding 3): the bare play triangle is the visible link "Play story".
  test('"Play story" still opens the story', async () => {
    const { tree, navigation } = await render();
    const play = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Play story' && typeof n.props.onPress === 'function');
    expect(play.length).toBeGreaterThan(0);
    await act(async () => { play[0].props.onPress(); });
    expect(navigation.navigate).toHaveBeenCalledWith('RecapStory', { variant: 'block', mesocycleId: 'm1', blockName: 'Hypertrophy block' });
  });

  test('dates use the app\'s one date format', async () => {
    const { text } = await render();
    expect(text).toMatch(/1 Jun 2026/);
    expect(text).toMatch(/12 Jul 2026/);
  });
  // Text at 2.0x: long lift names wrap (LabelValueRow never cuts a word), nothing is clamped or
  // given a fixed height, and the stats restack one per row from 1.3x text so labels never collide.
  test('at 2.0x text the stats restack and nothing on the page clamps or fixes a text height', async () => {
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(path.resolve(__dirname, '../BlockReflectionScreen.js'), 'utf8');
    expect(src).not.toMatch(/numberOfLines|ellipsizeMode|adjustsFontSizeToFit/);
    expect(src).not.toMatch(/\bheight:\s*\d/);
    const RN = require('react-native');
    const spy = jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 360, height: 800, fontScale: 2, scale: 2 });
    try {
      getBlockReflectionData.mockResolvedValue({
        ...DATA,
        prs: [{ exerciseName: 'Dumbbell Romanian deadlift with a long pause at the bottom', recordType: '1rm_estimate', value: 100 }],
      });
      const { tree } = await render();
      const flat = (n) => Object.assign({}, ...[].concat(n.props.style).flat(Infinity).filter(Boolean));
      const grids = tree.root.findAll((n) => typeof n.type === 'string' && n.props.style && flat(n).rowGap !== undefined && flat(n).flexDirection === 'column');
      expect(grids.length).toBeGreaterThanOrEqual(2);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('the report parts (competitor audit D2, section 4)', () => {
  const sections = require('../../lib/blockReviewSections');
  const NBSP = '\u00a0';
  const at = new Date(2026, 5, 9).getTime();
  const shape = { start: new Date(2026, 5, 1).getTime(), end: new Date(2026, 6, 13).getTime(), weeks: 6 };
  afterEach(() => jest.restoreAllMocks());

  const withFacts = async (over = {}) => {
    jest.spyOn(sections, 'loadBlockReviewFacts').mockResolvedValue({
      lifts: { stronger: [{ name: 'Back squat', unit: 'load', from: 130, to: 140, ratio: 0.08 }], same: ['Deadlift'], lower: [], notJudged: 0 },
      workouts: 'You did 5 of the 6 workouts planned in this block. You skipped 1.',
      coach: {
        shape, weekIds: [], events: [],
        history: [{ weekStart: at, volumeSignal: 1, adjustments: { training: { signal: 'push', note: 'Your recovery is good.' }, calories: { change: -150, note: 'Slower than planned.' } }, appliedAdjustments: { training: { appliedAt: at }, calories: { appliedAt: at } } }],
      },
      deficitHeld: false,
      ...over,
    });
    return render();
  };

  test('the change replaces the best figure, the lift that did not move is named, and one line says the workouts', async () => {
    const { text } = await withFacts();
    expect(text).toContain('130 to 140');
    expect(text).toContain('+10');
    expect(text).toContain('Did not move: Deadlift.');
    expect(text).toContain('You did 5 of the 6 workouts planned in this block. You skipped 1.');
    expect(text).not.toContain('Your best estimated max per lift in this block');
  });

  test('what the coach changed is listed; the calorie line is absent while the safety state is not known to be clear', async () => {
    // This file's database mock cannot read the safety flag, so the state is a failed read: withheld.
    const { text } = await withFacts();
    expect(text).toContain('What your coach changed, and why');
    expect(text).toMatch(/1\smore\sset for each muscle that can take it/);
    expect(text).toContain('9 Jun'.replace(' ', NBSP));
    expect(text).not.toMatch(/Calorie|Slower than planned/);
  });

  test('a past block has no next block to choose; the current one does', async () => {
    expect((await withFacts({ current: false })).text).not.toMatch(/Choose next block|Your recovery week is done/);
    expect((await withFacts({ current: true })).text).toContain('Choose next block');
  });

  test('with no records to read, the screen is the one it was', async () => {
    const { text } = await render();
    expect(text).toContain('Your best estimated max per lift in this block');
    expect(text).not.toContain('What your coach changed');
    expect(text).not.toContain('Your next block');
  });
});

test('what the next block would do is drawn before "Choose next block"', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'BlockReflectionScreen.js'), 'utf8');
  expect(src.indexOf('title="Your next block"')).toBeGreaterThan(-1);
  expect(src.indexOf('title="Your next block"')).toBeLessThan(src.indexOf('title="Choose next block"'));
});

test('seen on a device: Back returns to Train, a lift\'s range has its own line, and the next-block lines are ruled rows', () => {
  const read = (f) => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  const src = read('BlockReflectionScreen.js');
  expect(src).toContain('useReturnToTab(navigation, route);');
  expect(read('PlansScreen.js')).toContain("'BlockReflection', { mesocycleId: activeBlockId, returnToTab: 'PlansTab' }");
  expect(src).toContain('<Type role="detail" tone="muted">{row.range}</Type>');
  expect(src).toMatch(/nextBlock\.lines\.map\(\(line, i\) => \([\s\S]{0,120}live\.ruled/);
});

test('a lighter last week is said as total weight lifted, so it does not contradict the lifts that got stronger', () => {
  expect(buildNarrative({ ...DATA, tonnageDelta: -12 })[0]).toBe('You lifted less in total in your last training week than in your first, which can happen after a hard stretch.');
});
