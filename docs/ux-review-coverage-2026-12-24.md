# Volyume UX review: coverage matrix (24 December 2026)

Companion to [`ux-review.md`](ux-review.md). The rows come from the code (`src/navigation/RootNavigator.js`,
`shellTabs.js` and every file in `src/screens/`), not from the review: 118 screen rows (109 routed screens, 4 billing
screens with no route, the Android widget and 4 system surfaces) and 14 journeys. The live shell is Today, Train,
Nutrition, Progress and Coach, with Community opened from inside (`REDESIGN_ENABLED`).

## What this PC cannot cover, and what is out of scope

- **iPhone.** Nothing in the review has been seen on iOS. Every "seen" below means an **Android emulator**.
- **VoiceOver.** Only TalkBack has been heard.
- **A real phone:** haptics, one-handed reach, real launch, scrolling and search speed, a real poor signal and a
  release build.
- **Out of scope by owner ruling:** the largest text sizes, very small screens, and the website.

## How to read a cell

- A section number (`3.9`) is a section of `ux-review.md`; `C154` is a step of
  [`DEVICE-CHECKLIST-4.6.md`](DEVICE-CHECKLIST-4.6.md); `s5.20` is item 20 of section 5. Each records that the screen
  was used in the running app and that something on that angle was looked at. It does not mean the angle is finished:
  an iPhone and a real phone are still owed for every cell. Most GAPs in columns 10, 11 and 13 (feel, speed, real
  use) close only in Walk P, on a real phone.
- **GAP:** no such record. Frames, code reading, tests, the harness journeys (sections 3.1 to 3.7, 4 and 7) and
  anything marked "tests only" or "not seen" do not count. The area-wide cells of section 7.1 do not count either,
  because they do not name a screen. A screen recorded only as "walked" counts under clarity alone. So a GAP is often a screen that was judged from frames or code and never driven.
- **n/a:** "not first-run" (a new account cannot open the screen), "no fields" (nothing to type or pick),
  "read only", "fixed text", "no prompts", "nothing adjustable", "no route" (not reachable).

Angles: 1 first impressions and onboarding; 2 finding your way; 3 effort; 4 entering and correcting data; 5 clarity;
6 feedback; 7 words; 8 consistency; 9 joined-up; 10 feel; 11 speed; 12 trust; 13 real use; 14 accessibility;
15 platform; 16 interruptions; 17 settings and control.

## Totals

| Area | Rows | Seen | n/a | GAP |
|---|---|---|---|---|
| Onboarding and sign-in | 5 | 36 | 3 | 46 |
| Today | 2 | 15 | 0 | 19 |
| Train: plans and builders | 13 | 21 | 0 | 200 |
| Train: logger, summary, history, exercise | 7 | 26 | 0 | 93 |
| Nutrition | 12 | 37 | 6 | 161 |
| Progress: weight, photos, lifts, records | 10 | 27 | 0 | 143 |
| Coach: home, check-in, review | 11 | 23 | 6 | 158 |
| Community | 28 | 60 | 1 | 415 |
| Sharing | 1 | 2 | 0 | 15 |
| Settings and data | 21 | 18 | 25 | 314 |
| System surfaces (not files in src/screens) | 4 | 0 | 0 | 68 |
| Paywall and billing (no route: the app is free) | 4 | 0 | 68 | 0 |
| Journeys | 14 | 24 | 0 | 214 |
| **All** | 132 | 289 | 109 | 1846 |

## Matrix

### Onboarding and sign-in

| Screen | 1 First | 2 Way | 3 Effort | 4 Entry | 5 Clarity | 6 Feedback | 7 Words | 8 Consist. | 9 Joined | 10 Feel | 11 Speed | 12 Trust | 13 Real use | 14 Access. | 15 Platform | 16 Interr. | 17 Settings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Welcome (first screen, sign-up and sign-in sheets) (`WelcomeScreen`) | 3.9,C148 | C151 | GAP | 3.8,C146 | C150 | 3.12 | 3.8 | GAP | GAP | C148,C149 | 3.11 | C146 | GAP | C152,3.12 | 3.8,C135 | GAP | GAP |
| Health-data consent (`Article9ConsentScreen`) | 3.8 | 3.8 | 3.8 | n/a no fields | 3.8,C136 | GAP | s5.18 | GAP | GAP | GAP | GAP | 3.8 | GAP | 3.8 | 3.8 | 3.8 | GAP |
| How do you want to start? (`StartChoiceScreen`) | 3.8 | 3.8 | 3.8 | n/a no fields | GAP | GAP | GAP | GAP | C139 | GAP | GAP | 3.8 | GAP | GAP | 3.8 | GAP | GAP |
| Setup wizard (also Coach: Set up coaching) (`ProOnboardingScreen`) | 3.8 | C145,C130 | 3.8 | 3.8,C137,C143 | C142 | C144 | 3.8 | GAP | C139 | GAP | GAP | 3.8 | GAP | GAP | 3.8,C137 | GAP | GAP |
| Setup complete ("You're all set") (`ProSetupCompleteScreen`) | GAP | GAP | GAP | n/a no fields | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |

### Today

