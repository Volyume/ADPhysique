# Stage 2 findings trace, piece 2b (LOC-767)

Nutrition, Coach, Settings, Community and the shell states, drawn in the piece 1 kit (`src/preview/b/`, 119 frames, five lanes). Each frame is rendered once at 412 wide, once at 360 wide and once at 360 wide with 2.0x text, beside the current screen (`scripts/paper-render/compose2b.js`); the four journeys are rendered as numbered step sequences. `src/preview/__tests__/frames2b.test.js` fails if a row below has no frame, if a state the row asks for is drawn by no frame, if a frame lacks the "Sample data" label (or says it has no figures), or if a journey tap does not lead to its next step.

Figures are the seeded test persona's own (the same ones the current screen beside the picture shows) or fixed app copy; nothing was invented. Safety, privacy and engine screens draw today's behaviour and strings only; the persona reaches no calorie-floor or rapid-loss gate, so those variants are not drawn (see "Not drawn").

## Checklist rows (docs/design/stage2-coverage.md, sections A, D, E, F)

| Row | What it must show | Frames |
|---|---|---|
| A1 | Five-tab bar under Nutrition and Coach screens, dots (a dot on a tab) | `coach-home-default`, `coach-home-check-in-due` |
| A2 | Community row on Coach | `coach-home-default` |
| A3 | Biometric app lock screen (G) | `shell-biometric-lock` |
| A4 | Boot decision chain: splash, retry, "Could not open your data" | `shell-boot-splash`, `shell-boot-retry`, `shell-boot-open-failed` |
| A5 | Toast, AppAlert (confirm dialog), ScreenBoundary error page | `shell-toast`, `shell-confirm-dialog`, `shell-error-page` |
| A6 | Sync status and offline: offline line, pending, failed-save toast on one tab each | `shell-sync-offline`, `shell-sync-pending`, `shell-sync-failed-save` |
| D1 | Diary: empty day, full diary with compact summary numbers, large text, calm and open flag (S15) | `nutrition-diary-empty`, `nutrition-diary-full`, `nutrition-diary-calm`, `nutrition-diary-flag`, `nutrition-diary-loading` |
| D2 | Food search, Recent, Suggested, Favourites, sources: default, no results, offline | `nutrition-search-default`, `nutrition-search-suggested`, `nutrition-search-more`, `nutrition-search-no-results`, `nutrition-search-offline`, `nutrition-search-portion`, `nutrition-search-failed-save` |
| D3 | Barcode scan, Label scan (OCR), Add custom food, including a miss and fallback | `nutrition-scan-barcode`, `nutrition-scan-barcode-miss`, `nutrition-scan-label`, `nutrition-scan-label-miss`, `nutrition-custom-food`, `nutrition-custom-food-scanned` |
| D4 | My recipes, Recipe builder, My meals | `nutrition-recipes`, `nutrition-recipe-builder`, `nutrition-meals` |
| D5 | Meal plan (S) | `nutrition-meal-plan` |
| D6 | Food insights, Nutrition trends (S) | `nutrition-food-insights`, `nutrition-food-insights-calm` |
| D7 | Nutrition targets with floors as the code shows, Nutrition education, Dietary needs, Credits (S, E, G) | `nutrition-targets`, `nutrition-targets-calm`, `nutrition-education`, `nutrition-dietary`, `nutrition-credits` |
| E1 | Coach home: default, empty (Set up coaching), check-in due, coaching decision, injuries line, positive screening score | `coach-home-default`, `coach-home-empty`, `coach-home-check-in-due`, `coach-home-decision`, `coach-home-screening` |
| E2 | Weekly check-in: the form and the confirm (S, E) | `coach-check-in-form`, `coach-check-in-confirm` |
| E3 | Coaching decision (CoachOutput), Coach review, Weekly story link, Held history (S, E) | `coach-decision`, `coach-review`, `coach-weekly-story`, `coach-held-history` |
| E4 | Goal and phase setup, Goal change summary (S, E) | `coach-goal-setup`, `coach-goal-change-summary` |
| E5 | Goal lock consent, Wellbeing check with calm mode and Beat UK (S, G) | `coach-goal-lock-consent`, `coach-wellbeing-check`, `coach-wellbeing-result` |
| E6 | Methodology, Coaching setup | `coach-methodology`, `coach-setup` |
| E7 | Notification settings, Coaching reminders, Import, Debug log, Privacy policy (G) | `settings-notifications`, `settings-coaching-reminders`, `settings-import`, `settings-debug-log`, `settings-privacy-policy` |
| E8 | Settings landing and the 12 pages; Sign out and Delete account confirms drawn; Display page lists today\'s options (G, S) | `settings-landing`, `settings-coaching`, `settings-display`, `settings-units`, `settings-data`, `settings-privacy`, `settings-privacy-withdraw-confirm`, `settings-account`, `settings-account-sign-out-confirm`, `settings-account-sign-out-failed`, `settings-account-delete-confirm`, `settings-account-delete-confirm-2`, `settings-sign-in-methods`, `settings-new-password`, `settings-profile`, `settings-about`, `settings-faq` |
| F1 | Community hub: Feed, People, Groups, You; gym challenge row; S14 dots; new-count variant; empty | `community-hub-feed`, `community-hub-people`, `community-hub-groups`, `community-hub-you`, `community-hub-new-count`, `community-hub-empty`, `community-hub-groups-mine` |
| F2 | Join, Rules, Privacy, Training profile, Edit profile (G) | `community-join`, `community-rules`, `community-privacy`, `community-training-profile`, `community-edit-profile` |
| F3 | Profile of another person, Search, Find people, People list, Followers, Connections (G) | `community-profile`, `community-profile-me`, `community-search`, `community-search-groups`, `community-find-people`, `community-people-list`, `community-followers`, `community-connections` |
| F4 | Activity, Messages (list and conversation) (G) | `community-activity`, `community-conversations`, `community-conversation` |
| F5 | Compose post, Post and thread (G) | `community-compose`, `community-post` |
| F6 | Groups: create, browse, group, members, group chat (G) | `community-search-groups`, `community-group-create`, `community-group`, `community-group-members`, `community-group-chat`, `community-hub-groups-mine` |
| F7 | Dimension page and Board, Add a gym (G) | `community-dimension`, `community-dimension-calm`, `community-board`, `community-gym-add` |
| F8 | Moderation queue (S, G) | `community-moderation`, `community-moderation-queue` |
| F9 | Gym challenge: join and board (G) | `community-challenge-join`, `community-challenge-join-calm`, `community-challenge`, `community-challenge-calm` |
| F10 | Presence: "N people you follow trained today" line | `community-presence` |

