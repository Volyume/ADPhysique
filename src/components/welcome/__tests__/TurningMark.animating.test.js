/**
 * TurningMark: starting and stopping the turning picture never leaves a refused promise unanswered.
 *
 * Sentry VOLYUME-3F (4.7.3, build 3604): "Call to function 'ExpoImage.stopAnimating' has been rejected ... Unable
 * to find the class expo.modules.image.ExpoImageViewWrapper view with tag 278", an unhandled rejection three seconds
 * after launch. The mark asked the picture to stop as soon as it mounted, before the phone had the view, and
 * nothing answered the refusal. The picture has autoplay off, so there is nothing to stop until it has started.
 */
import React from 'react';
import { act, create } from 'react-test-renderer';

const mockStart = jest.fn();
const mockStop = jest.fn();
let mockReaction = null;

jest.mock('react-native-reanimated', () => {
  const base = jest.requireActual('../../../../__mocks__/react-native-reanimated.js');
  return {
    ...base,
    runOnJS: (fn) => fn,
    useAnimatedReaction: (prepare, react) => { mockReaction = { prepare, react }; },
  };
});
jest.mock('expo-image', () => {
  const ReactLocal = require('react');
  const { View } = require('react-native');
  const Image = ReactLocal.forwardRef((props, ref) => {
    ReactLocal.useImperativeHandle(ref, () => ({ startAnimating: mockStart, stopAnimating: mockStop }));
    return <View testID="picture" />;
  });
  return { Image };
});
jest.mock('../../../hooks/useTheme', () => () => ({ resolvedTheme: 'dark' }));

import TurningMark from '../TurningMark';

const refused = () => {
  const p = Promise.reject(new Error("Call to function 'ExpoImage.stopAnimating' has been rejected."));
  p.answered = jest.spyOn(p, 'catch');
  return p;
};
const props = (over = {}) => ({ size: 200, still: false, paused: false, clock: { value: 0 }, ready: { value: false }, ...over });
const beginTurning = async () => { await act(async () => { mockReaction.react(true, false); }); };
const mount = async (over) => {
  let tree;
  await act(async () => { tree = create(<TurningMark {...props(over)} />); });
  return tree;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockReaction = null;
});

test('nothing is stopped on mount: the picture does not play until it is started', async () => {
  mockStop.mockImplementation(refused);
  await mount();
  expect(mockStop).not.toHaveBeenCalled();
  expect(mockStart).not.toHaveBeenCalled();
});

test('a refused start is answered, and so is the stop that follows', async () => {
  const starts = [];
  const stops = [];
  mockStart.mockImplementation(() => { const p = refused(); starts.push(p); return p; });
  mockStop.mockImplementation(() => { const p = refused(); stops.push(p); return p; });
  const tree = await mount();
  await beginTurning();
  expect(mockStart).toHaveBeenCalledTimes(1);
  expect(starts[0].answered).toHaveBeenCalledTimes(1);

  await act(async () => { tree.update(<TurningMark {...props({ paused: true })} />); });
  expect(mockStop).toHaveBeenCalledTimes(1);
  expect(stops[0].answered).toHaveBeenCalledTimes(1);
});

test('a refusal thrown at once does not break the screen', async () => {
  mockStart.mockImplementation(() => { throw new Error('no view'); });
  const tree = await mount();
  await beginTurning();
  expect(tree.root.findAllByProps({ testID: 'picture' }).length).toBeGreaterThan(0);
});

test('Reduce Motion: the picture is never started', async () => {
  await mount({ still: true });
  await beginTurning();
  expect(mockStart).not.toHaveBeenCalled();
  expect(mockStop).not.toHaveBeenCalled();
});
