/**
 * Pins the calm coaching-setup offer (founder brief 2026-10-19, coaching-first
 * onboarding with an optional quick start; F-262, 11 Dec 2026: one quiet row on
 * the Coach screen only): it shows the copy from src/lib/coachingSetup.js and
 * the one row fires onPress. A closed page shows one plain line, anything else
 * nothing.
 */
import { create, act } from 'react-test-renderer';
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium', Heavy: 'Heavy' },
  NotificationFeedbackType: { Success: 'Success', Warning: 'Warning', Error: 'Error' },
}));

import CoachingSetupCard from '../CoachingSetupCard';
import CoachingPausedCard from '../CoachingPausedCard';
import EmptyState from '../EmptyState';
import { PAUSE_COPY } from '../../lib/coachingPause';
import { COACHING_SETUP_COPY } from '../../lib/coachingSetup';

function texts(tree) {
  return tree.root.findAll((n) => typeof n.type === 'string' ? false : n.props.children !== undefined && typeof n.props.children === 'string')
    .map((n) => n.props.children);
}

describe('CoachingSetupCard', () => {
  it('on the Coach screen it is one quiet row: the title, one calm line, no body and no button', () => {
    let tree;
    act(() => { tree = create(<CoachingSetupCard surface="coach_home" onPress={() => {}} />); });
    const all = texts(tree);
    expect(all).toContain(COACHING_SETUP_COPY.title);
    expect(all).toContain(COACHING_SETUP_COPY.compact);
    expect(all).not.toContain('Not now');
    expect(tree.root.findAll((n) => n.props.testID === 'coaching-setup-card')).toHaveLength(0);
  });

  it('is labelled for screen readers and fires onPress once', () => {
    const onPress = jest.fn();
    let tree;
    act(() => { tree = create(<CoachingSetupCard surface="coach_home" onPress={onPress} />); });
    const row = tree.root.find((n) => n.props.accessibilityLabel === "Coaching isn't set up yet. Set up coaching" && typeof n.props.onPress === 'function');
    act(() => { row.props.onPress(); });
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  // F-262: the offer is made on the Coach screen row only.
  // RE-PINNED (design audit r8 V-054, lead ruling): a closed page was one plain line with nothing to press, a dead end.
  // It is the kit empty state now with ONE action that opens setup (the offer is still not repeated on Today,
  // Nutrition or the challenge, below); with no navigation passed it keeps the plain line.
  it('on a page coaching has closed it is the empty state with one action that opens setup', () => {
    for (const surface of ['checkin', 'targets', 'goal_setup', 'coach_output', 'meal_plan']) {
      const onPress = jest.fn();
      let tree;
      act(() => { tree = create(<CoachingSetupCard surface={surface} onPress={onPress} />); });
      expect(texts(tree)).toEqual(expect.arrayContaining([COACHING_SETUP_COPY.gateTitle, COACHING_SETUP_COPY.gateText]));
      const buttons = tree.root.findAll((n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function');
      expect(buttons.length).toBeGreaterThan(0);
      act(() => { buttons[0].props.onPress(); });
      expect(onPress).toHaveBeenCalledTimes(1);
    }
  });

  it('a closed page with no navigation passed keeps the plain line and nothing to press', () => {
    let tree;
    act(() => { tree = create(<CoachingSetupCard surface="checkin" />); });
    expect(texts(tree)).toContain(COACHING_SETUP_COPY.closedNote);
    expect(tree.root.findAll((n) => n.props.accessibilityRole === 'button')).toHaveLength(0);
  });

  it('on Today, Nutrition, the challenge and any surface it does not know it draws nothing', () => {
    for (const surface of ['home', 'nutrition', 'challenge', 'unknown', undefined]) {
      let tree;
      act(() => { tree = create(<CoachingSetupCard surface={surface} onPress={() => {}} />); });
      expect(tree.toJSON()).toBeNull();
    }
  });
});

// Usability round one, R2-1 (2026-12-20): one look for "not set up" and "paused". A sub-screen's paused page is the same kit
// EmptyState the not-set-up page is (small bold heading, plain line, one primary button, no card); the Coach tab's root draws
// it as the hero card its own not-set-up state uses. The copy is src/lib/coachingPause.js's.
describe('R2-1: the paused page and the not-set-up page are one component', () => {
  it('a sub-screen draws the kit EmptyState with the primary Resume button and the pause copy', () => {
    const onResume = jest.fn();
    let tree;
    act(() => { tree = create(<CoachingPausedCard pausedAt="2026-12-14T09:00:00.000Z" onResume={onResume} />); });
    const empties = tree.root.findAllByType(EmptyState);
    expect(empties).toHaveLength(1);
    expect(empties[0].props.title).toBe(PAUSE_COPY.title);
    expect(empties[0].props.primary).toBe(true);
    expect(empties[0].props.actionLabel).toBe(PAUSE_COPY.resume);
    act(() => empties[0].props.onAction());
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('the not-set-up gate draws the same EmptyState, primary, so both pages share one heading role and button', () => {
    let tree;
    act(() => { tree = create(<CoachingSetupCard surface="checkin" onPress={() => {}} />); });
    const empties = tree.root.findAllByType(EmptyState);
    expect(empties).toHaveLength(1);
    expect(empties[0].props.primary).toBe(true);
  });

  it('the Coach tab root (hero) is a card with the same heading and one primary button, and no EmptyState', () => {
    const onResume = jest.fn();
    let tree;
    act(() => { tree = create(<CoachingPausedCard hero testID="coach-paused" pausedAt="2026-12-14T09:00:00.000Z" onResume={onResume} />); });
    expect(tree.root.findAllByType(EmptyState)).toHaveLength(0);
    expect(JSON.stringify(tree.toJSON())).toContain('Coaching is paused');
    const resume = tree.root.findAll((n) => n.props.testID === 'coach-paused-resume' && typeof n.props.onPress === 'function');
    expect(resume.length).toBeGreaterThan(0);
    act(() => resume[resume.length - 1].props.onPress());
    expect(onResume).toHaveBeenCalledTimes(1);
  });
});
