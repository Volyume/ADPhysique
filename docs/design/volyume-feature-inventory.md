# Volyume functionality inventory: what any redesign must preserve

LOC-753 (stage 1, piece 1 of LOC-742). Written 2026-11-26 from main at baseline `a0ddcde28` (app version 3.4.0). Documentation only; no source file was changed. Companion files: `docs/design/volyume-product-understanding.md` and `docs/design/volyume-tab-discrepancy.md`.

## How this was built (so nothing has to be rediscovered)

- Registered routes were read from `src/navigation/RootNavigator.js`: the five tab stacks (`HomeStack` :477, `PlansStack` :588, `DiaryStack` :412, `ProfileStack` :643 which is the Coach tab, `CommunityStack` :527), the auth and setup stacks (`WelcomeStack` :840, `Article9ConsentStack` :866, `ProOnboardingStack` :884), and the tab navigator `MainTabs` :744 (tabs at :805-809) wrapped by `LockedMainTabs` :823 (biometric app lock).
- "Reached from today" comes from a code search for each route name in `src/` outside tests (callers listed in this table are screen or component files), plus the tab layout in `docs/app-rework-2026-10/SPEC.md` (decision D231, five tabs).
- "What it does" comes from each screen file's header comment and its navigation targets, not from the founder's screenshots.
- "In the six approved screens?" compares with the six approved PNGs (Today, Train, Nutrition, Progress, Community, Coach; viewed 2026-11-26). **yes** = the screen itself is drawn. **partly** = an entry row or button to it is drawn, or part of its content. **no** = nothing of it is drawn.
- Flags: **S** = safety-adjacent (CLAUDE.md Section 2: ED-safety system, calorie floors, calm mode, Beat UK, ED-pattern flag, injury constraints); **G** = GDPR or Article 9 adjacent (health consent, data export or deletion, sign-out, privacy, Community privacy, minors); **E** = engine output (deterministic coaching, no AI); **$** = dormant billing. Rows with S or G must not be redesigned without extra care and, for S, a founder stop-and-ask (CLAUDE.md Section 2).
- Count (counted from `RootNavigator.js`): 149 screen registrations, 111 distinct route names, 109 distinct screen components (`RecapStory` reuses `YearOfLiftsScreen`; `CoachingSetup` reuses `ProOnboardingScreen`). `src/screens/` holds 109 screen files, of which four billing screens and `paywallExcerpts.js` are unregistered, plus the registered screens listed here. Several screens are registered in more than one stack (WorkoutSummary, ShareCard, ClipCamera, ExerciseDetail, WorkoutHistory, HowYouTrain, CommunityCompose, CommunityPost and others), so a redesign must keep them reachable from every tab that reaches them today.
- Not in scope here: design suggestions (piece 2).

## 0. Tab bar, shell and global behaviour

