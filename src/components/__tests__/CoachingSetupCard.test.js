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
  it('on a page coaching has closed it is one plain line with nothing to press', () => {
    const onPress = jest.fn();
    for (const surface of ['checkin', 'targets', 'goal_setup', 'coach_output', 'meal_plan']) {
      let tree;
      act(() => { tree = create(<CoachingSetupCard surface={surface} onPress={onPress} />); });
      expect(new Set(texts(tree))).toEqual(new Set([COACHING_SETUP_COPY.closedNote]));
      expect(tree.root.findAll((n) => n.props.accessibilityRole === 'button')).toHaveLength(0);
    }
  });

  it('on Today, Nutrition, the challenge and any surface it does not know it draws nothing', () => {
    for (const surface of ['home', 'nutrition', 'challenge', 'unknown', undefined]) {
      let tree;
      act(() => { tree = create(<CoachingSetupCard surface={surface} onPress={() => {}} />); });
      expect(tree.toJSON()).toBeNull();
    }
  });
});
