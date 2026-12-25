/**
 * handOff: the direct Android hand-over of "Send to AI" (founder 25 Dec 2026). Pins how the launch is read: a quick
 * rejection means the app is not there; still pending after the wait means it is in front.
 */
import { handToAndroidApp } from '../handOff';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

test('a launch that rejects at once is false', async () => {
  const launch = jest.fn(() => Promise.reject(new Error('no activity')));
  await expect(handToAndroidApp('gemini', 'hi', { launch })).resolves.toBe(false);
  expect(launch).toHaveBeenCalledWith('android.intent.action.SEND', expect.objectContaining({ packageName: 'com.google.android.apps.bard', className: 'com.google.android.apps.bard.shellapp.BardEntryPointActivity' }));
});

test('a launch that throws is false', async () => {
  const launch = () => { throw new Error('no module'); };
  await expect(handToAndroidApp('claude', 'hi', { launch })).resolves.toBe(false);
});

test('a launch still pending is true after the wait, not before', async () => {
  const done = jest.fn();
  handToAndroidApp('chatgpt', 'hi', { launch: () => new Promise(() => {}), waitMs: 700 }).then(done);
  await jest.advanceTimersByTimeAsync(699);
  expect(done).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(1);
  expect(done).toHaveBeenCalledWith(true);
});

test('a launch that resolves quickly is true', async () => {
  await expect(handToAndroidApp('chatgpt', 'hi', { launch: () => Promise.resolve({}) })).resolves.toBe(true);
});

test('a rejection after the wait changes nothing', async () => {
  let fail;
  const result = handToAndroidApp('chatgpt', 'hi', { launch: () => new Promise((_resolve, reject) => { fail = reject; }) });
  await jest.advanceTimersByTimeAsync(700);
  await expect(result).resolves.toBe(true);
  fail(new Error('late'));
  await jest.advanceTimersByTimeAsync(0);
});

test('an unknown id is false and nothing is launched', async () => {
  const launch = jest.fn();
  await expect(handToAndroidApp('other', 'hi', { launch })).resolves.toBe(false);
  expect(launch).not.toHaveBeenCalled();
});