| Feature | Route or file | Reached from | What it does | Approved? | Risk if forgotten | Flags |
|---|---|---|---|---|---|---|
| Tab bar (five tabs: Today, Train, Nutrition, Coach, Community) | `MainTabs`, `components/VolyumeTabBar.js` | Everywhere inside the app | Five tabs (D231). Amber dot on Coach when an unseen weekly review exists; dot on Community when something is unseen; the whole bar hides while `ActiveWorkout` is focused | partly (approved shows six tabs including Progress; see tab-discrepancy) | Tab count and order change every deep link, notification route and cross-tab call (`navigation/navigateCrossTab.js`, `notificationRoute.js`) | |
| Active-session mini bar | `components/ActiveSessionMiniBar.js` | Docks above the tab bar mid-workout | Shows exercise name or rest countdown; tap returns to the workout | no | A user mid-workout leaves the logger and cannot get back | |
| Biometric app lock | `components/BiometricLockScreen.js`, `lib/biometricLock.js`, `LockedMainTabs` | App open when switched on in Settings > Privacy and legal | Optional Face ID or fingerprint gate over MainTabs only | no | Privacy promise for health data broken | G |
| Boot decision chain | `RootNavigator` render decision (~:2571-2737) | App start | Splash, sign-in retry, "Could not open your data" reset, Welcome, consent, onboarding, main app, in that order | no | Consent gate skipped or reordered (forbidden by CLAUDE.md Section 2) | G |
| Splash, retry and database-error screens | `SplashScreen` (:2785) and in-file screens | App start or failure | Calm waiting and recovery states | no | A failure shows a blank or crash | |
| Deep links and notification routing | `RootNavigator` linking config (:1002+), `navigation/safeGetStateFromPath.js`, `notifications/notificationRoute.js` | `volyume://` and `https://volyume.app` links, push taps | Maps links to routes: workout, diary, routine, `progress` (now Coach root), `coach`, `checkin`, challenge, Community paths | no | Every old link and push tap lands wrong | |
| What's new sheet | `components/WhatsNewSheet.js` (mounted from `HomeScreen`) | First open after an update | Per-version list of new user-facing features | no | Users miss new features (owner rule on its wording in CLAUDE.md) | |
| Toast, AppAlert, BottomSheet, ScreenBoundary (error boundary) | `components/Toast`, `AppAlert`, `BottomSheet`, `ScreenBoundary` | Everywhere | Calm failures, confirm dialogs, sheets, per-screen crash containment | no | A failure becomes a crash or a silent loss | |
| Sync status and offline behaviour | `lib/sync/runner.js` `getStatus()`, `lib/syncQueue.js` | Header indicator, background | Synced, pending, offline, error; queue retries with back-off | no | Silent data loss; users cannot tell if data is safe | G |
| Home-screen widgets (Android) | `src/widgets/`, row "Home screen widget" in Settings (shown on Android only, `SettingsScreen.js:85`) | Settings > Display & accessibility | Two widgets: your next session, and this week's consistency | no | A shipped feature disappears | |
| Rest-timer live notification, iOS Live Activity | `modules/rest-timer-live`, `modules/live-activity`, `lib/notifications/restEnd.js` | During a workout | Lock-screen rest countdown and finished alert | no | Rest timing is lost when the phone is locked | |

## 1. Today tab (route `HomeTab`, root `Home`)

| Screen / feature | Route | Reached from | What it does | Approved? | Risk if forgotten | Flags |
|---|---|---|---|---|---|---|
| Today home | `Home` (`HomeScreen.js`) | Tab 1; default launch tab | Morning weigh-in, one "needs you" line (`components/home/TodayLine.js`, ranked: block finished, plan update choice, coaching decision, weekly check-in, limitation decision, recovery week, re-entry, plan rebuilt note, nutrition phase), the main workout card (next workout, or "Week complete" / "Block complete"), one offer at a time (Set up coaching, injuries question, See who is training, getting-started nudge), "Since your check-in", friends trained today, plateau note | partly (approved Today draws next workout, Start, weigh-in, calories, rings, coaching rows, last workout; main has moved the rings, coaching rows and last workout elsewhere and adds the "needs you" line and states below) | The only place the next workout is decided and offered; the "needs you" ranking carries safety wording | S, E |
| Next workout card states | in `HomeScreen.js` using `programmePosition.resolveNextSession`, `isWeekComplete` | Today | First outstanding required session in plan order; "Week complete"; "Block complete"; re-entry prompt after a gap | partly | Workouts are not weekday-scheduled; a calendar-style redesign would misreport the next workout (see product-understanding) | E |
| Workout options sheet | `components/HomeChangeWorkoutSheet.js` | Today main card "..." | View the planned workout, blank workout, pick a different session from the plan, skip this workout this time | partly (the "..." is drawn) | User cannot train out of order, start blank, or skip | |
| Morning weigh-in prompt | in `HomeScreen.js` | Today | Log today's weight; figures withheld under calm mode or an open ED flag | yes ("Morning weight, Log weight") | Weigh-in history and trend input lost; ED suppression forgotten | S |
| Re-entry prompt | `lib/reEntry*.js` via `HomeScreen.js` | Today after a gap | Asks how to restart after time away | no | Returning users get a harsh restart | E |
| Plan rebuild choice and note | `PlanRebuildChoiceCard` (via TodayLine), `components/home/PlanRebuildNoteSheet.js` | Today | "Your plan can be updated", "Not now", plan rebuilt note | no | Plan updates are never offered | E |
| Community unseen sync | `components/home/CommunityUnseenSync.js` | Background | Keeps the Community tab dot current | no | Tab dot stops working | |
| Plateau note | in `HomeScreen.js` | Today | Notes a stalled lift | no | | E |

