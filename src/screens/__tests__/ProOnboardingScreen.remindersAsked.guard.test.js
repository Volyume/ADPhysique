// F-144 (owner s9, 11 Dec 2026): the morning weigh-in, its 7.30 pm backstop
// and the weekly check-in reminder are asked for on the first run, never on
// by default. Pins: an equal-weight "Yes, remind me" / "No reminders" choice
// with nothing pre-selected; only an explicit yes writes enabled true or lays
// a schedule; and Settings reads an unset value as off, as the scheduler does.
const fs = require('fs');
const path = require('path');

const OB = fs.readFileSync(path.join(__dirname, '../ProOnboardingScreen.js'), 'utf8');
const CR = fs.readFileSync(path.join(__dirname, '../CoachingRemindersScreen.js'), 'utf8');

describe('F-144: reminders are asked for, never assumed', () => {
  test('onboarding offers an equal-weight choice with nothing pre-selected', () => {
    expect(OB).toContain('const [remindersWanted, setRemindersWanted] = useState(null);');
    expect(OB).toContain("{ value: true, label: 'Yes, remind me' }");
    expect(OB).toContain("{ value: false, label: 'No reminders' }");
  });

  test('only an explicit yes turns reminders on or lays them', () => {
    expect(OB).toContain('const wanted = remindersWanted === true;');
    expect(OB).not.toMatch(/morningEnabled: true/);
    expect(OB).not.toMatch(/checkinEnabled: true/);
    expect(OB).not.toMatch(/setPrefRow\([^)]*enabled: true/);
    expect(OB).toContain('if (!wanted) return;\n    askAndLayReminders()');
    expect(OB).toContain('weightOfferedRef.current = offerWeight && wanted;');
  });

  test('Settings shows an unset reminder as off', () => {
    expect(CR).not.toMatch(/(morning|checkin)Enabled !== false/);
    expect(CR).toMatch(/setMorningEnabled\(prefs\.morningEnabled === true\)/);
    expect(CR).toMatch(/setCheckinEnabled\(prefs\.checkinEnabled === true\)/);
  });
});
