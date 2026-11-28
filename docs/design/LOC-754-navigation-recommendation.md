# Navigation recommendation: four, five or six tabs

LOC-754 (LOC-742 stage 1, piece 2). Written 2026-11-28 by senior-opus-1. Assessment only.

Labels as in `LOC-754-design-assessment.md`: **Observed**, **Suggests**, **From memory**.

## Recommendation in one paragraph

**Five tabs: Today, Train, Nutrition, Progress, Coach.** This is the founder's own existing alternative: the prototype's `navmode='five'` is labelled "Five tabs (Community in Today header)", removes Community from the bar and shows `#socialShortcut` inside `.headerextras` next to the date. Community leaves the bar and opens from that header shortcut, with an unread dot, and from a "Community" row on Coach. Progress gets its tab back because it is the screen that answers "is it working?", which is the reason people stay with a coaching app, and the approved Progress screen is strong enough to earn the slot. Five is the most either platform recommends, keeps every label readable at large text sizes on a small Android phone, and matches the leading comparators. The strongest argument against is given in section 5.

## 1. Facts this rests on

**Observed.**
- Main today has five tabs: Today, Train, Nutrition, Coach, Community (`src/navigation/RootNavigator.js:805-809`). Progress was folded into Coach by D231 on 2026-10-22 (LOC-753 `tab-discrepancy`).
- The approved images show six: Today, Train, Nutrition, Progress, Community, Coach. The prototype offers a five-tab switch (READ ME: pending founder approval).
- Prototype tab bar: `grid-template-columns: repeat(6, minmax(0,1fr))`, labels 10.5 px, weight 500, `white-space: nowrap` (`.nav`, `.tab`).
- Apple HIG "Tab bars" and Material 3 "Navigation bar" both cap at five; M3 states three to five (**from memory**, URLs in the assessment (b)).
- Comparators (**from memory**): Hevy 3, Strong 5, MacroFactor 5, MyFitnessPal 5, Fitbod 3 to 4, Caliber 4 to 5. None uses six.

## 2. Width check (why six is a risk)

**Observed** from the prototype CSS: the nav has 4 px side padding at every width, so six tabs get (414 - 8) / 6 = 67.7 px each at 414 px and 58.7 dp each at 360 dp. Labels are 10.5 px, but `@media(max-width:360px)` shrinks `.tab` to **9 px**, the prototype's own fix for the squeeze. "Community" at 10.5 px spans about 57 px at 1x (x 560 to 674 in the 2x PNG), so about 49 px at 9 px. **Suggests**: at 9 px the label fits but sits below the 10 pt iOS standard tab label and well below comfortable reading size; at the system's 1.3x font scale the 9 px label becomes about 64 px, wider than its 58.7 dp column, so it truncates or overlaps. Five tabs give 70.4 dp per tab at 360 dp and keep a 10.5 to 11 px label; four give 88 dp.

## 3. Journeys and tap counts

Counted from the approved screens (six), the prototype's five-tab variant, and my four- and five-tab proposals. "Taps" counts taps from app open on Today to the goal state; screens counts distinct screens shown.

| Journey | Six (approved) | Five: Community off-bar (recommended) | Five: Progress in Coach (main today) | Four: Today, Train, Nutrition, Coach |
|---|---|---|---|---|
| Next workout and start | 1 tap (Today Start workout), 2 screens | 1 / 2 | 1 / 2 | 1 / 2 |
| Log a set | 2 (Start, tap set done), 2 | 2 / 2 | 2 / 2 | 2 / 2 |
| Log weight | 1 (Today "+ Log weight" opens sheet), 1 + sheet | 1 / 1 + sheet | 1 / 1 + sheet | 1 / 1 + sheet |
| Log food and scan | 2 (Nutrition tab, Scan), 3 | 2 / 3; or Today "+ Log food" then Scan: 2 / 3 | 2 / 3 | 2 / 3 |
| Check weekly progress | 1 (Progress tab), 2 | 1 / 2 | 1 tap plus a scroll past the coaching content, 2 (Progress drawn inline on the Coach root: `YouScreen.js:453` renders `<CoachProgress>`, D231) | 1 plus a scroll, 2 (as main today) |
| Read coaching reasoning | 2 (Coach tab, View coaching review), 3 | 2 / 3; or Today "Latest review" 1 / 2 | 2 / 3 | 2 / 3 |
| Complete the check-in | 2 (Coach, Weekly check-in) + the form, 3 | 2 / 3; or Today "Next check-in" 1 / 2 | 2 / 3 | 2 / 3 |
| Open Community | 1, 2 | 1 (Today header people icon), 2 | 1 / 2 | 1 (Today header icon), 2 |

