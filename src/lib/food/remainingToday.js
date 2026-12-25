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
import { TRACKER_LABEL, trackerOfRef } from './trackerSync/sources';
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
import { deriveSafetyState, higherScoffScore, raiseSafetyState, withholdsFiguresWiderChain } from '../safetyState';
import { edFlagRaisedFor } from '../safetyRaised';
import { readDeficitHold } from '../deficitHold';

/**
 * May a bank move a day? The single gate the Diary and Today share: a target,
 * not floored, no open flag, not calm mode, and the day's figures not withheld
 * under the wider chain (s2 / F-257: a positive screening score, a failed read
 * or the unknown state also close it; withholdsFiguresWiderChain in
 * lib/safetyState.js is the one producer of that verdict).
 * @param {object|null} targets
 * Nor while no deficit may be set for the person (deficitHold.js): a bank pays for its higher day with days under the
 * held target. `deficitHeld` is that reason, or a failed read of it.
 * @param {{ edFlagOpen?: boolean, calmOn?: boolean, figuresWithheld?: boolean, deficitHeld?: ?string|boolean }} safety
 */
export function bankingAvailableFor(targets, { edFlagOpen = false, calmOn = false, figuresWithheld = false, deficitHeld = null } = {}) {
  return !!targets && !targetWasFloored(targets) && !edFlagOpen && !calmOn && !figuresWithheld && !deficitHeld;
}

/**
 * The target for one day, as the Diary's day card resolves it.
 * @param {object|null} targets - the stored nutrition target
 * @param {{ calorieBank?: object|null, edFlagOpen?: boolean, calmOn?: boolean, floorKcal?: number|null, dayKey: string }} ctx
 */
export function effectiveTargetsForDay(targets, { calorieBank = null, edFlagOpen = false, calmOn = false, figuresWithheld = false, deficitHeld = null, floorKcal = null, dayKey }) {
  const bankingAvailable = bankingAvailableFor(targets, { edFlagOpen, calmOn, figuresWithheld, deficitHeld });
  const bankedDelta = displayBankedDelta({
    bankingAvailable, calorieBank, dayKey, baseTargetKcal: targets?.targetKcal ?? null, floorKcal,
  });
  return resolveEffectiveTargets(targets, { bankedDelta });
}

/**
 * The one read of everything that decides whether, and how far, a bank may move
 * a day: stored target, open flag, calm mode, screening score and the floor.
 * Every surface that sizes or shows a day other than the Diary asks this, so
 * they cannot disagree. Read once, then ask per date: `deltaFor` is 0 and
 * `effectiveFor` is the stored target under every carve-out. Not set up for
 * coaching means no bank.
 *
 * @param {{ userId: string, sex?: string|null, calorieBank?: object|null, scoffScore?: number, coachingSetUp?: boolean }} args
 */
