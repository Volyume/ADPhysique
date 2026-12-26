/**
 * settingsSearchIndex.js - the static index behind the search field on the
 * Settings home (F-037, LOC-870 piece 13).
 *
 * WHY. Settings is 14 rows over 13 screens and the everyday tasks sit two to
 * four taps down ("Restore a snapshot", "Rest timer", "Allergies"). A search
 * field turns that into one tap. Everything here is local and static: no
 * network, no analytics, nothing about the person's own data. An entry is a
 * label, the plain words someone might type for it, and the screen it opens.
 *
 * Every entry opens an existing screen registered in the Coach stack (a guard
 * test reads RootNavigator to prove it). Nothing here changes what a screen
 * does; it only makes it reachable by words.
 *
 * `words` are the extra search terms, never shown. They include the older
 * technical names ("snapshot", "json", "science") so renaming a row to plain
 * words does not strand anyone who knows the old name.
 */

/**
 * @typedef {{
 *   id: string,
 *   label: string,
 *   words: string,
 *   route: string,
 *   where: string,
 *   icon: string,
 *   params?: object,
 *   tab?: string,
 * }} SettingsSearchEntry
 */

import { ASK_COACH_ENABLED } from './askCoach/config';
import { isDiaryGrouped } from './food/diaryGrouping';
import { ICON_MEANING } from './iconMeaning';
import { navigateCrossTab } from '../navigation/navigateCrossTab';