**Suggests.** No option differs by more than one tap on any journey. The recommended five costs nothing on the daily journeys and nothing on Community from Today (the header shortcut is one tap, same as a tab); it costs one tap on Community from any other tab (2 instead of 1). The current main layout costs no extra tap on progress, but progress sits below the coaching status, review button and check-in, so it needs a scroll and is out of sight on arrival. The case for a Progress tab therefore rests on prominence, not tap count: "is it working?" is the question that keeps people on a coaching programme, and a dedicated tab answers it at first glance and gives the approved Progress screen its own full height. That is a weaker margin than a tap saving, which is why section 5 matters. Four tabs saves width but buries both Progress and Community and gives no benefit over five.

## 4. Where everything lives under the recommended layout

Every current stack screen (from `RootNavigator.js` stack definitions, read 2026-11-28) and its new home. Screens shared by several stacks stay registered where they are; only the tab root that opens them changes.

| New tab / entry | Screens |
|---|---|
| **Today** (HomeStack) | Home, BuildWorkout, ActiveWorkout, WorkoutSummary, WorkoutHistory, ShareCard, ClipCamera, CoachReview, HowYouTrain, HowYouTrainAdd, TrainingConsiderations, SettingsWorkout, AvoidedMovements, CommunityCompose, CommunityPost; plus the new header entry to Community |
| **Train** (PlansStack) | Plans, PlanUpdate, PlanDetail, RoutineDetail, ExerciseDetail, ManualBuilder, PlanLibrary, MesocycleBuilder, WorkoutHistory, WorkoutSummary, VolumeHeatmap, ShareCard, ClipCamera, AvoidedMovements, HowYouTrain, HowYouTrainAdd, TrainingConsiderations, SettingsWorkout |
| **Nutrition** (DiaryStack) | Diary, MealPlan, FoodSearch, AddCustomFood, ScanBarcode, ScanLabel, FoodInsights, MyRecipes, MyMeals, RecipeBuilder |
| **Progress** (new tab, screens moved from ProfileStack) | the Progress root (today `src/components/coach/CoachProgress.js`), BodyMetrics, ProgressPhotos, LiftProgress, Consistency, Recovery, VolumeHeatmap, ExerciseDetail, YearOfLifts, RecapStory, Snapshots, WeeklyStory, ShareCard |
| **Coach** (ProfileStack) | You (Coach root), CoachReview, WeeklyCheckIn, CoachingSetup, CoachOutput, CoachHeldHistory, BlockReflection, Methodology, ProGoalSetup, GoalChangeSummary, GoalLockConsent, WellbeingCheck, CoachingReminders, NutritionTargets, NutritionEducation, HowYouTrain, HowYouTrainAdd, TrainingConsiderations, AvoidedMovements, WorkoutHistory, WorkoutSummary; Settings and all its children (SettingsAccount, SettingsSignInMethods, SetNewPassword, SettingsProfile, SettingsCoaching, SettingsDisplay, SettingsUnits, SettingsData, SettingsDietary, SettingsPrivacy, SettingsAbout, SettingsFaq, SettingsWorkout, NotificationSettings, Import, CommunityPrivacy, PrivacyPolicy, DebugLog, Credits) via "Your profile" |
| **Community** (CommunityStack, opened from Today header icon and a Coach row; pushed as its own stack, back returns to the caller) | Community, CommunityJoin, ChallengeJoin, Challenge, CommunityEditProfile, CommunityProfile, CommunitySearch, CommunityActivity, CommunityDimension, CommunityBoard, CommunityGroup, CommunityGroupCreate, CommunityGroupMembers, CommunityRules, CommunityPrivacy, CommunityModeration, CommunityCompose, CommunityPost, CommunityGymAdd, CommunityFindPeople, CommunityPeopleList, CommunityTrainingProfile, CommunityConversations, CommunityConversation, CommunityGroupChat, CommunityFollowers, CommunityConnections |

