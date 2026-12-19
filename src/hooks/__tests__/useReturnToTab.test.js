/**
 * useReturnToTab.test.js
 *
 * Pins C8/C9: a screen opened across tabs with `returnToTab` sends the person back to that tab when Back dismisses it.
 *   - Only GO_BACK and POP count; a deliberate navigate elsewhere (any other action) leaves the tab alone.
 *   - Without `returnToTab` nothing is listened for.
 *   - currentTabName reads the focused tab from the parent navigator, and is null when unreadable.
 */
import useReturnToTab, { currentTabName } from '../useReturnToTab';

// A minimal hook harness: react's hooks are replaced so the hook runs as a plain function, keeping refs between runs
// and running (and cleaning up) effects at once. This file deliberately does not import react-test-renderer: that import
// count is a ratchet that may only fall (scripts/ci/token-counts.js).
let mockIdx;
let mockCleanups;
jest.mock('react', () => ({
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
function resetHarness() { mockIdx = 0; mockCleanups = {}; }


function mount(params) {
  const listeners = {};
  const parent = { navigate: jest.fn() };
  const navigation = {
    addListener: jest.fn((name, fn) => { listeners[name] = fn; return () => { delete listeners[name]; }; }),
    getParent: () => parent,
  };
  runHook(useReturnToTab, navigation, { params });
  return { navigation, listeners, parent };
}

beforeEach(() => { resetHarness(); jest.useFakeTimers(); });
afterEach(() => jest.useRealTimers());

describe('useReturnToTab', () => {
  test.each(['GO_BACK', 'POP'])('%s sends the person back to the tab they came from', (type) => {
    const { listeners, parent } = mount({ returnToTab: 'HomeTab' });
    listeners.beforeRemove({ data: { action: { type } } });
    jest.runAllTimers();
    expect(parent.navigate).toHaveBeenCalledWith('HomeTab');
  });

  test('any other removal (a deliberate navigate) leaves the tab alone', () => {
    const { listeners, parent } = mount({ returnToTab: 'HomeTab' });
    listeners.beforeRemove({ data: { action: { type: 'NAVIGATE' } } });
    jest.runAllTimers();
    expect(parent.navigate).not.toHaveBeenCalled();
  });

  test('without returnToTab nothing is listened for', () => {
    const { navigation } = mount({});
    expect(navigation.addListener).not.toHaveBeenCalled();
  });

  test('currentTabName reads the focused tab, and is null when unreadable', () => {
    const nav = { getParent: () => ({ getState: () => ({ index: 1, routes: [{ name: 'HomeTab' }, { name: 'ProgressTab' }] }) }) };
    expect(currentTabName(nav)).toBe('ProgressTab');
    expect(currentTabName({})).toBeNull();
    expect(currentTabName(null)).toBeNull();
  });
});
