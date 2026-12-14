/**
 * Item 9 (D141, founder order 2026-09-04), parts (a) and (b): reminder settings discoverability.
 *
 * It began as two rows ("Notifications and reminders" and "Coaching reminders") whose subtitles both said
 * "check-ins", and two screens that linked to each other. LOC-1027 (F-039, owner-approved on 11 Dec 2026) made them
 * one Reminders screen, which removes the cause of both: there is no second row to overlap and no screen to
 * cross-link to. This suite now pins that the cause stays gone:
 *   (a) Settings has exactly one reminders row, named Reminders, and neither old label is a row any more;
 *   (b) the one screen carries every reminder the two screens held (coaching and notification groups), has no
 *       cross-link row to a second screen, and both route names open it.
 * Per repo convention (source-level guards, not a render test).
 */
const fs = require('fs');
const path = require('path');

const SETTINGS = fs.readFileSync(path.join(__dirname, '..', 'SettingsScreen.js'), 'utf8');
const REMINDERS = fs.readFileSync(path.join(__dirname, '..', 'NotificationSettingsScreen.js'), 'utf8');
// LOC-1026: shared routes are mounted by name, so the guard reads the expanded source.
const ROOT = require('../../navigation/expandSharedScreens').expandSharedScreens(fs.readFileSync(path.join(__dirname, '..', '..', 'navigation', 'RootNavigator.js'), 'utf8'));

describe('Item 9(a): Settings has one reminders row', () => {
  test('one row labelled Reminders opens NotificationSettings; the two old labels are gone', () => {
    expect(SETTINGS.match(/label="Reminders"/g)).toHaveLength(1);
    expect(SETTINGS).not.toMatch(/label="Notifications"/);
    expect(SETTINGS).not.toMatch(/label="Coaching reminders"/);
    const site = SETTINGS.indexOf('label="Reminders"');
    expect(SETTINGS.slice(site, site + 250)).toMatch(/navigate\('NotificationSettings'\)/);
    expect(SETTINGS).not.toMatch(/navigate\('CoachingReminders'\)/);
  });
});

describe('Item 9(b): the one screen holds both families and links to no second screen', () => {
  test('weigh-in and check-in groups sit beside training, meals, community and quiet hours', () => {
    for (const title of ['Weigh-in', 'Check-in', 'Training', 'Meals', 'Community', 'Quiet hours']) {
      expect(REMINDERS).toContain(`<SectionHeader title="${title}" />`);
    }
  });

  test('no cross-link row to a second reminders screen survives', () => {
    expect(REMINDERS).not.toMatch(/crossLink/);
    expect(REMINDERS).not.toMatch(/navigate\('CoachingReminders'\)/);
    expect(REMINDERS).not.toMatch(/label="Coaching reminders"/);
  });

  test('both route names are registered and both open the one screen; the deleted screen is not imported', () => {
    expect(ROOT).toMatch(/name="NotificationSettings" component=\{NotificationSettingsScreen\}/);
    expect(ROOT).toMatch(/name="CoachingReminders" component=\{NotificationSettingsScreen\}/);
    expect(ROOT).not.toMatch(/CoachingRemindersScreen/);
    expect(fs.existsSync(path.join(__dirname, '..', 'CoachingRemindersScreen.js'))).toBe(false);
  });
});
