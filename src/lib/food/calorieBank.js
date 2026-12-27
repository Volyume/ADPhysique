/**
 * food/calorieBank.js — Calorie banking, CB-1 ("Plan a bigger day").
 * Source: docs/ultimate-audit-2026-06-13/pass4-blueprint-calorie-banking.md.
 *
 * Pure, deterministic redistribution of the week's calories: bump ONE chosen
 * day up and spread an equal reduction across the other days, holding the
 * WEEKLY TOTAL constant (sum of deltas === 0). Because the weekly total is
 * unchanged, the coach's 7-day rolling average, the rapid-loss gate and the
 * ED-pattern detector see identical inputs to a flat week
 * (weeklyCoach.js:828-834,:677).
 *
 * SAFETY BY CONSTRUCTION (blueprint EDGE CASES):
 *  - No day may fall below the user's safe floor (the caller passes
 *    floorKcal = max(sex floor 1500/1200 nutritionEngine.js:792, FFM floor
 *    nutritionEngine.js:597)). If the requested bump cannot be spread without a
 *    day breaching the floor, we reduce it; if even the minimum meaningful bump
 *    cannot clear, we REFUSE and write nothing.
 *  - The big day stays within the engine's band max (room-to-band-max cap),
 *    mirroring how dayVariantTargets clamps a cycle to the band.
 *  - This module is MATHS ONLY. The caller enforces the ED-pattern / calm-mode /
 *    floored-or-compressed-target carve-out (banking disabled, no-op) BEFORE
 *    calling, exactly as the assembler/coach gate on targetWasFloored /
 *    edPatternOpen (mealPlanAssembler.js:88; weeklyCoach.js:426).
 *
 * Determinism: same inputs in, same delta map out.
 */

import { applyMacroDeltaToPlan } from './planEdit';
import { kcalFloorForSex } from '../nutritionEngine';
import { plural } from '../displayFormat';

// A bump below this is presentation noise, not a banked day — refuse rather than
// show a fake "bigger day" (mirrors MIN_MEANINGFUL_CYCLE_KCAL in the assembler).
export const MIN_BANK_DELTA_KCAL = 50;
// Hard ceiling on how much a single day can be bumped, regardless of room. The
// band-max cap usually binds first; this is a belt-and-braces upper bound.
// Founder-confirmed value (2026-06-16).
export const MAX_BANK_DELTA_KCAL = 500;

const isNum = (n) => typeof n === 'number' && isFinite(n);

/**
 * @param {Object} args
 * @param {Object<string,number>} args.perDayBaseKcal  base kcal per day key (>=2 days)
 * @param {string} args.bigDayKey                       the day to bump up
 * @param {number} args.requestedBumpKcal               kcal to add to the big day
 * @param {number} args.floorKcal                       safe floor (max of sex/FFM floor)
 * @param {number} args.bandMaxKcal                     engine band max for the big day
 * @param {number} [args.maxBankDelta]                  hard ceiling on the bump
 * @returns {{ok:boolean, reason:string, appliedBumpKcal:number, perDayDeltaKcal:Object<string,number>}}
 *   reason ∈ 'ok' | 'invalid_input' | 'no_room' | 'floor' | 'too_small'.
 *   On failure perDayDeltaKcal is {} and appliedBumpKcal is 0 (write nothing).
 */