Deep links: `volyume://progress` currently opens the Coach root (`RootNavigator.js:1090`); under this layout it must open the Progress tab. Community deep links and push notifications must open the Community stack directly, unchanged in tap cost.

Sign-in, consent and onboarding flows sit outside the tab bar and are unchanged by any option.

Nothing is lost: every screen above appears in the current five stacks and has a home here. The only screens that change tab are the Progress group (Coach to Progress) and the Community tab root (bar to header icon).

### Why the Today header is discoverable for Community

**Observed.** The approved Today header has the title left and the date right. The prototype's five-tab mode adds the Community shortcut beside the date (`.headerextras`). The original app reference (`Original app - functional reference/Today.png`) already has a "Community" pill in the Today header, so existing users have met Community there before. **Suggests.** A people icon with a numeric or dot badge for unread messages and notifications, placed at the top right (the place Instagram, Strava and Hevy put inbox/social entries, **from memory**), is a known convention; the badge makes new activity visible without a tab. A "Community" row on Coach catches users who look for it under their profile.

## 5. Strongest argument against

Community is how the gym challenge (migrate 200/201, free for life for a final score of 50 or more) and group training spread, and growth telemetry depends on people finding it. Taking it off the bar lowers its visibility and probably its use; Hevy's growth is widely attributed to putting social at the centre (**from memory**, not verified). If the founder's priority for the next quarter is Community growth rather than coaching retention, the right five is **Today, Train, Nutrition, Community, Coach** (main today) with Progress as the first section of Coach, accepting one extra tap to progress. I still recommend Progress on the bar because the approved Progress screen is the strongest single screen of the six and the coaching promise depends on users seeing their progress; but this is a genuine product fork for the founder.

## 6. Render brief for piece 3

Render all three options from the approved images, at 414 pt and at 360 dp with 1.3x system text, same visual language (white bar, 1 px `#e7e8e9` top line, 22 px icons, active label ink weight 600 with the 3 px amber bar above the icon, inactive `#5c6269` weight 500). Labels at 11 px for five and four tabs.

1. **Six (as approved):** Today, Train, Nutrition, Progress, Community, Coach. Icons as approved (calendar, dumbbell, apple, bar chart, two people, pulse). Active: Progress. Also one frame at 360 dp and 1.3x text to show the "Community" label fit.
2. **Five, recommended (the prototype's `navmode='five'`):** Today, Train, Nutrition, Progress, Coach. Active: Today, rendering the prototype's own treatment: the `#socialShortcut` in `.headerextras` beside the date at top right, with a 44 by 44 (48 dp on Android) hit area and an 8 px ink unread dot (not amber: amber on white is 2.03:1). Also one frame at 360 dp to confirm date and shortcut fit together (the prototype narrows `.headerextras` gap to 3 px there). Second frame: Coach with a "Community" row (people icon, "Groups, messages and challenges", chevron) in the list above "Your profile".
3. **Five, main today:** Today, Train, Nutrition, Coach, Community. Active: Coach, showing the approved Coach screen with the Progress sections drawn inline below the Weekly check-in panel (as `CoachProgress` is today), in two frames: on arrival, and scrolled to Progress.
4. **Four (for comparison only):** Today, Train, Nutrition, Coach; Community in the Today header; Progress as in option 3. Active: Today.
