/**
 * PlannedMealsLine (D231, app layout rework batch 3): the Diary's ONE
 * planned-meals line, "3 planned meals · Mark all eaten · Clear".
 *
 * What this suite pins, and why each pin is written to fail:
 *  - The count reads "1 planned meal" for one and "N planned meals" for the
 *    rest, and the line is absent for none. (The banner it replaces read "N
 *    planned meals for this day.")
 *  - "Mark all eaten" is offered only when the caller says the day can have
 *    been eaten (`canMarkEaten`); a future day gets the count and Clear only.
 *  - Both actions are buttons at a 48 dp minimum height, each calling its own
 *    handler; "Mark all eaten" is its own spoken name with a hint that says
 *    what it does.
 *  - The middle dots are separators only: hidden from a screen reader.
 *  - Ink only: the line draws nothing in the brand amber (one amber on the
 *    Diary, the scan button).
 */
// RE-POINTED (kit pass on the tab roots): the component now draws the kit Button, which loads the haptics
// module; the native module is mocked here as every other Button-drawing suite does.
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

import { create, act } from 'react-test-renderer';
import PlannedMealsLine, { plannedMealsText } from '../PlannedMealsLine';
import { colors, fontSize } from '../../../styles/theme';
import { buttonDrawnHeight } from '../../Button';
import { touchTarget } from '../../../styles/layout';

const textOf = (node) => (typeof node === 'string' ? node : (node.children ?? []).map(textOf).join(''));
const visibleText = (tree) => tree.toJSON() == null ? '' : textOf(tree.toJSON());

describe('plannedMealsText', () => {
  test('"1 planned meal" for one, "N planned meals" otherwise', () => {
    expect(plannedMealsText(1)).toBe('1 planned meal');
    expect(plannedMealsText(2)).toBe('2 planned meals');
    expect(plannedMealsText(3)).toBe('3 planned meals');
  });
});

describe('PlannedMealsLine', () => {
  test('renders nothing for no planned meals', () => {
    expect(create(<PlannedMealsLine count={0} onMarkAllEaten={() => {}} onClear={() => {}} />).toJSON()).toBeNull();
  });

  // RE-POINTED: the two actions are the kit's compact outlined buttons now, so the middle dots between bare words are gone.
  test('reads the count, "Mark all eaten" and "Clear"', () => {
    const tree = create(<PlannedMealsLine count={3} onMarkAllEaten={() => {}} onClear={() => {}} />);
    expect(visibleText(tree)).toBe('3 planned mealsMark all eatenClear');
  });

  test('a future day: the count and Clear, no "Mark all eaten"', () => {
    const tree = create(<PlannedMealsLine count={2} canMarkEaten={false} onMarkAllEaten={() => {}} onClear={() => {}} />);
    expect(visibleText(tree)).toBe('2 planned mealsClear');
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Mark all eaten')).toHaveLength(0);
  });

  // RE-POINTED: the drawn button is compact; its 48 dp is reached through the hit area the kit Button adds.
  test('each action is a 48 dp button that calls its own handler', () => {
    const onMarkAllEaten = jest.fn();
    const onClear = jest.fn();
    const tree = create(<PlannedMealsLine count={1} onMarkAllEaten={onMarkAllEaten} onClear={onClear} />);
    const mark = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === 'Mark all eaten' && typeof n.props?.onPress === 'function')[0];
    const clear = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === 'Clear the planned meals' && typeof n.props?.onPress === 'function')[0];
    [mark, clear].forEach((b) => {
      expect(b.props.accessibilityRole).toBe('button');
      const slop = b.props.hitSlop ?? { top: 0, bottom: 0 };
      // A compact button draws shorter than 48 and makes up the difference in its touch area.
      expect(buttonDrawnHeight('sm', fontSize) + slop.top + slop.bottom).toBeGreaterThanOrEqual(touchTarget.minimum);
    });
    expect(mark.props.accessibilityHint).toBe('Marks every planned meal on this day as eaten.');
    act(() => { mark.props.onPress(); });
    expect(onMarkAllEaten).toHaveBeenCalledTimes(1);
    expect(onClear).not.toHaveBeenCalled();
    act(() => { clear.props.onPress(); });
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  // RE-POINTED: the dots are gone with the bare words, so there is no separator left to hide.
  test('no separator dots are drawn between the actions', () => {
    const tree = create(<PlannedMealsLine count={2} onMarkAllEaten={() => {}} onClear={() => {}} />);
    const dots = tree.root.findAll((n) => n.type === 'Text' && [].concat(n.props.children ?? []).join('') === '·');
    expect(dots).toHaveLength(0);
  });

  test('draws nothing in the brand amber', () => {
    const tree = create(<PlannedMealsLine count={2} onMarkAllEaten={() => {}} onClear={() => {}} />);
    const json = JSON.stringify(tree.toJSON());
    expect(json).not.toContain(colors.primary);
    expect(json).not.toContain(colors.primaryBg);
  });
});
