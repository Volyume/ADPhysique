/**
 * The clock of the first screen's opening (components/welcome). Pure arithmetic, so it can be tested; the
 * functions also run on the UI thread every frame.
 */
export const CLOCK = Object.freeze({
  light: 0, // the light under the V's point
  lightFor: 420,
  mark: 260, // the V is uncovered, upwards from its point
  markFor: 820,
  headline: 1000,
  turn: 1200, // the V starts to turn
  squares: 1220, // the four squares, one after another
  squareEvery: 110,
  action: 1560, // Get started
  notes: 1800, // the free line and the sign-in
  done: 2300, // everything has arrived, and the squares start to take turns
  square: 1800, // how long each square stays lit: four of them to one turn of the V
});

/** 0 to 1 over `length` from `start`, eased at both ends. */
export function phase(ms, start, length) {
  'worklet';
  const v = Math.min(1, Math.max(0, (ms - start) / length));
  return v * v * (3 - 2 * v);
}

/** How brightly square `index` of four is lit: they take turns, each fading in and out. */
export function squareLight(ms, index) {
  'worklet';
  if (ms < CLOCK.done) return 0;
  const at = (ms - CLOCK.done) / CLOCK.square;
  if (Math.floor(at) % 4 !== index) return 0;
  const into = at - Math.floor(at);
  return Math.min(1, into * 7, (1 - into) * 7);
}