export async function readDayBankContext({ userId, sex = null, calorieBank = null, scoffScore, coachingSetUp = true }) {
  const [storedTargets, edFlag, bodyWeight, bodyComp, calmRaw] = await Promise.all([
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
  // Item 42: the caller's score can be from an older render, and a flag can open while these reads run.
  const flagRaised = edFlagRaisedFor(userId);
  const withheld = withholdsFiguresWiderChain(raiseSafetyState(
    deriveSafetyState({ mode: calmRaw, edFlag, scoffScore: higherScoffScore(userId, scoffScore) }), { edFlag: flagRaised },
  ));
  const gates = {
    edFlagOpen: !!edFlag || flagRaised, calmOn: calmRaw === 'read_failed' || isCalm(calmRaw), figuresWithheld: withheld,
  };
  const bank = coachingSetUp ? calorieBank : null;
  // Read only when there is a bank to decide about; a failed read closes it.
  gates.deficitHeld = bank ? await readDeficitHold(userId, { targets: storedTargets, composition: bodyComp }).then((h) => h.reason).catch(() => 'read_failed') : null;
  const bankingAvailable = coachingSetUp && bankingAvailableFor(targets, gates);
  const deltaFor = (dayKey) => displayBankedDelta({
    bankingAvailable, calorieBank: bank, dayKey, baseTargetKcal: targets?.targetKcal ?? null, floorKcal,
  });
  const effectiveFor = (dayKey) => effectiveTargetsForDay(targets, { calorieBank: bank, ...gates, floorKcal, dayKey });
  return { targets, ownOnly, floorKcal, withheld, bankingAvailable, deltaFor, effectiveFor };
}

/** What a withheld read answers: no figure at all. `target` (its reason, F-203) is carried as the read gave it. */
export function withheldRemaining({ target = null } = {}) {
  return { withheld: true, eatenKcal: null, targetKcal: null, remainingKcal: null, remainingProteinG: null, target, effective: null };
}

/** A loaded answer with anything raised since (useRaisedSafety) applied; the same object when nothing was. Pure. */
export function raiseRemaining(loaded, { scoff = false, edFlag = false } = {}) {
  return loaded && !loaded.withheld && (scoff || edFlag) ? withheldRemaining(loaded) : loaded;
}

/**
 * @param {{ userId: string, dayKey: string, sex?: string|null, calorieBank?: object|null, scoffScore?: number }} args
 * @returns {Promise<{ withheld: boolean, eatenKcal: number, targetKcal: number|null, remainingKcal: number|null, remainingProteinG: number|null,
 *   target: { phase: string|null, targetKcal: number|null, floored: boolean }|null,
 *   effective: { kcal: number, protein: number, carbs: number, fat: number }|null,
 *   proteinNotSentBy?: string }|null>}
 *   null when today's rollup could not be read. `target` is the stored target the figure starts
 *   from (its goal, its own kcal before any bank, whether a floor held it), for the on-demand
 *   reason Today offers (F-203, lib/home/todayTargetReason.js); null with no stored target.
 *   `withheld` (s2 / F-257): calm mode, an open flag, a positive screening score or a failed read;
 *   the eaten, target and remaining figures are then null and Today draws none of them.
 *   `effective` is the day's target as the Diary shows it (bank included), for sizing what
 *   goes on that day; null when withheld or with no target. `proteinNotSentBy` (present only then) names the
 *   tracker whose calories-only food is in today's total, so the protein figure is not the whole day.
 */
export async function readRemainingToday({ userId, dayKey, sex = null, calorieBank = null, scoffScore, coachingSetUp = true }) {
  if (!userId) return null;
  try {
    const [rollup, context] = await Promise.all([
      getRollupForDay(userId, dayKey),
      readDayBankContext({ userId, sex, calorieBank, scoffScore, coachingSetUp }),
    ]);
    const { targets, ownOnly, withheld } = context;
    const eatenKcal = Math.round(rollup?.kcal_total ?? 0);
    const effective = context.effectiveFor(dayKey);
    const targetKcal = Number.isFinite(Number(effective?.targetKcal)) && Number(effective.targetKcal) > 0
      ? Math.round(Number(effective.targetKcal))
      : null;
    const storedKcal = Number(targets?.targetKcal);
    const target = targets && !ownOnly ? {
      phase: targets.phase ?? null,
      targetKcal: Number.isFinite(storedKcal) && storedKcal > 0 ? Math.round(storedKcal) : null,
      floored: targetWasFloored(targets),
    } : null;
    if (withheld) return withheldRemaining({ target });
    // F3-12 (N-012): the protein still to eat today, from the same stored target and the same rollup row. Null with
    // no protein target. Under the withhold above it is null with every other figure.
    const storedProtein = Number(targets?.proteinG);
    const eatenProteinG = Math.round(Number(rollup?.protein_g) || 0);
    const remainingProteinG = Number.isFinite(storedProtein) && storedProtein > 0 ? Math.round(storedProtein) - eatenProteinG : null;
    const sized = targetKcal == null ? null : {
      kcal: targetKcal, protein: effective.proteinG, carbs: effective.carbsG, fat: effective.fatG,
    };
    const noMacrosFrom = TRACKER_LABEL[trackerOfRef(rollup?.calories_only_ref)];
    return {
      withheld: false, eatenKcal, targetKcal, remainingKcal: targetKcal == null ? null : targetKcal - eatenKcal,
      remainingProteinG, target, effective: sized, ...(noMacrosFrom ? { proteinNotSentBy: noMacrosFrom } : null),
    };
  } catch (e) {
    logWarn('remainingToday.read', e?.message);
    return null;
  }
}
