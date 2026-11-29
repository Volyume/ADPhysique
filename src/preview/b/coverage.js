/**
 * The 2b rows of docs/design/stage2-coverage.md (sections A, D, E, F), one
 * entry per table row, with the states the row must show. Frames name the row
 * ids they cover in `covers`; `frames2b.test.js` fails when a row has no frame
 * or when a required state of a row is drawn by no frame.
 * Row text is the checklist's own; it is not a second source of truth.
 */
export const ROWS_2B = [
  // A. Shell and global
  { id: 'A1', lane: 'coach', row: 'Five-tab bar under Nutrition and Coach screens, dots (a dot on a tab)', must: ['default', 'dot'] },
  { id: 'A2', lane: 'coach', row: 'Community row on Coach', must: ['default'] },
  { id: 'A3', lane: 'shell', row: 'Biometric app lock screen (G)', must: ['default'] },
  { id: 'A4', lane: 'shell', row: 'Boot decision chain: splash, retry, "Could not open your data"', must: ['splash', 'retry', 'open-failed'] },
  { id: 'A5', lane: 'shell', row: 'Toast, AppAlert (confirm dialog), ScreenBoundary error page', must: ['toast', 'confirm', 'error-page'] },
  { id: 'A6', lane: 'shell', row: 'Sync status and offline: offline line, pending, failed-save toast on one tab each', must: ['offline', 'pending', 'failed-save'] },
  // D. Nutrition
  { id: 'D1', lane: 'nutrition', row: 'Diary: empty day, full diary with compact summary numbers, large text, calm and open flag (S15)', must: ['empty', 'full', 'calm', 'flag'] },
  { id: 'D2', lane: 'nutrition', row: 'Food search, Recent, Suggested, Favourites, sources: default, no results, offline', must: ['default', 'no-results', 'offline'] },
  { id: 'D3', lane: 'nutrition', row: 'Barcode scan, Label scan (OCR), Add custom food, including a miss and fallback', must: ['default', 'miss'] },
  { id: 'D4', lane: 'nutrition', row: 'My recipes, Recipe builder, My meals', must: ['default'] },
  { id: 'D5', lane: 'nutrition', row: 'Meal plan (S)', must: ['default'] },
  { id: 'D6', lane: 'nutrition', row: 'Food insights, Nutrition trends (S)', must: ['default'] },
  { id: 'D7', lane: 'nutrition', row: 'Nutrition targets with floors as the code shows, Nutrition education, Dietary needs, Credits (S, E, G)', must: ['default'] },
  // E. Coach and Settings
  { id: 'E1', lane: 'coach', row: 'Coach home: default, empty (Set up coaching), check-in due, coaching decision, injuries line, positive screening score', must: ['default', 'empty', 'check-in-due', 'decision', 'screening'] },
  { id: 'E2', lane: 'coach', row: 'Weekly check-in: the form and the confirm (S, E)', must: ['form', 'confirm'] },
  { id: 'E3', lane: 'coach', row: 'Coaching decision (CoachOutput), Coach review, Weekly story link, Held history (S, E)', must: ['decision', 'review', 'story', 'held'] },
  { id: 'E4', lane: 'coach', row: 'Goal and phase setup, Goal change summary (S, E)', must: ['default'] },
  { id: 'E5', lane: 'coach', row: 'Goal lock consent, Wellbeing check with calm mode and Beat UK (S, G)', must: ['default'] },
  { id: 'E6', lane: 'coach', row: 'Methodology, Coaching setup', must: ['default'] },
  { id: 'E7', lane: 'settings', row: 'Notification settings, Coaching reminders, Import, Debug log, Privacy policy (G)', must: ['default'] },
  { id: 'E8', lane: 'settings', row: 'Settings landing and the 12 pages; Sign out and Delete account confirms drawn; Display page lists today\'s options (G, S)', must: ['default', 'confirm'] },
  // F. Community
  { id: 'F1', lane: 'community', row: 'Community hub: Feed, People, Groups, You; gym challenge row; S14 dots; new-count variant; empty', must: ['feed', 'people', 'groups', 'you', 'new-count', 'empty'] },
  { id: 'F2', lane: 'community', row: 'Join, Rules, Privacy, Training profile, Edit profile (G)', must: ['default'] },
  { id: 'F3', lane: 'community', row: 'Profile of another person, Search, Find people, People list, Followers, Connections (G)', must: ['default'] },
  { id: 'F4', lane: 'community', row: 'Activity, Messages (list and conversation) (G)', must: ['default'] },
  { id: 'F5', lane: 'community', row: 'Compose post, Post and thread (G)', must: ['default'] },
  { id: 'F6', lane: 'community', row: 'Groups: create, browse, group, members, group chat (G)', must: ['default'] },
  { id: 'F7', lane: 'community', row: 'Dimension page and Board, Add a gym (G)', must: ['default'] },
  { id: 'F8', lane: 'community', row: 'Moderation queue (S, G)', must: ['default'] },
  { id: 'F9', lane: 'community', row: 'Gym challenge: join and board (G)', must: ['default'] },
  { id: 'F10', lane: 'community', row: 'Presence: "N people you follow trained today" line', must: ['default'] },
];

/** The four journeys the brief names; each lane file defines the ones it owns. */
export const JOURNEYS_2B = ['food-logging', 'weekly-check-in', 'coaching-review', 'community-navigation'];