## Improvements placed in 2b screens

| Item | Where |
|---|---|
| S1 five tabs, Community off the bar | tab bar under every Nutrition, Coach and Settings frame; Community row on `coach-home-default`; `community-navigation` starts at that row |
| S2 largest text | every frame rendered at 2.0x, 360 wide; rows restack through the kit |
| S3 48 dp targets | kit controls only |
| S4, requirement 1 | `nutrition-diary-full`: compact summary keeps remaining kcal, protein, carbs and fat as numbers |
| S5 empty ring | `nutrition-diary-empty` (start tick, "Nothing logged yet") |
| S7, S8 | `coach-home-decision` ("1 limitation applied", text from the suggestions document); `coach-home-default` profile line "Account, settings and privacy" |
| S9 Scan outline | Diary frames |
| S10 long names | Community names use `ClampedName`; Diary food names clamp to two lines in the kit `MealRow` |
| S11 states | `nutrition-diary-loading`, `nutrition-search-offline`, `nutrition-search-failed-save`, `shell-sync-*`, `shell-error-page` |
| S14 dots | `coach-home-check-in-due` (Coach dot), `community-hub-new-count` |
| S15 calm, flag, screening | `nutrition-diary-calm`, `nutrition-diary-flag`, `nutrition-food-insights-calm`, `nutrition-targets-calm`, `coach-home-screening`, `community-dimension-calm`, `community-challenge-calm` |

## Journeys (ordered step sequences, tap-tested)

`food-logging` (4 steps), `weekly-check-in` (4), `coaching-review` (4), `community-navigation` (8, starting at the Coach Community row). Sheets: `journey-<id>.png`.

## Kit change made in 2b

`src/preview/kit/Nutrition.js` `MealRow`: at 1.3x text and over the grams and kcal drop under the food name and the name is no longer cut at two lines (it squeezed names to one word and an ellipsis at 2.0x, against requirement 2). Regression test in `previewKit.test.js` fails on the piece 1 kit and passes now. Left as found: the Add food action wraps unevenly at 360 wide (a layout wobble, not a lost name).

## Not drawn, and why

- Calorie-floor, FFM-floor and rapid-loss variants of the targets and the coaching decision: the persona's render reaches none, so there is no real output to copy and the brief forbids computing one.
- Weekly check-in four-step wizard and cycle question; muscle map in Coaching setup; progress and setup rows on `coach-home-empty`.
- Automatic-post withholding under an ED flag in Community: no Community screen carries that wording today.
- Lock screen failed and waiting states, error page "Go to Home" (reachable through frame params, not drawn).
- Today's people icon and the Progress tab: piece 2a.

## Wording and controls in the pictures that the current app does not have

Each is flagged for the design review, not decided here:
- `coach-home-default` status block ("Training on track", "Latest weekly review") and "Due in 5 days": from the approved Coach screen, not from today's code.
- `coach-review` row "This week's decision" linking to the decision: added so the journey can be tapped; today's screen has no such link.
- `shell-boot-splash` caption and the offline and failed-save lines on the shell frames use the app's only existing strings (S11's suggested lines are not in code).
- Accessibility hints on a few Nutrition controls ("Opens the amount and meal") are plain labels written for the picture.

## Defects seen in the current screens (for the design review)

- `src/screens/WeeklyCheckInScreen.js:130`: chips read "Yes yes" and "No no".
- `src/screens/GoalChangeSummaryScreen.js:262`: phase label falls back to the raw value "maintenance".
- `src/screens/ProGoalSetupScreen.js`: body weight in stones while other Coach screens use kg (S13).
- `src/screens/GoalLockConsentScreen.js`: note says "You, then Goal lock" but the screen is under Coach.
- `src/screens/CoachReviewScreen.js`: reached only from the Recovery row; no link to the decision.
- `src/screens/DiaryScreen.js:1854`: the Trends door's accessibility label ("Open nutrition trends and export") differs from its visible label.
- `src/components/AppAlert.js:296`: destructive button text is red; the approved design has no alarm colour. `Toast.js` has variant icons the kit toast does not.
- `src/screens/CommunityFindPeopleScreen.js`: the "fix" doors all open Edit profile.