export function planCalorieBank({
  perDayBaseKcal,
  bigDayKey,
  requestedBumpKcal,
  floorKcal,
  bandMaxKcal,
  maxBankDelta = MAX_BANK_DELTA_KCAL,
} = {}) {
  const fail = (reason) => ({ ok: false, reason, appliedBumpKcal: 0, perDayDeltaKcal: {} });

  if (!perDayBaseKcal || typeof perDayBaseKcal !== 'object') return fail('invalid_input');
  const keys = Object.keys(perDayBaseKcal);
  if (keys.length < 2 || !keys.includes(bigDayKey)) return fail('invalid_input');
  if (!isNum(floorKcal) || !isNum(bandMaxKcal) || !isNum(maxBankDelta)) return fail('invalid_input');
  if (keys.some((k) => !isNum(perDayBaseKcal[k]))) return fail('invalid_input');
  if (!isNum(requestedBumpKcal) || requestedBumpKcal <= 0) return fail('too_small');

  // Banking may never legitimise an already-unsafe week. This includes the
  // chosen big day: adding calories does not make a below-floor base valid.
  if (keys.some((k) => perDayBaseKcal[k] < floorKcal)) return fail('floor');

  const others = keys.filter((k) => k !== bigDayKey);
  const n = others.length;

  const roomUp = bandMaxKcal - perDayBaseKcal[bigDayKey];
  // The most we can pull from the others evenly without any one breaching the floor.
  const roomDownMin = Math.min(...others.map((k) => perDayBaseKcal[k] - floorKcal));
  const maxSpread = roomDownMin * n;

  // Distinguish why a bump is impossible so the UI can speak plainly.
  if (roomUp < MIN_BANK_DELTA_KCAL) return fail('no_room');
  if (maxSpread < MIN_BANK_DELTA_KCAL) return fail('floor');

  const bump = Math.floor(Math.min(requestedBumpKcal, maxBankDelta, roomUp, maxSpread));
  if (bump < MIN_BANK_DELTA_KCAL) return fail('too_small');

  // Integer reductions across the others that sum to EXACTLY `bump`, so the
  // delta map sums to zero after rounding. The first `remainder` others take one
  // extra kcal; every reduction stays <= roomDownMin, so no day breaches.
  const baseCut = Math.floor(bump / n);
  const remainder = bump - baseCut * n;
  const perDayDeltaKcal = { [bigDayKey]: bump };
  others.forEach((k, i) => {
    perDayDeltaKcal[k] = -(baseCut + (i < remainder ? 1 : 0));
  });

  return { ok: true, reason: 'ok', appliedBumpKcal: bump, perDayDeltaKcal };
}

/** Sum of a delta map (should always be 0 for a successful plan). */
export function deltaSum(perDayDeltaKcal = {}) {
  return Object.values(perDayDeltaKcal).reduce((a, n) => a + (Number(n) || 0), 0);
}

/**
 * The largest bump (kcal) that planCalorieBank would actually apply for this
 * big day — i.e. the same cap it computes internally, exposed so the UI can size
 * its "how much extra" control to the real headroom instead of offering dead
 * range above the cap. Read-only: this changes no safety behaviour; the clamp
 * itself still happens inside planCalorieBank.
 *
 * Returns 0 when no meaningful bump is possible (the plan would refuse), so the
 * caller can fall back to the minimum step and surface the refusal copy.
 */
export function maxApplicableBumpKcal({
  perDayBaseKcal,
  bigDayKey,
  floorKcal,
  bandMaxKcal,
  maxBankDelta = MAX_BANK_DELTA_KCAL,
} = {}) {
  if (!perDayBaseKcal || typeof perDayBaseKcal !== 'object') return 0;
  const keys = Object.keys(perDayBaseKcal);
  if (keys.length < 2 || !keys.includes(bigDayKey)) return 0;
  if (!isNum(floorKcal) || !isNum(bandMaxKcal) || !isNum(maxBankDelta)) return 0;
  if (keys.some((k) => !isNum(perDayBaseKcal[k]))) return 0;
  if (keys.some((k) => perDayBaseKcal[k] < floorKcal)) return 0;

  const others = keys.filter((k) => k !== bigDayKey);
  const n = others.length;
  const roomUp = bandMaxKcal - perDayBaseKcal[bigDayKey];
  const roomDownMin = Math.min(...others.map((k) => perDayBaseKcal[k] - floorKcal));
  const maxSpread = roomDownMin * n;

  const cap = Math.floor(Math.min(maxBankDelta, roomUp, maxSpread));
  return cap >= MIN_BANK_DELTA_KCAL ? cap : 0;
}

