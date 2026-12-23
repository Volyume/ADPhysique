/**
 * F-282 (LOC-865 piece 8): "Set up reminders" on the Diary opened the whole Notifications screen at the top, so the
 * person had to scroll to find Meal reminders. The offer now opens it with `section: 'meals'` and the screen scrolls
 * to that section once it knows where the section is.
 *
 * Source-level pins, written to fail on the old code (which passed no param, read none and had no scroll ref).
 * What they do not prove: the scroll offset on a device. Pre-enabling a reminder on the tap is NOT done here (it
 * needs the permission flow and is a behaviour change the register row marks as a proposal).
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const DIARY = read('DiaryScreen.js');
const SETTINGS = read('NotificationSettingsScreen.js');

describe('F-282: the meal reminder offer opens Notifications at Meal reminders', () => {
  test('the Diary offer navigates with section: meals, through the same cross-tab door', () => {
    // D256: the door also names the tab to come back to, so Back returns to the Diary.
    expect(DIARY).toMatch(/navigateCrossTab\(navigation, 'ProfileTab', 'NotificationSettings', \{ section: 'meals', returnToTab: 'DiaryTab' \}\)/);
  });

  test('the screen reads the param, records the section\'s place and scrolls to it', () => {
    expect(SETTINGS).toMatch(/export default function NotificationSettingsScreen\(\{ navigation, route \}\)/);
    expect(SETTINGS).toMatch(/useReturnToTab\(navigation, route\);/);
    // LOC-1027 (F-039): the one Reminders screen takes any of its sections by name (`meals` is the Diary's), records
    // each section's place as it is laid out, and scrolls to the one asked for.
    expect(SETTINGS).toMatch(/const wantedSection = route\?\.params\?\.section;/);
    expect(SETTINGS).toMatch(/const sec = \(key\) => \(\{ onLayout: markSection\(key\) \}\);/);
    expect(SETTINGS).toMatch(/<View \{\.\.\.sec\('meals'\)\}><SectionHeader title="Meals" \/>/);
    expect(SETTINGS).toMatch(/scrollRef\.current\?\.scrollTo\?\.\(\{ y: Math\.max\(0, y - 8\), animated: false \}\)/);
    expect(SETTINGS).toMatch(/<SettingsPage title="Reminders" scrollRef=\{scrollRef\}>/);
  });

  test('without the param nothing scrolls (every other door is unchanged)', () => {
    // The scroll runs only when a section was asked for and its place is known.
    expect(SETTINGS).toMatch(/const y = wantedSection \? sectionY\[wantedSection\] : null;\s*\n\s*if \(y != null\) scrollRef/);
  });
});