/** @type {SettingsSearchEntry[]} */
export const SETTINGS_SEARCH_INDEX = [
  // Training
  { id: 'coaching', label: 'Coaching', words: 'coach tone autonomy coached collaborative manual style', route: 'SettingsCoaching', where: 'Settings', icon: 'barbell-outline' },
  { id: 'calmer-coaching', label: 'Calmer coaching', words: 'calm mode quieter gentler wellbeing softer', route: 'SettingsCoaching', where: 'Coaching', icon: 'barbell-outline' },
  { id: 'coach-voice', label: "Coach's voice", words: 'voice straight encouraging strict motivational wording how the coach talks', route: 'SettingsCoaching', where: 'Coaching', icon: 'barbell-outline' },
  { id: 'coach-words', label: "Coach's words", words: 'sentences language model cloudflare notes ask your coach wording turn off', route: 'SettingsCoaching', where: 'Coaching', icon: 'barbell-outline' },
  { id: 'session-readiness', label: 'Workout readiness check', words: 'readiness check how do you feel before training pre-session', route: 'SettingsCoaching', where: 'Coaching', icon: 'barbell-outline' },
  { id: 'show-reasons', label: 'Show the reasons behind coaching', words: 'science explanations technical terms brackets', route: 'SettingsCoaching', where: 'Coaching', icon: 'flask-outline' },
  { id: 'pregnancy', label: 'Pregnancy and after birth', words: 'pregnant postnatal baby birth breastfeeding', route: 'SettingsCoaching', where: 'Coaching', icon: 'barbell-outline' },
  { id: 'weight-loss-medicine', label: 'Prescribed weight-loss medicine', words: 'injection medication prescription', route: 'SettingsCoaching', where: 'Coaching', icon: 'barbell-outline' },
  { id: 'menstrual-cycle', label: 'Menstrual cycle in coaching', words: 'period cycle tracking female', route: 'SettingsCoaching', where: 'Coaching', icon: 'calendar-outline' },
  { id: 'workout', label: 'Workout', words: 'training session settings', route: 'SettingsWorkout', where: 'Settings', icon: 'body-outline' },
  { id: 'rest-timer', label: 'Rest timer', words: 'default rest seconds auto-start sounds alert between sets', route: 'SettingsWorkout', where: 'Workout', icon: 'body-outline' },
  { id: 'session-length', label: 'Workout length', words: 'minutes how long workout duration time', route: 'SettingsWorkout', where: 'Workout', icon: 'body-outline' },
  { id: 'bar-weight', label: 'Bar weight', words: 'barbell bar kg 15 20 warm-up plates empty bar', route: 'SettingsWorkout', where: 'Workout', icon: 'body-outline' },
  { id: 'rest-alerts', label: 'Rest finished alert', words: 'rest alerts vibrate vibration exact sound', route: 'SettingsWorkout', where: 'Workout', icon: 'body-outline' },

  // Nutrition
  { id: 'nutrition-targets', label: 'Nutrition targets', words: 'calorie target calories kcal protein target macros macro carbs fat goal', route: 'NutritionTargets', where: 'Settings', icon: 'leaf-outline' },
  { id: 'meals-per-day', label: 'Diary meals per day', words: 'meals breakfast lunch dinner snacks meal slots meal count', route: 'NutritionTargets', where: 'Nutrition targets', icon: 'restaurant-outline' },
  { id: 'group-diary-by-meal', label: 'Group diary by meal', words: 'meals per day grouping list flat split numbered meals meal slots meal count food diary', route: 'NutritionTargets', where: 'Nutrition targets', icon: 'restaurant-outline' },
  // F3-6 (N-029): this setting lives on the Diary, not on a Settings page, and the Diary is a tab of its
  // own, so `tab` sends the person there (the result's "where" line says which control to use).
  { id: 'water-target', label: 'Water target', words: 'water drink drinks glass hydration daily target', route: 'Diary', tab: 'DiaryTab', where: 'Food diary, tap the water target', icon: 'water-outline' },
  { id: 'dietary-needs', label: 'Dietary needs', words: 'food diet restrictions', route: 'SettingsDietary', where: 'Settings', icon: 'leaf-outline' },
  { id: 'allergies', label: 'Allergies', words: 'allergens allergy gluten nuts milk eggs shellfish avoid', route: 'SettingsDietary', where: 'Dietary needs', icon: 'leaf-outline' },
  { id: 'diet', label: 'Diet', words: 'vegan vegetarian pescatarian omnivore meat', route: 'SettingsDietary', where: 'Dietary needs', icon: 'leaf-outline' },
  { id: 'foods-to-leave-out', label: 'Foods to leave out', words: 'avoid exclude never suggest remove disliked', route: 'SettingsDietary', where: 'Dietary needs', icon: 'leaf-outline' },

  // Reminders
  { id: 'notifications', label: 'Reminders', words: 'notifications alerts push reminders nudges', route: 'NotificationSettings', where: 'Settings', icon: ICON_MEANING.reminders },
  { id: 'training-reminder', label: 'Training reminder', words: 'workout reminder time day', route: 'NotificationSettings', params: { section: 'training' }, where: 'Reminders', icon: ICON_MEANING.reminders },
  { id: 'quiet-hours', label: 'Quiet hours', words: 'do not disturb night silence sleep', route: 'NotificationSettings', params: { section: 'quiet' }, where: 'Reminders', icon: ICON_MEANING.reminders },
  { id: 'meal-reminders', label: 'Meal reminders', words: 'log food diary reminder', route: 'NotificationSettings', params: { section: 'meals' }, where: 'Reminders', icon: ICON_MEANING.reminders },
  { id: 'community-alerts', label: 'Community alerts', words: 'follow likes comments messages', route: 'NotificationSettings', params: { section: 'community' }, where: 'Reminders', icon: ICON_MEANING.reminders },
  { id: 'coaching-reminders', label: 'Coaching reminders', words: 'prompts check-in weigh-in', route: 'NotificationSettings', params: { section: 'weighin' }, where: 'Reminders', icon: ICON_MEANING.reminders },
  { id: 'weigh-in-reminder', label: 'Morning weigh-in reminder', words: 'weight weigh in scales morning', route: 'NotificationSettings', params: { section: 'weighin' }, where: 'Reminders', icon: ICON_MEANING.reminders },
  { id: 'check-in-reminder', label: 'Weekly check-in reminder', words: 'checkin check in weekly review', route: 'NotificationSettings', params: { section: 'checkin' }, where: 'Reminders', icon: ICON_MEANING.reminders },

  // Display and units
  { id: 'display', label: 'Display', words: 'screen appearance accessibility', route: 'SettingsDisplay', where: 'Settings', icon: 'contrast-outline' },
  { id: 'appearance', label: 'Appearance: dark or light mode', words: 'theme colours colors night', route: 'SettingsDisplay', where: 'Settings', icon: 'contrast-outline' },
  { id: 'text-size', label: 'Text size', words: 'larger text font bigger accessibility', route: 'SettingsDisplay', where: 'Display', icon: 'text-outline' },
  { id: 'reduce-motion', label: 'Reduce motion', words: 'animation animations movement', route: 'SettingsDisplay', where: 'Display', icon: 'pause-circle-outline' },
  { id: 'haptics', label: 'Haptics', words: 'vibration vibrate buzz', route: 'SettingsDisplay', where: 'Display', icon: 'phone-portrait-outline' },
  { id: 'nutrients-shown', label: 'Nutrients shown', words: 'fibre fiber sugars salt sodium food detail', route: 'SettingsDisplay', where: 'Display', icon: 'leaf-outline' },
  { id: 'units', label: 'Units', words: 'measurement', route: 'SettingsUnits', where: 'Settings', icon: 'scale-outline' },
  { id: 'change-units', label: 'Change units', words: 'kg lb lbs stone pounds kilograms body weight kcal kj kilojoules energy', route: 'SettingsUnits', where: 'Units', icon: 'scale-outline' },

  // Your data
  { id: 'your-data', label: 'Your data', words: 'sync backup import export', route: 'SettingsData', where: 'Settings', icon: 'cloud-outline' },
  { id: 'back-up-data', label: 'Back up your data to a file', words: 'backup back up json save copy export app data', route: 'SettingsData', where: 'Your data', icon: 'save-outline' },
  { id: 'restore-backup', label: 'Restore from backup', words: 'restore json file replace bring back', route: 'SettingsData', where: 'Your data', icon: 'cloud-upload-outline' },
  { id: 'restore-earlier-copy', label: 'Restore an earlier copy of your data', words: 'snapshot snapshots safety copies automatic update undo', route: 'Snapshots', where: 'Your data', icon: 'time-outline' },
  { id: 'export-workouts', label: 'Export everything (CSV)', words: 'csv download spreadsheet sets food weight workouts export workout log measurements body fat steps', route: 'SettingsData', where: 'Your data', icon: 'download-outline' },
  { id: 'handover-report', label: 'Coach handover report', words: 'pdf document gp doctor report share', route: 'SettingsData', where: 'Your data', icon: 'document-text-outline' },
  { id: 'import-app', label: 'Import from another app', words: 'hevy strong bring sessions over', route: 'Import', where: 'Your data', icon: 'swap-horizontal-outline' },
  { id: 'import-food', label: 'Import food history', words: 'myfitnesspal cronometer diary', route: 'SettingsData', where: 'Your data', icon: 'restaurant-outline' },
  { id: 'cloud-sync', label: 'Cloud sync', words: 'sync now last synced retry', route: 'SettingsData', where: 'Your data', icon: 'cloud-outline' },
  { id: 'tracker-sync', label: 'Tracker sync', words: 'myfitnesspal cronometer apple health health connect sync', route: 'TrackerSync', where: 'Your data', icon: 'sync-outline' },
  { id: 'workout-videos', label: 'Workout videos', words: 'clips storage keep videos for until deleted 7 days 30 days 90 days delete space', route: 'SettingsData', where: 'Your data', icon: 'videocam-outline' },
  { id: 'clear-history', label: 'Clear workout history', words: 'delete reset erase workouts', route: 'SettingsData', where: 'Your data', icon: 'trash-outline' },

  // Privacy
  { id: 'privacy', label: 'Privacy and legal', words: 'consent data sharing', route: 'SettingsPrivacy', where: 'Settings', icon: 'shield-checkmark-outline' },
  { id: 'withdraw-consent', label: 'Withdraw consent', words: 'health data consent article 9 delete account withdraw', route: 'SettingsPrivacy', where: 'Privacy and legal', icon: 'shield-checkmark-outline' },
  { id: 'app-lock', label: 'App lock', words: 'face id fingerprint biometric passcode security app lock face id fingerprint', route: 'SettingsPrivacy', where: 'Privacy and legal', icon: 'finger-print-outline' },
  { id: 'hide-numbers', label: 'Hide numbers', words: 'privacy screen shoulder shared gym body weight measurements calories macros cover', route: 'SettingsDisplay', where: 'Display', icon: 'eye-off-outline' },
  { id: 'usage-data', label: 'Share usage data', words: 'analytics opt in opt out tracking', route: 'SettingsPrivacy', where: 'Privacy and legal', icon: 'bar-chart-outline' },
  { id: 'emails', label: 'Emails from Volyume', words: 'email news weekly summary unsubscribe', route: 'SettingsPrivacy', where: 'Privacy and legal', icon: 'mail-outline' },
  { id: 'privacy-policy', label: 'Privacy policy', words: 'legal terms data protection', route: 'PrivacyPolicy', where: 'Privacy and legal', icon: 'document-text-outline' },
  { id: 'community-privacy', label: 'Community privacy', words: 'follow followers block muted mute share who can see', route: 'CommunityPrivacy', where: 'Settings', icon: 'people-outline' },

  // Account, profile and help
  { id: 'account', label: 'Account', words: 'email login', route: 'SettingsAccount', where: 'Settings', icon: 'person-circle-outline' },
  { id: 'sign-out', label: 'Sign out', words: 'log out logout leave', route: 'SettingsAccount', where: 'Account', icon: 'log-out-outline' },
  { id: 'delete-account', label: 'Delete account', words: 'remove close erase wipe', route: 'SettingsAccount', where: 'Account', icon: 'trash-outline' },
  { id: 'sign-in-methods', label: 'Sign-in methods', words: 'apple google email password link', route: 'SettingsSignInMethods', where: 'Account', icon: 'key-outline' },
  { id: 'profile', label: 'Profile', words: 'about you details', route: 'SettingsProfile', where: 'Settings', icon: 'person-outline' },
  { id: 'profile-picture', label: 'Profile picture', words: 'avatar photo image', route: 'SettingsProfile', where: 'Profile', icon: 'person-outline' },
  { id: 'first-name', label: 'First name', words: 'name call me', route: 'SettingsProfile', where: 'Profile', icon: 'person-outline' },
  { id: 'height', label: 'Height', words: 'cm feet inches tall', route: 'SettingsProfile', where: 'Profile', icon: 'resize-outline' },
  { id: 'age', label: 'Age', words: 'birthday years old', route: 'SettingsProfile', where: 'Profile', icon: 'calendar-outline' },
  { id: 'biological-sex', label: 'Biological sex', words: 'male female gender calorie', route: 'SettingsProfile', where: 'Profile', icon: 'male-female-outline' },
  { id: 'help', label: 'Help and FAQ', words: 'help and faq help & faq questions answers support', route: 'SettingsFaq', where: 'Help and about', icon: 'help-circle-outline' },
  { id: 'feedback', label: 'Send feedback', words: 'tell suggestion bug problem contact', route: 'SettingsAbout', where: 'Help and about', icon: 'chatbubble-ellipses-outline' },
  { id: 'email-us', label: 'Email us', words: 'email mail support contact write help', route: 'SettingsAbout', where: 'Help and about', icon: 'mail-outline' },
  { id: 'rate', label: 'Rate Volyume', words: 'review store stars', route: 'SettingsAbout', where: 'Help and about', icon: 'star-outline' },
  { id: 'credits', label: 'Credits', words: 'open food facts attribution licences', route: 'Credits', where: 'Help and about', icon: 'information-circle-outline' },
  { id: 'version', label: 'App version', words: 'build number about', route: 'SettingsAbout', where: 'Help and about', icon: 'information-circle-outline' },
];