/**
 * SEVERAL higher days in one week ("Training days", founder 2026-12-23, D252).
 *
 * The same redistribution as planCalorieBank, for a SET of days the person
 * names: each named day rises by the same amount and the other days of the
 * week give it back in equal shares, so the weekly total is unchanged (the
 * deltas sum to exactly zero). Nothing here knows or guesses a training
 * schedule: the days are whichever ones the person picked for this week.
 *
 * Safety by construction, every bound at least as tight as the single-day plan:
 *  - no day may fall below the floor the caller passes (sex floor or FFM floor);
 *  - a week whose base is already below the floor is refused outright;
 *  - a named day rises no further than the band max, and by no more than
 *    `maxBankDelta`;
 *  - a giving day drops by no more than a named day may rise (the band, mirrored
 *    downwards). With one named day this bound can never bind, so the result is
 *    identical to planCalorieBank; with several it stops the few remaining days
 *    paying for many.
 *  - at least one day must be left to give: a week of only named days is refused.
 *
 * MATHS ONLY: the caller applies the same carve-outs as for the single-day
 * plan (calm mode, an open ED flag, a positive screening score, a floored
 * target, coaching not set up) BEFORE calling.
 *
 * @param {Object} args
 * @param {Object<string,number>} args.perDayBaseKcal  base kcal per day key (>= 2 days)
 * @param {string[]} args.bigDayKeys                    the days to raise (>= 1, distinct, all present)
 * @param {number} args.requestedBumpKcal               kcal to add to EACH named day
 * @param {number} args.floorKcal                       safe floor
 * @param {number} args.bandMaxKcal                     engine band max for a day
 * @param {number} [args.maxBankDelta]                  hard ceiling on the rise of one day
 * @returns {{ok:boolean, reason:string, appliedBumpKcal:number, perDayDeltaKcal:Object<string,number>}}
 *   reason: 'ok' | 'invalid_input' | 'no_rest_day' | 'no_room' | 'floor' | 'too_small'.
 *   On failure perDayDeltaKcal is {} and appliedBumpKcal is 0 (write nothing).
 */
function higherDaysCap({ perDayBaseKcal, bigDayKeys, floorKcal, bandMaxKcal, maxBankDelta }) {
  if (!perDayBaseKcal || typeof perDayBaseKcal !== 'object') return { reason: 'invalid_input' };
  const keys = Object.keys(perDayBaseKcal);
  const big = Array.isArray(bigDayKeys) ? [...new Set(bigDayKeys)] : [];
  if (keys.length < 2 || big.length < 1 || big.some((k) => !keys.includes(k))) return { reason: 'invalid_input' };
  if (!isNum(floorKcal) || !isNum(bandMaxKcal) || !isNum(maxBankDelta)) return { reason: 'invalid_input' };
  if (keys.some((k) => !isNum(perDayBaseKcal[k]))) return { reason: 'invalid_input' };
  const others = keys.filter((k) => !big.includes(k));
  if (others.length < 1) return { reason: 'no_rest_day' };
  // Never legitimise an already-unsafe week, named days included.
  if (keys.some((k) => perDayBaseKcal[k] < floorKcal)) return { reason: 'floor' };

  const roomUp = Math.min(...big.map((k) => bandMaxKcal - perDayBaseKcal[k]));
  if (roomUp < MIN_BANK_DELTA_KCAL) return { reason: 'no_room' };
  // What one giving day may drop by: down to the floor, and no further than the
  // band mirrored downwards.
  const roomToFloor = Math.min(...others.map((k) => perDayBaseKcal[k] - floorKcal));
  const roomInBand = Math.min(...others.map((k) => bandMaxKcal - perDayBaseKcal[k]));
  const perOtherMax = Math.min(roomToFloor, roomInBand);
  const perBigFromSpread = Math.floor((perOtherMax * others.length) / big.length);
  if (perBigFromSpread < MIN_BANK_DELTA_KCAL) {
    // Floor-bound: the rest days cannot give that much safely. Band-bound: too
    // many named days lean on too few giving days for a meaningful amount.
    return { reason: roomToFloor <= roomInBand ? 'floor' : 'too_small' };
  }
  return { reason: 'ok', big, others, cap: Math.floor(Math.min(maxBankDelta, roomUp, perBigFromSpread)) };
}

