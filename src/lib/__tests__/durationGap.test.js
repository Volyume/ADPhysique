import { longestInactivityGap, durationCorrectionOffer, parseCorrectedMinutes } from '../durationGap';

const H = 3600000;
const T0 = 1700000000000;

describe('longestInactivityGap', () => {
  it('no long gap: returns the largest ordinary gap', () => {
    const r = longestInactivityGap({ startTime: T0, setTimes: [T0 + 10 * 60000, T0 + 25 * 60000], endTime: T0 + 40 * 60000 });
    expect(r.gapMs).toBe(15 * 60000);
  });
  it('gap exactly 3h prompts, just under does not', () => {
    const at = durationCorrectionOffer({ startTime: T0, setTimes: [T0 + 10 * 60000, T0 + 10 * 60000 + 3 * H], endTime: T0 + 10 * 60000 + 3 * H + 5 * 60000 });
    expect(at.needsPrompt).toBe(true);
    const under = durationCorrectionOffer({ startTime: T0, setTimes: [T0 + 10 * 60000, T0 + 10 * 60000 + 3 * H - 1], endTime: T0 + 3 * H + 60000 });
    expect(under.needsPrompt).toBe(false);
  });
  it('gap after the last set: suggestion stops at the last set', () => {
    const o = durationCorrectionOffer({ startTime: T0, setTimes: [T0 + 20 * 60000, T0 + 50 * 60000], endTime: T0 + 50 * 60000 + 5 * H });
    expect(o.needsPrompt).toBe(true);
    expect(o.suggestedMinutes).toBe(50);
    expect(o.recordedMinutes).toBe(50 + 300);
  });
  it('sets out of order give the same result', () => {
    const a = longestInactivityGap({ startTime: T0, setTimes: [T0 + 4 * H, T0 + 10 * 60000, T0 + 4 * H + 60000], endTime: T0 + 4 * H + 120000 });
    const b = longestInactivityGap({ startTime: T0, setTimes: [T0 + 10 * 60000, T0 + 4 * H, T0 + 4 * H + 60000], endTime: T0 + 4 * H + 120000 });
    expect(a).toEqual(b);
    const o = durationCorrectionOffer({ startTime: T0, setTimes: [T0 + 4 * H, T0 + 10 * 60000], endTime: T0 + 4 * H + 60000 });
    expect(o.needsPrompt).toBe(true);
    // 10 min before the gap + 1 min after it
    expect(o.suggestedMinutes).toBe(11);
  });
  it('ignores bad input', () => {
    expect(longestInactivityGap({ startTime: NaN, setTimes: [], endTime: 1 }).gapMs).toBe(0);
  });
});

describe('parseCorrectedMinutes', () => {
  it('accepts whole minutes only', () => {
    expect(parseCorrectedMinutes('45')).toBe(45);
    expect(parseCorrectedMinutes('0')).toBeNull();
    expect(parseCorrectedMinutes('4.5')).toBeNull();
    expect(parseCorrectedMinutes('')).toBeNull();
  });
});

describe('a length that is plainly not the time trained', () => {
  const start = 1_800_000_000_000;
  const offer = (minutes, sets) => durationCorrectionOffer({
    startTime: start,
    endTime: start + minutes * 60000,
    setTimes: Array.from({ length: sets }, (_, i) => start + ((i + 1) * minutes * 60000) / (sets + 1)),
  });
  test('several sets in under two minutes ask, with the sets at three minutes each offered', () => {
    expect(offer(1.5, 12)).toMatchObject({ needsPrompt: true, reason: 'short', suggestedMinutes: 36, setCount: 12 });
  });
  test('a real number of sets in a few minutes asks too; a short but possible workout does not', () => {
    expect(offer(5, 12)).toMatchObject({ needsPrompt: true, reason: 'short' });
    expect(offer(9, 8).needsPrompt).toBe(false);
    expect(offer(12, 20).needsPrompt).toBe(false);
  });
  test('one or two quick sets, and an ordinary workout, never ask', () => {
    expect(offer(1.5, 2).needsPrompt).toBe(false);
    expect(offer(2, 5).needsPrompt).toBe(false);
    expect(offer(55, 17).needsPrompt).toBe(false);
    expect(offer(240, 40).needsPrompt).toBe(false);
  });
  test('over five hours with no single long gap asks', () => {
    expect(offer(9 * 60, 20)).toMatchObject({ needsPrompt: true, reason: 'long', recordedMinutes: 540, suggestedMinutes: 60 });
  });
});
