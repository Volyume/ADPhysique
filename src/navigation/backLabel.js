/**
 * backLabel: the words beside the back chevron of a pushed screen (LOC-976, D10).
 *
 * The approved frames draw the back control as "< Train": the chevron and the NAME OF THE SCREEN IT RETURNS TO,
 * and fall back to "Back" only when there is nothing to name. The header family drew a bare chevron, so no
 * pushed screen said where it led. This is the one place that turns the previous route into those words, so
 * every pushed screen that draws the shared stack header gets the label without a prop of its own.
 *
 * A route's label is the title that screen itself prints, written out per route (`ROUTE_LABELS`). There is no
 * fallback that reads a route name as words: "SettingsWorkout" read as words is "Settings workout" and the screen
 * says "Workout", so a derived name is a wrong name. Where a screen's title is built at run time (a person's name,
 * a gym, the meal being added to) the label is the fixed word for the kind of screen. A guard test fails for any
 * route RootNavigator registers without an entry, and for a route whose literal header title differs from its
 * label. Pure: no navigation import, so a test can read it without mounting a navigator.
 */
import { getShellTabs } from './shellTabs';

/** Every registered route, named by what that screen prints (or, where it prints a run-time title, its kind). */
export const ROUTE_LABELS = Object.freeze({
  Home: 'Today',
  Plans: 'Train',
  Diary: 'Nutrition',
  Progress: 'Progress',
  You: 'Coach',
  Community: 'Community',
  BuildWorkout: 'New workout',
  ActiveWorkout: 'Workout',
  WorkoutSummary: 'Workout summary',
  WorkoutHistory: 'All workouts',
  SessionEdit: 'Edit workout',
  ShareCard: 'Share',
  ClipCamera: 'Clip',
  PlanUpdate: 'Adjust training plan',
  PlanDetail: 'Plan',
  RoutineDetail: 'Workout',
  ExerciseDetail: 'Exercise',
  ManualBuilder: 'Create your own',
  PlanLibrary: 'Plan library',
  MesocycleBuilder: 'Training blocks',
  VolumeHeatmap: 'Volume',
  CoachReview: 'Coaching review',
  HowYouTrain: 'Injuries and limitations',
  HowYouTrainAdd: 'Add something',
  TrainingConsiderations: 'Find a condition or injury', // LOC-872 (piece 15) retitled the screen; the label is its printed title
  AvoidedMovements: 'Avoided movements',
  SettingsWorkout: 'Workout',
  WorkoutExerciseDetail: 'Exercise',
  ManageRecords: 'Manage records',
  AllRecords: 'Personal records',
  MealPlan: 'Meal builder',
  FoodSearch: 'Add food',
  AddCustomFood: 'New food',
  ScanBarcode: 'Scan barcode',
  ScanLabel: 'Scan label',
  FoodInsights: 'Trends',
  MyRecipes: 'Recipes',
  MyMeals: 'Saved meals',
  RecipeBuilder: 'New recipe',
  BodyMetrics: 'Body metrics',
  ProgressPhotos: 'Progress photos',
  LiftProgress: 'Lifts',
  Consistency: 'Consistency',
  Recovery: 'Recovery',
  YearOfLifts: 'Year of lifts',
  RecapStory: 'Recaps',
  Settings: 'Settings',
  SettingsAccount: 'Account',
  SettingsSignInMethods: 'Sign-in methods',
  SetNewPassword: 'Set a new password',
  SettingsProfile: 'Profile',
  SettingsCoaching: 'Coaching',
  SettingsDisplay: 'Display',
  SettingsUnits: 'Units',
  SettingsData: 'Your data',
  TrackerSync: 'Tracker sync',
  SettingsDietary: 'Dietary needs',
  Snapshots: 'Restore a snapshot',
  SettingsPrivacy: 'Privacy and legal',
  SettingsAbout: 'Help and about',
  SettingsFaq: 'Help and FAQ', // LOC-872 (F-045): the screen prints 'Help and FAQ'
  NutritionTargets: 'Nutrition targets',
  NutritionEducation: 'Nutrition basics',
  WeeklyCheckIn: 'Weekly check-in',
  CoachingSetup: 'Coaching setup',
  CoachOutput: 'Coaching decision',
  WeeklyStory: 'Your week',
  Methodology: 'How your coach decides',
  CoachHeldHistory: 'Coaching history',
  BlockReflection: 'Block review',
  ProGoalSetup: 'Update goal and phase',
  GoalChangeSummary: 'What changed',
  GoalLockConsent: 'Goal lock',
  NotificationSettings: 'Reminders',
  Import: 'Import history',
  CoachingReminders: 'Reminders',
  WellbeingCheck: 'Wellbeing check',
  PrivacyPolicy: 'Privacy policy',
  DebugLog: 'Debug logs',
  Credits: 'Credits',
  CommunityCompose: 'Post to Community',
  CommunityPost: 'Post',
  CommunityJoin: 'Join Community',
  ChallengeJoin: 'Gym challenge',
  Challenge: 'Challenge',
  CommunityEditProfile: 'Edit profile',
  CommunityProfile: 'Profile',
  CommunitySearch: 'Search',
  CommunityActivity: 'Notifications',
  CommunityDimension: 'Community',
  CommunityBoard: 'Board',
  CommunityGroup: 'Group',
  CommunityGroupCreate: 'New group',
  CommunityGroupMembers: 'Members',
  CommunityRules: 'Community rules',
  CommunityAppeal: 'Ask us to look again',
  CommunityPrivacy: 'Community privacy',
  CommunityModeration: 'Moderation',
  CommunityGymAdd: 'Add your gym',
  CommunityFindPeople: 'Find people',
  CommunityPeopleList: 'People',
  CommunityTrainingProfile: 'Training profile',
  CommunityConversations: 'Messages',
  CommunityConversation: 'Message',
  CommunityGroupChat: 'Group chat',
  CommunityFollowers: 'Followers',
  CommunityConnections: 'Connections',
  Welcome: 'Welcome',
  Article9Consent: 'Health and nutrition data consent',
  StartChoice: 'How do you want to start?',
  ProOnboarding: 'Set up your plan',
  ProSetupComplete: 'Setup complete',
});

