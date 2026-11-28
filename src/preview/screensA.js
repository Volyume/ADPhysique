/**
 * Piece 2a registers its preview screens here (LOC-766): Today, Train, the
 * active workout logger, workout completion, Progress, detailed exercise
 * progress, body metrics, long and look-alike names. Piece 2b does not edit
 * this file, and 2a does not edit screensB.js, so the two merge without
 * conflict.
 *
 *   tabs   a component for a tab root: Today, Train, Nutrition, Progress, Coach
 *   stack  extra screens pushed inside a tab (keep the tab bar), keyed by route name
 *   full   screens drawn over the tab bar (the logger hides it, as in the app)
 */
export const screensA = { tabs: {}, stack: {}, full: {} };
