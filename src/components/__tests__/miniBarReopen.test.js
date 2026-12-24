import { shouldReopen, REOPEN_WITHIN_MS } from '../ActiveSessionMiniBar';

const launchedAt = 10_000_000;
const now = launchedAt + 3000;

describe('a workout killed part way opens again by itself', () => {
  test('one that was going just before the launch', () => {
    expect(shouldReopen({ startTime: launchedAt - 900_000, lastActivityAt: launchedAt - 60_000, launchedAt, now })).toBe(true);
  });
  test('not one started in this launch, nor one with activity since', () => {
    expect(shouldReopen({ startTime: launchedAt + 100, lastActivityAt: launchedAt + 100, launchedAt, now })).toBe(false);
    expect(shouldReopen({ startTime: launchedAt - 900_000, lastActivityAt: launchedAt + 100, launchedAt, now })).toBe(false);
  });
  test('not one left for longer than the window, nor one with no times', () => {
    expect(shouldReopen({ startTime: 1, lastActivityAt: now - REOPEN_WITHIN_MS - 1, launchedAt, now })).toBe(false);
    expect(shouldReopen({ startTime: null, lastActivityAt: null, launchedAt, now })).toBe(false);
  });
});