export function planHigherDays({
  perDayBaseKcal,
  bigDayKeys,
  requestedBumpKcal,
  floorKcal,
  bandMaxKcal,
  maxBankDelta = MAX_BANK_DELTA_KCAL,
} = {}) {
  const fail = (reason) => ({ ok: false, reason, appliedBumpKcal: 0, perDayDeltaKcal: {} });
  const c = higherDaysCap({ perDayBaseKcal, bigDayKeys, floorKcal, bandMaxKcal, maxBankDelta });
  if (c.reason !== 'ok') return fail(c.reason);
  if (!isNum(requestedBumpKcal) || requestedBumpKcal <= 0) return fail('too_small');
  const bump = Math.floor(Math.min(requestedBumpKcal, c.cap));
  if (bump < MIN_BANK_DELTA_KCAL) return fail('too_small');

  // Integer shares that sum to EXACTLY the total raised, so the map sums to
  // zero. The first `remainder` giving days take one extra kcal; the cap above
  // leaves room for it.
  const total = bump * c.big.length;
  const n = c.others.length;
  const baseCut = Math.floor(total / n);
  const remainder = total - baseCut * n;
  const perDayDeltaKcal = {};
  c.big.forEach((k) => { perDayDeltaKcal[k] = bump; });
  c.others.forEach((k, i) => { perDayDeltaKcal[k] = -(baseCut + (i < remainder ? 1 : 0)); });
  return { ok: true, reason: 'ok', appliedBumpKcal: bump, perDayDeltaKcal };
}

/** The largest rise planHigherDays would apply to each named day (0 when it would refuse). */
export function maxApplicableHigherDaysBumpKcal({
  perDayBaseKcal, bigDayKeys, floorKcal, bandMaxKcal, maxBankDelta = MAX_BANK_DELTA_KCAL,
} = {}) {
  const c = higherDaysCap({ perDayBaseKcal, bigDayKeys, floorKcal, bandMaxKcal, maxBankDelta });
  return c.reason === 'ok' && c.cap >= MIN_BANK_DELTA_KCAL ? c.cap : 0;
}

/**
 * Planning again part-way through a week. A new plan covers today onwards
 * only (bankableDays), so on its own it would forget what the earlier days of
 * the same week were set to, and a training day already gone would read as an
 * ordinary day. "Days already gone keep their target" is a promise both rule
 * lists make, so the earlier plan's entries for days before today are kept in
 * the stored record. Today onwards is exactly the new plan; nothing here
 * changes a figure for a day still to come, and no day's delta is invented.
 *
 * Pure. Returns `newBank` itself when there is nothing to keep.
 */
export function withEarlierDaysKept(newBank, previousBank, todayKey) {
  if (!newBank || !previousBank || typeof todayKey !== 'string') return newBank;
  if (!newBank.weekStartKey || newBank.weekStartKey !== previousBank.weekStartKey) return newBank;
  const fresh = newBank.perDayDeltaKcal || {};
  const prev = previousBank.perDayDeltaKcal || {};
  const kept = {};
  Object.keys(prev).forEach((d) => {
    if (d >= newBank.weekStartKey && d < todayKey && !(d in fresh) && isNum(prev[d]) && prev[d] !== 0) kept[d] = prev[d];
  });
  if (!Object.keys(kept).length) return newBank;
  const out = { ...newBank, perDayDeltaKcal: { ...kept, ...fresh } };
  if (newBank.purpose === 'training') {
    const raised = Object.keys(kept).filter((d) => kept[d] > 0);
    out.bigDayKeys = [...new Set([...raised, ...(newBank.bigDayKeys || [newBank.bigDayKey])])].sort();
  }
  return out;
}