/** A tab by the words on its button: what a screen opened from another tab (`returnToTab`) goes back to. */
// Read from the shell's own tab list, the one place a tab's route and words are paired.
export const TAB_LABELS = Object.freeze(Object.fromEntries(getShellTabs(true).map((tab) => [tab.name, tab.title])));

/** The label a route is named by when it is the screen a back control returns to; null for an unregistered route. */
export function routeLabel(routeName) {
  if (!routeName) return null;
  return Object.prototype.hasOwnProperty.call(ROUTE_LABELS, routeName) ? ROUTE_LABELS[routeName] : null;
}

/**
 * The label for the back control of the screen `routeKey` in a navigator `state`: the label of the route before it
 * in the same stack, or "Back" when it is the first route (a screen reached from another tab has no previous route
 * in its own stack, and the plain word is the honest label there) or the previous route has no label.
 * @param {{ routes?: Array<{ key: string, name: string }> }|null|undefined} state
 * @param {string|undefined} routeKey
 * A screen opened from another tab (`returnToTab`, not the tab it sits in) is named by that tab instead: Back goes
 * there (useReturnToTab), not to the screen under it in this tab's stack. The diary's "Set dietary needs" said
 * "Coach" and then went to Nutrition.
 * @param {{ returnToTab?: string, currentTab?: string|null }} [from]
 * @returns {string}
 */
export function backLabelFor(state, routeKey, { returnToTab, currentTab } = {}) {
  if (returnToTab && returnToTab !== currentTab && TAB_LABELS[returnToTab]) return TAB_LABELS[returnToTab];
  const routes = state && Array.isArray(state.routes) ? state.routes : [];
  const at = routes.findIndex((r) => r.key === routeKey);
  const previous = at > 0 ? routes[at - 1] : null;
  return routeLabel(previous && previous.name) || 'Back';
}
