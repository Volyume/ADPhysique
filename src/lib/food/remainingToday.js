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
 * only READ, to decide whether a bank may show). s2 / F-257 (LOC-1214): the
 * Diary withholds the day's figures under the wider chain, and so does this
 * (the same withholdsFiguresWiderChain verdict), so Today and Nutrition cannot
 * disagree.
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
import { targetsForSurface } from '../ownTargets';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WELLBEING_KEY, isCalm } from '../wellbeing';
import { deriveSafetyState, withholdsFiguresWiderChain } from '../safetyState';

/**
 * May a bank move a day? The single gate the Diary and Today share: a target,
 * not floored, no open flag, not calm mode, and the day's figures not withheld
 * under the wider chain (s2 / F-257: a positive screening score, a failed read
 * or the unknown state also close it; withholdsFiguresWiderChain in
 * lib/safetyState.js is the one producer of that verdict).
 * @param {object|null} targets
 * @param {{ edFlagOpen?: boolean, calmOn?: boolean, figuresWithheld?: boolean }} safety
 */
export function bankingAvailableFor(targets, { edFlagOpen = false, calmOn = false, figuresWithheld = false } = {}) {
  return !!targets && !targetWasFloored(targets) && !edFlagOpen && !calmOn && !figuresWithheld;
}

/**
 * The target for one day, as the Diary's day card resolves it.
 * @param {object|null} targets - the stored nutrition target
 * @param {{ calorieBank?: object|null, edFlagOpen?: boolean, calmOn?: boolean, floorKcal?: number|null, dayKey: string }} ctx
 */
export function effectiveTargetsForDay(targets, { calorieBank = null, edFlagOpen = false, calmOn = false, figuresWithheld = false, floorKcal = null, dayKey }) {
  const bankingAvailable = bankingAvailableFor(targets, { edFlagOpen, calmOn, figuresWithheld });
  const bankedDelta = displayBankedDelta({
    bankingAvailable, calorieBank, dayKey, baseTargetKcal: targets?.targetKcal ?? null, floorKcal,
  });
  return resolveEffectiveTargets(targets, { bankedDelta });
}

/**
 * @param {{ userId: string, dayKey: string, sex?: string|null, calorieBank?: object|null, scoffScore?: number }} args
 * @returns {Promise<{ withheld: boolean, eatenKcal: number, targetKcal: number|null, remainingKcal: number|null, remainingProteinG: number|null,
 *   target: { phase: string|null, targetKcal: number|null, floored: boolean }|null }|null>}
 *   null when today's rollup could not be read. `target` is the stored target the figure starts
 *   from (its goal, its own kcal before any bank, whether a floor held it), for the on-demand
 *   reason Today offers (F-203, lib/home/todayTargetReason.js); null with no stored target.
 *   `withheld` (s2 / F-257): calm mode, an open flag, a positive screening score or a failed read;
 *   the eaten, target and remaining figures are then null and Today draws none of them.
 */
export async function readRemainingToday({ userId, dayKey, sex = null, calorieBank = null, scoffScore, coachingSetUp = true }) {
  if (!userId) return null;
  try {
    const [rollup, storedTargets, edFlag, bodyWeight, bodyComp, calmRaw] = await Promise.all([
      getRollupForDay(userId, dayKey),
      getNutritionTargets(userId).catch(() => null),
      getOpenEdPatternFlag(userId).catch(() => 'read_failed'),
      getLatestBodyWeight(userId).catch(() => null),
      getLatestBodyComposition(userId).catch(() => null),
      AsyncStorage.getItem(WELLBEING_KEY).catch(() => 'read_failed'),
    ]);
    // F4-1c (2026-12-20): a person who has not set coaching up has targets only when the row is their own typed one,
    // and nothing the engine drives (the bank, the target's reason) applies to it.
    const targets = targetsForSurface(storedTargets, { coachingSetUp });
    const ownOnly = !coachingSetUp && !!targets;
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
    const withheld = withholdsFiguresWiderChain(deriveSafetyState({ mode: calmRaw, edFlag, scoffScore }));
    const eatenKcal = Math.round(rollup?.kcal_total ?? 0);
    const effective = effectiveTargetsForDay(targets, {
      calorieBank: ownOnly ? null : calorieBank, edFlagOpen: !!edFlag, calmOn: calmRaw === 'read_failed' || isCalm(calmRaw), figuresWithheld: withheld, floorKcal, dayKey,
    });
    const targetKcal = Number.isFinite(Number(effective?.targetKcal)) && Number(effective.targetKcal) > 0
      ? Math.round(Number(effective.targetKcal))
      : null;
    const storedKcal = Number(targets?.targetKcal);
    const target = targets && !ownOnly ? {
      phase: targets.phase ?? null,
      targetKcal: Number.isFinite(storedKcal) && storedKcal > 0 ? Math.round(storedKcal) : null,
      floored: targetWasFloored(targets),
    } : null;
    if (withheld) return { withheld: true, eatenKcal: null, targetKcal: null, remainingKcal: null, remainingProteinG: null, target };
    // F3-12 (N-012): the protein still to eat today, from the same stored target and the same rollup row. Null with
    // no protein target. Under the withhold above it is null with every other figure.
    const storedProtein = Number(targets?.proteinG);
    const eatenProteinG = Math.round(Number(rollup?.protein_g) || 0);
    const remainingProteinG = Number.isFinite(storedProtein) && storedProtein > 0 ? Math.round(storedProtein) - eatenProteinG : null;
    return { withheld: false, eatenKcal, targetKcal, remainingKcal: targetKcal == null ? null : targetKcal - eatenKcal, remainingProteinG, target };
  } catch (e) {
    logWarn('remainingToday.read', e?.message);
    return null;
  }
}
