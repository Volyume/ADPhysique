// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * MuscleRecoveryList.test.js
 *
 * D201 addendum 9 (founder order 2026-09-26: the per-muscle list "looks
 * like raw text with no styles no interactivity no format at all.
 * Investigate how JeFit does this"), RE-ANCHORED under D214 (lane 2,
 * 2026-10-01, plan docs/audit/progress-recovery-consistency-audit-2026-10-01/
 * 00-AUDIT-AND-PLAN.md section 7.2 d): rows grouped as "Still recovering ·
 * 4" and "Nearly recovered · 2" (label, middle dot, count); "Recovered · 8"
 * is one line of plain names, not tappable, with a "Show details" link that
 * expands the compact rows (RC-19); one row is the name, the estimated
 * percent WITH "recovered" after it, a bar in the row's own intensity (the
 * `recovery` token, Q1 = A, no traffic light), and the ready-by plus
 * trained-ago line; a tap opens the breakdown (the muscle's plain word, each
 * counted session's sets as "as the main muscle worked" or "as a helper", the
 * half credit explained, the basis, and where the recovery answer lives,
 * RC-9 to RC-11 and RC-23; the words are D214 addendum 9, census 0.8); under
 * the list one line names EVERY muscle with no row with the recency read's
 * true window (RC-17, RC-36); no amber and no traffic-light status colour;
 * D204 describes; the percent source guard.
 */
import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';
import fs from 'fs';
import path from 'path';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);
// RE-PINNED (LOC-866, F-432): the list now draws "Show details" through the shared Button, which reads
// the haptics module; the module's native half is not loadable here, so it is stubbed like the other suites do.
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: (sel) => sel({ user: { id: 'u1' }, accessibility: { reduceMotion: true } }),
}));

import MuscleRecoveryList, {
  groupMuscleRecoveryRows, muscleRecoveryDetailLines, muscleRecoveryBarFill,
  muscleRecoveryRowMeta, muscleRecoveryRowA11yLabel, RECOVERY_GROUPS,
  MUSCLE_PLAIN_WORDS, musclePlainWord, noSessionNamesLine, buildMuscleSessionSplits,
  HALF_CREDIT_NOTE, RECOVERY_ANSWER_NOTE, RECENCY_READ_DAYS,
} from '../MuscleRecoveryList';
import { resolveTheme, withAlpha, alpha, radius } from '../../styles/theme';
import { MUSCLE_DISPLAY_NAMES } from '../../lib/algorithms';
// RE-ANCHORED D224 (founder 2026-10-11: "Side delts ready tomorrow on Today. But
// different in recovery."): the row words its ready instant through the same
// clause as the "Next in your plan" card and the open detail.
import { readyByClause } from '../../lib/recovery/nextInPlan';
import { readyWindow } from '../../lib/recovery/muscleRecoveryModel';
const readyClause = (at, now) => `ready ${readyByClause(at, now)}`;
import { RECOVERY_ESTIMATE_LABEL, LOOKBACK_DAYS } from '../../lib/recovery/constants';

const THEME = resolveTheme({
  theme: undefined, largerText: undefined, higherContrast: undefined, colorBlindSafe: undefined,
});

const DAY_MS = 24 * 60 * 60 * 1000;
// A fixed Wednesday noon, Europe/London (jest runs under TZ=Europe/London).
const NOW = new Date(2026, 8, 23, 12, 0, 0).getTime();
const QUADS_READY_AT = NOW + 2 * DAY_MS;
const CHEST_READY_AT = NOW + 1 * DAY_MS;

function entry(over) {
  return {
    muscle: 'quads', recoveredPercent: 64, status: 'recovering', readyAtMs: QUADS_READY_AT,
    lastSessionEndMs: NOW - 2 * DAY_MS, lastSessionSets: 6, basis: 'time_and_volume',
    contributingSessions: [{ workoutId: 'w-q', endMs: NOW - 2 * DAY_MS, sets: 6, hoursT: 72 }],
    ...over,
  };
}

const ROWS = [
  entry(),
  entry({ muscle: 'chest', recoveredPercent: 80, status: 'nearly', readyAtMs: CHEST_READY_AT, lastSessionEndMs: NOW - 1 * DAY_MS }),
  entry({
    muscle: 'biceps', recoveredPercent: 96, status: 'recovered', readyAtMs: null, lastSessionEndMs: NOW - 3 * DAY_MS, basis: 'time_volume_and_ratings',
    contributingSessions: [{ workoutId: 'w-b', endMs: NOW - 3 * DAY_MS, sets: 6, hoursT: 72 }],
  }),
];
const FRESHNESS = { quads: NOW - 2 * DAY_MS, chest: NOW - 1 * DAY_MS, biceps: NOW - 3 * DAY_MS };

// LOC-852: a figure and its unit are joined by a no-break space on the new look
// ("6 sets"); these pins are about the words and figures, so read it as a space.
const plain = (s) => (typeof s === 'string' ? s.replace(/\u00a0/g, ' ') : s);

function texts(tree) {
  return tree.root.findAllByType(Text).map((n) => plain([].concat(n.props.children).join('')));
}

// RE-PINNED (LOC-866, F-432): a breakdown row is a LabelValueRow, spoken "label, value".
const rowValue = (tree, label) => {
  const node = tree.root.findAll((n) => typeof n.type === 'string' && (n.props?.accessibilityLabel || '').startsWith(`${label}, `))[0];
  return node ? node.props.accessibilityLabel.slice(label.length + 2) : undefined;
};

function render(props) {
  let tree;
  act(() => {
    tree = create(<MuscleRecoveryList rows={ROWS} nowMs={NOW} freshness={FRESHNESS} onSelect={jest.fn()} {...props} />);
  });
  return tree;
}

