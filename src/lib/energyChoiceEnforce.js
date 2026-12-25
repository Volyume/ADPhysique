/**
 * energyChoiceEnforce.js -- D226 (review fix, 2026-10-12): calm mode or an
 * open ED flag puts the engine's own target back everywhere, not only while
 * Nutrition targets is open.
 *
 * The chosen place in the range is kept in one record (ENERGY_CHOICE_KEY):
 * { position, appliedPosition, chosenKcal, base: { targetKcal, proteinG,
 * fatG, carbsG, floorApplied } }. It holds numbers only (no sex, weight or
 * body fat) and follows the person across devices through the prefs sync, so
 * every device can tell a chosen target from the engine's.
 *
 * enforceEnergyChoice runs once the saved profile has loaded at launch, when the app comes to the foreground, when calm
 * mode is switched on, when an ED flag is raised, and when Nutrition targets
 * gains focus. Suppressed (calm, an open flag, or either read failing): if the
 * saved target is the chosen one, the engine's target and macros are saved
 * back. A target changed elsewhere (a coach adjustment) is the coach's, not a
 * choice, and is left as it is. A concerning Wellbeing check score alone (founder ruling, 24 Dec 2026) only ever raises:
 * a chosen target below the engine's goes back up to it, one at or above it is left alone. Never lowers anything: the engine's target is
 * the higher-safety number by construction (the slider is hidden under
 * suppression, so nothing new can be chosen).
 *
 * The deficit hold (founder ruling, 24 Dec 2026) follows on the same queue. While the engine's rule says no deficit for
 * this person (deficitHoldReason: under 18, or a BMI under 18.5), a saved target under the engine's maintenance for the
 * records as they are now goes up to it, however it was set: worked out by the engine, chosen on the slider, changed by
 * the coach or typed in. It needs no choice record, never lowers anything, and writes nothing when the target is
 * already at or above that figure. enforceDeficitHold runs it alone, as soon as an age, a height, a weigh-in or a
 * target is saved (App.js, from targetInputsSignal.js).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { SAFE_MINIMUM_LINE } from './energyChoice';
import { applyChoiceToResults } from './energyChoiceView';
import { noteTargetRaised } from './targetInputsSignal';

export const ENERGY_CHOICE_KEY = '@volyume_energy_choice';
const NUTRITION_TARGETS_KEY = '@volyume_nutrition_targets';

/** The choice record, or null. */
export async function readChoiceRecord() {
  try {
    const raw = await AsyncStorage.getItem(ENERGY_CHOICE_KEY);
    const rec = raw ? JSON.parse(raw) : null;
    return rec && typeof rec === 'object' && rec.base ? rec : null;
  } catch (_) { return null; }
}

/** Save the choice record; only numbers are kept. */
export async function writeChoiceRecord({ position, appliedPosition, chosenKcal, base }) {
  const clean = {
    position: Number(position) || 0,
    appliedPosition: Number(appliedPosition) || 0,
    chosenKcal: Number(chosenKcal),
    base: {
      targetKcal: Number(base.targetKcal),
      proteinG: Number(base.proteinG),
      fatG: Number(base.fatG),
      carbsG: Number(base.carbsG),
      floorApplied: base.floorApplied === true,
    },
  };
  await AsyncStorage.setItem(ENERGY_CHOICE_KEY, JSON.stringify(clean));
}

/**
 * Fail-closed: true when calm mode is on, an ED flag is open, or either read
 * fails. D228 item 2: reads through the one composition
 * (src/lib/safetyState.js); a missing user is the unknown, suppressed state.
 */
export async function isEnergyChoiceSuppressed(userId) {
  try {
    // eslint-disable-next-line global-require
    const { readSafetyState } = require('./safetyState');
    const s = await readSafetyState(userId);
    return s.suppressed;
  } catch (_) {
    return true;
  }
}

/** The signed-in person's saved Wellbeing check score is concerning, at the level every gate uses. */
function scoreIsConcerning(userId) {
  try {
    // eslint-disable-next-line global-require
    const { deriveSafetyState, higherScoffScore } = require('./safetyState');
    return deriveSafetyState({ scoffScore: higherScoffScore(userId) }).scoffPositive;
  } catch (_) {
    return false;
  }
}

// One at a time: at launch two callers can arrive together, and the second must see what the first wrote.
let queue = Promise.resolve();

/**
 * Put the engine's target back when suppressed and the saved target is a choice.
 * Then the deficit hold: 'raised' when it moved the target.
 * @returns {Promise<'not_suppressed'|'no_choice'|'nothing_to_revert'|'reverted'|'raised'|'failed'>}
 */
export function enforceEnergyChoice(userId) {
  return enqueue(async () => {
    const choice = await enforceNow(userId);
    return (await holdNow(userId)) === 'raised' ? 'raised' : choice;
  });
}

/**
 * The deficit hold alone.
 * @returns {Promise<'not_held'|'profile_unread'|'nothing_to_raise'|'no_maintenance'|'raised'|'failed'>}
 */
export function enforceDeficitHold(userId) {
  return enqueue(() => holdNow(userId));
}

function enqueue(job) {
  const run = queue.then(job);
  queue = run.catch(() => {});
  return run;
}