## 2. Train tab (route `PlansTab`, root `Plans`)

| Screen / feature | Route | Reached from | What it does | Approved? | Risk if forgotten | Flags |
|---|---|---|---|---|---|---|
| Train home | `Plans` (`PlansScreen.js`) | Tab 2 | Plan card (name, style, "Week N of 6", this week's days, Start next workout, View plan), this week's volume strip, block card, Recent sessions (with Repeat on the newest, All sessions), Your setup (Adjust training plan, Injuries & limitations), Plans (library, Create your own, Past blocks, Previous plans, Archived plans), Saved workouts, folders | partly (approved shows programme, week, workouts, Start, Manage programme rows) | The programme's whole management lives here | E |
| Plan detail | `PlanDetail` | Train, plan library, Today | A plan's sessions, activate, archive, copy from library, reorder | partly ("View full plan") | No way to inspect or activate a plan | E |
| Routine (session) detail and editor | `RoutineDetail` | Train, plan detail, Today sheet | One session's exercises, swaps with scope (this session or all), start | partly | Cannot edit or start a specific session | E |
| Exercise detail | `ExerciseDetail` | Train, Lifts, Summary, Today, cross-tab | Exercise history, estimated one-rep-max trend windows, personal records | partly (Personal best row on Progress) | Exercise library and history lost | |
| Manual builder | `ManualBuilder` | Train "Create your own", Start choice, Plan update | Build your own plan or session from scratch | no | Users who reject generated plans are stranded | |
| Plan library | `PlanLibrary` | Train, Start choice, Plan update, Consistency | Browse authored plans; collections; copy to own | yes (row "Plan library") | | E |
| Plan update | `PlanUpdate` | Train "Adjust training plan", Today, Goal setup | Rebuilds the plan from goal, days, equipment, focus muscles, with a dry run and shortfall notes | partly ("Adjust training plan") | Plan changes (days, equipment, focus) cannot be made | E |
| Mesocycle (training blocks) | `MesocycleBuilder` | Train "Past blocks", Consistency | Past and current blocks, long-term progress; start next block | partly ("Training blocks") | Block history and next-block choice lost | E |
| Block reflection | `BlockReflection` | Train, blocks | End-of-block review | no | Block close-out missing | E |
| Volume heatmap | `VolumeHeatmap` | Train volume strip, Consistency | Weekly sets per muscle against bands, windows 1 to N weeks | partly ("View volume" on Progress) | Volume judgement surface lost | E |
| Workout history | `WorkoutHistory` | Train "All sessions" | Every logged session; clips (videos) viewable and deletable here | partly | History and video deletion lost | G |
| Workout summary | `WorkoutSummary` (also in Today, Coach stacks) | After a workout; Train, Recovery, History | Totals, PRs, notes, share, post to Community, coach hints | no | Post-workout moment lost | |
| Build workout (quick or blank session) | `BuildWorkout` | Today sheet, Exercise detail, Routine detail, Coach review | Quick session from a kit or blank | no | Ad-hoc training impossible | |
| Active workout (logger) | `ActiveWorkout` (`ActiveWorkoutScreen.js`, 7,503 lines; `components/workout/session/*`) | Start buttons, mini bar, notifications | Set table with one-tap logging, rest strip and timer, keyboard bar, per-exercise history, notes, record line, finish, video clip per set, skip or end early | partly (only the Start button) | The core product action; any regression loses sets mid-workout | E |
| Share card and clip camera | `ShareCard`, `ClipCamera` (registered in Today, Train and Coach stacks) | Summary, Lifts, Body metrics, Year of lifts, Coach output | Workout, PR, milestone and before/after cards; video shares with trim; no name, bodyweight or private notes (exception: progress card, withheld under calm or ED flag) | no | Sharing lost; privacy rules for cards broken | G, S |
| Injuries & limitations (How you train) | `HowYouTrain`, `HowYouTrainAdd`, `TrainingConsiderations`, `AvoidedMovements` (registered in Today, Train, Coach and onboarding stacks) | Train "Injuries & limitations", Today line, onboarding step 6 | Records constraints; plan and swaps work around them; add wizard; avoided-movement list | partly ("Injuries & limitations" row on Train and Coach) | Users with injuries get unsafe plans | S, E |
| Workout settings | `SettingsWorkout` (registered in Today, Train, Coach, onboarding) | Settings, How you train | Rest timer, auto-start, sounds, session length, rest alerts | no | | |

## 3. Nutrition tab (route `DiaryTab`, root `Diary`)

| Screen / feature | Route | Reached from | What it does | Approved? | Risk if forgotten | Flags |
|---|---|---|---|---|---|---|
| Diary | `Diary` (`DiaryScreen.js`) | Tab 3 | Date pager, calorie and macro card (tap target opens targets), planned-meals line, Meals, Add another meal, Water, tools (Meal builder, Higher-calorie day, copy from another day), offers (meal reminders, barcode fixes), Trends door | yes (kcal remaining, macros, Log food, Scan, meals, Nutrition trends) | Daily logging and targets lost | S |
| Food search / picker | `FoodSearch` | Diary "Log food", Add custom, Recipe builder, Saved meals | Search, Recent, Suggested, Favourites, sources: bundled UK data (CoFID), Open Food Facts, USDA | partly ("Log food") | Cannot log food | |
| Barcode scan | `ScanBarcode` | Diary "Scan", Food search | Live camera scan, waterfall lookup, hit or label fallback | yes ("Scan") | Fast logging lost | |
| Label scan (OCR) | `ScanLabel` | Barcode miss | Front of pack then nutrition panel, on-device text recognition | no | Unknown foods cannot be added by photo | |
| Add custom food | `AddCustomFood` | Food search, scans | Manual entry with sanity checks | no | | |
| My recipes, Recipe builder, My meals (saved meals) | `MyRecipes`, `RecipeBuilder`, `MyMeals` | Food search | Compose, edit, log recipes and saved meals | no | Saved meal and recipe data stranded | |
| Meal plan | `MealPlan` | Diary planned-meals line, Coach output | Generated meal plan from targets and dietary needs; swap, mark eaten, add to diary | no | Meal plan feature lost | S |
| Food insights (Nutrition trends) | `FoodInsights` | Diary header Trends | Adherence over 7, 14, 30, 90 days against target | yes ("Nutrition trends") | | S |
| Nutrition targets | `NutritionTargets` (Coach stack) | Diary calorie card, Coach setup, Check-in, Today | Calorie and macro targets from the engine, reconciled against the active meal plan before commit; floors enforced | partly ("Nutrition settings") | Targets are the nutrition half of coaching; floors are ED-safety | S, E |
| Nutrition education | `NutritionEducation` | Onboarding, Targets | Five-minute explainer on calories and macros | no | | |
| Dietary needs | `SettingsDietary` | Settings > Nutrition | Diet preference, 14 allergen excludes, flagged foods | no | Allergen filtering lost | S |
| Credits (data licences) | `Credits` | Settings > Help and about | Attribution for Open Food Facts (ODbL), CoFID (OGL v3), USDA | no | Licence breach | G |

## 4. Coach tab (route `ProfileTab`, root `You`), including what used to be Progress

| Screen / feature | Route | Reached from | What it does | Approved? | Risk if forgotten | Flags |
|---|---|---|---|---|---|---|
| Coach home | `You` (`YouScreen.js`) | Tab 4 (labelled Coach); `volyume://progress` | Settings gear; Set up coaching card; This week (one changing card: countdown, check-in open, this week's decision) with Your week and Past decisions; Your progress (Training, Body, Progress photos, Recovery); Looking back (Consistency, Recaps, Year of lifts); Your coaching setup (Goal and phase, Nutrition targets); Safety checks (Goal lock, Wellbeing check) | partly (approved Coach and Progress images draw parts) | The weekly coaching loop, all progress surfaces and safety checks sit here | S, E |
| Weekly check-in | `WeeklyCheckIn` | Coach This week card, Today line, `volyume://checkin`, push | The weekly questionnaire (energy score 1 to 5, training performance, adherence, recovery, notes) that feeds the weekly coach run | yes ("Weekly check-in, Due in 5 days") | The coaching loop stops | S, E |
| Coaching decision (coach output) | `CoachOutput` | Coach card, Today line, `volyume://coach`, push | This week's decision: what the coach saw, what changes, what to apply (confirm then apply), why | partly ("View coaching review") | Core coaching product; apply step enforces floors | S, E |
| Coach review / weekly summary | `CoachReview`, `WeeklyStory` | Recovery, Coach "Your week" | Review of the check-in; connected weekly story (train, eat, weigh, decision) | partly ("Weekly summary") | | S |
| Held history | `CoachHeldHistory` | Coach output | Decisions the coach held back and why | no | | S |
| Goal and phase setup | `ProGoalSetup`, `GoalChangeSummary` | Coach setup row, Plan update | Training goal, phase (cut, maintain, gain), summary of what changed | partly ("Your coaching plan") | Goal changes cannot be made | S, E |
| Goal lock consent | `GoalLockConsent` | Coach Safety checks | Self-serve edit of the goal-lock consent (competition goals) | no | ED-safety surface; do not alter | S, G |
| Wellbeing check | `WellbeingCheck` | Coach Safety checks | SCOFF screening; sets calm-mode inputs; Beat UK helpline | no | ED-safety system | S, G |
| Methodology | `Methodology` | Coach output, onboarding | "How Precision Coaching works": static trust page | no | | |
| Coaching setup (quick-start to full) | `CoachingSetup` (onboarding screen in coaching mode) | Coach card, Check-in, Targets | Completes the coaching questionnaire later | no | Quick-start users never get coaching | E |
| Lifts (strength) | `LiftProgress` | Coach > Training row | Where you are getting stronger: exercises trending up, bests, strength level | yes (Progress "Strength": 9 of 18 getting stronger, Personal best) | Core progress view | S |
| Body metrics | `BodyMetrics` | Coach > Body row, Today weigh-in | Weigh-ins, trend, weekly change, body composition; figures withheld under calm or ED flag | yes (Progress "Bodyweight") | Weight tracking and its safety gate | S, G |
| Progress photos and scans | `ProgressPhotos` | Coach > Progress photos row | Photo sets, scan sessions, compare, before/after share; hidden under calm or ED flag or failed read | partly ("Progress photos" row) | Visual progress lost; photos are health-adjacent personal data held on the phone and in the cloud | S, G |
| Recovery | `Recovery` | Coach > Recovery row, the readiness cards, the active workout | Per-muscle recovery estimate; next session readiness; descriptive only (D204) | yes ("Recovery, 4 muscles still recovering") | | E |
| Consistency | `Consistency` | Coach > Looking back | Block card, load, training days | no | | E |
| Recaps (monthly) and Year of lifts | `RecapStory`, `YearOfLifts` | Coach > Looking back | Swipeable story cards; Year of lifts after 365 days | no | Retention features lost | |
| Notification settings | `NotificationSettings` | Settings, onboarding | Categories, quiet hours, training reminders | no | Push control lost (every category needs a disable path) | G |
| Coaching reminders | `CoachingReminders` | Settings, Check-in | Morning weight and weekly check-in nudges, missed check-in follow-up | no | Reminders cannot be changed | S |
| Import (Hevy or Strong CSV) | `Import` | Settings > Your data | Preview and confirm an import | no | Migration path lost | G |
| Debug log | `DebugLog` | Settings > Help and about (press and hold) | Last 200 events | no | Tester support | |
| Privacy policy | `PrivacyPolicy` (in Welcome, Consent, Coach stacks) | Settings, consent, sign-in | The policy text; last updated 17 October 2026 | no | Legal requirement | G |

## 5. Settings (Coach stack, from the gear on Coach)

| Screen | Route | What it does | Approved? | Risk if forgotten | Flags |
|---|---|---|---|---|---|
| Settings landing | `Settings` | Six groups: Training (Coaching, Workout), Nutrition (Dietary needs), Reminders (Notifications, Coaching reminders), Display & accessibility (Display, Units, Home screen widget), Privacy & data (Your data, Privacy and legal, Community), Account & help (Account, Profile, Help and about) | partly (approved Coach shows "Settings >") | Every preference lives here | G |
| Coaching settings | `SettingsCoaching` | Calmer coaching (wellbeing mode), session readiness check, cycle tracking, show the science, coaching style | no | Calm mode switch lives here: ED-safety | S |
| Display | `SettingsDisplay` | Theme: Dark default, Light, Match phone; free for everyone | no | Appearance | |
| Units | `SettingsUnits` | Body weight and energy units | no | Unit mistakes | |
| Your data | `SettingsData` | Back up app data (JSON), export workout log (CSV), import, restore backup, restore snapshot, clear history, workout videos storage | no | Data export and deletion rights (GDPR) | G |
| Snapshots | `Snapshots` | Restore automatic safety snapshots (two-tap, destructive) | no | Recovery path | G |
| Privacy and legal | `SettingsPrivacy` | App lock, health-data consent, share scanned labels, usage data, email, privacy policy | no | Consent withdrawal and privacy controls | G |
| Account | `SettingsAccount` | Identity, sign-in methods, **Sign out**, **Delete account** | no | Sign-out and account deletion are legal and store requirements | G |
| Sign-in methods and set new password | `SettingsSignInMethods`, `SetNewPassword` | Link or unlink Apple, Google, email; last method cannot be removed; password reset link target | no | Lock-out | G |
| Profile | `SettingsProfile` | Height, age, sex, photo and details (validated; feed BMR and floors) | no | Inputs to calorie floors | S, G |
| Help and about | `SettingsAbout`, `SettingsFaq` | FAQ, feedback, rating, credits, version | no | Support route | |
| Community privacy (also in Community stack) | `CommunityPrivacy` | Who can follow, message, see you; training profile bands | no | Privacy controls for social data | G |

## 6. Community tab (route `CommunityTab`, root `Community`)

| Screen | Route | What it does | Approved? | Risk if forgotten | Flags |
|---|---|---|---|---|---|
| Community hub | `Community` (`CommunityHubScreen.js`) | Header: search, activity, messages. Segments Feed, People, Groups, You; gym challenge row; dot when unseen | yes (Groups segment drawn: New group, Browse open groups, Messages, Notifications) | | G |
| Join (handle and rules) | `CommunityJoin` | Nobody is in Community until they choose a handle and accept the rules; records consent; "Share what I did" switch shown on with the audience at Followers for a new member (off for under-18s) | no | The consent record for social features | G |
| Rules | `CommunityRules` | Rules, privacy, reporting, moderator powers, contact, version | no | Moderation transparency | G |
| Privacy | `CommunityPrivacy` | See section 5 | no | | G |
| Training profile | `CommunityTrainingProfile` | Training bands each with its own toggle; session sharing toggle and audience (a stored row with no audience reads as Everyone; new members start at Followers) | no | Sharing defaults (see product-understanding section 8) | G |
| Edit profile | `CommunityEditProfile` | Typed profile facts: styles, goal, gym, bio | no | | G |
| Profile (other person) | `CommunityProfile` | One person as a lifter; follow, message, report, block | no | | G |
| Search, Find people, People list | `CommunitySearch`, `CommunityFindPeople`, `CommunityPeopleList` | By handle; six discovery doors (my gym, near me, train like me, open to train together, may know) | partly (People segment named) | | G |
| Followers, Connections | `CommunityFollowers`, `CommunityConnections` | Manage follow relationships | no | | G |
| Activity | `CommunityActivity` | In-app record of follows, reactions, comments (push is an extra) | partly ("Notifications" row) | | G |
| Compose post | `CommunityCompose` (also in Today stack) | Post a training story from something actually logged; nothing automatic except the on-by-default session share (shown switched on before joining, can be turned off) | no | | G |
| Post and thread | `CommunityPost` (also in Today stack) | One story with comments, "Respect" reaction, report, delete | partly (Feed segment named) | | G |
| Messages | `CommunityConversations`, `CommunityConversation` | One-to-one text between connected people | yes ("Messages" row) | | G |
| Groups | `CommunityGroupCreate`, `CommunityGroup`, `CommunityGroupMembers`, `CommunityGroupChat` | Create, browse, join; roster with admin requests; text-only group chat, members only | yes ("New group", "Browse open groups") | | G |
| Dimension page and Board | `CommunityDimension`, `CommunityBoard` | People who chose the same gym, area, style; leaderboards rendered as people rows | no | | G |
| Add a gym | `CommunityGymAdd` (also onboarding) | Add a missing gym, UK postcode checked | no | | G |
| Moderation queue | `CommunityModeration` | Moderator queue; "harmful body or eating content" flagged priority by the server | no | Safety of vulnerable users | S, G |
| Gym challenge | `ChallengeJoin`, `Challenge` | Join from link or code after consent; entrant board and score; free-for-life grant at a final score of 50 or more | no | A live promotion | G |
| Presence | `lib/community/presence.js`, `homeFriendsRow.js` | "N people you follow trained today" on Today, live presence | no | Social proof lost | G |

## 7. Before the main app: welcome, consent, onboarding

| Screen | Route | What it does | Approved? | Risk if forgotten | Flags |
|---|---|---|---|---|---|
| Welcome and Login | `Welcome`, `Login` | Store-screenshot welcome; sign-in sheet: Apple, Google, email and password (no guest mode) | no | No way in | G |
| Article 9 consent | `Article9Consent` | Explicit health-data consent; blocks the app until ticked; fails closed for new users | no | Legal gate; must not be weakened, reordered or made skippable | G |
| Start choice | `StartChoice` | Full coaching setup (recommended) or go straight to training | no | | |
| Onboarding (8 steps) | `ProOnboarding` | Account, Baseline, Body composition, Training week, Your gym, Injuries & limitations, Training focus, Check-in rhythm; sex and every required field block progress (no defaults) | no | Biological sex gate is a regression-guarded rule | S, G |
| Setup complete | `ProSetupComplete` | Rationale for the first plan; first workout hand-off | no | | E |
| Challenge join during setup | `ChallengeJoin` | Gym challenge entry before setup | no | | G |

## 8. Present in code but unreachable: do not design

| File | Status | Note |
|---|---|---|
| `ProUpgradeScreen`, `CascadeGateScreen`, `SubscriptionScreen`, `SubscriptionPolicyScreen` | Not registered; dormant billing (D137) | The product is fully free (`proGate.js` `FULL_ACCESS_FOR_ALL = true`). Re-arming monetisation is a founder decision. A redesign must not surface price, trial or upgrade. **$** |
| `paywallExcerpts.js` | Helper for the above | Same |
| Athlete profile, Analytics screens | Deleted in D231 | Contents moved (see tab-discrepancy) |

## 9. What the six approved screens do NOT show (checklist for the assessment)

Settings and all sub-pages; sign-out; account deletion; data export, import, backup, snapshots; consent and legal text; Article 9 consent; onboarding; programme management beyond four rows (plan detail, routine editor, manual builder, mesocycle blocks, block reflection); exercise library and history; the active workout logger, rest timer and summary; progress photos and scans in depth; share cards and video clips; weekly check-in form, coaching decision with confirm-then-apply, held history; Goal lock, Wellbeing check, calm mode, Beat UK signposting, ED-pattern flag states; meal plan, recipes, saved meals, label scan, custom foods, dietary needs; notification settings; challenges, presence, group chat, moderation, Community privacy and joining; What's new; biometric lock; widget and live activity.
