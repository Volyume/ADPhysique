/**
 * The three answers to "how do you recover", the profile's `recoveryRating`.
 * F-151 (owner decision 11 Dec 2026, LOC-1206): the question was only on Adjust
 * training plan although onboarding stopped asking it (D228 Q5-A). The structure
 * engine never reads it; the muscle recovery model does (its starting estimate,
 * until the person's own sessions teach it), so the one place to set it is the
 * Recovery screen, where its effect is shown. Pure data.
 */
export const RECOVERY_OPTIONS = Object.freeze([
  { value: 'poor',    label: 'Poor',    sub: 'Often sore, disrupted sleep, high life stress' },
  { value: 'average', label: 'Average', sub: 'Typical recovery between sessions' },
  { value: 'good',    label: 'Good',    sub: 'Sleeping well, low stress, eating well' },
]);