/** What a stored plan is for: 'training' (the person's own training days) or 'bigger' (a day out). */
export function bankPurpose(calorieBank) {
  return calorieBank?.purpose === 'training' ? 'training' : 'bigger';
}

/** The days a stored plan raises, earliest first (an older plan names one, in `bigDayKey`). */
export function bankHigherDays(calorieBank) {
  if (!calorieBank) return [];
  const map = calorieBank.perDayDeltaKcal || {};
  const named = Array.isArray(calorieBank.bigDayKeys) && calorieBank.bigDayKeys.length
    ? calorieBank.bigDayKeys
    : [calorieBank.bigDayKey];
  return [...new Set(named)].filter((k) => typeof k === 'string' && Number(map[k]) > 0).sort();
}

// kcal per gram of carbohydrate. Banking moves its delta through CARBS — the
// lever — holding protein and fat, mirroring the engine's protein-protected
// day cycle (dayVariantTargets).
const KCAL_PER_G_CARB = 4;

/** The banked kcal delta for one day key (0 when no bank applies to it). */
export function bankedDeltaForDay(calorieBank, dayKey) {
  const map = calorieBank && calorieBank.perDayDeltaKcal;
  if (!map || !(dayKey in map)) return 0;
  const v = Number(map[dayKey]);
  return isFinite(v) ? v : 0;
}

/**
 * The per-day sex floor, delegating to THE canonical statement
 * (nutritionEngine.kcalFloorForSex). Campaign 1 review finding 6: this
 * used to restate the rule with the pre-D4 unknown-sex fallback (1200),
 * so a user whose sex failed to read was shown a 1500 floor by the
 * coach while banking trimmed their day to 1200.
 */
export function sexFloorKcal(sex) {
  return kcalFloorForSex(sex);
}

/**
 * The safe per-day floor banking must never breach: max(sex floor, FFM floor)
 * per the blueprint (line 90). The caller computes the FFM floor kcal via the
 * engine's computeFFMFloor and passes it in; when it is unknown we fall back to
 * the sex floor alone.
 */
export function safeDayFloorKcal({ sex, ffmFloorKcal = null } = {}) {
  const sf = sexFloorKcal(sex);
  const ffm = Number(ffmFloorKcal);
  return isFinite(ffm) && ffm > sf ? Math.round(ffm) : sf;
}

/**
 * The banked delta to actually DISPLAY for a day: zero unless banking is
 * currently allowed (every safety carve-out clear), EVEN IF a bank is still
 * persisted. This stops a stale bank from applying after a carb cycle / refeed
 * starts, the target gets floored, or an ED-pattern flag opens.
 */
export function displayBankedDelta({
  bankingAvailable, calorieBank, dayKey, baseTargetKcal = null, floorKcal = null,
}) {
  if (!bankingAvailable) return 0;
  // Founder ruling 2026-10-16 (food audit): a bank planned against an older,
  // higher target must never SHOW a day below the safe floor once the target
  // has dropped (a coach adjustment or a manual change). planCalorieBank only
  // checks the floor at plan time; this re-checks it against the CURRENT
  // target on every read, so the floor holds even before the Diary cancels
  // the bank (bankBreachesFloor below).
  if (baseTargetKcal != null && floorKcal != null
    && bankBreachesFloor({ calorieBank, baseTargetKcal, floorKcal })) return 0;
  return bankedDeltaForDay(calorieBank, dayKey);
}

/**
 * Does a stored bank, applied to the CURRENT daily target, put any of its days
 * below the safe floor? (Founder ruling 2026-10-16: when it does, the bank is
 * cancelled and every day goes back to the same target.) The base is the one
 * daily target (Campaign 17A: one daily truth), the same for every day.
 * Unknown inputs cannot be judged and read as no breach; the caller's
 * targetWasFloored gate covers a target that is itself at or under the floor.
 */
