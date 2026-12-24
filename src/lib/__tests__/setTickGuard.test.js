import { touchOf, isRepeatTouch, REPEAT_TOUCH_MS, REPEAT_TOUCH_DP } from '../setTickGuard';

const press = (timestamp, pageY) => ({ nativeEvent: { timestamp, pageY } });
const logged = touchOf(press(1000, 480));

describe('setTickGuard: one touch logs one set', () => {
  test.each([100, 200, 400, 700])('a second tap on the same spot %i ms later is a repeat', (gap) => {
    expect(isRepeatTouch(logged, touchOf(press(1000 + gap, 482)))).toBe(true);
  });
  test('the next set\'s own row, one row lower, is a deliberate tick however fast', () => {
    expect(isRepeatTouch(logged, touchOf(press(1100, 480 + 57)))).toBe(false);
    expect(REPEAT_TOUCH_DP).toBeLessThan(57);
  });
  test('the same spot is live again after the window', () => {
    expect(isRepeatTouch(logged, touchOf(press(1000 + REPEAT_TOUCH_MS, 480)))).toBe(false);
  });
  test('a tick with no position (a screen reader, a notification) is never refused', () => {
    expect(touchOf(undefined)).toBeNull();
    expect(touchOf({ nativeEvent: {} })).toBeNull();
    expect(isRepeatTouch(logged, null)).toBe(false);
    expect(isRepeatTouch(null, logged)).toBe(false);
  });
});
