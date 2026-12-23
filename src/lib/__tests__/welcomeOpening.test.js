/** The clock of the first screen's opening (owner order, 23 Dec 2026). */
import { CLOCK, phase, squareLight } from '../welcomeOpening';

test('a phase runs from 0 to 1 once, and never leaves that range', () => {
  expect([-50, 0, 100, 200, 900].map((ms) => phase(ms, 0, 200))).toEqual([0, 0, 0.5, 1, 1]);
});

test('everything has arrived by the time the squares start to take turns', () => {
  expect(phase(CLOCK.done, CLOCK.mark, CLOCK.markFor)).toBe(1);
  expect(phase(CLOCK.done, CLOCK.squares + 3 * CLOCK.squareEvery + 380, 260)).toBe(1);
  expect(phase(CLOCK.done, CLOCK.action + 380, 260)).toBe(1);
  expect(phase(CLOCK.done, CLOCK.notes, 460)).toBe(1);
});

test('the V has been uncovered before it starts to turn', () => {
  expect(CLOCK.turn).toBeGreaterThanOrEqual(CLOCK.mark + CLOCK.markFor);
});

test('the four squares light in order, one at a time, and none before everything has arrived', () => {
  const lit = (ms) => [0, 1, 2, 3].filter((index) => squareLight(ms, index) > 0);
  expect(lit(CLOCK.done - 1)).toEqual([]);
  expect([0, 1, 2, 3, 4].map((n) => lit(CLOCK.done + (n + 0.5) * CLOCK.square))).toEqual([[0], [1], [2], [3], [0]]);
});