function rowButtons(tree) {
  return tree.root.findAll((n) => n.props?.accessibilityRole === 'button' && typeof n.props?.accessibilityLabel === 'string');
}

describe('groups: "Label · count" headers in the spec\'s order', () => {
  test('groupMuscleRecoveryRows buckets in RECOVERY_GROUPS order and drops empty groups', () => {
    const groups = groupMuscleRecoveryRows(ROWS);
    expect(groups.map((g) => g.label)).toEqual(['Still recovering', 'Nearly recovered', 'Recovered']);
    expect(RECOVERY_GROUPS.map((g) => g.status)).toEqual(['recovering', 'nearly', 'recovered']);
    expect(groupMuscleRecoveryRows([ROWS[2]]).map((g) => g.label)).toEqual(['Recovered']);
  });

  test('each header is the label, a middle dot and the count, with the rows of that group under it', () => {
    const all = texts(render());
    // RE-PINNED (LOC-866, F-432): the header is the label alone (sentence case, one title role); the count
    // is in the answer line above the list and in the header's spoken label, not printed a second time.
    // RE-PINNED 2026-12-20 (third-round X-013): the count is printed in the header again, since the answer sentence is gone.
    const iRecovering = all.findIndex((x) => /^Still recovering · \d+$/.test(x));
    const iNearly = all.findIndex((x) => /^Nearly recovered · \d+$/.test(x));
    const iRecovered = all.findIndex((x) => /^Recovered · \d+$/.test(x));
    expect(all.some((x) => /· \d+$/.test(x))).toBe(true);
    expect(iRecovering).toBeGreaterThanOrEqual(0);
    expect(iNearly).toBeGreaterThan(iRecovering);
    expect(iRecovered).toBeGreaterThan(iNearly);
    expect(all.indexOf('Quads')).toBeGreaterThan(iRecovering);
    expect(all.indexOf('Quads')).toBeLessThan(iNearly);
    expect(all.indexOf('Chest')).toBeGreaterThan(iNearly);
    expect(all.indexOf('Chest')).toBeLessThan(iRecovered);
  });

  test('renders nothing at all for no rows and no history (day zero)', () => {
    const tree = render({ rows: [], freshness: {} });
    expect(tree.toJSON()).toBeNull();
  });

  test('each group header is one accessible header node naming the group and its count', () => {
    const tree = render();
    const header = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Still recovering, 1 muscle')[0];
    expect(header).toBeTruthy();
    expect(header.props.accessibilityRole).toBe('header');
    expect(header.props.accessible).toBe(true);
  });
});

