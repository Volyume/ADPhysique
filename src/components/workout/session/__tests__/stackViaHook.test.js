/**
 * LOC-970's exercise detail and logger header stack through the one shared switch (LOC-1017 rebuild, LOC-1054).
 *
 * `useLargeText` (exerciseDetail/parts.js) and ExerciseHeader used to type their own 1.3. They now read
 * `hooks/useStackAtLargeText`; this pins that the answer follows the hook at the same threshold as before
 * (1.29 side by side, 1.3 and 2.0 stacked), and the guard test pins that no file types a number of its own.
 */
import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';

const mockStack = jest.fn();
jest.mock('../../../../hooks/useStackAtLargeText', () => ({
  __esModule: true,
  default: (...a) => mockStack(...a),
}));

const { useLargeText } = require('../../exerciseDetail/parts');

function Probe() {
  return <Text>{String(useLargeText())}</Text>;
}
const read = () => {
  let tree;
  act(() => { tree = create(<Probe />); });
  return tree.root.findByType(Text).props.children;
};

test('useLargeText is the shared switch, not its own number', () => {
  mockStack.mockReturnValue(true);
  expect(read()).toBe('true');
  mockStack.mockReturnValue(false);
  expect(read()).toBe('false');
});

test('the shared switch keeps the 1.3 threshold', () => {
  const { stackAtFontScale } = jest.requireActual('../../../../hooks/useStackAtLargeText');
  expect(stackAtFontScale(1.29)).toBe(false);
  expect(stackAtFontScale(1.3)).toBe(true);
  expect(stackAtFontScale(2.0)).toBe(true);
});
