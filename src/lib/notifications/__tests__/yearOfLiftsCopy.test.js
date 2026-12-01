/**
 * The year-of-lifts notification body (docs/NOTIFICATIONS_LOCKED.md; LOC-742
 * Step 3, decision D232, owner-approved 2026-11-30). No test pinned the body
 * text before, so this one does: the flag-off wording is unchanged ("Coach
 * tab", D231 ruling 8) and, with the redesign flag on (it ships on in 4.0.0),
 * it says "Progress tab" where the redesign puts Progress back on the bar. The scheduler must take its
 * body from this module, so the words and the route (notificationRoute.js,
 * which opens the Progress tab with the flag on) always change together.
 */
const fs = require('fs');
const path = require('path');
const { yearOfLiftsBody } = require('../yearOfLiftsCopy');
const { REDESIGN_ENABLED } = require('../../redesign');

test('flag off: the old wording, naming the Coach tab', () => {
  expect(yearOfLiftsBody(false)).toBe('What a year. Your wrap-up is ready, swipe through it on the Coach tab.');
});

test('flag on: the same sentence naming the Progress tab', () => {
  expect(yearOfLiftsBody(true)).toBe('What a year. Your wrap-up is ready, swipe through it on the Progress tab.');
});

test('the default follows the one flag, which ships on in 4.0.0: the Progress tab', () => {
  expect(REDESIGN_ENABLED).toBe(true);
  expect(yearOfLiftsBody()).toBe(yearOfLiftsBody(REDESIGN_ENABLED));
  expect(yearOfLiftsBody()).toBe(yearOfLiftsBody(true));
  expect(yearOfLiftsBody()).toContain('on the Progress tab.');
});

test('the scheduler takes the body from this module, and no other copy of it remains', () => {
  const scheduler = fs.readFileSync(path.join(__dirname, '..', 'scheduler.js'), 'utf8');
  expect(scheduler).toContain("import { yearOfLiftsBody } from './yearOfLiftsCopy';");
  expect(scheduler).toMatch(/identifier: 'volyume_year_of_lifts_unlock',[\s\S]*?body: yearOfLiftsBody\(\),/);
  expect(scheduler).not.toContain('swipe through it on the');
});

test('the route and the words agree: the tab the body names is the tab the tap opens', () => {
  const { routeForNotificationType } = require('../notificationRoute');
  expect(routeForNotificationType('year_of_lifts_unlock', {}, false).tab).toBe('ProfileTab'); // "Coach tab"
  expect(routeForNotificationType('year_of_lifts_unlock', {}, true).tab).toBe('ProgressTab'); // "Progress tab"
});