describe('the Recovered group is one line of names with "Show details" (RC-19)', () => {
  const MANY = [
    entry(),
    entry({ muscle: 'biceps', recoveredPercent: 96, status: 'recovered', readyAtMs: null }),
    entry({ muscle: 'abs', recoveredPercent: 99, status: 'recovered', readyAtMs: null }),
    entry({ muscle: 'calves', recoveredPercent: 92, status: 'recovered', readyAtMs: null }),
  ];

  test('collapsed: the names in plain text, no recovered row, no bar, the link says "Show details"', () => {
    const tree = render({ rows: MANY, freshness: {} });
    const all = texts(tree);
    // RE-PINNED 2026-12-20 (third-round X-013): header carries the count.
    expect(all).toContain('Recovered · 3');
    expect(all).toContain('Biceps, Abs, Calves');
    // Re-pinned 2026-12-20 (design round 4, X-013): the link is the NavRow "Show all muscles", "Hide muscles" when open.
    expect(all).toContain('Show all muscles');
    // Not tappable as rows: only the one recovering row is a row button (the
    // composite and its host node carry the same label, so count labels).
    const rowLabels = new Set(rowButtons(tree).map((n) => n.props.accessibilityLabel).filter((l) => /percent recovered/.test(l)));
    expect(rowLabels.size).toBe(1);
    expect(all).not.toContain('96% recovered');
  });

  test('"Show details" expands the compact rows, and "Hide details" collapses them again', () => {
    const tree = render({ rows: MANY, freshness: {} });
    const link = () => rowButtons(tree).find((n) => /recovered muscles$/.test(n.props.accessibilityLabel));
    expect(link().props.accessibilityLabel).toBe('Show details for the recovered muscles');
    act(() => { link().props.onPress(); });
    const open = texts(tree);
    expect(open).toContain('96% recovered');
    expect(open).toContain('Hide muscles');
    expect(open).not.toContain('Biceps, Abs, Calves');
    expect(link().props.accessibilityLabel).toBe('Hide details for the recovered muscles');
    // RE-PINNED (LOC-866, F-432): the shared Button adds its own disabled and busy keys to the state.
    expect(link().props.accessibilityState).toMatchObject({ expanded: true });
    act(() => { link().props.onPress(); });
    expect(texts(tree)).toContain('Biceps, Abs, Calves');
  });

  test('a recovered muscle chosen on the figure opens the group by itself, and hiding clears the choice', () => {
    const onSelect = jest.fn();
    const tree = render({ rows: MANY, freshness: {}, selectedMuscle: 'biceps', onSelect });
    const all = texts(tree);
    expect(all).toContain('96% recovered');
    expect(all).toContain('Based on');
    const link = rowButtons(tree).find((n) => /recovered muscles$/.test(n.props.accessibilityLabel));
    act(() => { link.props.onPress(); });
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  test('the link is at least 48 dp tall (docs/rules/styling.md)', () => {
    const tree = render({ rows: MANY, freshness: {} });
    const links = tree.root.findAll((n) => /recovered muscles$/.test(n.props?.accessibilityLabel || ''));
    const heights = links.map((n) => Object.assign({}, ...[].concat(n.props.style).flat().filter(Boolean)).minHeight).filter((h) => h != null);
    expect(heights.length).toBeGreaterThan(0);
    for (const h of heights) expect(h).toBeGreaterThanOrEqual(48);
  });
});

describe('one row: name, estimated percent with its status word, bar, meta line, spoken label', () => {
  test('the percent reads "N% recovered", the meta line is as before, and the bar fills to the percent', () => {
    const tree = render();
    const all = texts(tree);
    expect(all).toContain('64% recovered');
    expect(all).toContain('80% recovered');
    // A bare "64%" is never printed: a status word rides with every percent.
    expect(all).not.toContain('64%');
    const ready = readyClause(QUADS_READY_AT, NOW);
    // Re-pinned 2026-12-20 (X-013): the ready-by clause and "2 days ago" are two lines of one row, so neither wraps at 360.
    expect(all).toContain(`${ready.charAt(0).toUpperCase()}${ready.slice(1)}`);
    expect(all).toContain('2 days ago');
    // Host nodes only: react-test-renderer also lists the composite element that shares these props.
    const fills = tree.root.findAll((n) => n.type === 'View' && n.props?.style && [].concat(n.props.style).some((st) => st && st.width === '64%'));
    expect(fills.length).toBe(1);
  });

  test('the bar is in the row\'s own intensity: solid under 50, half to 74, edge from 75 (D214 Q1 = A)', () => {
    const c = THEME.colors;
    expect(muscleRecoveryBarFill(0, c)).toBe(c.recovery);
    expect(muscleRecoveryBarFill(49, c)).toBe(c.recovery);
    expect(muscleRecoveryBarFill(50, c)).toBe(withAlpha(c.recovery, alpha.half));
    expect(muscleRecoveryBarFill(74, c)).toBe(withAlpha(c.recovery, alpha.half));
    expect(muscleRecoveryBarFill(75, c)).toBe(withAlpha(c.recovery, alpha.edge));
    expect(muscleRecoveryBarFill(100, c)).toBe(withAlpha(c.recovery, alpha.edge));
    expect(muscleRecoveryBarFill(NaN, c)).toBe(c.recovery);

    const tree = render({ rows: [entry({ recoveredPercent: 30 }), entry({ muscle: 'chest', recoveredPercent: 64 }), entry({ muscle: 'back', recoveredPercent: 80, status: 'nearly' })] });
    const fillOf = (w) => {
      const node = tree.root.findAll((n) => n.type === 'View' && n.props?.style && [].concat(n.props.style).some((st) => st && st.width === w))[0];
      return Object.assign({}, ...[].concat(node.props.style).filter(Boolean));
    };
    expect(fillOf('30%').backgroundColor).toBe(c.recovery);
    expect(fillOf('64%').backgroundColor).toBe(withAlpha(c.recovery, alpha.half));
    const edge = fillOf('80%');
    expect(edge.backgroundColor).toBe(withAlpha(c.recovery, alpha.edge));
    // The faintest stop keeps a solid hairline of the token, as the figure's legend does.
    expect(edge.borderColor).toBe(c.recovery);
  });

  test('the spoken label is the spec\'s four facts, "percent" spelled out, and the row is a button', () => {
    const tree = render();
    const expected = `Quads, ${RECOVERY_ESTIMATE_LABEL} 64 percent recovered, ${readyClause(QUADS_READY_AT, NOW)}, Trained 2 days ago`;
    const node = tree.root.findByProps({ accessibilityLabel: expected });
    expect(node.props.accessibilityRole).toBe('button');
    expect(node.props.accessibilityState).toEqual({ expanded: false });
    expect(muscleRecoveryRowA11yLabel(ROWS[0], NOW, FRESHNESS.quads)).toBe(expected);
  });

  test('the meta line prefers the chip source\'s recency over the model\'s own instant', () => {
    // Model says 2 days ago; the chip source (a primary-mover start) says 1.
    expect(muscleRecoveryRowMeta(ROWS[0], NOW, NOW - 1 * DAY_MS)).toMatch(/Trained 1 day ago$/);
    expect(muscleRecoveryRowMeta(ROWS[0], NOW, undefined)).toMatch(/Trained 2 days ago$/);
  });

  test('the name and the meta line wrap under larger text: neither is clamped to one line (RC-32)', () => {
    const tree = render();
    const clamped = tree.root.findAllByType(Text).filter((n) => n.props.numberOfLines != null);
    expect(clamped).toHaveLength(0);
  });

  test('a non-finite percent renders as 0% recovered, never NaN', () => {
    const all = texts(render({ rows: [entry({ recoveredPercent: undefined })] }));
    expect(all).toContain('0% recovered');
    expect(all.some((t) => /NaN/.test(t))).toBe(false);
  });

  test('a literal weekday and a part of the day: two days from a Wednesday noon reads "Ready by Friday afternoon"', () => {
    const all = texts(render());
    expect(all).toContain('Ready by Friday afternoon');
    expect(all).toContain('2 days ago');
    expect(all).toContain('Ready by tomorrow afternoon');
    expect(all).toContain('1 day ago');
  });

  test('each visible row registers its node with its muscle key, so the screen can scroll to it (RC-12)', () => {
    const registerRow = jest.fn();
    render({ registerRow });
    const keys = new Set(registerRow.mock.calls.map((c) => c[0]));
    expect(keys.has('quads')).toBe(true);
    expect(keys.has('chest')).toBe(true);
  });
});

describe('the breakdown: a tap opens it, the parent holds which row is open', () => {
  test('a tap reports the muscle; tapping the open row reports null', () => {
    const onSelect = jest.fn();
    const closed = render({ onSelect });
    const quads = rowButtons(closed).find((n) => n.props.accessibilityLabel.startsWith('Quads'));
    act(() => { quads.props.onPress(); });
    expect(onSelect).toHaveBeenLastCalledWith('quads');

    const open = render({ onSelect, selectedMuscle: 'quads' });
    const quadsOpen = rowButtons(open).find((n) => n.props.accessibilityLabel.startsWith('Quads'));
    expect(quadsOpen.props.accessibilityState).toEqual({ expanded: true });
    act(() => { quadsOpen.props.onPress(); });
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  // RE-ANCHORED D223 (founder 2026-10-11: "This data for muscles recovery looks horrendous,
  // redesign this areas make it understandable, readable and slick."): the breakdown is drawn in
  // sections, not listed as label and value pairs. The plain word is the subtitle ("Front of the
  // thigh", under the row's own "Quads"), so the "Muscle" label is gone; the session, the basis
  // and the two notes are unchanged in words.
  test('only the selected row shows its breakdown: the plain word, each session, the basis, the two notes', () => {
    const closed = texts(render());
    expect(closed).not.toContain('Based on');
    expect(closed).not.toContain(HALF_CREDIT_NOTE);

    const openTree = render({ selectedMuscle: 'quads' });
    const open = texts(openTree);
    expect(open).not.toContain('Muscle');
    expect(open).toContain('Front of the thigh');
    expect(open).toContain('Mon 21 Sep');
    // No split supplied: the model's own credit, labelled as credit (never a bare "6 sets").
    // RE-ANCHORED D214 addendum 9 (census 0.8): the unit comes first ("6 sets
    // counted") and the half credit is a "helper set"; "helping set" is gone.
    // RE-PINNED (LOC-866, F-432): the breakdown rows are LabelValueRow, whose value draws "6 sets ..." as a
    // figure and its unit (Numeral), so the row is read through its spoken label "Mon 21 Sep, 6 sets counted ...".
    expect(rowValue(openTree, 'Mon 21 Sep')).toBe('6 sets counted (a helper set counts as half)');
    expect(open).toContain('Based on');
    expect(open).toContain('Time and sets');
    expect(open).toContain(HALF_CREDIT_NOTE);
    expect(open).toContain(RECOVERY_ANSWER_NOTE);
    // One breakdown, not three.
    expect(open.filter((t) => t === 'Based on')).toHaveLength(1);
  });

  test('the half credit is one line and the recovery answer note says where the first estimate comes from (RC-10, RC-23)', () => {
    // RE-ANCHORED D214 addendum 9 (V2): one credit sentence at every site that
    // explains the half credit (this is the Recovery screen's; the Volume
    // heatmap's and the block card's read the same words).
    expect(HALF_CREDIT_NOTE).toBe('A set counts once for the muscle it works most and half for each muscle that helps.');
    // Lane 2 review S1: the screen is titled "Adjust training"; nothing the person sees is called "Plan update".
    // RE-ANCHORED D214 addendum 9 (V1, D204): a description of where the answer
    // lives, not an instruction ("change it").
    expect(RECOVERY_ANSWER_NOTE).toBe('Your ‘How’s your recovery?’ answer sets the first estimate; the answer can be changed under Adjust training.'); // the sentence names its subject (founder, 2026-10-02)
    expect(RECOVERY_ANSWER_NOTE).not.toMatch(/; change it/);
  });

  // RE-ANCHORED D214 addendum 9 (census 0.8): "6 sets as the main muscle
  // worked" / "2 sets as a helper". "2 sets helped" read as "helped what?", and
  // "main mover" is gym slang. The split, the credit and the order are unchanged.
  test('with a split, each session names its sets as the main muscle worked and as a helper, in logged sets', () => {
    const lines = muscleRecoveryDetailLines(
      entry({
        muscle: 'back',
        contributingSessions: [
          { workoutId: 'w1', endMs: NOW - 5 * DAY_MS, sets: 8, hoursT: 72 },
          { workoutId: 'w2', endMs: NOW - 2 * DAY_MS, sets: 2, hoursT: 72 },
        ],
      }),
      false,
      { w1: { main: 8, helped: 0 }, w2: { main: 0, helped: 4 } },
    );
    // Newest session first.
    expect(lines.map((l) => l.label)).toEqual(['Muscle', 'Mon 21 Sep', 'Fri 18 Sep', 'Based on']);
    expect(lines[1].value).toBe('4 sets as a helper');
    expect(lines[2].value).toBe('8 sets as the main muscle worked');
    // RE-ANCHORED addendum 9 (0.25): "lats" is gym slang, so the back reads "the
    // sides of the back"; its gloss is a list, so a colon follows the name.
    expect(lines[0].value).toBe('Back: upper back, the sides of the back and lower back');
    const both = muscleRecoveryDetailLines(
      entry({ contributingSessions: [{ workoutId: 'w1', endMs: NOW - 2 * DAY_MS, sets: 5, hoursT: 72 }] }),
      false,
      { w1: { main: 4, helped: 2 } },
    );
    expect(both[1].value).toBe('4 sets as the main muscle worked, 2 sets as a helper');
    expect(muscleRecoveryDetailLines(entry({ contributingSessions: [{ workoutId: 'w1', endMs: NOW - 2 * DAY_MS, sets: 1, hoursT: 72 }] }), false, { w1: { main: 1, helped: 0 } })[1].value)
      .toBe('1 set as the main muscle worked');
    // One helper set is singular too; and a credit is counted in sets.
    expect(muscleRecoveryDetailLines(entry({ contributingSessions: [{ workoutId: 'w1', endMs: NOW - 2 * DAY_MS, sets: 0.5, hoursT: 72 }] }), false, { w1: { main: 0, helped: 1 } })[1].value)
      .toBe('1 set as a helper');
    expect(muscleRecoveryDetailLines(entry({ contributingSessions: [{ workoutId: 'w1', endMs: NOW - 2 * DAY_MS, sets: 4.5, hoursT: 72 }] }))[1].value)
      .toBe('4.5 sets counted (a helper set counts as half)');
    expect(muscleRecoveryDetailLines(entry({ contributingSessions: [{ workoutId: 'w1', endMs: NOW - 2 * DAY_MS, sets: 1, hoursT: 72 }] }))[1].value)
      .toBe('1 set counted (a helper set counts as half)');
  });

  test('the basis wording, and no session lines without contributing sessions', () => {
    const lines = muscleRecoveryDetailLines(entry({ contributingSessions: [] }));
    expect(lines.map((l) => l.label)).toEqual(['Muscle', 'Based on']);
    expect(lines[1].value).toBe('Time and sets');
  });

  test('the breakdown is a sibling of the row button, never nested inside it (assistive tech can reach it)', () => {
    const tree = render({ selectedMuscle: 'biceps', rows: [...ROWS], freshness: FRESHNESS });
    // biceps is recovered: its group opens by itself for the selected muscle.
    const button = rowButtons(tree).find((n) => n.props.accessibilityLabel.startsWith('Biceps'));
    expect(button.props.accessibilityState).toEqual({ expanded: true });
    // Nothing of the breakdown lives under the touchable's own subtree.
    expect(button.findAll((n) => n.props?.children === 'Based on')).toHaveLength(0);
    // Each breakdown line is one labelled accessible node.
    const line = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Based on, Time, sets and your ratings');
    expect(line.length).toBeGreaterThan(0);
    expect(line[0].props.accessible).toBe(true);
  });
});

describe('the muscle\'s plain word (RC-11)', () => {
  // RE-ANCHORED D214 addendum 9 (census 0.25): "Chest" needs no gloss, so
  // sixteen of the seventeen engine keys have one; and the back's ruled gloss
  // ("upper back, the sides of the back and lower back", 48 characters) is
  // longer than the old 40-character cap allowed, so the cap is 50.
  test('every engine key but chest has one short gloss; chest reads "Chest" alone', () => {
    expect(Object.keys(MUSCLE_PLAIN_WORDS).sort())
      .toEqual(Object.keys(MUSCLE_DISPLAY_NAMES).filter((k) => k !== 'chest').sort());
    for (const gloss of Object.values(MUSCLE_PLAIN_WORDS)) {
      expect(gloss.length).toBeGreaterThan(0);
      expect(gloss.length).toBeLessThanOrEqual(50);
      expect(gloss).not.toMatch(/—/);
    }
    expect(musclePlainWord('chest')).toBe('Chest');
  });

  test('the back: its gloss is a list, so a colon follows the name; "lats" is gone from the words', () => {
    expect(musclePlainWord('back')).toBe('Back: upper back, the sides of the back and lower back');
    expect(Object.values(MUSCLE_PLAIN_WORDS).join(' ')).not.toMatch(/\blats?\b/i);
    // A gloss that is a single phrase keeps the comma.
    for (const [key, gloss] of Object.entries(MUSCLE_PLAIN_WORDS)) {
      if (!gloss.includes(',')) expect(musclePlainWord(key)).toBe(`${MUSCLE_DISPLAY_NAMES[key]}, ${gloss}`);
    }
  });

  test('"Adductors, inner thigh" is the spec\'s own example', () => {
    expect(musclePlainWord('adductors')).toBe('Adductors, inner thigh');
    expect(musclePlainWord('tibialis')).toBe('Tibialis, front of the shin');
    expect(musclePlainWord('front_delts')).toBe('Front delts, front of the shoulder');
  });
});

describe('the sets behind a muscle, from the exercises that trained it (RC-9, RC-10)', () => {
  const EXERCISES = [
    { id: 'rdl', primaryMuscle: 'hamstrings', secondaryMuscles: ['back', 'glutes'] },
    { id: 'bench', primaryMuscle: 'chest', secondaryMuscles: ['triceps', 'front_delts'] },
    { id: 'row', primaryMuscle: 'back', secondaryMuscles: [] },
  ];
  const set = (workoutId, exerciseId, setType = 'straight') => ({ workoutId, exerciseId, setType });
  const SETS = [
    set('w1', 'rdl'), set('w1', 'rdl'), set('w1', 'rdl'), set('w1', 'rdl'),
    set('w1', 'bench'), set('w1', 'bench'), set('w1', 'bench', 'warmup'),
    set('w2', 'row'), set('w2', 'row'), set('w2', 'rdl'),
  ];
  const MAP = {
    // Back: 4 RDL sets help at half in w1 (credit 2), 2 rows are the main work in w2 and 1 RDL helps (credit 2.5).
    back: { contributingSessions: [{ workoutId: 'w1', sets: 2 }, { workoutId: 'w2', sets: 2.5 }] },
    hamstrings: { contributingSessions: [{ workoutId: 'w1', sets: 4 }] },
    chest: { contributingSessions: [{ workoutId: 'w1', sets: 2 }] },
    triceps: { contributingSessions: [{ workoutId: 'w1', sets: 1 }] },
  };

  test('main-mover sets and helper sets are counted as logged sets, warm-ups left out', () => {
    const out = buildMuscleSessionSplits(MAP, SETS, EXERCISES);
    expect(out.back.w1).toEqual({ main: 0, helped: 4 });
    expect(out.back.w2).toEqual({ main: 2, helped: 1 });
    expect(out.hamstrings.w1).toEqual({ main: 4, helped: 0 });
    // The warm-up bench set is not counted: 2 working sets, 2 credit for chest.
    expect(out.chest.w1).toEqual({ main: 2, helped: 0 });
    expect(out.triceps.w1).toEqual({ main: 0, helped: 2 });
  });

  test('a session whose split does not reproduce the model\'s own credit is left out (the breakdown then reads the model\'s figure)', () => {
    const out = buildMuscleSessionSplits(
      { back: { contributingSessions: [{ workoutId: 'w1', sets: 3 }] } }, SETS, EXERCISES,
    );
    expect(out.back).toBeUndefined();
    // An exercise that no longer resolves: no split either.
    const gone = buildMuscleSessionSplits(MAP, SETS, []);
    expect(gone).toEqual({});
  });

  test('nothing to split with no sets or no map', () => {
    expect(buildMuscleSessionSplits(MAP, [], EXERCISES)).toEqual({});
    expect(buildMuscleSessionSplits(null, SETS, EXERCISES)).toEqual({});
  });
});

describe('"No session in the last 14 days" names EVERY muscle with no row (RC-17, RC-36)', () => {
  const rows = (keys) => keys.map((muscle) => entry({ muscle }));
  const ALL = Object.keys(MUSCLE_DISPLAY_NAMES);

  test('the spec\'s own sentence: dated muscles first with how long ago, the rest together with the true window', () => {
    const have = ALL.filter((k) => !['forearms', 'abs', 'adductors', 'neck', 'tibialis'].includes(k));
    const line = noSessionNamesLine(rows(have), { forearms: NOW - 16 * DAY_MS - 3600000 }, NOW);
    expect(line).toBe('No workout in the last 14 days: Forearms (16 days ago), Abs, Adductors, Neck and Tibialis (none in the last 90 days).');
    expect(RECENCY_READ_DAYS).toBe(90);
    expect(LOOKBACK_DAYS).toBe(14);
  });

  test('a single undated muscle, and a single dated one', () => {
    const noTibialis = rows(ALL.filter((k) => k !== 'tibialis'));
    expect(noSessionNamesLine(noTibialis, {}, NOW)).toBe('No workout in the last 14 days: Tibialis (none in the last 90 days).');
    expect(noSessionNamesLine(noTibialis, { tibialis: NOW - 30 * DAY_MS }, NOW)).toBe('No workout in the last 14 days: Tibialis (30 days ago).');
  });

  test('every muscle has a row: no line', () => {
    expect(noSessionNamesLine(rows(ALL), {}, NOW)).toBeNull();
  });

  test('day zero (no row and no history at all): no line, the screen says something else', () => {
    expect(noSessionNamesLine([], {}, NOW)).toBeNull();
  });

  test('a long break (no row, but older sessions on record) still names them with how long ago', () => {
    const line = noSessionNamesLine([], { chest: NOW - 40 * DAY_MS, back: NOW - 20 * DAY_MS }, NOW);
    expect(line.startsWith('No workout in the last 14 days: Back (20 days ago), Chest (40 days ago), ')).toBe(true);
    expect(line.endsWith('(none in the last 90 days).')).toBe(true);
  });

  test('the list renders the line under the rows, and registers its node for the figure\'s scroll', () => {
    const registerNames = jest.fn();
    const tree = render({ registerNames });
    const all = texts(tree);
    const line = all.find((x) => x.startsWith('No workout in the last 14 days:'));
    expect(line).toBeTruthy();
    expect(line).toContain('Triceps');
    expect(all.indexOf(line)).toBeGreaterThan(all.indexOf('Recovered'));
    expect(registerNames).toHaveBeenCalled();
  });
});

describe('source guards', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'MuscleRecoveryList.js'), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  test('every ${percent} template line names "estimated" (spec section 6\'s percent law)', () => {
    const percentLines = src.split('\n').filter((l) => l.includes('${percent}'));
    expect(percentLines.length).toBeGreaterThan(0);
    for (const line of percentLines) expect(line).toMatch(/RECOVERY_ESTIMATE_LABEL|estimated/i);
  });

  test('every percent is printed with its status word: the template ends in "% recovered"', () => {
    expect(code).toContain('const estimatedPercentText = `${percent}% recovered`;');
  });

  test('no amber and no traffic light: a status surface reads neither the accent nor the success, warning or error tokens (D214 plan 7.0 rule 3)', () => {
    expect(code).not.toMatch(/colors\.(primary|primaryBg|primaryFill|primaryDim|warning|success|error)\b/);
    expect(code).not.toMatch(/\bmuscleRecoveryBandColour\b/);
  });

  test('describes, never instructs (D204): no coaching verbs in the copy', () => {
    // Word-bounded: "shoulder" (the plain words, RC-11) contains "should".
    expect(code).not.toMatch(/\b(consider|should|you must|take it easy|go lighter|rest day)\b/i);
  });

  test('never imports the database', () => {
    expect(code).not.toMatch(/lib\/database/);
  });

  test('no em dash in the copy', () => {
    expect(code).not.toMatch(/—/);
  });
});

// D219 lanes A5 and B4 (design 5.1 and 5.3): with the plan's roles and the week's sets the
// breakdown says what the plan intends for a muscle, where this week's sets sit against the
// evidence bands, and the muscle's OWN recovery clock; a muscle the plan raised carries its
// intent on the row. Without the two props the list is exactly as it was (the suites above).
describe('D219: the plan\'s role, this week\'s sets and the muscle\'s own clock', () => {
  const WEEK = {
    biceps: { credit: 27, direct: 20, indirect: 14, sessionCredit: 13.5, sessionDirect: 10 },
  };
  const BICEPS_FOCUS = { biceps: 'focus' };
  const bicepsRow = (tree) => rowButtons(tree).find((n) => n.props.accessibilityLabel.startsWith('Biceps,'));

  test('a muscle the plan raised carries the reason on its row, and the row\'s spoken label says it', () => {
    const tree = render({ roles: BICEPS_FOCUS, weekFigures: WEEK, selectedMuscle: null });
    // The recovered group is names only until "Show details"; open it to see the row.
    act(() => { tree.root.findAll((n) => n.props?.accessibilityLabel === 'Show details for the recovered muscles')[0].props.onPress(); });
    expect(texts(tree)).toContain('Biceps are your focus this block. 27 sets a week is the higher range for a focus (20 to 30).');
    expect(bicepsRow(tree).props.accessibilityLabel).toMatch(/\. Biceps are your focus this block\. 27 sets a week is the higher range for a focus \(20 to 30\)\.$/);
  });

  test('a standard muscle\'s row carries no intent line', () => {
    const tree = render({ roles: {}, weekFigures: WEEK, selectedMuscle: 'quads' });
    expect(texts(tree).some((t) => /your focus this block/.test(t))).toBe(false);
  });

  // RE-ANCHORED 2026-10-11 (founder: "FOLLOW THE STYLE IN THE APP!!!! ... No pills or anything
  // else!"): the facts are F16's, as the app's section labels and label and value rows. On the
  // Recovery screen the recovery comes first, then this week (the plan's intent first in it, the
  // founder's demonstration that a raised muscle is inside its range), then the sessions, then the
  // fine print.
  test('the open breakdown: the recovery, this week with the intent and its range, the sessions, the fine print, in that order', () => {
    const tree = render({ roles: BICEPS_FOCUS, weekFigures: WEEK, selectedMuscle: 'biceps' });
    const all = texts(tree);
    const idx = (label) => all.indexOf(label);
    expect(idx('Recovery')).toBeGreaterThanOrEqual(0);
    expect(idx('This week so far')).toBeGreaterThan(idx('Recovery'));
    expect(idx('In your plan')).toBeGreaterThan(idx('This week so far'));
    expect(idx('Higher range for a focus')).toBeGreaterThan(idx('In your plan'));
    expect(idx('Workouts counted')).toBeGreaterThan(idx('Higher range for a focus'));
    expect(idx('How this is worked out')).toBeGreaterThan(idx('Workouts counted'));
    expect(idx('Based on')).toBeGreaterThan(idx('How this is worked out'));
    expect(all).toContain('27');
    expect(all).toContain('20 as the main muscle, 14 from other exercises that help it (each counted as half)');
    expect(all).toContain('20 to 30 sets a week');
  });

  test('the clock is the muscle\'s own and differs from back\'s: biceps about 2 days, an estimate with a range', () => {
    const bicepsLines = muscleRecoveryDetailLines(ROWS[2], false, null, { role: 'standard', week: null, nowMs: NOW });
    const clock = bicepsLines.find((l) => l.label === 'Recovery clock').value;
    // RE-ANCHORED D224: the usual time to read as ready, in hours.
    expect(clock).toMatch(/^Biceps are usually estimated ready about 43 hours \(range 32 to 54 hours\)/);
    expect(clock).toMatch(/Muscles differ: back is usually estimated ready about 54 hours/);
  });

  test('without roles and week figures the breakdown lines are exactly what they were, and the panel has no week section', () => {
    const plain = muscleRecoveryDetailLines(ROWS[2], false, null);
    // The muscle, one counted session (labelled by its date), and what the estimate is based on.
    expect(plain.map((l) => l.label)).toEqual(['Muscle', expect.any(String), 'Based on']);
    expect(plain.some((l) => l.label === 'Recovery clock')).toBe(false);
    const all = texts(render({ selectedMuscle: 'quads' }));
    expect(all).not.toContain('This week so far');
    expect(all).not.toContain('In your plan');
    expect(all).toContain('Estimated ready');
  });

  test('nothing here blames or instructs, and no row carries an em dash (D204)', () => {
    const tree = render({ roles: BICEPS_FOCUS, weekFigures: WEEK, selectedMuscle: 'biceps' });
    const printed = texts(tree).join(' | ');
    expect(printed).not.toMatch(/too much|overtrain|near the limit|you should|consider|take it easy/i);
    expect(printed).not.toContain('—');
  });
});

// D223 (founder 2026-10-11, on the open Abs detail: "This data for muscles recovery looks
// horrendous, redesign this areas make it understandable, readable and slick.") and its correction
// the same day ("FOLLOW THE STYLE IN THE APP!!!! Do not free flow other formats and styles!!! No
// pills or anything else!"; "'More than most studies' etc what the heck is that meant to mean to a
// human"). Pins: the detail is the app's section labels (SectionLabel) and label and value rows,
// each value a few plain words; no pill, no drawn chart, no colour of its own; the ready time is
// the one the row states; nothing says "studies"; nothing is clamped to one line.
describe('D223: the open detail is the app\'s own rows, in plain words', () => {
  const { MuscleDetail } = require('../MuscleRecoveryList');
  const SectionLabel = require('../SectionLabel').default;
  const HOUR_MS = 60 * 60 * 1000;
  const ABS = {
    muscle: 'abs', recoveredPercent: 19, status: 'recovering', readyAtMs: NOW + 20 * HOUR_MS, basis: 'time_and_volume',
    contributingSessions: [{ workoutId: 'w-a', endMs: NOW - 4 * HOUR_MS, sets: 3, hoursT: 26 }],
  };
  const ABS_WEEK = { credit: 3, direct: 3, indirect: 0, sessionCredit: 3, sessionDirect: 3 };
  function detail(props) {
    let tree;
    act(() => {
      tree = create(<MuscleDetail muscle="abs" entry={ABS} role="standard" week={ABS_WEEK} nowMs={NOW} {...props} />);
    });
    return tree;
  }

  test('the sections are the app\'s own section labels, in order', () => {
    const tree = detail();
    const titles = tree.root.findAllByType(SectionLabel).map((n) => n.props.children);
    expect(titles).toEqual(['Recovery', 'This week so far', 'Workouts counted', 'How this is worked out']);
    expect(texts(tree)).toContain('Stomach and sides');
  });

  test('no pill, no drawn bar, no colour of its own: every view is layout or the panel itself', () => {
    const tree = detail({ role: 'focus', week: { credit: 27, direct: 20, indirect: 14, sessionCredit: 13.5, sessionDirect: 10 } });
    const views = tree.root.findAll((n) => typeof n.type === 'string' && n.type !== 'Text');
    const styled = (n) => [].concat(n.props.style).flat(Infinity).filter(Boolean);
    for (const v of views) {
      for (const st of styled(v)) {
        expect(st.borderRadius === radius.full).toBe(false);
        expect(st.position).not.toBe('absolute');
        if (st.backgroundColor) expect(st.backgroundColor).toBe(THEME.colors.surface2);
      }
    }
  });

  // D224: the ready time is the one the row above states, in the same words.
  test('recovery: the ready time, when it was trained, the range, and the usual times', () => {
    const tree = detail();
    const w = readyWindow(ABS.contributingSessions, NOW);
    const clause = readyByClause(w.readyAtMs, NOW);
    expect(rowValue(tree, 'Estimated ready')).toBe(`${clause.charAt(0).toUpperCase()}${clause.slice(1)}`);
    expect(rowValue(tree, 'Last trained')).toBe('4 hours ago');
    expect(rowValue(tree, 'Could be ready')).toMatch(/^In \d+ to \d+ hours$/);
    expect(rowValue(tree, 'Usually takes')).toMatch(/^About \d+ hours after 6 sets$/);
    expect(rowValue(tree, 'Back usually takes')).toBe('About 54 hours');
    expect(muscleRecoveryRowMeta({ ...ABS, readyAtMs: w.readyAtMs }, NOW, NOW - 4 * HOUR_MS)).toMatch(new RegExp(`^Ready ${clause} ·`));
  });

  test('this week: the sets, what they are made of, where they sit and the range, the most in one session', () => {
    const tree = detail();
    expect(rowValue(tree, 'Sets so far')).toBe('3');
    expect(rowValue(tree, 'Made up of')).toBe('3 as the main muscle');
    expect(rowValue(tree, 'Range it falls in')).toBe('Holds your size');
    expect(rowValue(tree, 'Usual range for growth')).toBe('10 to 20 sets a week');
    expect(rowValue(tree, 'Most in one workout')).toBe('3 sets');
    expect(rowValue(tree, 'Note')).toBeUndefined();
    const above = detail({ week: { credit: 14, direct: 12, indirect: 4, sessionCredit: 14, sessionDirect: 12 } });
    expect(rowValue(above, 'Made up of')).toBe('12 as the main muscle, 4 from other exercises that help it (each counted as half)');
    expect(rowValue(above, 'Note')).toMatch(/^More than about 11 sets in one session\. /);
  });

  test('no sets this week reads "None yet"; no counted session leaves out the timing and the sessions', () => {
    expect(rowValue(detail({ week: null }), 'Sets so far')).toBe('None yet');
    const none = detail({ entry: null });
    const all = texts(none);
    expect(all).not.toContain('Estimated ready');
    expect(all).not.toContain('Workouts counted');
    expect(all).not.toContain('Sessions counted');
    expect(all).not.toContain('Based on');
    expect(rowValue(none, 'Usually takes')).toMatch(/^About \d+ hours after 6 sets$/);
  });

  test('plain words: nothing says "studies" or "research", nothing instructs, no em dash', () => {
    const tree = detail({ role: 'focus', week: { credit: 27, direct: 20, indirect: 14, sessionCredit: 13.5, sessionDirect: 10 } });
    const printed = texts(tree).join(' | ');
    expect(printed).not.toMatch(/stud(y|ies)|research|evidence/i);
    expect(printed).not.toMatch(/you should|consider|take it easy/i);
    expect(printed).not.toContain('—');
  });

  test('every text wraps at the largest text size: nothing in the detail is clamped to one line', () => {
    const tree = detail({ role: 'focus', week: { credit: 27, direct: 20, indirect: 14, sessionCredit: 13.5, sessionDirect: 10 } });
    const clamped = tree.root.findAllByType(Text).filter((n) => n.props.numberOfLines != null || n.props.adjustsFontSizeToFit);
    expect(clamped).toHaveLength(0);
  });

  test('the "Next in your plan" card opens the same detail, with the basis and splits the list uses', () => {
    const NextInPlanCard = require('../NextInPlanCard').default;
    const card = {
      title: 'Next in your plan: Core', musclesLine: 'Abs.', sessionLine: null,
      muscles: [{ muscle: 'abs', name: 'Abs', text: 'estimated recovered by tomorrow', a11y: 'Abs', role: 'standard', entry: ABS }],
    };
    let tree;
    act(() => {
      tree = create(<NextInPlanCard card={card} nowMs={NOW} weekByMuscle={{ abs: ABS_WEEK }} learnedSpeed sessionSplits={{ abs: { 'w-a': { main: 3, helped: 0 } } }} />);
    });
    act(() => { tree.root.findAll((n) => n.props?.accessibilityState?.expanded === false && n.props?.onPress)[0].props.onPress(); });
    act(() => { tree.root.findAll((n) => n.props?.accessibilityLabel === 'Abs' && n.props?.onPress)[0].props.onPress(); });
    const all = texts(tree);
    expect(all).toEqual(expect.arrayContaining(['Recovery', 'This week so far', 'Workouts counted', 'How this is worked out']));
    expect(all).toContain('Time, sets and your recovery speed');
    // RE-PINNED (LOC-866, F-432): read through the row's spoken label (the value is drawn as figure and unit).
    const session = tree.root.findAll((n) => typeof n.type === 'string' && /, 3 sets as the main muscle worked$/.test(n.props?.accessibilityLabel || ''));
    expect(session.length).toBeGreaterThan(0);
  });
});
