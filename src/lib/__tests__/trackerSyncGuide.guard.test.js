/**
 * Tracker sync's guidance, pinned word for word: the steps in each tracker on
 * each platform, the timing line, and the lines for each result. No em dash,
 * British spelling.
 */
import * as guide from '../trackerSyncGuide';

const SHARE = 'When you are asked what to share, allow everything, or at least nutrition: energy, protein, carbohydrates and fat.';
const TRACKERS = ['cronometer', 'mfp', null];
const PLATFORMS = ['ios', 'android'];

test('the steps in each tracker on each platform', () => {
  expect(guide.trackerSteps('cronometer', 'ios')).toEqual([
    "Find Apple Health in Cronometer's More menu, where it connects apps and devices, and connect it.",
    SHARE,
  ]);
  expect(guide.trackerSteps('cronometer', 'android')).toEqual([
    "Find Health Connect in Cronometer's More menu, where it connects apps and devices, and connect it. Cronometer connects to one Android health app at a time.",
    SHARE,
  ]);
  expect(guide.trackerSteps('mfp', 'ios')).toEqual([
    "Find HealthKit Sharing under Sharing & Privacy, in MyFitnessPal's settings. HealthKit means Apple Health.",
    'Turn on what it offers to share, food and nutrition included, then tap Allow.',
  ]);
  expect(guide.trackerSteps('mfp', 'android')).toEqual([
    'If MyFitnessPal is linked to Google Health (Fitbit) or Samsung Health, disconnect that first. It cannot be linked to Health Connect at the same time.',
    "Find Health Connect under Apps & Devices, in MyFitnessPal's More menu (or under your profile picture), and tap Connect.",
    'Turn it on and allow every permission. Scroll down to see them all.',
  ]);
  expect(guide.trackerSteps(null, 'ios')).toEqual([]);
});

test('the headings, the steps here and the timing', () => {
  expect(guide.CHOOSE_TITLE).toBe('Which one do you log in?');
  expect(guide.trackerStepsTitle('cronometer')).toBe('In Cronometer');
  expect(guide.trackerStepsTitle('mfp')).toBe('In MyFitnessPal');
  expect(guide.VOLYUME_STEPS_TITLE).toBe('In Volyume');
  expect(guide.volyumeSteps('ios')).toEqual(['Tap Connect below.', 'When Apple Health asks, allow Volyume to read energy, protein, carbohydrates and fat.']);
  expect(guide.volyumeSteps('android')).toEqual(['Tap Connect below.', 'When Health Connect asks, allow what Volyume asks for, nutrition included.']);
  expect(guide.timingLine('ios')).toBe('Volyume checks for new food when you open the app, each time you come back to it, and when Apple Health reports a change.');
  expect(guide.timingLine('android')).toBe('Volyume checks for new food when you open the app and each time you come back to it.');
});

test('the result lines and the ordered checklist', () => {
  expect(guide.waitingTitle('cronometer')).toBe('Waiting for food from Cronometer');
  expect(guide.waitingTitle(null)).toBe('Waiting for food from your tracker');
  expect(guide.foundTodayTitle('mfp')).toBe("Found today's food from MyFitnessPal");
  expect(guide.connectedLine('cronometer')).toBe('Connected. Food from Cronometer will appear in your diary.');
  expect(guide.WAITING_LINE).toBe('Log a food there, then tap Check again.');
  expect(guide.CHECKLIST_TITLE).toBe('Nothing has arrived yet. Check these in order.');
  expect(guide.waitingChecklist('cronometer', 'ios')).toEqual([
    { key: 'sharing', text: "Cronometer is not sharing nutrition with Apple Health. Check it is connected in Cronometer's More menu, where it connects apps and devices, and that it may share nutrition in the Health app: Sharing, Apps, Cronometer." },
    { key: 'access', text: 'Volyume is not allowed to read it. Check in the Health app: Sharing, Apps, Volyume.' },
    { key: 'logged', text: 'Nothing is logged in Cronometer today yet. Log a food there, then tap Check again.' },
  ]);
  expect(guide.waitingChecklist('mfp', 'android').map((i) => i.text)).toEqual([
    'MyFitnessPal is not sharing nutrition with Health Connect. Check it in MyFitnessPal under Apps & Devices, Health Connect, and in Health Connect, App permissions, MyFitnessPal.',
    'Volyume is not allowed to read it. Check in Health Connect, App permissions, Volyume.',
    'Nothing is logged in MyFitnessPal today yet. Log a food there, then tap Check again.',
  ]);
  expect(guide.waitingChecklist('mfp', 'ios')[0].text).toBe('MyFitnessPal is not sharing nutrition with Apple Health. Check it in the iPhone Settings app: Health, Data Access & Devices, MyFitnessPal.');
  expect(guide.waitingChecklist('cronometer', 'android')[0].text).toContain('Health Connect, App permissions, Cronometer');
  expect(guide.waitingChecklist(null, 'android')[0].text).toBe("Your tracker is not sharing nutrition with Health Connect. Check in your tracker's settings.");
});

test('no line has an em dash or an American spelling', () => {
  const lines = [guide.CHOOSE_TITLE, guide.VOLYUME_STEPS_TITLE, guide.WAITING_LINE, guide.CHECKLIST_TITLE];
  for (const platform of PLATFORMS) {
    lines.push(...guide.volyumeSteps(platform), guide.timingLine(platform));
    for (const t of TRACKERS) {
      lines.push(
        ...guide.trackerSteps(t, platform), ...guide.waitingChecklist(t, platform).map((i) => i.text),
        guide.trackerStepsTitle(t), guide.waitingTitle(t), guide.foundTodayTitle(t), guide.connectedLine(t),
      );
    }
  }
  for (const line of lines) {
    expect(line).not.toMatch(/[\u2013\u2014]/);
    expect(line).not.toMatch(/\b(synchroniz\w*|authoriz\w*|organiz\w*|recogniz\w*|personaliz\w*|color|center|favorite|program)\b/i);
  }
});