export function bankBreachesFloor({ calorieBank, baseTargetKcal, floorKcal } = {}) {
  const map = calorieBank && calorieBank.perDayDeltaKcal;
  if (!map || typeof map !== 'object') return false;
  if (baseTargetKcal == null || floorKcal == null) return false;
  const base = Number(baseTargetKcal);
  const floor = Number(floorKcal);
  if (!isNum(base) || !isNum(floor)) return false;
  return Object.values(map).some((v) => {
    const delta = Number(v);
    return isNum(delta) && base + delta < floor;
  });
}

/**
 * The days a new bank may use (founder ruling 2026-10-16): today and the rest
 * of the week only. A day already gone keeps the target it had, so the bigger
 * day and the share of the cut are both drawn from the remaining days, and
 * "your weekly total stays the same" is true of what is still to be eaten.
 * Day keys are YYYY-MM-DD local days, which compare correctly as strings.
 */
export function bankableDays(weekDates = [], todayKey) {
  if (!Array.isArray(weekDates) || typeof todayKey !== 'string') return [];
  return weekDates.filter((d) => typeof d === 'string' && d >= todayKey);
}

/**
 * CB-1b: bring each planned day's FOOD in line with its banked target, not just
 * the target number (founder 2026-06-16). For each plan day whose date carries a
 * non-zero banked delta, route that delta through the coach's food-level editor
 * (applyMacroDeltaToPlan: carbs-first lever, protein protected, double
 * floor-clamp) so the meals on a lower-calorie day are trimmed and a
 * higher-calorie day is topped up, holding the weekly total.
 *
 * Pure: the caller supplies the parallel `dayKeys` (the calendar date each plan
 * day is scheduled to, e.g. today + i) so no date library is needed here, and
 * the floor it must never breach. Returns one entry per ADJUSTED day:
 *   { dayIndex, dayKey, editedDay, change }
 * where `change` is the planEdit record the UI narrates per day. Days with no
 * banked delta are left untouched and omitted (no food change, target-only).
 *
 * @param {Array}  planDays         assembled plan days (slots/items/totals)
 * @param {Array<string>} dayKeys   date key for each planDays[i] (same length/order)
 * @param {Object} perDayDeltaKcal  bank delta map keyed by date
 * @param {number} floorKcal        the hard per-day floor (max sex/FFM floor)
 */
export function bankedPlanDayEdits({ planDays = [], dayKeys = [], perDayDeltaKcal = {}, floorKcal = 0 } = {}) {
  const out = [];
  if (!Array.isArray(planDays) || !Array.isArray(dayKeys)) return out;
  const n = Math.min(planDays.length, dayKeys.length);
  for (let i = 0; i < n; i += 1) {
    const dayKey = dayKeys[i];
    const delta = Number(perDayDeltaKcal?.[dayKey]) || 0;
    if (!delta) continue;
    const { plan: editedDay, change } = applyMacroDeltaToPlan({
      plan: planDays[i], adjustmentKcal: delta, floorKcal,
    });
    out.push({ dayIndex: i, dayKey, editedDay, change });
  }
  return out;
}

/**
 * Apply a banked kcal delta to a day's target for DISPLAY: shift kcal and carry
 * the change in carbs; protein and fat are untouched. Returns the target
 * unchanged when there is no delta.
 */
export function applyBankToTarget(targets, deltaKcal) {
  if (!targets || !deltaKcal) return targets;
  const baseCarbsG = Number(targets.carbsG) || 0;
  const clampedCarbsG = Math.max(0, Math.round(baseCarbsG + deltaKcal / KCAL_PER_G_CARB));
  return {
    ...targets,
    // The delta map is the exact weekly contract. The whole-gram carb display
    // may round (or clamp at zero), but must not rewrite that authoritative
    // calorie delta and make the displayed weekly total drift.
    targetKcal: Math.round((Number(targets.targetKcal) || 0) + deltaKcal),
    carbsG: clampedCarbsG,
  };
}

