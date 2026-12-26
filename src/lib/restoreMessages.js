/**
 * restoreMessages.js: the plain sentences added to the sign-in restore's own line (deviceRestore.js restoreLine):
 * what is still missing after a restore that did not finish, and what a finished one can never bring back. Pure.
 */

// Never synced (lib/deviceOnlyMedia.js): said once, on the line that says the data is back.
export const DEVICE_ONLY_LINE = 'Progress photos, scans and workout videos stay on the phone they were taken on.';

/** What is still to come after a restore that failed, from what the phone can tell. */
export function missingAfterRestore({ plans = 0, planKnown = false, historyHeld = false } = {}) {
  if (!plans && !planKnown) return 'Still missing: your plan, past workouts, weigh-ins and food.';
  if (historyHeld) return 'Still missing: some past workouts.';
  return 'Still missing: some weigh-ins, food or settings.';
}

/** restoreLine's sentence, with the one that belongs after it. */
export function withRestoreDetail(line, status, counts) {
  if (!line) return line;
  if (status === 'done') return `${line} ${DEVICE_ONLY_LINE}`;
  if (status === 'failed' && counts) return `${line} ${missingAfterRestore(counts)}`;
  return line;
}
