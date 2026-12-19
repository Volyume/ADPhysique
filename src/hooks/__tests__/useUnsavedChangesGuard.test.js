/**
 * useUnsavedChangesGuard.test.js
 *
 * Pins the one "discard your changes?" confirm that every form shares:
 *   - DIRTY asks: a removal of the screen is held (preventDefault) and the alert offers "Keep editing" (cancel) and
 *     "Discard" (destructive); nothing is dispatched until Discard is chosen.
 *   - CLEAN leaves: with nothing to lose the removal passes untouched and no alert is shown.
 *   - allowLeave() bypasses: after a screen has marked its own save, the removal passes even though the form is dirty.
 *   - Discard dispatches the very action the navigator was about to run (the removal carries on); Keep editing does not.
 *   - Words are the caller's to set (title, message, button labels) and default to the house wording.
 *   - A navigation object without addListener (an isolated render) is tolerated.
 */

const mockAppAlert = jest.fn();
jest.mock('../../components/AppAlert', () => ({ appAlert: (...a) => mockAppAlert(...a) }));

import useUnsavedChangesGuard from '../useUnsavedChangesGuard';

// A minimal hook harness: react's hooks are replaced so the hook runs as a plain function, keeping refs between runs
// and running (and cleaning up) effects at once. This file deliberately does not import react-test-renderer: that import
// count is a ratchet that may only fall (scripts/ci/token-counts.js).
let mockSlots;
let mockIdx;
let mockCleanups;
jest.mock('react', () => ({
  useRef: (v) => { const i = mockIdx++; if (!(i in mockSlots)) mockSlots[i] = { current: v }; return mockSlots[i]; },
  useCallback: (fn) => fn,
  useEffect: (fn) => {
    const i = mockIdx++;
    if (typeof mockCleanups[i] === 'function') mockCleanups[i]();
    mockCleanups[i] = fn();
  },
}));
function runHook(hook, ...args) {
  mockIdx = 0;
  return hook(...args);
}
function resetHarness() { mockSlots = {}; mockIdx = 0; mockCleanups = {}; }
function unmountHarness() { Object.values(mockCleanups).forEach((c) => { if (typeof c === 'function') c(); }); }


function setup(dirty, options) {
  const listeners = {};
  const navigation = {
    addListener: jest.fn((name, fn) => { listeners[name] = fn; return () => { delete listeners[name]; }; }),
    dispatch: jest.fn(),
  };
  const api = runHook(useUnsavedChangesGuard, navigation, dirty, options);
  const rerender = (isDirty) => { Object.assign(api, runHook(useUnsavedChangesGuard, navigation, isDirty, options)); };
  return { navigation, listeners, api, rerender, unmount: unmountHarness };
}

const event = (action = { type: 'GO_BACK' }) => ({ data: { action }, preventDefault: jest.fn() });

beforeEach(() => { jest.clearAllMocks(); resetHarness(); });

describe('useUnsavedChangesGuard', () => {
  test('dirty: the removal is held and the person is asked, with Keep editing and Discard', () => {
    const { listeners } = setup(true);
    const e = event();
    listeners.beforeRemove(e);
    expect(e.preventDefault).toHaveBeenCalledTimes(1);
    expect(mockAppAlert).toHaveBeenCalledTimes(1);
    const [title, message, buttons] = mockAppAlert.mock.calls[0];
    expect(title).toBe('Discard your changes?');
    expect(message).toBe('What you changed here will not be saved.');
    expect(buttons.map((b) => [b.text, b.style])).toEqual([['Keep editing', 'cancel'], ['Discard', 'destructive']]);
  });

  test('clean: the removal passes and nothing is asked', () => {
    const { listeners } = setup(false);
    const e = event();
    listeners.beforeRemove(e);
    expect(e.preventDefault).not.toHaveBeenCalled();
    expect(mockAppAlert).not.toHaveBeenCalled();
  });

  test('allowLeave bypasses the ask even while dirty', () => {
    const { listeners, api } = setup(true);
    api.allowLeave();
    const e = event();
    listeners.beforeRemove(e);
    expect(e.preventDefault).not.toHaveBeenCalled();
    expect(mockAppAlert).not.toHaveBeenCalled();
  });

  test('Discard dispatches the interrupted action; Keep editing dispatches nothing', () => {
    const { listeners, navigation } = setup(true);
    const action = { type: 'POP', payload: { count: 1 } };
    listeners.beforeRemove(event(action));
    const buttons = mockAppAlert.mock.calls[0][2];
    expect(navigation.dispatch).not.toHaveBeenCalled();
    buttons.find((b) => b.text === 'Keep editing').onPress?.();
    expect(navigation.dispatch).not.toHaveBeenCalled();
    buttons.find((b) => b.text === 'Discard').onPress();
    expect(navigation.dispatch).toHaveBeenCalledWith(action);
  });

  test('the caller sets the words', () => {
    const { listeners } = setup(true, {
      title: 'Discard this workout?', message: 'The exercises you added will not be saved.', keepLabel: 'Stay', discardLabel: 'Throw away',
    });
    listeners.beforeRemove(event());
    const [title, message, buttons] = mockAppAlert.mock.calls[0];
    expect(title).toBe('Discard this workout?');
    expect(message).toBe('The exercises you added will not be saved.');
    expect(buttons.map((b) => b.text)).toEqual(['Stay', 'Throw away']);
  });

  test('a change in dirtiness is read at the next removal, and the listener is removed on unmount', () => {
    const { listeners, rerender, unmount } = setup(false);
    rerender(true);
    const e = event();
    listeners.beforeRemove(e);
    expect(e.preventDefault).toHaveBeenCalledTimes(1);
    unmount();
    expect(listeners.beforeRemove).toBeUndefined();
  });

  test('a navigation object without addListener is tolerated', () => {
    expect(() => runHook(useUnsavedChangesGuard, {}, true)).not.toThrow();
  });
});
