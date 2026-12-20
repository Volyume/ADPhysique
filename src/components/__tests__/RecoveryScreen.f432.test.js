/**
 * F-432 (LOC-866, LOC-855 piece 9): the Recovery screen.
 *
 * The register found: "estimated recovered" repeated in the value column of every row of the
 * "Next in your plan" card (five times), caps group headers ("STILL RECOVERING . 4") that
 * repeated the counts the answer line already gives, a unique underlined "Show details" link,
 * a bare unstyled "still to do" list, and values overlapping labels at 200% text.
 *
 * The REAL NextInPlanCard and MuscleRecoveryList are rendered (with the real nextInPlan
 * builder), and the sources are read for the parts that cannot be seen in a tree. Fails on
 * the code before this change (rows read "estimated recovered ..."; headers read "Label . N").
 */
import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';
import fs from 'fs';
import path from 'path';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: (sel) => sel({ user: { id: 'u1' }, accessibility: { reduceMotion: true } }),
}));

import NextInPlanCard from '../NextInPlanCard';
import MuscleRecoveryList from '../MuscleRecoveryList';
import { buildNextInPlanCard } from '../../lib/recovery/nextInPlan';

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', '..', rel), 'utf8');
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 8, 23, 12, 0, 0).getTime();

const texts = (tree) => tree.root.findAllByType(Text).map((n) => [].concat(n.props.children).join('').replace(/ /g, ' '));
const render = (el) => { let tree; act(() => { tree = create(el); }); return tree; };
// Design round 4 (2026-12-20, X-013): the card's muscle rows sit behind a "Muscle by muscle" row that opens in place, so a test
// that reads the rows opens it first.
const openRows = (tree) => {
  act(() => { tree.root.findAll((n) => n.props?.accessibilityState?.expanded === false && n.props?.onPress)[0].props.onPress(); });
};

const MAP = {
  chest: { muscle: 'chest', status: 'recovering', recoveredPercent: 70, readyAtMs: NOW + DAY, lastSessionEndMs: NOW - DAY, basis: 'time_and_volume', contributingSessions: [] },
  back: { muscle: 'back', status: 'recovered', recoveredPercent: 100, readyAtMs: null, lastSessionEndMs: NOW - 3 * DAY, basis: 'time_and_volume', contributingSessions: [] },
  biceps: { muscle: 'biceps', status: 'recovered', recoveredPercent: 100, readyAtMs: null, lastSessionEndMs: NOW - 3 * DAY, basis: 'time_and_volume', contributingSessions: [] },
  triceps: { muscle: 'triceps', status: 'recovering', recoveredPercent: 60, readyAtMs: NOW + 5 * 3600 * 1000, lastSessionEndMs: NOW - DAY, basis: 'time_and_volume', contributingSessions: [] },
};
const POSITION = { nextSession: { routineId: 'r1', name: 'Upper B' }, sessions: [{ routineId: 'r1', name: 'Upper B', order: 1 }] };
const card = buildNextInPlanCard({
  position: POSITION,
  plannedSetsByRoutine: { r1: { chest: 8, back: 8, biceps: 6, triceps: 6 } },
  recoveryMap: MAP,
  nowMs: NOW,
  routineNamesById: { r1: 'Upper B' },
});

describe('F-432 "estimated recovered" is said once on the card', () => {
  test('the builder gives each row its own figure and the card one heading', () => {
    expect(card.rowsHeading).toBe('Estimated recovered');
    for (const m of card.muscles) {
      // The whole sentence stays as the written record and the spoken name.
      expect(m.text).toMatch(/^estimated recovered|^No recent session/);
      expect(m.a11y).toContain(m.name);
      if (m.recent) expect(m.figure).not.toMatch(/estimated recovered/);
    }
    expect(card.muscles.find((m) => m.muscle === 'back').figure).toBe('now');
    expect(card.muscles.find((m) => m.muscle === 'chest').figure).toBe('by tomorrow afternoon'.replace('afternoon', new Date(NOW + DAY).getHours() < 12 ? 'morning' : (new Date(NOW + DAY).getHours() < 17 ? 'afternoon' : 'evening')));
  });

  test('the rendered card shows the heading once and no row repeats the phrase', () => {
    const tree = render(<NextInPlanCard card={card} nowMs={NOW} />);
    openRows(tree);
    const all = texts(tree);
    expect(all.filter((t) => t === 'Estimated recovered')).toHaveLength(1);
    expect(all.filter((t) => /^estimated recovered/i.test(t) && t !== 'Estimated recovered')).toEqual([]);
    // The rows' own figures are there, beside the muscle names.
    expect(all).toEqual(expect.arrayContaining(['Chest', 'Back', 'Biceps', 'Triceps', 'now']));
    // The session line still says it, as the card's sub line.
    expect(card.sessionLine).toMatch(/estimated recovered/);
  });

  test('a name and its figure are one LabelValueRow (they restack at large text, never overlap)', () => {
    const tree = render(<NextInPlanCard card={card} nowMs={NOW} />);
    openRows(tree);
    const rows = tree.root.findAll((n) => typeof n.type === 'string' && /^Back, now$/.test(n.props?.accessibilityLabel || ''));
    expect(rows.length).toBeGreaterThan(0);
    const src = code(read('components/NextInPlanCard.js'));
    expect(src).toMatch(/<LabelValueRow label=\{line\.name\}/);
    expect(src).not.toMatch(/minWidth: 88/);
    expect(src).not.toMatch(/TouchableOpacity/);
  });
});