/** The engine's maintenance for the records as they are now: what Recalculate would use. Null when they are incomplete. */
async function maintenanceNow(userId, inputs, userProfile, { noDaysIsNone = false } = {}) {
  /* eslint-disable global-require */
  const { resolveEffectiveMaintenanceForUser } = require('./effectiveMaintenanceService');
  const { daysToActivityLevel } = require('./coachingGoals');
  /* eslint-enable global-require */
  // A target the person typed carries no activity level; their training days give it, as they do for Recalculate.
  const days = Number(userProfile?.daysPerWeek);
  const activityLevel = inputs.activityLevel ?? (days > 0 || noDaysIsNone ? daysToActivityLevel(days || 0) : null);
  const { resolved } = await resolveEffectiveMaintenanceForUser(
    userId, { ...inputs, activityLevel }, { persistRevalidationMarker: false },
  );
  const formula = Number(resolved?.formulaPriorKcal);
  return formula > 0 ? Math.max(1, Math.round(formula + (Number(resolved.appliedResidualKcal) || 0))) : null;
}

async function holdNow(userId) {
  if (!userId) return 'not_held';
  try {
    /* eslint-disable global-require */
    const { getNutritionTargets } = require('./database');
    const { readDeficitHold, storeProfileFor } = require('./deficitHold');
    const { isOwnMarked } = require('./ownTargets');
    /* eslint-enable global-require */
    const saved = await getNutritionTargets(userId);
    const target = Number(saved?.targetKcal);
    if (!(target > 0)) return 'nothing_to_raise';
    const userProfile = storeProfileFor(userId);
    const { known, unread, inputs } = await readDeficitHold(userId, { userProfile, targets: saved });
    // A profile not read yet holds what is offered and judged, but is no ground to rewrite a saved target for good: this
    // runs again when the profile arrives (RootNavigator, adoptPulledProfile).
    if (!known) return unread ? 'profile_unread' : 'not_held';
    // The stored maintenance stands in only when the records cannot give one (no sex, say).
    // Somebody who only tracks food has neither that nor training days: none is read as 0 days, the lowest level that
    // mapping gives, so the target they typed is raised as well.
    const maintenance = (await maintenanceNow(userId, inputs, userProfile))
      ?? ((Number(saved.tdee) || null) ?? (await maintenanceNow(userId, inputs, userProfile, { noDaysIsNone: true })));
    if (!maintenance) return 'no_maintenance';
    if (target >= maintenance) return 'nothing_to_raise';

    let next;
    const own = isOwnMarked(saved);
    if (own || !(Number(saved.proteinG) > 0) || !(Number(saved.fatG) > 0)) {
      // The person's own row holds a figure and nothing of the engine's; it stays theirs.
      next = { ...saved, targetKcal: maintenance };
    } else {
      const at = applyChoiceToResults({ ...saved, tdee: maintenance, maintenanceKcal: maintenance }, saved, maintenance, null);
      next = { ...at, targetKcal: maintenance, floorApplied: true, warnings: [...at.warnings, SAFE_MINIMUM_LINE] };
    }
    await writeTargets(userId, next, { mirror: !own });
    // The raised figure is the engine's now, so no later pass takes the old deficit for the engine's target.
    const rec = await readChoiceRecord();
    if (rec && !own) await writeChoiceRecord({ ...rec, appliedPosition: 0, chosenKcal: maintenance, base: next });
    noteTargetRaised(userId);
    // eslint-disable-next-line global-require
    try { require('./errorLog').logInfo('energyChoice.deficitHold', 'target raised to maintenance'); } catch (_) {}
    return 'raised';
  } catch (e) {
    // eslint-disable-next-line global-require
    try { require('./errorLog').logError('energyChoice.deficitHold', e); } catch (_) {}
    return 'failed';
  }
}

/** The database row every reader uses, then its AsyncStorage mirror. */
async function writeTargets(userId, targets, { mirror: withMirror = true } = {}) {
  // eslint-disable-next-line global-require
  await require('./database').saveNutritionTargets(userId, { ...targets, gdprConsented: true });
  if (!withMirror) return; // a typed target has never had a mirror
  try {
    const raw = await AsyncStorage.getItem(NUTRITION_TARGETS_KEY);
    const mirror = raw ? JSON.parse(raw) : {};
    await AsyncStorage.setItem(NUTRITION_TARGETS_KEY, JSON.stringify({ ...mirror, ...targets }));
  } catch (_) { /* the database row is the source every reader uses; the mirror is a cache */ }
}

async function enforceNow(userId) {
  if (!userId) return 'no_choice';
  const raiseOnly = !(await isEnergyChoiceSuppressed(userId));
  if (raiseOnly && !scoreIsConcerning(userId)) return 'not_suppressed';
  const rec = await readChoiceRecord();
  if (!rec) return 'no_choice';
  try {
    // eslint-disable-next-line global-require
    const { getNutritionTargets } = require('./database');
    const saved = await getNutritionTargets(userId);
    const chosen = Number(rec.chosenKcal);
    if (!saved || Number(saved.targetKcal) !== chosen || chosen === Number(rec.base.targetKcal)) return 'nothing_to_revert';
    if (raiseOnly && !(Number(rec.base.targetKcal) > chosen)) return 'nothing_to_revert';
    const engine = {
      ...saved,
      targetKcal: rec.base.targetKcal,
      proteinG: rec.base.proteinG,
      fatG: rec.base.fatG,
      carbsG: rec.base.carbsG,
      warnings: (Array.isArray(saved.warnings) ? saved.warnings : []).filter((w) => w !== SAFE_MINIMUM_LINE),
      floorApplied: rec.base.floorApplied === true,
    };
    await writeTargets(userId, engine);
    await writeChoiceRecord({ ...rec, appliedPosition: 0, chosenKcal: rec.base.targetKcal });
    return 'reverted';
  } catch (e) {
    // eslint-disable-next-line global-require
    try { require('./errorLog').logError('energyChoice.enforce', e); } catch (_) {}
    return 'failed';
  }
}
