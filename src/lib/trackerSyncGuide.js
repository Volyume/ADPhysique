// Tracker sync: the words that walk a person through sharing food from
// MyFitnessPal or Cronometer. Pure, so every line can be pinned in one test.
//
// Menu names, checked 25 Dec 2026. Each step names the destination and what to
// switch on, not a long menu path, so it survives a label moving.
// Read directly (both published February and March 2024):
//   cronometer.com/blog/apple-health
//   cronometer.com/blog/health-connect (also: one Android health app at a time)
// Seen only as search-result summaries, because the help sites refused an
// automated read, so these names want a look on a real phone:
//   support.cronometer.com/hc/en-us/articles/360020734212 (Apple Health)
//   support.cronometer.com/hc/en-us/articles/22731903751316 (Health Connect)
//   support.myfitnesspal.com/hc/en-us/articles/360032271092 (Apple Health)
//   support.myfitnesspal.com/hc/en-us/articles/10553948248973 (Health Connect)

import { TRACKER_LABEL } from './food/trackerSync/sources';

export const CHOOSE_TITLE = 'Which one do you log in?';
export const VOLYUME_STEPS_TITLE = 'In Volyume';

const storeName = (platform) => (platform === 'ios' ? 'Apple Health' : 'Health Connect');
const trackerName = (tracker) => TRACKER_LABEL[tracker] ?? 'your tracker';

export function trackerStepsTitle(tracker) {
  return `In ${trackerName(tracker)}`;
}

const SHARE_NUTRITION = 'When you are asked what to share, allow everything, or at least nutrition: energy, protein, carbohydrates and fat.';

const TRACKER_STEPS = {
  cronometer: {
    ios: [
      "Find Apple Health in Cronometer's More menu, where it connects apps and devices, and connect it.",
      SHARE_NUTRITION,
    ],
    android: [
      "Find Health Connect in Cronometer's More menu, where it connects apps and devices, and connect it. Cronometer connects to one Android health app at a time.",
      SHARE_NUTRITION,
    ],
  },
  mfp: {
    ios: [
      "Find HealthKit Sharing under Sharing & Privacy, in MyFitnessPal's settings. HealthKit means Apple Health.",
      'Turn on what it offers to share, food and nutrition included, then tap Allow.',
    ],
    android: [
      'If MyFitnessPal is linked to Google Health (Fitbit) or Samsung Health, disconnect that first. It cannot be linked to Health Connect at the same time.',
      "Find Health Connect under Apps & Devices, in MyFitnessPal's More menu (or under your profile picture), and tap Connect.",
      'Turn it on and allow every permission. Scroll down to see them all.',
    ],
  },
};

/** The steps inside the tracker's own app; none until a tracker is chosen. */
export function trackerSteps(tracker, platform) {
  return TRACKER_STEPS[tracker]?.[platform === 'ios' ? 'ios' : 'android'] ?? [];
}

export function volyumeSteps(platform) {
  return [
    'Tap Connect below.',
    platform === 'ios'
      ? 'When Apple Health asks, allow Volyume to read energy, protein, carbohydrates and fat.'
      : 'When Health Connect asks, allow what Volyume asks for, nutrition included.',
  ];
}

/** When a check happens. Only iPhone has a health-store change listener. */
export function timingLine(platform) {
  return platform === 'ios'
    ? 'Volyume checks for new food when you open the app, each time you come back to it, and when Apple Health reports a change.'
    : 'Volyume checks for new food when you open the app and each time you come back to it.';
}

export function waitingTitle(tracker) {
  return `Waiting for food from ${trackerName(tracker)}`;
}

export const WAITING_LINE = 'Log a food there, then tap Check again.';
export const CHECKLIST_TITLE = 'Nothing has arrived yet. Check these in order.';

export function foundTodayTitle(tracker) {
  return `Found today's food from ${trackerName(tracker)}`;
}

export function connectedLine(tracker) {
  return `Connected. Food from ${trackerName(tracker)} will appear in your diary.`;
}

function sharingFix(tracker, platform) {
  const ios = platform === 'ios';
  if (tracker === 'cronometer') {
    const where = ios ? 'in the Health app: Sharing, Apps, Cronometer' : 'in Health Connect, App permissions, Cronometer';
    return `Check it is connected in Cronometer's More menu, where it connects apps and devices, and that it may share nutrition ${where}.`;
  }
  if (tracker === 'mfp') {
    return ios
      ? 'Check it in the iPhone Settings app: Health, Data Access & Devices, MyFitnessPal.'
      : 'Check it in MyFitnessPal under Apps & Devices, Health Connect, and in Health Connect, App permissions, MyFitnessPal.';
  }
  return "Check in your tracker's settings.";
}

/** The likely causes, most likely first. `key: 'access'` takes the health settings button. */
export function waitingChecklist(tracker, platform) {
  const name = trackerName(tracker);
  const Name = name.charAt(0).toUpperCase() + name.slice(1);
  return [
    {
      key: 'sharing',
      text: `${Name} is not sharing nutrition with ${storeName(platform)}. ${sharingFix(tracker, platform)}`,
    },
    {
      key: 'access',
      text: platform === 'ios'
        ? 'Volyume is not allowed to read it. Check in the Health app: Sharing, Apps, Volyume.'
        : 'Volyume is not allowed to read it. Check in Health Connect, App permissions, Volyume.',
    },
    { key: 'logged', text: `Nothing is logged in ${name} today yet. ${WAITING_LINE}` },
  ];
}
