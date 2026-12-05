/* global jest */

// Globals the React Native / Expo runtime injects on device but the custom node
// test env does not. Before the SDK 54 / RN 0.81 upgrade nothing in the import
// graph read these at load time; SDK 54's expo-modules-core does, so suites that
// transitively import an expo module now throw "__DEV__ is not defined" at
// require time. Defining them here (a jest setupFile, runs before any test
// module loads) matches the on-device runtime.
//
// A shell that exports NODE_ENV=production (a runner, a build machine) makes
// React load its production build, which has no act(): every renderer test then
// fails with "act is not a function" and nothing says why (F-374, LOC-873). `npm
// test` sets NODE_ENV=test itself; a bare `npx jest` under production stops here
// with the reason instead.
if (process.env.NODE_ENV === 'production') {
  throw new Error(
    'Jest was started with NODE_ENV=production, so React loads its production build (no act()) and every renderer test fails. '
    + 'Run `npm test` (it sets NODE_ENV=test) or unset NODE_ENV: `env -u NODE_ENV npx jest <files>`.',
  );
}
global.__DEV__ = true;
// Jest cannot parse Expo's generated ESM virtual env module in the node runner.
jest.mock('expo/virtual/env', () => ({ env: process.env }));
// react-test-renderer / React 19 expects this flag set so act() warnings behave.
global.IS_REACT_ACT_ENVIRONMENT = true;
