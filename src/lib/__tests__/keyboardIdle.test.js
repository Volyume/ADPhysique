/** Founder, 2026-12-23: the keyboard goes down after 5 seconds with nothing typed, everywhere. */
jest.mock('react-native', () => ({ Keyboard: { dismiss: jest.fn() } }));
const { Keyboard } = require('react-native');
const { keyboardTouched, keyboardReleased, KEYBOARD_IDLE_MS } = require('../keyboardIdle');

beforeEach(() => { jest.useFakeTimers(); Keyboard.dismiss.mockClear(); });
afterEach(() => { jest.runOnlyPendingTimers(); jest.useRealTimers(); });

test('it is 5 seconds', () => { expect(KEYBOARD_IDLE_MS).toBe(5000); });

test('5 seconds with nothing typed and the keyboard goes down, once', () => {
  const a = {};
  keyboardTouched(a);
  jest.advanceTimersByTime(4999);
  expect(Keyboard.dismiss).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1);
  expect(Keyboard.dismiss).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(20000);
  expect(Keyboard.dismiss).toHaveBeenCalledTimes(1);
});

test('typing starts the 5 seconds again', () => {
  const a = {};
  keyboardTouched(a);
  jest.advanceTimersByTime(4000);
  keyboardTouched(a);
  jest.advanceTimersByTime(4000);
  expect(Keyboard.dismiss).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1000);
  expect(Keyboard.dismiss).toHaveBeenCalledTimes(1);
});

test('a field that gave the keyboard up never closes it later', () => {
  const a = {};
  keyboardTouched(a);
  keyboardReleased(a);
  jest.advanceTimersByTime(10000);
  expect(Keyboard.dismiss).not.toHaveBeenCalled();
});

test('moving to the next field: the old field leaving does not stop the new field\'s clock', () => {
  const a = {}; const b = {};
  keyboardTouched(a);
  jest.advanceTimersByTime(3000);
  keyboardTouched(b);
  keyboardReleased(a);
  jest.advanceTimersByTime(4999);
  expect(Keyboard.dismiss).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1);
  expect(Keyboard.dismiss).toHaveBeenCalledTimes(1);
});

test('the house input uses it, leaves boxes of several lines alone, and can be told not to', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../components/TextInput.js'), 'utf8');
  expect(src).toMatch(/const timed = idleDismiss !== false && !props\.multiline;/);
  expect(src).toMatch(/onFocus=\{\(e\) => \{ if \(timed\) keyboardTouched\(field\)/);
  expect(src).toMatch(/onChangeText=\{\(text\) => \{ if \(timed\) keyboardTouched\(field\)/);
});
