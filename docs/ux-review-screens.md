# Volyume UX review: registered screens by area

Every registered screen, the area it belongs to, and which account states draw a frame of their own in the render harness (dark theme; light and largest text are rendered for the same states). A state not listed looks the same as the full account. Generated from docs/design/render-coverage/state-coverage.json.

Totals: 109 screens. Frames per appearance: dark 401, light 401, fs2 401 (states with their own frame; 580 state entries per appearance are the same as the full account).

## First run and account entry

| Screen | What it is | States with their own frame (dark) |
|---|---|---|
| Article9ConsentScreen | Health-data consent | full |
| ProOnboardingScreen | The setup wizard | full, empty, loading |
| ProSetupCompleteScreen | Explains the plan and targets | full, empty, loading, error, flag, firstWeek |
| StartChoiceScreen | "How do you want to start?" | full, loading |
| WelcomeScreen | Wordmark, headline, "Get started" and "Already have an | full |

## Today

| Screen | What it is | States with their own frame (dark) |
|---|---|---|
| HomeScreen | Today. Redesign draws components/home/TodayRedesign.js | full, empty, loading, error, offline, calm, flag, paused, firstWeek |

## Train

| Screen | What it is | States with their own frame (dark) |
|---|---|---|
| ActiveWorkoutScreen | The set logger | full, empty, loading, error |
| AllRecordsScreen | All-time records, one row per exercise | full, empty, loading, error |
| AvoidedMovementsScreen | List, add and remove movements to avoid | full, loading, error |
| BlockReflectionScreen | "Block review" | full, empty, loading, error |
| BuildWorkoutScreen | "New workout" or "New saved workout" | full |
| ClipCameraScreen | Full-screen silent set video camera | full |
| ExerciseDetailScreen | 18-line alias of the WorkoutExerciseDetail view | full, empty, loading, error |
| HowYouTrainAddScreen | Stepped wizard to add an injury or limitation | full, loading |
| HowYouTrainScreen | "Injuries and limitations" home | full, error |
| ManageRecordsScreen | Reset, review and undo personal-record markers | full, empty, loading |
| ManualBuilderScreen | "Create your own" or "Edit plan" | full, empty |
| MesocycleBuilderScreen | "Training blocks" | full, empty, loading, error |
| PlanDetailScreen | One plan | full, empty, loading, error |
| PlanLibraryScreen | Browse collections, divisions and ready-made plans | full, empty, loading, error |
| PlansScreen | Train tab | full, empty, loading, error |
| PlanUpdateScreen | "Adjust training plan" | full, empty, loading |
| RoutineDetailScreen | One saved workout | full, empty, loading, error |
| SessionEditScreen | Correct a finished session, or log a past | full, empty, loading, error |
| TrainingConsiderationsScreen | Search a condition or injury and get matching | full |
| VolumeHeatmapScreen | "Volume" | full, empty, loading, error |
| WorkoutExerciseDetailScreen | One exercise | full, empty, loading, error |
| WorkoutHistoryScreen | "All sessions" | full, empty, loading, error |
| WorkoutSummaryScreen | Result of a session | full, empty, loading, error, calm, flag |

## Nutrition

| Screen | What it is | States with their own frame (dark) |
|---|---|---|
| AddCustomFoodScreen | "New food" or "Edit food" form | full |
| DiaryScreen | Nutrition tab | full, empty, loading, error, calm, flag |
| FoodInsightsScreen | "Trends" | full, empty, loading, error, calm, flag |
| FoodSearchScreen | "Add food" | full, loading, error, calm, flag |
| MealPlanScreen | "Meal builder" | full, empty, loading, error, calm, flag |
| MyMealsScreen | "Saved meals" | full, loading, error |
| MyRecipesScreen | "Recipes" | full, loading, error |
| NutritionEducationScreen | "Nutrition basics" explainer | full |
| NutritionTargetsScreen | Targets, how they are worked out, calorie slider | full, empty, loading, error, calm, flag |
| RecipeBuilderScreen | New or edit recipe | full |
| ScanBarcodeScreen | Camera barcode lookup | full, loading |
| ScanLabelScreen | Photograph pack front and nutrition panel, read on | full |

## Progress

| Screen | What it is | States with their own frame (dark) |
|---|---|---|
| BodyMetricsScreen | Weigh-ins, trend, log weight, measurements, photos, weight units | full, empty, loading, error, calm, flag, firstWeek |
| ConsistencyScreen | Plan week, last 12 weeks, block, weight lifted | full, empty, loading, error |
| LiftProgressScreen | "Lifts" | full, empty, loading, error |
| ProgressPhotosScreen | Dated photo sets, compare, share, camera or import | full, loading, error |
| ProgressScreen | Progress tab | full, empty, loading, error, calm, flag, firstWeek |
| RecoveryScreen | Per-muscle recovery, link to weekly volume review | full, empty, loading, error, calm, flag |
| YearOfLiftsScreen | Tap-through story cards of the year or month | full, empty, loading, error |

## Coach

