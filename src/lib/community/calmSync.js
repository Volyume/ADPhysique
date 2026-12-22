/**
 * Turning calm mode on or off reaches the server at once.
 *
 * The server withholds a calm person's counters from everyone else by reading
 * the `user_prefs` mirror of the wellbeing mode (migrate_180,
 * `_community_calm_mode_on`), which otherwise waits for the next bulk prefs
 * push. Call this once `setWellbeingMode` has resolved, without awaiting it in
 * the UI path.
 *
 * Three independent, best-effort steps; a failure in one never stops another
 * and nothing here throws. Modules are required lazily (the sync layer reaches
 * the store, which would make an import cycle).
 */
// The wellbeing mode's pref key, written out as `lib/sync.js` does: no Community
// file imports the wellbeing module (community.privacy.guard). Nothing is read
// here; calmSync.test.js pins this to the module's own key.
const WELLBEING_KEY = '@volyume_wellbeing_mode';

async function attempt(step) {
  try {
    await step();
  } catch (_e) {
    // Best effort: the bulk prefs push and the next publish catch up.
  }
}

/**
 * @param {string} userId
 * @param {string} mode the mode just written ('calm', 'normal', ...)
 * @returns {Promise<void>} never rejects
 */
export async function afterCalmModeChange(userId, mode) {
  if (!userId) return;
  await Promise.all([
    // eslint-disable-next-line global-require
    attempt(() => require('../sync').syncUserPref(userId, WELLBEING_KEY, mode)),
    // eslint-disable-next-line global-require
    attempt(() => require('./trainingConsistency').publishConsistency(userId)),
    // eslint-disable-next-line global-require
    mode === 'calm' ? attempt(() => require('./presence').setTrainingNow(false)) : null,
  ]);
}
