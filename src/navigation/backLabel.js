/**
 * backLabel: the words beside the back chevron of a pushed screen (LOC-976, D10).
 *
 * The approved frames draw the back control as "< Train": the chevron and the NAME OF THE SCREEN IT RETURNS TO,
 * and fall back to "Back" only when there is nothing to name. The header family drew a bare chevron, so no
 * pushed screen said where it led. This is the one place that turns the previous route into those words, so
 * every pushed screen that draws the shared stack header gets the label without a prop of its own.
 *
 * A route's label is the title the screen itself prints (`ROUTE_LABELS`), and for a route not listed it is the
 * route name read as words ("CoachingReminders" is "Coaching reminders"), so a newly registered screen is never
 * unlabelled. Pure: no navigation import, so a test can read it without mounting a navigator.
 */

/** Screens whose printed title is not their route name read as words. */
export const ROUTE_LABELS = Object.freeze({
  Home: 'Today',
  Plans: 'Train',
  Diary: 'Nutrition',
  Progress: 'Progress',
  You: 'Coach',
  Community: 'Community',
  WorkoutHistory: 'All sessions',
  WorkoutSummary: 'Session',
  BuildWorkout: 'New workout',
  ManualBuilder: 'Edit plan',
  RoutineDetail: 'Edit workout',
  PlanDetail: 'Plan',
  PlanUpdate: 'Adjust training',
  ExerciseDetail: 'Exercise',
  LiftProgress: 'Lifts',
  FoodInsights: 'Trends',
  MealPlan: 'Meal builder',
  MesocycleBuilder: 'Training blocks',
  CoachOutput: 'Coaching decision',
  CoachHeldHistory: 'Past decisions',
  CoachReview: 'Review',
  BlockReflection: 'Block review',
  ShareCard: 'Share',
  Import: 'Import history',
  NutritionEducation: 'Nutrition basics',
  ProGoalSetup: 'Update goal and phase',
  GoalChangeSummary: 'What changed',
  Methodology: 'How your coach decides',
  WeeklyStory: 'Your week',
  DebugLog: 'Debug logs',
  VolumeHeatmap: 'Volume',
  CommunityPrivacy: 'Community privacy',
  CommunityEditProfile: 'Edit profile',
  CommunityPost: 'Post',
  CommunitySearch: 'Search',
});

/** A route name as words: "CoachingReminders" is "Coaching reminders". */
function words(name) {
  const spaced = String(name).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}

/** The label a route is named by when it is the screen a back control returns to. */
export function routeLabel(routeName) {
  if (!routeName) return null;
  return ROUTE_LABELS[routeName] || words(routeName);
}

/**
 * The label for the back control of the screen `routeKey` in a navigator `state`: the label of the route before it
 * in the same stack, or "Back" when it is the first route (a screen reached from another tab has no previous route
 * in its own stack, and the plain word is the honest label there).
 * @param {{ routes?: Array<{ key: string, name: string }> }|null|undefined} state
 * @param {string|undefined} routeKey
 * @returns {string}
 */
export function backLabelFor(state, routeKey) {
  const routes = state && Array.isArray(state.routes) ? state.routes : [];
  const at = routes.findIndex((r) => r.key === routeKey);
  const previous = at > 0 ? routes[at - 1] : null;
  return routeLabel(previous && previous.name) || 'Back';
}