// ─── Plain English (Campaign 17B job 6) ─────────────────────────────────────
//
// The maths is live and safety-bounded and is deliberately untouched here.
// What the user needed was comprehension: that this is THEIR choice, that the
// weekly total is unchanged, that the calories come from the other days they
// picked, that the safety floors still apply, that it is temporary, that it
// does not make that weekday permanently different, and that it has nothing
// whatever to do with training or rest days.

/**
 * The headline receipt, with ACTUAL values. The founder's own shape:
 *
 *   "You've moved 300 calories to Saturday. Your weekly total hasn't changed."
 *
 * @param {object} p { deltaKcal, dayLabel, otherDays }
 */
export function bankHeadline({ deltaKcal, dayLabel, otherDays = 0 } = {}) {
  const n = Math.abs(Math.round(Number(deltaKcal) || 0));
  if (!n || !dayLabel) return null;
  const from = otherDays > 0
    ? ` We have taken it from the other ${otherDays} ${plural(otherDays, 'day')} you chose.`
    : '';
  return `You have moved ${n} calories to ${dayLabel}. Your weekly total has not changed.${from}`;
}

/** The line that says the food itself moved, not only the number. */
export function bankPlanLine(dayLabel) {
  if (!dayLabel) return null;
  return `We have adjusted ${dayLabel}'s meal portions to match, and taken the difference from the other days.`;
}

/**
 * What this is, and just as importantly what it is NOT.
 *
 * The four clauses the founder listed that the old copy did not say: the
 * floors still hold, it is temporary, that weekday does not become permanently
 * different, and it is nothing to do with training days.
 */
export const BANK_RULES = Object.freeze([
  'Your safe minimum still applies on every day.',
  'It is a one-off for the week you choose, not a new routine.',
  'It does not make that day of the week different from now on.',
  'It has nothing to do with which days you train.',
  // Founder ruling 2026-10-16 (food audit): today onwards only.
  'Only today and the days after it change. Days already gone keep their target.',
]);

/**
 * Training days (D252): the same four promises, said for a week of training
 * days the person chose. Where BANK_RULES says the bigger day has nothing to
 * do with training, this says the opposite truth that matters here: the days
 * are the person's own choice and are never worked out for them.
 */
export const TRAINING_RULES = Object.freeze([
  'Your safe minimum still applies on every day.',
  'You choose the days. They are never worked out from your sessions or assumed from last week.',
  'It is for this week only. Next week every day starts on the same target until you choose again.',
  'Only today and the days after it change. Days already gone keep their target.',
  'You can pick different days or clear it at any time.',
]);

/** "Monday", "Monday and Friday", "Monday, Wednesday and Friday". */
export function listDayLabels(labels = []) {
  const l = (labels || []).filter(Boolean);
  if (l.length <= 1) return l[0] || '';
  return `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
}

/**
 * The receipt for a week of training days, with ACTUAL values:
 *
 *   "You have added 150 calories to Monday, Wednesday and Friday. Your weekly
 *    total has not changed. It comes from your 4 rest days."
 *
 * @param {object} p { deltaKcal, dayLabels, restDays }
 */
export function trainingHeadline({ deltaKcal, dayLabels = [], restDays = 0 } = {}) {
  const n = Math.abs(Math.round(Number(deltaKcal) || 0));
  const days = listDayLabels(dayLabels);
  if (!n || !days) return null;
  const from = restDays > 0
    ? ` It comes from your ${restDays > 1 ? `${restDays} other days` : 'other day'}.`
    : '';
  return `You have added ${n} calories to ${days}. Your weekly total has not changed.${from}`;
}

/** The line that says the food itself moved, for training days. */
export function trainingPlanLine() {
  return 'We have adjusted the meal portions on those days to match, and taken the difference from your other days.';
}