// Lower case, punctuation to spaces, single spaces. "Sign-in" and "sign in"
// are the same words; "kg." and "kg" are the same word.
function normalise(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// A typed word matches a stored word when it is the start of it. A trailing
// "s" on a longer typed word is forgiven ("snapshots" finds "snapshot").
function wordMatches(stored, typed) {
  if (stored.startsWith(typed)) return true;
  return typed.length > 3 && typed.endsWith('s') && stored.startsWith(typed.slice(0, -1));
}

// With the coach's words switched off in this build, its two settings are not drawn, so neither is found.
const COACH_WORDS_ENTRIES = ['coach-voice', 'coach-words'];

const PREPARED = SETTINGS_SEARCH_INDEX.filter((entry) => ASK_COACH_ENABLED || !COACH_WORDS_ENTRIES.includes(entry.id)).map((entry, order) => ({
  entry,
  order,
  labelWords: normalise(entry.label).split(' '),
  extraWords: normalise(entry.words).split(' ').filter(Boolean),
}));

/**
 * The entries a query finds, best first. Every typed word must start a word of
 * the label or of the entry's search words; a word found in the label ranks
 * above one found only in the search words. An empty query finds nothing (the
 * Settings home shows its six sections instead).
 *
 * @param {string} query
 * @returns {SettingsSearchEntry[]}
 */
export function searchSettings(query, { grouped = isDiaryGrouped() } = {}) {
  const typed = normalise(query).split(' ').filter(Boolean);
  if (typed.length === 0) return [];
  const scored = [];
  for (const { entry, order, labelWords, extraWords } of PREPARED) {
    // The page draws this control only while the diary is grouped by meal; without it the same words find the switch.
    if (entry.id === 'meals-per-day' && !grouped) continue;
    let score = 0;
    let all = true;
    for (const word of typed) {
      if (labelWords.some((w) => wordMatches(w, word))) score += 2;
      else if (extraWords.some((w) => wordMatches(w, word))) score += 1;
      else { all = false; break; }
    }
    if (all) scored.push({ entry, order, score });
  }
  scored.sort((a, b) => (b.score - a.score) || (a.order - b.order));
  return scored.map((s) => s.entry);
}

/**
 * Opens an entry's page. A Settings page opens in this stack; an entry with a `tab` (the Diary's own settings,
 * F3-6) goes through the tab navigator, the one sanctioned cross-tab jump.
 * @param {object} navigation
 * @param {SettingsSearchEntry} entry
 */
export function openSettingsEntry(navigation, entry) {
  if (entry.tab) navigateCrossTab(navigation, entry.tab);
  else navigation.navigate(entry.route, entry.params);
}
