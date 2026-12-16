/**
 * remainingToday.js: the calories still to eat today, for Today's Nutrition row
 * (LOC-869, F-127; the owner's brief, section 2: "investigate why remaining
 * calories are absent"). CEO ruling on LOC-894 (2 Dec, item 8) replaced ruling
 * B2 (LOC-825, "no figures") for this screen: the shortcut shows the figure the
 * Nutrition tab shows, within the same safety rules, or it is not a shortcut.
 *
 * ONE number, one producer: the stored nutrition target, moved only by a bank
 * the person made themselves (the Diary's own chain: targetWasFloored, an open
 * flag and a bank that would breach the safe floor all read as no bank, then
 * resolveEffectiveTargets), less today's logged calories from the same rollup
 * row the Diary reads. It derives no target, raises or lowers nothing, and the
 * floors stay where they are (safeDayFloorKcal and the engine's FFM floor are
 * only READ, to decide whether a bank may show). The Diary's day card shows its
 * figure with no calm-mode or flag gate (NutritionSummary, S15 table); this
 * adds none and removes none, so Today and Nutrition cannot disagree.
 *
 * R23 (LOC-1201, owner decision s2): calm mode and an open flag each close the
 * bank, on Today exactly as in the Diary. Both screens decide that through
 * bankingAvailableFor below, so the rule has one home and cannot drift again
 * (it did: s2 / F-256 added calm mode to the Diary's gate only).
 *
 * Fail closed: a failed read of the flag reads as open (no bank), a failed
 * read of calm mode reads as calm (no bank), a failed read of the target or
 * the rollup reads as "no figure", never as zero eaten.
 */
import { getRollupForDay } from './db';
import {
  getNutritionTargets, getOpenEdPatternFlag, getLatestBodyWeight, getLatestBodyComposition,
} from '../database';
import { computeFFMFloor } from '../nutritionEngine';
import { safeDayFloorKcal, displayBankedDelta } from './calorieBank';
import { resolveEffectiveTargets } from './effectiveTargets';
import { targetWasFloored } from './mealPlanAssembler';
import { logWarn } from '../errorLog';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WELLBEING_KEY, isCalm } from '../wellbeing';

/**
 * May a bank move a day? The single gate the Diary and Today share: a target,
 * not floored, no open flag, not calm mode.
 * @param {object|null} targets
 * @param {{ edFlagOpen?: boolean, calmOn?: boolean }} safety
 */
export function bankingAvailableFor(targets, { edFlagOpen = false, calmOn = false } = {}) {
  return !!targets && !targetWasFloored(targets) && !edFlagOpen && !calmOn;
}

/**
 * The target for one day, as the Diary's day card resolves it.
 * @param {object|null} targets - the stored nutrition target
 * @param {{ calorieBank?: object|null, edFlagOpen?: boolean, calmOn?: boolean, floorKcal?: number|null, dayKey: string }} ctx
 */
export function effectiveTargetsForDay(targets, { calorieBank = null, edFlagOpen = false, calmOn = false, floorKcal = null, dayKey }) {
  const bankingAvailable = bankingAvailableFor(targets, { edFlagOpen, calmOn });
  const bankedDelta = displayBankedDelta({
    bankingAvailable, calorieBank, dayKey, baseTargetKcal: targets?.targetKcal ?? null, floorKcal,
  });
  return resolveEffectiveTargets(targets, { bankedDelta });
}

/**
 * @param {{ userId: string, dayKey: string, sex?: string|null, calorieBank?: object|null }} args
 * @returns {Promise<{ eatenKcal: number, targetKcal: number|null, remainingKcal: number|null,
 *   target: { phase: string|null, targetKcal: number|null, floored: boolean }|null }|null>}
 *   null when today's rollup could not be read. `target` is the stored target the figure starts
 *   from (its goal, its own kcal before any bank, whether a floor held it), for the on-demand
 *   reason Today offers (F-203, lib/home/todayTargetReason.js); null with no stored target.
 */
export async function readRemainingToday({ userId, dayKey, sex = null, calorieBank = null }) {
  if (!userId) return null;
  try {
    const [rollup, targets, edFlag, bodyWeight, bodyComp, calmRaw] = await Promise.all([
      getRollupForDay(userId, dayKey),
      getNutritionTargets(userId).catch(() => null),
      getOpenEdPatternFlag(userId).catch(() => 'read_failed'),
      getLatestBodyWeight(userId).catch(() => null),
      getLatestBodyComposition(userId).catch(() => null),
      AsyncStorage.getItem(WELLBEING_KEY).catch(() => 'read_failed'),
    ]);
    let floorKcal = safeDayFloorKcal({ sex });
    if (bodyWeight?.weightKg > 0) {
      try {
        const ffm = computeFFMFloor(bodyWeight.weightKg, {
          bodyFatPercent: bodyComp?.bodyFatPercent ?? null,
          bodyFatSource: bodyComp?.bodyFatSource ?? null,
          sex,
        });
        floorKcal = safeDayFloorKcal({ sex, ffmFloorKcal: ffm?.floorKcal });
      } catch (_) { /* keep the sex floor, as the Diary does */ }
    }
    const eatenKcal = Math.round(rollup?.kcal_total ?? 0);
    const effective = effectiveTargetsForDay(targets, {
      calorieBank, edFlagOpen: !!edFlag, calmOn: calmRaw === 'read_failed' || isCalm(calmRaw), floorKcal, dayKey,
    });
    const targetKcal = Number.isFinite(Number(effective?.targetKcal)) && Number(effective.targetKcal) > 0
      ? Math.round(Number(effective.targetKcal))
      : null;
    const storedKcal = Number(targets?.targetKcal);
    const target = targets ? {
      phase: targets.phase ?? null,
      targetKcal: Number.isFinite(storedKcal) && storedKcal > 0 ? Math.round(storedKcal) : null,
      floored: targetWasFloored(targets),
    } : null;
    return { eatenKcal, targetKcal, remainingKcal: targetKcal == null ? null : targetKcal - eatenKcal, target };
  } catch (e) {
    logWarn('remainingToday.read', e?.message);
    return null;
  }
}
