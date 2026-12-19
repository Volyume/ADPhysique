/**
 * Pins the decision behind swiping between exercises (exerciseSwipe.js): direction, distance and flick thresholds,
 * the vertical-scroll guard, the first and last exercise, and the blocked state.
 * NOT proven here: the gesture itself (Jest cannot drive react-native-gesture-handler). Whether the page swipe and the
 * set rows' own left swipe coexist, that the left edge stays the system back swipe, and that scrolling is untouched
 * are unproven until run on a device.
 */
import {
  exerciseSwipeTarget as t, SWIPE_DISTANCE, SWIPE_FLICK_VELOCITY, SWIPE_MIN_FLICK_DISTANCE, LEFT_EDGE_GUARD, HORIZONTAL_RATIO,
} from '../exerciseSwipe';

const mid = { index: 2, count: 6 };

describe('exerciseSwipeTarget', () => {
  test('left is next, right is previous, past the distance', () => {
    expect(t({ dx: -SWIPE_DISTANCE, ...mid })).toBe('next');
    expect(t({ dx: SWIPE_DISTANCE, ...mid })).toBe('previous');
    expect(t({ dx: -200, ...mid })).toBe('next');
    expect(t({ dx: 200, ...mid })).toBe('previous');
  });
  test('a short, slow drag does nothing', () => {
    expect(t({ dx: -(SWIPE_DISTANCE - 1), vx: -100, ...mid })).toBeNull();
    expect(t({ dx: 40, vx: 200, ...mid })).toBeNull();
    expect(t({ dx: 0, ...mid })).toBeNull();
  });
  test('a quick flick counts over a shorter distance, in the direction of travel only', () => {
    expect(t({ dx: -SWIPE_MIN_FLICK_DISTANCE, vx: -SWIPE_FLICK_VELOCITY, ...mid })).toBe('next');
    expect(t({ dx: SWIPE_MIN_FLICK_DISTANCE, vx: SWIPE_FLICK_VELOCITY, ...mid })).toBe('previous');
    expect(t({ dx: -(SWIPE_MIN_FLICK_DISTANCE - 1), vx: -2000, ...mid })).toBeNull();
    expect(t({ dx: -40, vx: SWIPE_FLICK_VELOCITY * 2, ...mid })).toBeNull();
    expect(t({ dx: -40, vx: -(SWIPE_FLICK_VELOCITY - 1), ...mid })).toBeNull();
  });
  test('mostly vertical travel is a scroll, not a swipe', () => {
    expect(t({ dx: -100, dy: 90, ...mid })).toBeNull();
    expect(t({ dx: 100, dy: -76, ...mid })).toBeNull();
    expect(t({ dx: -100, dy: 40, ...mid })).toBe('next');
    // RE-PINNED (owner review on the phone, 19 Dec 2026): a thumb swipe arcs; 61 px of drift over 100 px now counts.
    expect(HORIZONTAL_RATIO).toBe(0.75);
    expect(t({ dx: 100, dy: -61, ...mid })).toBe('previous');
    expect(t({ dx: -100, dy: 75, ...mid })).toBe('next');
  });
  test('first exercise: right does nothing, left still goes next', () => {
    expect(t({ dx: 150, index: 0, count: 6 })).toBeNull();
    expect(t({ dx: -150, index: 0, count: 6 })).toBe('next');
  });
  test('last exercise: left does nothing (there is no Next exercise there), right goes back', () => {
    expect(t({ dx: -150, index: 5, count: 6 })).toBeNull();
    expect(t({ dx: 150, index: 5, count: 6 })).toBe('previous');
  });
  test('isLast from the screen wins over the plain index (time-crunched exercises ahead)', () => {
    expect(t({ dx: -150, index: 3, count: 6, isLast: true })).toBeNull();
    expect(t({ dx: -150, index: 5, count: 6, isLast: false })).toBe('next');
  });
  test('blocked always answers null', () => {
    expect(t({ dx: -300, vx: -3000, ...mid, blocked: true })).toBeNull();
    expect(t({ dx: 300, vx: 3000, ...mid, blocked: true })).toBeNull();
  });
  test('a single exercise, a bad index or junk numbers never move', () => {
    expect(t({ dx: -150, index: 0, count: 1 })).toBeNull();
    expect(t({ dx: 150, index: 0, count: 0 })).toBeNull();
    expect(t({ dx: -150, index: 9, count: 6 })).toBeNull();
    expect(t({ dx: -150, index: -1, count: 6 })).toBeNull();
    expect(t({ dx: NaN, ...mid })).toBeNull();
    expect(t({ dx: undefined, ...mid })).toBeNull();
    expect(t()).toBeNull();
  });
  test('the left-edge guard is 24 px', () => {
    expect(LEFT_EDGE_GUARD).toBe(24);
  });
});
