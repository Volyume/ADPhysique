/** The launch read waits for the app to be active; the other triggers do not. */
const mockSync = jest.fn(() => Promise.resolve());
jest.mock('../trackerSync', () => ({ syncTrackerIntake: (...a) => mockSync(...a) }));
let mockConsent = true;
jest.mock('../../../store/useAppStore', () => ({
  __esModule: true, default: { getState: () => ({ user: { id: 'u1' }, healthConsent: mockConsent }) },
}));

const { AppState } = require('react-native');
const fs = require('fs');
const path = require('path');

let pull;
beforeEach(() => {
  jest.resetModules();
  mockSync.mockClear();
  mockConsent = true;
  pull = require('../trackerSync/appTrigger').pullTrackerIntake;
});
const state = (value) => { require('react-native').AppState.currentState = value; };
const original = AppState.currentState;
afterAll(() => { state(original); });

test.each(['background', 'inactive', 'unknown', null])('a launch while %s reads nothing and holds nothing back', (value) => {
  state(value);
  pull('launch');
  expect(mockSync).not.toHaveBeenCalled();
  state('active');
  pull('foreground', { throttle: false });
  expect(mockSync.mock.calls).toEqual([['u1', { reason: 'foreground' }]]);
});

test('an active launch reads once', () => {
  state('active');
  pull('launch');
  pull('launch');
  expect(mockSync.mock.calls).toEqual([['u1', { reason: 'launch' }]]);
});

test('a launch call just after the app came to the front does not read twice', () => {
  state('active');
  pull('foreground', { throttle: false });
  pull('launch', { throttle: false });
  expect(mockSync).toHaveBeenCalledTimes(1);
});

test('consent resolving after the foreground pull still reads', () => {
  state('active');
  mockConsent = null;
  pull('foreground', { throttle: false });
  mockConsent = true;
  pull('launch', { throttle: false });
  expect(mockSync).toHaveBeenCalledTimes(2);
});

test('App.js reads on each return to the front and keeps the change listener on a background launch', () => {
  const app = fs.readFileSync(path.join(__dirname, '../../../../App.js'), 'utf8');
  expect(app).toContain("pullTrackerIntake('foreground', { throttle: false })");
  expect(app).toMatch(/pullTrackerIntake\('launch', \{ throttle: !healthConsented \}\);\s+let unsubscribe/);
});