describe('F-432 the muscle list headers and the details action', () => {
  const ROWS = [
    { muscle: 'quads', recoveredPercent: 64, status: 'recovering', readyAtMs: NOW + 2 * DAY, lastSessionEndMs: NOW - 2 * DAY, basis: 'time_and_volume', contributingSessions: [] },
    { muscle: 'biceps', recoveredPercent: 96, status: 'recovered', readyAtMs: null, lastSessionEndMs: NOW - 3 * DAY, basis: 'time_and_volume', contributingSessions: [] },
  ];

  test('headers are sentence-case titles with no printed count (the answer line has the counts)', () => {
    const tree = render(<MuscleRecoveryList rows={ROWS} nowMs={NOW} freshness={{}} />);
    const all = texts(tree);
    // RE-PINNED 2026-12-20 (third-round X-013): the answer sentence is gone, so each header prints its count.
    expect(all).toContain('Still recovering · 1');
    expect(all).toContain('Recovered · 1');
    const spoken = tree.root.findAll((n) => n.props?.accessibilityRole === 'header' && typeof n.type === 'string').map((n) => n.props.accessibilityLabel);
    expect(spoken).toEqual(expect.arrayContaining(['Still recovering, 1 muscle', 'Recovered, 1 muscle']));
    const src = code(read('components/MuscleRecoveryList.js'));
    expect(src).not.toMatch(/overline/);
  });

  test('"Show details" is the shared tertiary text action, not a one-off underlined link', () => {
    const src = code(read('components/MuscleRecoveryList.js'));
    // Re-pinned 2026-12-20 (design round 4, X-013): the disclosure is a NavRow, the panel's last row.
    expect(src).toMatch(/<NavRow/);
    expect(src).not.toMatch(/textDecorationLine/);
    expect(src).not.toMatch(/TouchableOpacity/);
    const tree = render(<MuscleRecoveryList rows={ROWS} nowMs={NOW} freshness={{}} />);
    const link = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Show details for the recovered muscles' && typeof n.props.onPress === 'function');
    expect(link.length).toBeGreaterThan(0);
  });

  test('a row\'s name and percent, and each breakdown fact, are LabelValueRows', () => {
    const src = code(read('components/MuscleRecoveryList.js'));
    expect((src.match(/<LabelValueRow/g) || []).length).toBeGreaterThanOrEqual(2);
    expect(src).not.toMatch(/justifyContent: 'space-between'/);
  });
});

describe('F-432 the still-to-do list and the cards use the shared panel', () => {
  test('ReadinessCards draws the still-to-do list in a titled panel and has no box border or overline', () => {
    const src = code(read('components/ReadinessCards.js'));
    // RE-POINTED 2026-12-19 (design pass round 2): the list is a ruled part of the answer's one panel.
    expect(src).toMatch(/<Card style=\{styles\.answerBlock\}>[\s\S]*Still to do this plan week/);
    expect(src).toMatch(/<Type role="label">Still to do this plan week<\/Type>/);
    expect(src).not.toMatch(/overline/);
    expect(src).not.toMatch(/borderWidth: 1/);
  });

  test('the Recovery screen takes its side padding from the page token', () => {
    const src = code(read('screens/RecoveryScreen.js'));
    expect(src).toMatch(/usePageSide\(\)/);
    expect(src).not.toMatch(/screenPadding/);
  });
});
