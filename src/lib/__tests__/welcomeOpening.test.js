/** The clock of the first screen's opening (owner order, 23 Dec 2026). */
import { CLOCK, phase, setPictureTurning, squareLight } from '../welcomeOpening';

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

// Sentry VOLYUME-3F, the 4.7.3 event: "Call to function 'ExpoImage.stopAnimating' has been rejected ... Unable to
// find the class expo.modules.image.ExpoImageViewWrapper view with tag 278", an unhandled rejection three seconds
// after launch. The mark asked the picture to stop as soon as it mounted, and nothing answered the refusal.
describe('starting and stopping the turning picture', () => {
  const refused = () => {
    const p = Promise.reject(new Error("Call to function 'ExpoImage.stopAnimating' has been rejected."));
    p.answered = jest.spyOn(p, 'catch');
    return p;
  };
  const picture = () => {
    const asked = [];
    const ask = () => { const p = refused(); asked.push(p); return p; };
    return { asked, startAnimating: jest.fn(ask), stopAnimating: jest.fn(ask) };
  };

  test('nothing is stopped that was never started: the picture does not play by itself', () => {
    const view = picture();
    const started = { current: false };
    setPictureTurning(view, false, started);
    expect(view.stopAnimating).not.toHaveBeenCalled();
    expect(view.startAnimating).not.toHaveBeenCalled();
  });

  test('a refused start is answered, and so is the stop that follows', () => {
    const view = picture();
    const started = { current: false };
    setPictureTurning(view, true, started);
    expect(view.startAnimating).toHaveBeenCalledTimes(1);
    expect(started.current).toBe(true);
    setPictureTurning(view, true, started);
    expect(view.startAnimating).toHaveBeenCalledTimes(1);
    setPictureTurning(view, false, started);
    expect(view.stopAnimating).toHaveBeenCalledTimes(1);
    expect(started.current).toBe(false);
    expect(view.asked).toHaveLength(2);
    view.asked.forEach((p) => expect(p.answered).toHaveBeenCalledTimes(1));
  });

  test('a refusal thrown at once, a picture not there yet, and a picture that cannot animate are all quiet', () => {
    const throws = { startAnimating: () => { throw new Error('no view'); } };
    expect(() => setPictureTurning(throws, true, { current: false })).not.toThrow();
    expect(() => setPictureTurning(null, true, { current: false })).not.toThrow();
    expect(() => setPictureTurning({}, true, { current: false })).not.toThrow();
  });
});