| Screen | 1 First | 2 Way | 3 Effort | 4 Entry | 5 Clarity | 6 Feedback | 7 Words | 8 Consist. | 9 Joined | 10 Feel | 11 Speed | 12 Trust | 13 Real use | 14 Access. | 15 Platform | 16 Interr. | 17 Settings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Today (`HomeScreen`) | 3.8 | 3.9,C165 | 3.8,3.9 | 3.8,C154 | 3.9,3.12 | 3.8 | 3.9,C167 | 3.9,C162 | 3.9,C166 | GAP | 3.11 | 3.9,C159,C175 | 3.9,C175 | 3.12 | 3.9,C165 | 3.9,C157 | GAP |
| Android home screen widget (`widgets`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |

### Train: plans and builders

| Screen | 1 First | 2 Way | 3 Effort | 4 Entry | 5 Clarity | 6 Feedback | 7 Words | 8 Consist. | 9 Joined | 10 Feel | 11 Speed | 12 Trust | 13 Real use | 14 Access. | 15 Platform | 16 Interr. | 17 Settings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Train tab (`PlansScreen`) | GAP | 3.9 | GAP | GAP | 3.9 | C184 | 3.9,C167 | 3.9 | 3.9 | GAP | GAP | C184,3.11 | GAP | 3.12 | 3.9 | GAP | GAP |
| Plan library (`PlanLibraryScreen`) | GAP | C184 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| One plan (`PlanDetailScreen`) | GAP | C184 | GAP | GAP | GAP | C184 | GAP | GAP | GAP | GAP | GAP | C184,3.11 | GAP | 3.12 | GAP | GAP | GAP |
| One saved workout (`RoutineDetailScreen`) | GAP | GAP | GAP | GAP | GAP | 3.11 | GAP | GAP | GAP | GAP | GAP | C119 | GAP | 3.12 | GAP | GAP | GAP |
| Create your own / Edit plan (`ManualBuilderScreen`) | GAP | GAP | GAP | C156 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | C156 | GAP | GAP |
| New workout / saved workout (`BuildWorkoutScreen`) | GAP | GAP | GAP | C156 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | C156 | GAP | GAP |
| Adjust training plan (`PlanUpdateScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Training blocks (`MesocycleBuilderScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Block review (`BlockReflectionScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Injuries and limitations (`HowYouTrainScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Add an injury or limitation (`HowYouTrainAddScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Search a condition or injury (`TrainingConsiderationsScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Movements to avoid (`AvoidedMovementsScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |

### Train: logger, summary, history, exercise

| Screen | 1 First | 2 Way | 3 Effort | 4 Entry | 5 Clarity | 6 Feedback | 7 Words | 8 Consist. | 9 Joined | 10 Feel | 11 Speed | 12 Trust | 13 Real use | 14 Access. | 15 Platform | 16 Interr. | 17 Settings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Workout logger (with its sheets) (`ActiveWorkoutScreen`) | 3.8 | 3.9 | 3.9,C154 | C120,C155 | 3.9,C157 | C120,3.9 | 3.9 | 3.9 | 3.9,C159 | 3.12,C194 | GAP | 3.9,3.10,C175 | 3.9,3.10 | 3.12 | 3.9,C155 | 3.9,C157 | GAP |
| Set video camera (`ClipCameraScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Workout summary (`WorkoutSummaryScreen`) | 3.9 | C125 | GAP | GAP | 3.9 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | 3.12 | GAP | 3.9 | GAP |
| All sessions (history) (`WorkoutHistoryScreen`) | GAP | GAP | GAP | GAP | GAP | C118 | GAP | GAP | GAP | GAP | GAP | C118 | GAP | 3.12 | GAP | GAP | GAP |
| Edit or log a past session (`SessionEditScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Exercise page (Guide, History, Records) (`WorkoutExerciseDetailScreen`) | GAP | C125 | GAP | GAP | GAP | C177 | GAP | GAP | GAP | GAP | GAP | C177 | GAP | GAP | GAP | GAP | GAP |
| Exercise page, second route (same view) (`ExerciseDetailScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |

### Nutrition

| Screen | 1 First | 2 Way | 3 Effort | 4 Entry | 5 Clarity | 6 Feedback | 7 Words | 8 Consist. | 9 Joined | 10 Feel | 11 Speed | 12 Trust | 13 Real use | 14 Access. | 15 Platform | 16 Interr. | 17 Settings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Diary (Nutrition tab) (`DiaryScreen`) | 3.8 | 3.9,C165 | 3.8 | GAP | 3.8,C138 | 3.12,C191 | GAP | 3.9 | C126,C185 | GAP | GAP | C185,3.11 | GAP | 3.12 | GAP | 3.9 | GAP |
| Food search and add food (`FoodSearchScreen`) | 3.8 | 3.8 | 3.8 | C154,C155 | C147,C158 | 3.8 | GAP | 3.9 | GAP | GAP | 3.9,3.11 | 3.9 | GAP | 3.12 | C155,C188 | 3.9 | GAP |
| New or edit food (`AddCustomFoodScreen`) | GAP | GAP | GAP | C178 | GAP | C124,C178 | GAP | GAP | GAP | GAP | GAP | C123 | GAP | GAP | C178 | GAP | GAP |
| Scan barcode (`ScanBarcodeScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Scan label (`ScanLabelScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Saved meals (`MyMealsScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Recipes (`MyRecipesScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| New or edit recipe (`RecipeBuilderScreen`) | GAP | GAP | GAP | GAP | s5.25 | GAP | GAP | GAP | GAP | GAP | GAP | C123 | GAP | GAP | GAP | GAP | GAP |
| Meal builder (`MealPlanScreen`) | GAP | GAP | GAP | GAP | C196 | GAP | GAP | GAP | GAP | 3.12 | GAP | GAP | GAP | GAP | C188,C196 | GAP | GAP |
| Nutrition targets (`NutritionTargetsScreen`) | GAP | GAP | GAP | C156 | GAP | C118 | GAP | GAP | GAP | GAP | GAP | C118 | GAP | GAP | C156 | GAP | GAP |
| Food trends (insights) (`FoodInsightsScreen`) | GAP | GAP | GAP | GAP | 3.9 | GAP | GAP | 3.9 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Nutrition basics (`NutritionEducationScreen`) | GAP | GAP | n/a read only | n/a no fields | GAP | n/a fixed text | GAP | GAP | n/a read only | GAP | GAP | GAP | GAP | GAP | GAP | n/a no prompts | n/a nothing adjustable |

### Progress: weight, photos, lifts, records

| Screen | 1 First | 2 Way | 3 Effort | 4 Entry | 5 Clarity | 6 Feedback | 7 Words | 8 Consist. | 9 Joined | 10 Feel | 11 Speed | 12 Trust | 13 Real use | 14 Access. | 15 Platform | 16 Interr. | 17 Settings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Progress tab (`ProgressScreen`) | 3.9 | 3.9,C165 | GAP | GAP | 3.9,C161 | 3.9,C118 | 3.9,C167 | 3.9,C162 | 3.9,C162 | GAP | GAP | C118 | GAP | 3.12 | C165 | GAP | GAP |
| Body metrics and weigh-ins (`BodyMetricsScreen`) | GAP | GAP | GAP | C121,C156 | 3.9,C164 | C119 | 3.12 | C162 | C162 | GAP | GAP | C119 | GAP | GAP | C156 | GAP | GAP |
| Progress photos (`ProgressPhotosScreen`) | GAP | GAP | GAP | GAP | C168 | C168 | GAP | GAP | GAP | GAP | GAP | C129,C131 | GAP | GAP | C128 | C128,C129 | GAP |
| Lifts (`LiftProgressScreen`) | GAP | GAP | GAP | GAP | 3.9 | GAP | GAP | 3.9 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Consistency (`ConsistencyScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Recovery (`RecoveryScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Volume (`VolumeHeatmapScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Year of lifts and recaps (`YearOfLiftsScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Personal records (`AllRecordsScreen`) | GAP | GAP | GAP | GAP | GAP | C118 | GAP | GAP | GAP | GAP | GAP | C118 | GAP | GAP | GAP | GAP | GAP |
| Manage records (reset and undo) (`ManageRecordsScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |

### Coach: home, check-in, review

| Screen | 1 First | 2 Way | 3 Effort | 4 Entry | 5 Clarity | 6 Feedback | 7 Words | 8 Consist. | 9 Joined | 10 Feel | 11 Speed | 12 Trust | 13 Real use | 14 Access. | 15 Platform | 16 Interr. | 17 Settings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Coach tab (`YouScreen`) | 3.8 | C165,3.9 | GAP | GAP | 3.12,C193 | 3.12,C134 | C193 | GAP | C139 | GAP | GAP | C134,C139 | GAP | 3.12,C183 | C165 | GAP | GAP |
| Weekly check-in (`WeeklyCheckInScreen`) | GAP | C174 | GAP | C156,3.10 | 3.10 | C163,C174 | GAP | GAP | GAP | GAP | GAP | C122,C175 | GAP | 3.12 | C156 | C163 | GAP |
| Coaching decision (`CoachOutputScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Check-in and weekly volume review (`CoachReviewScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Coaching history (`CoachHeldHistoryScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Your week (`WeeklyStoryScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Update goal and phase (`ProGoalSetupScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | C123 | GAP | GAP | GAP | GAP | GAP |
| What changed (after a goal change) (`GoalChangeSummaryScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Goal lock (`GoalLockConsentScreen`) | GAP | GAP | GAP | GAP | s5.20 | GAP | s5.20 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| How your coach decides (`MethodologyScreen`) | GAP | GAP | n/a read only | n/a no fields | GAP | n/a fixed text | GAP | GAP | n/a read only | GAP | GAP | GAP | GAP | GAP | GAP | n/a no prompts | n/a nothing adjustable |
| Wellbeing check (`WellbeingCheckScreen`) | GAP | GAP | GAP | GAP | s5.42 | s5.42 | GAP | GAP | GAP | GAP | GAP | s5.42 | GAP | GAP | GAP | GAP | GAP |

### Community

| Screen | 1 First | 2 Way | 3 Effort | 4 Entry | 5 Clarity | 6 Feedback | 7 Words | 8 Consist. | 9 Joined | 10 Feel | 11 Speed | 12 Trust | 13 Real use | 14 Access. | 15 Platform | 16 Interr. | 17 Settings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Hub (Feed, People, Groups) (`CommunityHubScreen`) | GAP | C165 | GAP | GAP | 3.10,C172 | 3.11 | GAP | GAP | GAP | GAP | GAP | 3.11 | GAP | 3.12 | GAP | GAP | GAP |
| Join Community (`CommunityJoinScreen`) | GAP | GAP | GAP | 3.8 | 3.10,C173 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | 3.8,C137 | GAP | GAP |
| Edit profile (`CommunityEditProfileScreen`) | GAP | GAP | GAP | C170 | 3.10 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | 3.12 | C170 | GAP | GAP |
| A member profile (`CommunityProfileScreen`) | GAP | GAP | GAP | GAP | 3.10,C172 | 3.11 | GAP | GAP | GAP | GAP | GAP | 3.11 | GAP | 3.12 | GAP | GAP | GAP |
| Search (`CommunitySearchScreen`) | GAP | GAP | GAP | GAP | 3.10 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Notifications (`CommunityActivityScreen`) | GAP | GAP | GAP | GAP | 3.11,C181 | 3.11,C181 | GAP | GAP | GAP | GAP | GAP | 3.11 | GAP | GAP | GAP | GAP | GAP |
| Gym, area and style pages (`CommunityDimensionScreen`) | GAP | GAP | GAP | GAP | 3.11 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Boards (leaderboard) (`CommunityBoardScreen`) | GAP | GAP | GAP | GAP | 3.10 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| A group (`CommunityGroupScreen`) | GAP | GAP | GAP | GAP | 3.10 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Create or edit a group (`CommunityGroupCreateScreen`) | GAP | GAP | GAP | GAP | 3.10 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Group members (`CommunityGroupMembersScreen`) | GAP | C181 | GAP | GAP | C181 | C181 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Group chat (`CommunityGroupChatScreen`) | GAP | GAP | GAP | 3.10,C170 | 3.10 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | 3.12 | C170 | GAP | GAP |
| Messages list (`CommunityConversationsScreen`) | GAP | GAP | GAP | GAP | 3.10 | 3.11 | 3.12 | GAP | GAP | GAP | GAP | 3.11 | GAP | 3.12 | GAP | GAP | GAP |
| One conversation (`CommunityConversationScreen`) | GAP | GAP | GAP | 3.10,C170 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | C170 | GAP | GAP |
| A post and its comments (`CommunityPostScreen`) | GAP | GAP | GAP | C170 | 3.10 | C171 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | 3.12 | 3.10,C170 | GAP | GAP |
| Write a post (`CommunityComposeScreen`) | GAP | GAP | GAP | C170 | 3.10 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | C170 | GAP | GAP |
| Community privacy (`CommunityPrivacyScreen`) | GAP | GAP | GAP | GAP | 3.10 | C134 | GAP | GAP | GAP | GAP | GAP | C134 | GAP | GAP | GAP | GAP | GAP |
| Community rules (`CommunityRulesScreen`) | GAP | GAP | GAP | GAP | 3.11 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Appeal (`CommunityAppealScreen`) | GAP | GAP | GAP | GAP | 3.11 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Moderation (moderators only) (`CommunityModerationScreen`) | n/a not first-run | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Add your gym (`CommunityGymAddScreen`) | GAP | GAP | GAP | C182 | 3.11 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | C182 | GAP | GAP |
| Training profile (`CommunityTrainingProfileScreen`) | GAP | GAP | GAP | GAP | 3.10 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Find people (`CommunityFindPeopleScreen`) | GAP | GAP | GAP | GAP | 3.11 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| People list (`CommunityPeopleListScreen`) | GAP | GAP | GAP | GAP | 3.11 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Followers (`CommunityFollowersScreen`) | GAP | GAP | GAP | GAP | 3.11 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Connections (`CommunityConnectionsScreen`) | GAP | GAP | GAP | GAP | 3.11 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | 3.12 | GAP | GAP | GAP |
| Gym challenge entry (`ChallengeJoinScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Gym challenge (`ChallengeScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |

### Sharing

| Screen | 1 First | 2 Way | 3 Effort | 4 Entry | 5 Clarity | 6 Feedback | 7 Words | 8 Consist. | 9 Joined | 10 Feel | 11 Speed | 12 Trust | 13 Real use | 14 Access. | 15 Platform | 16 Interr. | 17 Settings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Share a workout or lift (share card) (`ShareCardScreen`) | GAP | GAP | 3.13 | GAP | 3.13 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |

### Settings and data

| Screen | 1 First | 2 Way | 3 Effort | 4 Entry | 5 Clarity | 6 Feedback | 7 Words | 8 Consist. | 9 Joined | 10 Feel | 11 Speed | 12 Trust | 13 Real use | 14 Access. | 15 Platform | 16 Interr. | 17 Settings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Settings root and search (`SettingsScreen`) | GAP | GAP | GAP | C154 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | 3.12 | C154 | GAP | GAP |
| Account (`SettingsAccountScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | s5.28 | GAP | GAP | GAP | GAP | GAP |
| Sign-in methods (`SettingsSignInMethodsScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Set a password (`SetNewPasswordScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Profile (about you) (`SettingsProfileScreen`) | GAP | GAP | GAP | C156,3.9 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | C123 | GAP | GAP | C156 | GAP | GAP |
| Coaching (calm mode, tone, questions) (`SettingsCoachingScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | C131 | GAP | GAP | GAP | GAP | C131 |
| Appearance (`SettingsDisplayScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | 3.12 | GAP | GAP | GAP |
| Units (`SettingsUnitsScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Workout settings (`SettingsWorkoutScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Dietary needs (`SettingsDietaryScreen`) | GAP | C179,3.12 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Your data (`SettingsDataScreen`) | GAP | GAP | GAP | GAP | C127 | C127,C180 | C180 | GAP | GAP | GAP | C186,3.13 | C127,C180,C134 | GAP | GAP | GAP | GAP | GAP |
| Restore a snapshot (`SnapshotsScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Privacy and app lock (`SettingsPrivacyScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| About (`SettingsAboutScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Help and FAQ (`SettingsFaqScreen`) | GAP | GAP | n/a read only | n/a no fields | GAP | n/a fixed text | GAP | GAP | n/a read only | GAP | GAP | GAP | GAP | GAP | GAP | n/a no prompts | n/a nothing adjustable |
| Reminders (`NotificationSettingsScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | C169 | C128,C169 | GAP |
| Tracker sync (`TrackerSyncScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Import from Hevy or Strong (`ImportScreen`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Privacy policy (`PrivacyPolicyScreen`) | GAP | GAP | n/a read only | n/a no fields | GAP | n/a fixed text | GAP | GAP | n/a read only | GAP | GAP | GAP | GAP | GAP | GAP | n/a no prompts | n/a nothing adjustable |
| Data credits (`CreditsScreen`) | GAP | GAP | n/a read only | n/a no fields | GAP | n/a fixed text | GAP | GAP | n/a read only | GAP | GAP | GAP | GAP | GAP | GAP | n/a no prompts | n/a nothing adjustable |
| On-device error log (`DebugLogScreen`) | n/a not first-run | GAP | n/a read only | n/a no fields | GAP | n/a fixed text | GAP | GAP | n/a read only | GAP | GAP | GAP | GAP | GAP | GAP | n/a no prompts | n/a nothing adjustable |

### System surfaces (not files in src/screens)

| Screen | 1 First | 2 Way | 3 Effort | 4 Entry | 5 Clarity | 6 Feedback | 7 Words | 8 Consist. | 9 Joined | 10 Feel | 11 Speed | 12 Trust | 13 Real use | 14 Access. | 15 Platform | 16 Interr. | 17 Settings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| App lock screen (`useAppLockGate`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| "Could not open your data" and "Could not check your sign-in" (`RootNavigator`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Notifications tapped, and links opened from cold (`notificationRoute, linking`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| Running workout outside the app (rest alert, iOS Live Activity) (`native`) | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |

### Paywall and billing (no route: the app is free)

| Screen | 1 First | 2 Way | 3 Effort | 4 Entry | 5 Clarity | 6 Feedback | 7 Words | 8 Consist. | 9 Joined | 10 Feel | 11 Speed | 12 Trust | 13 Real use | 14 Access. | 15 Platform | 16 Interr. | 17 Settings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Cascade gate (`CascadeGateScreen`) | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route |
| Upgrade (`ProUpgradeScreen`) | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route |
| Subscription (`SubscriptionScreen`) | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route |
| Subscription policy (`SubscriptionPolicyScreen`) | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route | n/a no route |

### Journeys across areas

| Journey | 1 First | 2 Way | 3 Effort | 4 Entry | 5 Clarity | 6 Feedback | 7 Words | 8 Consist. | 9 Joined | 10 Feel | 11 Speed | 12 Trust | 13 Real use | 14 Access. | 15 Platform | 16 Interr. | 17 Settings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| J1 New person to first workout | 3.8,3.9 | 3.8 | 3.8 | 3.8,C137 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | 3.8 | GAP | GAP | 3.8 | 3.9 | GAP |
| J2 A day of logging (workout, food, weigh-in) | GAP | GAP | 3.8,3.9 | GAP | GAP | GAP | GAP | GAP | 3.9,3.11 | GAP | GAP | 3.9 | 3.9,3.10 | GAP | GAP | GAP | GAP |
| J3 Weekly check-in to review and decision | GAP | GAP | GAP | 3.10 | GAP | C174 | GAP | GAP | GAP | GAP | GAP | C122 | GAP | GAP | GAP | GAP | GAP |
| J4 Change plan | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | C184 | GAP | GAP | GAP | GAP | GAP |
| J5 Sign out, then sign in on a new phone | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| J6 A day offline | GAP | GAP | GAP | GAP | GAP | C118,3.11 | GAP | GAP | GAP | GAP | C186 | C118,C180 | GAP | GAP | GAP | GAP | GAP |
| J7 Sign up, confirm email, sign in, reset password | GAP | GAP | GAP | 3.8,C146 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | 3.12 | 3.8,C135 | GAP | GAP |
| J8 Swap an exercise in a workout | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| J9 Finish a workout and share it | GAP | GAP | GAP | GAP | 3.13 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| J10 Import history | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| J11 Write a Community post | GAP | GAP | GAP | C170 | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | C170 | GAP | GAP |
| J12 Build a meal plan and eat from it | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| J13 Delete the account | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |
| J14 Come back after a long break | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP | GAP |

## GAPS: device walks

Biggest user impact first. Each walk is one sitting. In every walk, judge each screen it visits against every column
that reads GAP for that screen above, and record the result in `ux-review.md` with the step number. Walks G1 to G12
run on the Android emulator (TalkBack included); walk P needs a real iPhone and a real Android phone. The changes
made on 24 December after iOS build 19 need a build from `main`.

### Walk G1: first run on a new account (welcome, consent, start choice, setup, setup complete)

Covers: `WelcomeScreen`, `Article9ConsentScreen`, `StartChoiceScreen`, `ProOnboardingScreen`, `ProSetupCompleteScreen`, `HomeScreen`, J1, J7.

1. Fresh install, create an account, confirm the email, sign in. Good: each step says what happens next and Back never strands the person.
2. Read and agree to the health-data consent, then pick coaching. Good: one tap each, nothing hidden below the fold.
3. Go through setup with one wrong value, one Back and one "Finish later". Good: the error is in view and every answer is kept.
4. Read the plan-fit answer and "You're all set", and follow each of its rows. Good: each lands where it says and Back returns.
5. Start the first workout from Today. Good: under three taps from "You're all set".
6. Repeat with "Just track food and weight" and with TalkBack on. Good: no coached screen appears; every control is named.
7. Refuse each permission once. Good: the app carries on and says how to turn it on later.
8. Sign out, use "Forgot password" on the sign-in sheet and set a new one from the email. Good: the link lands on "Set a password" and the new one signs in.

### Walk G2: a whole workout on today's logger (logger, camera, exercise page, summary, share)

Covers: `ActiveWorkoutScreen`, `ClipCameraScreen`, `WorkoutSummaryScreen`, `WorkoutExerciseDetailScreen`, `ExerciseDetailScreen`, `WorkoutHistoryScreen`, `SessionEditScreen`, `ShareCardScreen`, `HomeScreen`, J8, J9, J14.

1. Start a planned workout from Today. Good: one tap on a readiness answer starts it; no other prompt lands mid-set.
2. Look for "Smart warm-up" above the set table and tap it. Good: the steps are named before the tap; the rows use loads the equipment has.
3. Log sets one-handed until the table scrolls. Good: exercise name, actions, Best and Today and the column headings stay put; Log set is in thumb reach.
4. Swap an exercise from the last row of the swap sheet on a plan with a fixed list. Good: it swaps in place and nothing is added at the end.
5. Open Guide. Good: the video starts muted by itself; the set count matches the logger; Back returns to the same set.
6. Record a set video, then leave the camera by Back and by refusing the permission. Good: nothing is lost and there is a way forward.
7. Edit a logged set and press Finish with the edit open. Good: the edit is saved and the set is not called unlogged.
8. Read the summary, share it, press Back twice. Good: figures match the sets; Share stays at the foot; Back returns where you came from.
9. Open All sessions, edit that session, delete it. Good: Undo or a confirm, and Today, Train and Progress agree afterwards.
10. Repeat steps 1 to 5 on an assisted machine and a dumbbell exercise. Good: the words speak of assistance; loads are real dumbbells.
11. Set the emulator clock 50 days on and open Today and the same exercise. Good: it says why today starts lighter.
12. Open the exercise page from the Train tab (a plan, then an exercise) as well as from the logger: it is registered under two routes. Good: both show Guide, History and Records and Back returns to where you came from.

### Walk G3: check-in to review to decision (needs an account with three weeks of weigh-ins and a plan)

Covers: `YouScreen`, `WeeklyCheckInScreen`, `CoachOutputScreen`, `CoachReviewScreen`, `CoachHeldHistoryScreen`, `WeeklyStoryScreen`, `ProGoalSetupScreen`, `GoalChangeSummaryScreen`, `GoalLockConsentScreen`, `MethodologyScreen`, `WellbeingCheckScreen`, J3.

1. Coach tab before the check-in. Good: says what happens next and when.
2. Do the weekly check-in, leaving and returning once. Good: answers kept, and nothing the app already holds is asked again.
3. Read the coaching decision. Good: the person's own figures, one change, the date of the next review, no unexplained word.
4. Apply it, then open Nutrition, Today and Train. Good: the same calorie and set figures everywhere.
5. Open coaching history, the weekly review, Your week, "How your coach decides", Update goal and phase, What changed and Goal lock. Good: Back returns to Coach each time; no dead end; each failed or empty state says what to do.
6. With calm mode on, repeat 1 to 5. Good: no weight, calorie or rate figure appears.
7. In aeroplane mode, open the decision. Good: it shows or says why, with Try again.
8. On a throwaway account, answer the Wellbeing check, both ways. Good: calm wording, the answer takes effect at once on Today and Coach, and there is a way back. Observe only: change nothing in the safety system.

### Walk G4: daily food logging (diary, search, scan, saved, recipes, meal builder, targets, trends)

Covers: `DiaryScreen`, `FoodSearchScreen`, `AddCustomFoodScreen`, `ScanBarcodeScreen`, `ScanLabelScreen`, `MyMealsScreen`, `MyRecipesScreen`, `RecipeBuilderScreen`, `MealPlanScreen`, `NutritionTargetsScreen`, `FoodInsightsScreen`, `NutritionEducationScreen`, J2, J12.

1. New food day: log by search, recent, copy yesterday, quick add. Good: two or three taps for a repeat, and the totals move at once.
2. Scan a barcode that is known and one that is not; then scan a label. Good: camera asked once; a miss leads to the label or a form without retyping the name.
3. Make a custom food, a saved meal and a recipe; edit each; delete each with Undo. Good: keyboard never covers Save; typed work is asked about before it is dropped.
4. Build a day in the meal builder, add it, mark one meal eaten, swap one. Good: planned food does not count until eaten.
5. Change the calorie target in Nutrition targets. Good: Diary and Today show the new figure without a restart.
6. Open Trends and Nutrition basics with an empty and a full account. Good: the first thing read is what matters, with units.
7. Weigh in on Today, then open Diary and Progress. Good: one figure everywhere and nothing asked twice.
8. With "Remove animations" on, repeat step 1. Good: sheets open and close.

### Walk G5: offline and failed loads outside Community

Covers: `DiaryScreen`, `FoodSearchScreen`, `ScanBarcodeScreen`, `MealPlanScreen`, `FoodInsightsScreen`, `CoachOutputScreen`, `ShareCardScreen`, `SettingsAccountScreen`, `SettingsSignInMethodsScreen`, `TrackerSyncScreen`, `ImportScreen`, `WorkoutExerciseDetailScreen`, J6.

1. Aeroplane mode, cold start. Good: Today opens with content, no spinner that never ends.
2. Open each of: Diary, food search, barcode scan, meal builder, Trends, the Coach tab, the coaching decision, share card, account, sign-in methods, tracker sync, import, the exercise Guide video. Good: content, or one sentence saying what is safe and "Try again"; never an empty-account sentence.
3. Log a workout, food and a weigh-in offline, then reconnect. Good: all three reach the other emulator; Sync now says so truthfully.

### Walk G6: plans and limitations

Covers: `PlansScreen`, `PlanLibraryScreen`, `PlanDetailScreen`, `RoutineDetailScreen`, `ManualBuilderScreen`, `BuildWorkoutScreen`, `PlanUpdateScreen`, `MesocycleBuilderScreen`, `BlockReflectionScreen`, `HowYouTrainScreen`, `HowYouTrainAddScreen`, `TrainingConsiderationsScreen`, `AvoidedMovementsScreen`, J4.

1. Train, Plan library, open a plan, use it. Good: the difference between plans is readable in one look.
2. Adjust training plan; create your own; edit; reorder; delete with Undo. Good: Back never drops typed work silently.
3. New saved workout; start it. Good: it appears on Train at once.
4. Training blocks and Block review. Good: the week number matches Today and Progress.
5. Add an injury or limitation, search a condition, add a movement to avoid; then start a workout. Good: the plan reflects it and says so.

### Walk G7: Progress

Covers: `ProgressScreen`, `BodyMetricsScreen`, `ProgressPhotosScreen`, `LiftProgressScreen`, `ConsistencyScreen`, `RecoveryScreen`, `VolumeHeatmapScreen`, `YearOfLiftsScreen`, `AllRecordsScreen`, `ManageRecordsScreen`.

1. Progress tab, then Lifts, Consistency, Recovery, Volume, Year of lifts, Records, Manage records. Good: each opens on the number that matters with a plain word and a unit.
2. Reset a record and undo it. Good: the figure returns on every screen that shows it.
3. Body metrics in kg, lb and stone: add, edit, delete, undo. Good: one format everywhere; chart labels not cut.
4. Progress photos: add a set, compare, share, delete. Good: nothing is lost on a cancelled camera.
5. Run 1 to 4 on an empty account. Good: each says what to do first.

### Walk G8: settings, data, account and a new phone

Covers: `SettingsScreen`, `SettingsAccountScreen`, `SettingsSignInMethodsScreen`, `SetNewPasswordScreen`, `SettingsProfileScreen`, `SettingsCoachingScreen`, `SettingsDisplayScreen`, `SettingsUnitsScreen`, `SettingsWorkoutScreen`, `SettingsDietaryScreen`, `SettingsDataScreen`, `SnapshotsScreen`, `SettingsPrivacyScreen`, `SettingsAboutScreen`, `SettingsFaqScreen`, `NotificationSettingsScreen`, `TrackerSyncScreen`, `ImportScreen`, `PrivacyPolicyScreen`, `CreditsScreen`, `DebugLogScreen`, J5, J10, J13.

1. Open every Settings row from the root and by search. Good: Back returns to where the search was; a change shows at once or says why not.
2. Units: switch body and gym units. Good: Today, logger, Progress and targets all follow.
3. Your data: export, back up, restore a snapshot; run tracker sync with and without permission. Good: each shows progress and a truthful result.
4. Import a Hevy and a Strong file. Good: a count before writing, and history appears.
5. Sign out, sign in on the second emulator. Good: plan, sessions, food, weigh-ins, records and the chosen next workout are there.
6. Set a password, link and unlink a sign-in method, delete a throwaway account. Good: each destructive step says what will go and asks once.

### Walk G9: Community and sharing (two accounts; if it runs long, stop after step 6 and resume)

Covers: `CommunityHubScreen`, `CommunityJoinScreen`, `CommunityEditProfileScreen`, `CommunityProfileScreen`, `CommunitySearchScreen`, `CommunityActivityScreen`, `CommunityDimensionScreen`, `CommunityBoardScreen`, `CommunityGroupScreen`, `CommunityGroupCreateScreen`, `CommunityGroupMembersScreen`, `CommunityGroupChatScreen`, `CommunityConversationsScreen`, `CommunityConversationScreen`, `CommunityPostScreen`, `CommunityComposeScreen`, `CommunityPrivacyScreen`, `CommunityRulesScreen`, `CommunityAppealScreen`, `CommunityModerationScreen`, `CommunityGymAddScreen`, `CommunityTrainingProfileScreen`, `CommunityFindPeopleScreen`, `CommunityPeopleListScreen`, `CommunityFollowersScreen`, `CommunityConnectionsScreen`, `ChallengeJoinScreen`, `ChallengeScreen`, `ShareCardScreen`, J11.

1. Join Community with account two; open the Hub (Feed, People, Groups), then Edit profile, Training profile and Community privacy. Good: each change shows on the profile at once and Back returns to the Hub.
2. Search, Find people, open one of its People lists, then a member profile; follow and connect. Good: the two lists, Followers and Connections, agree on both accounts.
3. Notifications: accept a follow request. Messages list, then one conversation: send and reply. Good: unread state clears and the box stays above the keyboard.
4. Write a post, open it as a post and its comments, comment, respect, report, delete. Good: each action answers visibly.
5. Create or edit a group, open the group, Group members and Group chat; leave the group. Good: nothing left behind on either account.
6. Open the gym, area and style pages, Boards, Add your gym, Community rules and Appeal. Good: empty states say what to do; no dead end.
7. Moderation as a moderator account on the local database. Good: a report from step 4 is there and can be acted on.
8. Gym challenge entry and Gym challenge (needs a challenge row in the local database). Good: terms readable, "Not now" works.
9. Share card: every card type and sticker style, in calm mode too. Good: nothing withheld is shown; the preview matches the saved image.

### Walk G10: TalkBack and reduced motion on screens never heard

Covers: every screen whose column 14 reads GAP.

1. TalkBack on. Setup wizard and setup complete; plan library and plan building; all food screens except search and diary; Body metrics, photos, lifts, recovery, volume; coach screens except check-in; every Settings page; share card. Good: every control has a name and a state, each thing is said once, focus lands sensibly after a sheet closes.
2. "Remove animations" on: repeat the same route. Good: nothing stays hidden or stuck.

### Walk G11: interruptions and system surfaces

Covers: `useAppLockGate`, `RootNavigator`, `notificationRoute, linking`, `native`, `widgets`.

1. Turn on app lock, background and return. Good: locks, and unlock returns to the same screen with typed work.
2. Fire each notification (training, weigh-in, check-in, rest timer) and tap it from cold. Good: lands on the right screen with a tab under it.
3. Open a Community and a challenge link from cold. Good: the same.
4. Add the home screen widget. Good: current figures, one tap into the right place.
5. Take a phone call mid-set and mid-check-in. Good: nothing lost.
6. "Could not check your sign-in": cold start in aeroplane mode with an expired session. Good: Try again and "Go to sign in" both work.
7. "Could not open your data": on a debug build, damage a copy of the app's database on a throwaway emulator. Good: the screen says nothing is lost and Try again works. If it cannot be forced, record that it was not seen.

### Walk G12: speed and feel with a year of history (release-like build)

Covers: the speed, feel and real use columns of Today, Train, Progress, All sessions, food search and the Community feed.

1. Time cold start, Today, Train, Progress, All sessions and food search. Good: content within about a second after the first launch.
2. Scroll All sessions, the exercise picker and the Community feed quickly. Good: no blank rows.

### Walk P: only a real phone can do this

1. iPhone: checklist 135 to 137, 154 to 157, 170, 188 to 190, 194, 195 and every step from 198 on. Good: as each step says.
2. iPhone with VoiceOver: walk G10. Good: as above.
3. Both phones: a workout in a gym, one-handed, poor signal, screen locking between sets. Good: rest alert arrives, haptics confirm a logged set, nothing is lost.
4. Both phones: launch, scrolling and search speed on a release build. Good: nothing that makes the person wait with no sign.

## Benchmark gaps

Section 2 of `ux-review.md` has no row, or only a vague one, for these. Nothing is claimed here about any rival.

**No row of their own:** sign-in and password reset; workout summary; workout history and editing a past workout;
saved meals and recipes; meal builder; food trends; barcode and label scanning (only named inside Food logging); body
measurements; progress photos; lifts and personal records (only inside the general Progress row); Coach home; the
coaching decision, review and history (the coaching row speaks of the check-in); reminders and notifications; data
import and export (only inside Settings). Paywall and billing: not applicable, the app is free and no route leads there.

**Vague (no single best app named):** first run and onboarding; session logger; Progress; settings, data and account.
The nutrition targets row names no app for training and rest days.

**No plain "closed", "left (why)" or "not applicable" verdict:** most rows of section 2 describe where Volyume stands
without one of those three words.

**Sourcing of the two rows added today:** Strava stickers and Hevy share templates are in
`docs/share-cards-campaign-30-2026-08-17/ELITE-SHARE-SPEC.md`, and Hevy's automatic warm-up sets in
`docs/hevy-teardown-2026-06-29/01-workout-logging.md`. Whoop and Fitbod for sharing, and Strong and Fitbod for
warm-ups, rest on the lead's research of 24 December, which no committed file or commit message records. The August share spec
says Whoop has no share cards, so the Whoop claim needs checking.
