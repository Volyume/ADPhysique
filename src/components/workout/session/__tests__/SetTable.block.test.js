/**
 * Owner polish 18 Dec 2026: set rows that are highlighted (finished, or the one being done) and touch read as ONE
 * block: only the block's outer corners are round and a hairline sits between its rows. SetTable names each row's
 * place in its block; SetRow draws the corners from it.
 */
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

import { create, act } from 'react-test-renderer';
import SetTable from '../SetTable';
import SetRow from '../SetRow';

const row = (id, check) => ({ id, marker: id, check, wells: [] });

function edges(checks) {
  let tree;
  act(() => { tree = create(<SetTable kind="strength" rows={checks.map((c, i) => row(`s${i}`, c))} />); });
  return tree.root.findAllByType(SetRow).map((r) => r.props.blockEdge);
}

describe('set rows that touch form one block', () => {
  test('three finished sets then the current one are first, middle, middle, last', () => {
    expect(edges(['logged', 'logged', 'logged', 'next', 'pending'])).toEqual(['first', 'middle', 'middle', 'last', undefined]);
  });
  test('a lone finished set rounds all its corners, and a gap splits two blocks', () => {
    expect(edges(['logged', 'pending', 'logged', 'next'])).toEqual(['single', undefined, 'first', 'last']);
  });
});
