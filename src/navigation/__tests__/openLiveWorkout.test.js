/**
 * F-295: openLiveWorkout returns to the ActiveWorkout that is already mounted.
 * A session started from Train lives in Train's stack; the mini bar and Today's
 * "Return to workout" must open that copy, not push a second logger in Today.
 */
import { openLiveWorkout } from '../navigateCrossTab';

function tabNav(routes) {
  return { getState: () => ({ routes }), navigate: jest.fn(), getParent: () => null };
}
function stackNav(parent) {
  return { getState: () => ({ routes: [{ name: 'Home' }] }), navigate: jest.fn(), getParent: () => parent };
}

test('opens Train\'s copy when Train\'s stack holds the live ActiveWorkout', () => {
  const tabs = tabNav([
    { name: 'HomeTab' },
    { name: 'PlansTab', state: { routes: [{ name: 'Plans' }, { name: 'ActiveWorkout' }] } },
  ]);
  openLiveWorkout(stackNav(tabs));
  expect(tabs.navigate).toHaveBeenCalledWith('PlansTab', { screen: 'ActiveWorkout', initial: false });
});

test('opens Today\'s copy otherwise (unchanged behaviour)', () => {
  const tabs = tabNav([{ name: 'HomeTab' }, { name: 'PlansTab', state: { routes: [{ name: 'Plans' }] } }]);
  openLiveWorkout(stackNav(tabs));
  expect(tabs.navigate).toHaveBeenCalledWith('HomeTab', { screen: 'ActiveWorkout', initial: false });
});

test('with no tab navigator to read, falls back to Today\'s copy', () => {
  const nav = { getState: () => ({ routes: [] }), navigate: jest.fn(), getParent: () => null };
  openLiveWorkout(nav);
  expect(nav.navigate).toHaveBeenCalledWith('HomeTab', { screen: 'ActiveWorkout', initial: false });
});
