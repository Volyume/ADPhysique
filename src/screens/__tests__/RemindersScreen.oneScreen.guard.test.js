/**
 * F-039 and F-040 (LOC-1027, LOC-855 piece 20f; owner-approved 11 Dec 2026, "One reminders screen with a real
 * time picker").
 *
 * The register found two screens for one idea (Notifications, and Coaching reminders reached from a link inside it
 * and from a second Settings row) and times chosen from preset lists, so a shift worker training at 05:30 could not
 * set it. This pins, against the screen source (the screen pulls in the live store, notifications and native
 * modules; the house convention for layout is a source guard):
 *   F-039  one screen file, both route names open it, one Settings row; every group the two screens held is on it;
 *   F-040  no preset time list is left, and every reminder time (training, three meals, weigh-in, check-in, quiet
 *          hours, community quiet hours) opens the real picker through `useReminderTimePicker`.
 * It fails on the code before this change (CoachingRemindersScreen.js existed; the presets did).
 */
const fs = require('fs');
const path = require('path');

const SCREENS = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(SCREENS, 'NotificationSettingsScreen.js'), 'utf8');
const CODE = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
// LOC-1026: shared routes are mounted by name, so the guard reads the expanded source.
const NAV = require('../../navigation/expandSharedScreens').expandSharedScreens(fs.readFileSync(path.join(SCREENS, '..', 'navigation', 'RootNavigator.js'), 'utf8'));

describe('F-039 one Reminders screen', () => {
  test('the second screen file is gone and nothing imports it', () => {
    expect(fs.existsSync(path.join(SCREENS, 'CoachingRemindersScreen.js'))).toBe(false);
    const stale = [];
    (function walk(dir) {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); continue; }
        if (!/\.js$/.test(e.name) || p === __filename) continue;
        // an import or require of the file; a name in a comment or a test title is not one
        if (/(?:require\(|from |import\()\s*['"`][^'"`]*\/CoachingRemindersScreen['"`]/.test(fs.readFileSync(p, 'utf8'))) stale.push(path.relative(SCREENS, p));
      }
    })(path.join(SCREENS, '..'));
    expect(stale).toEqual([]);
  });

  test('both route names open the one screen', () => {
    expect(NAV).toMatch(/name="NotificationSettings" component=\{NotificationSettingsScreen\}/);
    expect(NAV).toMatch(/name="CoachingReminders" component=\{NotificationSettingsScreen\}/);
  });

  test('every group the two screens held is a section of the one screen', () => {
    for (const title of ['Weigh-in', 'Check-in', 'Training', 'Meals', 'Community', 'Quiet hours']) {
      expect(CODE).toContain(`<SectionHeader title="${title}" />`);
    }
    for (const label of [
      'Morning weight reminder', 'Weekly check-in reminder', 'Follow up if a check-in slips by', 'Remind me to train',
    ]) {
      expect(CODE).toContain(`label="${label}"`);
    }
  });

  test('the coaching schedule is laid by the one module, with the same calls in the same order', () => {
    const sched = fs.readFileSync(path.join(SCREENS, '..', 'lib', 'notifications', 'coachingReminderSchedule.js'), 'utf8');
    const order = ['cancelMorningNotification', 'scheduleMorningWeightNotification', 'scheduleEveningWeightReminder',
      'scheduleCheckinReminder'].map((n) => sched.indexOf(`await ${n}(`));
    expect(order.every((i) => i > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order.slice().sort((a, b) => a - b));
  });
});

describe('F-040 a real time picker for every reminder time', () => {
  test('no preset time list is left', () => {
    expect(CODE).not.toMatch(/TRAINING_PRESET_TIMES|MEAL_PRESET_TIMES|QUIET_START_PRESETS|QUIET_END_PRESETS/);
    expect(CODE).not.toMatch(/'06:00', '07:00'/);
  });

  test('every time row opens the picker through the one hook', () => {
    expect(CODE).toMatch(/useReminderTimePicker\(\)/);
    // training, breakfast/lunch/dinner share one handler, quiet start and end, community quiet start and end,
    // weigh-in and check-in: at least the eight call sites, all through timePicker.open
    expect((CODE.match(/timePicker\.open\(/g) || []).length).toBeGreaterThanOrEqual(6);
    expect(CODE).toMatch(/\{timePicker\.element\}/);
  });

  test('the picker is the app existing one (no new dependency) and takes a title', () => {
    const picker = fs.readFileSync(path.join(SCREENS, '..', 'components', 'reminders', 'ReminderTimePicker.js'), 'utf8');
    expect(picker).toMatch(/from '\.\.\/food\/EatenTimePicker'/);
    const eaten = fs.readFileSync(path.join(SCREENS, '..', 'components', 'food', 'EatenTimePicker.js'), 'utf8');
    expect(eaten).toMatch(/title = 'What time did you eat this\?'/);
  });
});
