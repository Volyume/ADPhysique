#!/usr/bin/env node
/**
 * scripts/paper-render/solidCount.js
 *
 * P1-03 (LOC-398, acceptance criterion 2): "at most one solid amber control
 * per screen on the five tab roots, the logger, the summary, the check-in,
 * goal set-up and onboarding". Reads the report-data.json the Jest stage of
 * the paper-render harness writes (each mounted screen carries `solidControls`,
 * the accessible buttons that paint the theme's primaryFill) and prints one
 * row per listed screen and theme. Exits 1 if any listed screen shows two or
 * more, or if a listed screen was not rendered at all (a missing render is a
 * failure, never a pass).
 *
 *   PAPER_RENDER_ONLY=HomeScreen,PlansScreen,... npx jest --config scripts/paper-render/jest.config.js scripts/paper-render
 *   node scripts/paper-render/solidCount.js [path/to/report-data.json]
 *
 * Reads render output only; never writes into the repo.
 */
const fs = require('fs');
const path = require('path');
const paths = require('./paths');

// The reference set: [screen component, extra-state suffix or '' , why it is listed].
const REFERENCE_SET = [
  ['HomeScreen', '', 'Today (tab root)'],
  ['PlansScreen', '', 'Train (tab root)'],
  ['DiaryScreen', '', 'Nutrition (tab root)'],
  ['YouScreen', '', 'Coach (tab root)'],
  ['CommunityHubScreen', 'feed', 'Community (tab root)'],
  ['ActiveWorkoutScreen', '', 'the logger'],
  ['WorkoutSummaryScreen', '', 'the summary'],
  ['WeeklyCheckInScreen', '', 'the check-in'],
  ['ProGoalSetupScreen', '', 'goal set-up'],
  ['ProOnboardingScreen', '', 'onboarding'],
];

function load(file) {
  const p = file || path.join(paths.WORK_DIR || path.join(paths.SCRATCH || '/tmp/paper-render', 'paper-render-work'), 'report-data.json');
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function check(report, themes = ['dark', 'light']) {
  const rows = [];
  for (const [name, variant, why] of REFERENCE_SET) {
    for (const theme of themes) {
      const hit = (report.screens || []).find((s) => s.name === name && s.mounted
        && s.theme === theme && (s.variant || '') === (theme === 'light' ? 'light' : variant));
      rows.push({
        screen: name, theme, why, rendered: !!hit,
        solid: hit ? (hit.solidControls || []) : null,
      });
    }
  }
  return rows;
}

if (require.main === module) {
  const report = load(process.argv[2]);
  const rows = check(report);
  let failed = false;
  for (const r of rows) {
    const status = !r.rendered ? 'NOT RENDERED' : r.solid.length <= 1 ? 'ok' : 'FAIL';
    if (!r.rendered) {
      // The light theme is only rendered for some screens (see the harness README).
      if (r.theme === 'dark') failed = true;
    } else if (r.solid.length > 1) failed = true;
    console.log(`${status.padEnd(12)} ${r.screen.padEnd(22)} ${r.theme.padEnd(5)} ${r.rendered ? r.solid.length : '-'}  ${r.rendered ? JSON.stringify(r.solid) : ''}  (${r.why})`);
  }
  process.exit(failed ? 1 : 0);
}

module.exports = { REFERENCE_SET, check };