| Screen | What it is | States with their own frame (dark) |
|---|---|---|
| CoachHeldHistoryScreen | Coaching history of weekly decisions | full, empty, loading, error |
| CoachOutputScreen | "Coaching decision" | full, empty, loading, error, calm, flag, paused, firstWeek |
| CoachReviewScreen | Check-in and weekly volume review | full, empty, loading, error |
| GoalChangeSummaryScreen | "What changed", "Got it" | full, loading, error, calm, flag |
| GoalLockConsentScreen | "Goal lock" edit surface | full, loading, error |
| MethodologyScreen | "How your coach decides" | full |
| ProGoalSetupScreen | "Update goal and phase" | full, empty, loading, error |
| WeeklyCheckInScreen | Weekly questions | full, empty, loading, error, calm, flag, paused, firstWeek |
| WeeklyStoryScreen | "Your week" | full, empty, loading, error, calm, flag |
| WellbeingCheckScreen | Yes/no screening, "Save answers" | full |
| YouScreen | Coach tab | full, empty, loading, error, calm, flag, paused, firstWeek |

## Community

| Screen | What it is | States with their own frame (dark) |
|---|---|---|
| ChallengeJoinScreen | Gym challenge entry and terms | full, empty, loading, error, offline, calm, flag |
| ChallengeScreen | Gym challenge for an entrant | full, loading, error, offline, calm, flag |
| CommunityActivityScreen | "Notifications" | full, empty, loading, error, offline |
| CommunityAppealScreen | Ask for a moderation decision to be reviewed | full, loading, offline |
| CommunityBoardScreen | Leaderboard | full, empty, loading, error, offline, calm, flag |
| CommunityComposeScreen | Write a post or note, preview, audience, "Post" | full, empty, loading, error, offline |
| CommunityConnectionsScreen | Own connections | full, empty, loading, error, offline |
| CommunityConversationScreen | One-to-one text chat | full, empty, loading, error, offline |
| CommunityConversationsScreen | "Messages" list | full, empty, loading, error, offline |
| CommunityDimensionScreen | Gym, area, style, discipline or age page | full, empty, loading, error, offline, calm, flag |
| CommunityEditProfileScreen | Edit profile, avatar, gym, disciplines, "Save" | full, empty, loading, error |
| CommunityFindPeopleScreen | Six doors and a search field | full, empty, loading, error, offline |
| CommunityFollowersScreen | Own followers, remove follower | full, empty, loading, error, offline |
| CommunityGroupChatScreen | Members-only text chat | full, empty, loading, error, offline |
| CommunityGroupCreateScreen | Create or edit a group | full |
| CommunityGroupMembersScreen | Roster | full, empty, loading, error, offline |
| CommunityGroupScreen | A group page | full, empty, loading, error, offline, calm, flag |
| CommunityGymAddScreen | "Add your gym" form | full |
| CommunityHubScreen | Hub | full, empty, loading, error, offline, calm, flag |
| CommunityJoinScreen | Create a profile | full, empty, loading, error, offline |
| CommunityModerationScreen | Moderator queue | full, empty, loading, error, offline |
| CommunityPeopleListScreen | Cards behind one of those doors | full, empty, loading, offline |
| CommunityPostScreen | One post with comments, Respect, report or delete | full, empty, loading, error, offline |
| CommunityPrivacyScreen | Who can follow, what is shared, blocked, muted | full, empty, loading, error, offline |
| CommunityProfileScreen | A member | full, empty, loading, error, offline, calm, flag |
| CommunityRulesScreen | Rules, privacy, reporting, appeal link | full |
| CommunitySearchScreen | People search, recent searches | full |
| CommunityTrainingProfileScreen | Choose which derived training bands others see | full, empty, loading, error |

## Sharing

| Screen | What it is | States with their own frame (dark) |
|---|---|---|
| ShareCardScreen | Build a share image or video card | full, loading, error, calm, flag |

## Settings and account

| Screen | What it is | States with their own frame (dark) |
|---|---|---|
| CreditsScreen | Data source attribution | full |
| DebugLogScreen | On-device error log viewer | full, loading |
| ImportScreen | Import Hevy or Strong CSV | full |
| NotificationSettingsScreen | "Reminders" | full, empty, loading, error, calm, flag |
| PrivacyPolicyScreen | Policy text | full |
| SetNewPasswordScreen | Set a password | full |
| SettingsAboutScreen | FAQ, feedback, rate, credits, version | full |
| SettingsAccountScreen | Identity, sign-in methods, sign out, delete account | full, loading |
| SettingsCoachingScreen | Calmer coaching, questions before a session, tone, who | full, empty, calm, paused |
| SettingsDataScreen | "Your data" | full, loading |
| SettingsDietaryScreen | Diet preference, allergens, flagged foods | full |
| SettingsDisplayScreen | Dark or light | full |
| SettingsFaqScreen | Offline help and FAQ | full |
| SettingsPrivacyScreen | Food data sharing, usage data, policy, app lock | full |
| SettingsProfileScreen | About you | full, empty, loading, error |
| SettingsScreen | Search plus rows under Training, Nutrition, Reminders, Display | full |
| SettingsSignInMethodsScreen | Link or unlink Apple, Google, email | full, loading |
| SettingsUnitsScreen | Body weight, gym weights, energy | full |
| SettingsWorkoutScreen | Session length, rest timer, sounds, in-workout options, records | full |
| SnapshotsScreen | Restore an automatic database snapshot | full, loading |
| TrackerSyncScreen | Read MyFitnessPal or Cronometer intake through the phone | full, loading |

Screens per area: First run and account entry 5; Today 1; Train 23; Nutrition 12; Progress 7; Coach 11; Community 28; Sharing 1; Settings and account 21. Grand total: 109.
