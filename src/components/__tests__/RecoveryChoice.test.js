/** RecoveryChoice (founder order, 26 Dec 2026): one line, one tap, no dialog; a failure says the plan has not changed. */
// eslint-disable-next-line no-unused-vars -- the JSX below needs it
import React from 'react';
import TestRenderer from 'react-test-renderer';

const mockShow = jest.fn();
const mockKeep = jest.fn();
const mockTake = jest.fn();
jest.mock('../Toast', () => ({ useToast: () => ({ show: mockShow }) }));
jest.mock('../Button', () => 'Button');
jest.mock('../Type', () => 'Type');
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: (pick) => pick({ user: { id: 'u1' }, userProfile: {} }) }));
jest.mock('../../lib/keepBuilding', () => ({ keepBuilding: (...a) => mockKeep(...a), takeRecoveryWeek: (...a) => mockTake(...a) }));

import RecoveryChoice from '../RecoveryChoice';

const draw = (choice, props = {}) => {
  let tree;
  TestRenderer.act(() => { tree = TestRenderer.create(<RecoveryChoice choice={choice} {...props} />); });
  return tree;
};
const titles = (tree) => tree.root.findAllByType('Button').map((b) => b.props.title);
beforeEach(() => { mockShow.mockReset(); mockKeep.mockReset(); mockTake.mockReset(); });

test('nothing to choose draws nothing', () => expect(draw(null).toJSON()).toBeNull());

test('one button before the planned recovery week, the other while building on', () => {
  expect(titles(draw({ line: 'a', coachLine: 'b', keep: true, take: false }))).toEqual(['Keep building']);
  expect(titles(draw({ line: 'a', coachLine: 'b', keep: false, take: true }))).toEqual(['Take recovery week']);
});

test('a tap acts at once and the screen reads its block again', async () => {
  mockKeep.mockResolvedValue(true);
  const onChanged = jest.fn();
  const tree = draw({ line: 'a', keep: true }, { onChanged });
  await TestRenderer.act(async () => { await tree.root.findByType('Button').props.onPress(); });
  expect(mockKeep).toHaveBeenCalledWith('u1');
  expect(mockShow).toHaveBeenCalledWith('Your block keeps building', { variant: 'success' });
  expect(onChanged).toHaveBeenCalledTimes(1);
});

test.each([['refused', () => mockTake.mockResolvedValue(false)], ['thrown', () => mockTake.mockRejectedValue(new Error('db'))]])('%s: says nothing changed', async (_n, arrange) => {
  arrange();
  const onChanged = jest.fn();
  const tree = draw({ line: 'a', take: true }, { onChanged });
  await TestRenderer.act(async () => { await tree.root.findByType('Button').props.onPress(); });
  expect(mockShow).toHaveBeenCalledWith('That did not save, so your plan has not changed. Please try again.', { variant: 'warning' });
  expect(onChanged).not.toHaveBeenCalled();
});
