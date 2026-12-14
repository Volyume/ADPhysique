/**
 * LOC-1091 (F-228): the five seconds between "Delete" and the delete. The session is hidden at once, the real delete
 * runs once when the window closes, and Undo cancels it so nothing was ever removed.
 */
const P = require('../pendingSessionDelete');

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { P.cancelSessionDelete('w1'); P.cancelSessionDelete('w2'); jest.useRealTimers(); });

test('the window is five seconds', () => {
  expect(P.SESSION_DELETE_UNDO_MS).toBe(5000);
});

test('hides at once and commits once when the window closes', async () => {
  const commit = jest.fn(() => Promise.resolve());
  const seen = jest.fn();
  const off = P.subscribePendingDeletes(seen);
  P.scheduleSessionDelete('w1', commit);
  expect(P.pendingDeleteIds().has('w1')).toBe(true);
  expect(commit).not.toHaveBeenCalled();
  jest.advanceTimersByTime(4999);
  expect(commit).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1);
  await Promise.resolve();
  expect(commit).toHaveBeenCalledTimes(1);
  await Promise.resolve();
  expect(P.pendingDeleteIds().has('w1')).toBe(false);
  expect(seen).toHaveBeenCalled();
  off();
});

test('Undo cancels the commit: nothing was removed', () => {
  const commit = jest.fn(() => Promise.resolve());
  P.scheduleSessionDelete('w1', commit);
  expect(P.cancelSessionDelete('w1')).toBe(true);
  jest.advanceTimersByTime(10000);
  expect(commit).not.toHaveBeenCalled();
  expect(P.pendingDeleteIds().size).toBe(0);
});

test('a second delete of the same session does not stack, and two sessions are independent', async () => {
  const a = jest.fn(() => Promise.resolve());
  const a2 = jest.fn(() => Promise.resolve());
  const b = jest.fn(() => Promise.resolve());
  P.scheduleSessionDelete('w1', a);
  P.scheduleSessionDelete('w1', a2);
  P.scheduleSessionDelete('w2', b);
  P.cancelSessionDelete('w2');
  jest.advanceTimersByTime(5000);
  await Promise.resolve();
  expect(a).toHaveBeenCalledTimes(1);
  expect(a2).not.toHaveBeenCalled();
  expect(b).not.toHaveBeenCalled();
});

test('a commit that throws still closes the window', async () => {
  P.scheduleSessionDelete('w1', () => Promise.reject(new Error('x')));
  jest.advanceTimersByTime(5000);
  await Promise.resolve(); await Promise.resolve();
  expect(P.pendingDeleteIds().has('w1')).toBe(false);
});
