/**
 * food/mealPlanAssembler.js
 *
 * The deterministic day/week meal-plan assembler (deep-audit Theme G,
 * blueprint bp-meal-plan-generator §3.3). Builds a day of real curated
 * meals that lands the engine's calorie/macro target within the engine's
 * own ±10% band, then a week of days on that same target and
 * seeded, reproducible variety.
 *
 * SAFETY BY CONSTRUCTION (§3.6): this module never computes a calorie
 * target. It consumes `calculateNutritionTargets` output, whose floors
 * (sex floor, FFM floor, rapid-loss compression) are already applied
 * upstream. Under the one-daily-truth law (Campaign 17A) it does not move
 * calories between days either: every day of a plan carries the SAME engine
 * target, and only the FOOD varies. When preferences make the target
 * unreachable the day is returned flagged `withinTolerance: false` with
 * the residual: the plan never silently under-feeds to "make it fit".
 *
 * Determinism: same (target, prefs, seed) in, same plan out.
 * The seed drives a tiny ranking jitter so "regenerate" gives a
 * different-but-reproducible plan; ties break on meal id.
 */

import { CURATED_MEALS, mealItems, mealTotals } from './curatedMeals';
import { fitScore, perMealMacros, slotMatches } from './mealSuggest';
import { normalisePreferences, filterMealsByPreferences, filterSavedMealsByPreferences } from './planPreferences';
import { roleOf, gramRangeOf } from './foodRoles';
import { mealHasOilyFish, countOilyMeals, oilyFishDays, DEFAULT_OILY_FISH_CAP } from './oilyFish';
import { solveGramsForKcal, kitchenRoundWithin, kitchenStep } from './gramSolve';
import { within, ADHERENCE_TOLERANCE } from './adherence';
// Campaign 17B job 5: structured reasons, stamped as the plan is built.
import { MEAL_REASON } from './mealRationale';
import { plural } from '../displayFormat';

const r0 = (n) => Math.round(n);
const r1 = (n) => Math.round(n * 10) / 10;

// Small deterministic PRNG (mulberry32) for the regenerate jitter.
function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Did the engine raise this target to a safety floor? (Cycling must then
 * stay flat.) Gates on the engine's STRUCTURED `floorApplied` flag; the
 * warning-string fallback exists only for plan snapshots stored before
 * the flag shipped, and covers every floor/hard-gate warning the engine
 * actually emits (verified against nutritionEngine.js, not from memory).
 */
export function targetWasFloored(target) {
  if (target && target.floorApplied === true) return true;
  const warnings = (target && target.warnings) || [];
  return warnings.some((w) =>
    /below safe minimum|raising to floor|hard gate|raised to limit loss|rapid|capped/i.test(String(w)));
}

// ONE DAILY TRUTH (Campaign 17A, founder law). `dayVariantTargets` derived a
// training-day and a rest-day target from one engine target, moving carbs
// between them so the weekly total held. It is gone, along with
// MAX_CYCLE_DELTA_KCAL: a Volyume athlete trains whenever life allows, so a
// plan built around which weekday they train is guessing, and the guess moved
// their calories. Every day of a plan now carries the SAME engine target.

// ─── Candidate preparation ──────────────────────────────────────────────

function curatedCandidate(meal) {
  const items = mealItems(meal);
  return {
    id: meal.id,
    name: meal.name,
    slots: meal.slots,
    components: meal.components,
    items,
    totals: mealTotals(items),
    source: 'curated',
    oily: mealHasOilyFish({ components: meal.components }),
  };
}

function savedCandidate(meal) {
  return {
    id: meal.id,
    name: meal.name,
    slots: meal.slots || [],
    components: null, // fixed block: no per-food rescale available
    items: null,
    totals: {
      kcal: r0(meal.totals?.kcal || 0),
      protein: r1(meal.totals?.protein || 0),
      carbs: r1(meal.totals?.carbs || 0),
      fat: r1(meal.totals?.fat || 0),
    },
    source: 'saved',
    oily: mealHasOilyFish({ items: meal.items }),
  };
}

// How much of a candidate's role-dominant foods sit inside the user's
// 3-3-3 rotation pool (0..1); a soft score bonus, never a hard filter.
function poolAffinity(candidate, rotationPool) {
  if (!rotationPool || !candidate.components) return 0;
  const all = [
    ...(rotationPool.protein || []),
    ...(rotationPool.carb || []),
    ...(rotationPool.fat || []),
  ];
  if (!all.length) return 0;
  const keys = candidate.components.map((c) => c.food);
  const inPool = keys.filter((k) => all.includes(k)).length;
  return keys.length ? inPool / keys.length : 0;
}

// ─── Slot structure ─────────────────────────────────────────────────────

/**
 * The day's slot list. Numbered meals (the diary's flexible model), plus
 * pre/post-workout slots when the athlete has asked for them. Intra-workout is
 * deliberately NOT a default slot (round-2 item 2): it earns a place only
 * for fasted or very long sessions, which is a presentation-layer add-on,
 * never assembled food.
 *
 * The workout slots used to appear only on days the plan GUESSED were training
 * days. Under the one-daily-truth law (Campaign 17A) there is no such guess:
 * the athlete trains whenever life allows, so if they want food placed around
 * a session, every day carries the slots and they eat them on the days they
 * train. The day's calorie and macro total is identical either way - these
 * slots redistribute within the day, they never change it.
 */
export function buildSlotList({ mealsPerDay, periWorkout = false }) {
  const slots = [];
  for (let i = 1; i <= mealsPerDay; i += 1) slots.push({ key: `meal_${i}`, kind: 'meal' });
  if (periWorkout) {
    slots.splice(Math.max(1, mealsPerDay - 2), 0, { key: 'pre_workout', kind: 'pre_workout' });
    slots.splice(Math.max(2, mealsPerDay - 1), 0, { key: 'post_workout', kind: 'post_workout' });
  }
  return slots;
}

// Unfilled slots after index `idx` that a pin has already claimed: the
// greedy share divisor must not count slots a pin will not leave open.
function countPinnedAfter(slots, idx, pinnedTaken) {
  let n = 0;
  for (let i = idx + 1; i < slots.length; i += 1) {
    if (pinnedTaken.has(slots[i].key)) n += 1;
  }
  return n;
}

/**
 * Position-derived slot character (rethink 2026-06-12, founder directive):
 * the plan keeps the bodybuilder numbered-meal model — "Meal 1..N" labels,
 * 3-6 meals, pre/post-workout positions — and each position carries a food
 * character the matcher enforces instead of a breakfast/lunch/dinner label:
 *   - Meal 1 places a BREAKFAST meal (the curry-for-breakfast fix);
 *   - the final meal is a cooked MAIN (lunch/dinner-tagged);
 *   - middle meals draw mains + snack-shaped meals (the per-slot macro share
 *     naturally pulls snack-sized meals on 5-6 meal days). Breakfast-ONLY
 *     meals never appear mid-day; dual-tagged bowls still can via 'snack'.
 * Workout slots keep their kind-based scoring (null = no character filter).
 * Legacy named slot strings pass through for the diary's suggestion path.
 */
export function slotCharacterFor(slotKey, mealsPerDay) {
  if (slotKey === 'pre_workout' || slotKey === 'post_workout') return null;
  const m = /^meal_(\d+)$/.exec(String(slotKey || ''));
  if (!m) return slotKey || null;
  const i = Number(m[1]);
  const n = Math.max(1, Math.round(Number(mealsPerDay) || 0));
  if (i === 1) return ['breakfast'];
  if (i >= n && n >= 2) return ['lunch', 'dinner'];
  return ['lunch', 'dinner', 'snack'];
}

// ─── Day diagnosis (food audit P-4/P-5/P-6) ─────────────────────────────

/**
 * Turn a day's raw pass/fail signals into ONE actionable diagnosis: the
 * primary reason it missed (if it did), how badly, and a plain-English hint
 * the UI can show. Replaces the old "single boolean" so the user learns
 * whether the plan was a near miss or genuinely unbuildable, and what to do.
 *
 * Reason priority (worst first): an incomplete day (unfilled slots) beats an
 * over-large pin, which beats a calorie miss, which beats a protein shortfall.
 * Severity is the calorie residual as a fraction of target (minor <=3%,
 * moderate <=8%, else major); structural problems (holes, oversized pins) are
 * always major. British English; no silent changes to the user's structure.
 */
export function diagnoseDayPlan({
  want, consumed, kcalMin, kcalMax, residual,
  unfilledSlots = [], proteinMet = true, pinnedKcal = 0,
} = {}) {
  const kcalWithinBand = consumed.kcal >= kcalMin && consumed.kcal <= kcalMax;
  const ok = unfilledSlots.length === 0 && kcalWithinBand && proteinMet;
  if (ok) {
    return { ok: true, reason: 'within_tolerance', severity: 'none', hint: null };
  }
  if (unfilledSlots.length > 0) {
    const n = unfilledSlots.length;
    return {
      ok: false, reason: 'unfilled_slots', severity: 'major',
      hint: `We could not fill ${n} ${plural(n, 'meal')} from your current choices. Try fewer meals a day, or relax a food exclusion.`,
    };
  }
  if (pinnedKcal > kcalMax) {
    return {
      ok: false, reason: 'pins_exceed_budget', severity: 'major',
      hint: `Your pinned meals alone come to ${Math.round(pinnedKcal)} kcal, above this day's ${Math.round(kcalMax)} kcal ceiling. Unpin one, or raise your target.`,
    };
  }
  // Severity from the residual that actually drives the miss, as a fraction of
  // its target (minor <=3%, moderate <=8%, else major). Given the hard gate is
  // a ±10% calorie band / -15% protein floor, a flagged miss is usually already
  // "major"; the tiers stay meaningful if those thresholds ever soften.
  const sevFrom = (absResidual, t) => {
    const frac = t > 0 ? absResidual / t : 0;
    return frac <= 0.03 ? 'minor' : frac <= 0.08 ? 'moderate' : 'major';
  };
  if (!kcalWithinBand) {
    const under = consumed.kcal < kcalMin;
    const off = Math.abs(Math.round(residual.kcal));
    const severity = sevFrom(Math.abs(residual.kcal), want.kcal);
    const widen = severity === 'major' ? ' Widening your food preferences would help.' : '';
    return {
      ok: false, reason: under ? 'calories_low' : 'calories_high', severity,
      hint: `This day lands about ${off} kcal ${under ? 'under' : 'over'} target. Regenerate to try a different mix.${widen}`,
    };
  }
  // calories in band but protein short
  const pShort = Math.abs(Math.round(residual.protein));
  return {
    ok: false, reason: 'protein_short', severity: sevFrom(Math.abs(residual.protein), want.protein),
    hint: `Protein is about ${pShort} g short. Regenerate, or add a higher-protein meal.`,
  };
}

// ─── Per-meal macro constraints (founder 2026-07-04) ────────────────────────
//
// The day-level precision solver (solvePlacedStaples below) minimises SUMMED
// day-level %-deviation. Left unconstrained it will happily dump a macro onto a
// single staple to close the day — the meal-builder audit's 500 g potato, the
// 297 g / 103 g-protein steak, a 45 g-oats meal beside a huge one. Real coaching
// plans spread the load: every meal carries a protein anchor and no single macro
// absurdly dominates a plate. These factors express that as per-meal bounds the
// solver must respect.
//
// AGGREGATE-SAFE BY CONSTRUCTION: the ceilings sum to MORE than the day target
// (nMeals x even x >1) and the floor sums to LESS (nMeals x even x <1). So the
// per-meal bounds can NEVER make the day target unreachable — they only
// redistribute WITHIN the day. The day's calorie/macro target is untouched
// (nutritionEngine owns it); this is pure redistribution for per-meal balance.
const PER_MEAL_BALANCE = Object.freeze({
  // No meal carries more than this multiple of the day's even protein share
  // (spreads the anchor; kills the single 100 g-protein steak meal).
  proteinCeilFactor: 1.6,
  // Each meal's protein ANCHOR (its largest protein source) carries at least
  // this multiple of the even share, so no meal is a negligible-protein plate.
  proteinFloorFactor: 0.5,
  // No meal carries more than this multiple of the even carb share (kills the
  // 500 g-potato / carb-dumped plate; carbs land more evenly across meals).
  carbCeilFactor: 1.7,
});

// FLOORED-TARGET per-meal balance (M-2, founder-APPROVED 2026-07-04; audit ED-1).
// Near a floored target (a light aggressive-cut female raised to the 1200 kcal
// floor with P165 = 3 g/kg) the day-level solver dumps protein onto one plate —
// the audit's 297 g steak / 103 g-protein meal, reproduced here as [26,122,19] g
// across three meals. M-2 EXTENDS the per-meal even-out to floored targets too,
// as far as physically possible, WITHOUT ever fighting the floor:
//   - A hard 0.55 g/kg per-meal cap is PHYSICALLY IMPOSSIBLE here: at 1200 kcal /
//     P165 over 3 meals the even mean is 55 g/meal, so a ~30 g cap (0.55 g/kg for
//     55 kg) would force dropping ~75 g of the prescribed protein. Instead the
//     ceiling is the day's even per-meal protein MEAN x proteinCeilFactor — high
//     enough to be achievable, low enough to even the plates. 1.4 (a 77 g cap
//     here) turns the skewed [26,122,19] into an evened spread with no plate over
//     ~77 g (e.g. [39,77,50] / [47,59,59]) while the day total is held.
//   - The day's calorie/protein TARGET is NEVER changed (nutritionEngine owns the
//     floor). This is pure redistribution WITHIN the day, aggregate-safe exactly
//     as PER_MEAL_BALANCE is (ceilings sum > target, anchor floor sums < target),
//     and it self-relaxes on an infeasible pool: the call site degrades to the
//     unconstrained solve and flags the day, never breaking the day total or the
//     floor (see assembleDayPlan). Worst case is exactly the pre-M-2 behaviour.
// The protein ceiling is a touch tighter than the non-floored 1.6 because the even
// mean is already high near the floor, so a smaller multiple still clears every
// plate's real protein need; the anchor floor and carb ceiling are unchanged.
// PERI-WORKOUT COMPOSITION TIMING (audit §15 item 5, founder-specified: RP-style
// nutrient timing WITHOUT RP's rigid ratios). This app has no workout-clock
// signal to time meals against; the pre_workout/post_workout slot — opt-in via
// prefs.periWorkoutSlots (see buildSlotList) — is the best existing proxy, so
// it is the only anchor
// this table keys off. It lifts the carb/protein FLOOR the per-meal solver
// gives those specific meals above the flat even-share floor every other meal
// gets, so the day's carbs/protein lean toward the workout-adjacent plate
// (post-workout: refeed protein + carbs; pre-workout: a smaller carb lift,
// fat is already discouraged there by the candidate-pick score above).
//
// AGGREGATE-SAFE BY CONSTRUCTION, same reasoning as PER_MEAL_BALANCE: this is
// a floor on at most TWO of the day's 3-8 composable meals, and every factor
// here stays below both balance profiles' own carbCeilFactor (1.7) and
// proteinCeilFactor (1.4-1.6), so it can never conflict with that same meal's
// own ceiling, and the lifted floors summed across (at most) two meals stay
// far under the day total for any mealsPerDay in [3,6] — the day-level solve
// still targets the SAME want.kcal/protein/carbs/fat, so any extra grams
// pulled into the workout meal are drawn from the other meals' free range,
// never from the day's target or a floor. With peri-workout slots switched
// off no pre_workout/post_workout slot is created at all, so this table is
// never consulted and the day stays exactly as evenly balanced as before.
const PERI_WORKOUT_FLOOR_LIFT = Object.freeze({
  post_workout: { carbFactor: 1.3, proteinFactor: 1.25 },
  pre_workout: { carbFactor: 1.15, proteinFactor: 1.0 },
});

const FLOORED_PER_MEAL_BALANCE = Object.freeze({
  proteinCeilFactor: 1.4,
  proteinFloorFactor: 0.5,
  carbCeilFactor: 1.7,
  // The ceiling caps the meal's TOTAL protein (anchor + incidental protein from
  // carb/fat staples and veg), not just its protein-role grams. Near the floor a
  // fat-role food like light cheddar can carry ~17 g protein, so a protein-role-
  // only cap would still let a plate reach ~93 g. Capping the whole plate's
  // protein is what actually evens the day (audit ED-1). Non-floored keeps the
  // role-only cap (the +12 g incidental margin its test already allows).
  mealProteinCeilTotal: true,
});

/**
 * The day-plan precision solver, extracted so it can run WITH per-meal balance
 * constraints and, if that leaves the day out of tolerance, be re-run WITHOUT
 * them (graceful degradation near a floor — ED-safety). Pure: returns NEW
 * placed[] + consumed, never mutates its inputs.
 *
 * Each free staple's grams is a variable; we minimise the summed squared
 * %-deviation across kcal/protein/carbs/fat (a convex quadratic → an analytic
 * per-variable 1-D minimum, swept a few times at 1 g resolution and clamped to
 * each food's sane range). VEG and FREE volume foods are NEVER variables (audit
 * SF-1): they are micronutrient/volume, not a macro the engine targets, so the
 * solver can no longer inflate green beans to 500 g as a carb sink — they hold
 * their curated plate size. Saved meals (no components) and pins are untouched.
 *
 * When `perMeal` is true, each protein/carb staple additionally clamps to its
 * meal's protein/carb ceiling (and the meal anchor to its protein floor), so the
 * day cannot be closed by skewing one plate. When false, the bounds are exactly
 * the food gram ranges — bit-identical to the pre-2026-07-04 solver. `balance`
 * selects the per-meal factor set: PER_MEAL_BALANCE for a normal target, the
 * tighter FLOORED_PER_MEAL_BALANCE near a floored target (M-2). It defaults to
 * PER_MEAL_BALANCE so the non-floored call is unchanged.
 *
 * When `perMeal` is true, a meal sitting in the pre_workout/post_workout slot
 * (§15 item 5) ALSO gets its carb/protein floor lifted per PERI_WORKOUT_FLOOR_LIFT,
 * so RP-style nutrient timing pulls carbs/protein toward the workout-adjacent
 * plate on a training day — a redistribution within the SAME day.kcal/protein/
 * carbs/fat objective (`want`, `terms`), never a change to it.
 */
function solvePlacedStaples({ placed, consumed, want, perMeal, balance = PER_MEAL_BALANCE, kcalFloor = 0 }) {
  const staples = [];
  const byMealProtein = new Map();
  const byMealCarb = new Map();
  // For the floored meal-TOTAL protein ceiling (M-2): every staple in a meal (any
  // role) and the meal's FIXED protein (incidental protein from the veg/free items
  // the solver never rescales), so the anchor can be capped by the meal's WHOLE
  // protein, not only its protein-role grams.
  const byMealAll = new Map();
  const fixedProteinByMeal = new Map();
  const addFixedProtein = (pi, g) => fixedProteinByMeal.set(pi, (fixedProteinByMeal.get(pi) || 0) + g);
  placed.forEach((p, pi) => {
    if (!p.components) return;
    p.components.forEach((c, ci) => {
      const item = p.items[ci];
      if (!(item.kcal > 0) || c.g <= 0) return;
      const role = roleOf(c.food);
      // SF-1: volume foods are never a macro lever; leave them at curated grams.
      // Their (small) protein is still real on the plate, so it counts towards the
      // floored meal-total protein ceiling.
      if (role === 'veg' || role === 'free') { addFixedProtein(pi, item.proteinG); return; }
      const per = { // per-GRAM macros
        kcal: item.kcal / c.g, protein: item.proteinG / c.g,
        carbs: item.carbsG / c.g, fat: item.fatG / c.g,
      };
      const [lo, hi] = gramRangeOf(c.food);
      const idx = staples.length;
      staples.push({ pi, ci, role, per, lo, hi, g: c.g, baseProtein: item.proteinG });
      if (!byMealAll.has(pi)) byMealAll.set(pi, []);
      byMealAll.get(pi).push(idx);
      if (role === 'protein') {
        if (!byMealProtein.has(pi)) byMealProtein.set(pi, []);
        byMealProtein.get(pi).push(idx);
      } else if (role === 'carb') {
        if (!byMealCarb.has(pi)) byMealCarb.set(pi, []);
        byMealCarb.get(pi).push(idx);
      }
    });
  });
  if (!staples.length) return { placed, consumed, changed: false };

  // Per-meal ceilings/floors in grams, from the day's even share across meals.
  const nMeals = Math.max(1, placed.filter((p) => p.components).length);
  const evenP = want.protein / nMeals;
  const evenC = want.carbs / nMeals;
  const pCeilG = evenP * balance.proteinCeilFactor;
  const cCeilG = evenC * balance.carbCeilFactor;
  // Only a meal's largest protein source carries the anchor floor (a second,
  // small protein staple should not be forced up).
  const anchorIdx = new Set();
  byMealProtein.forEach((list) => {
    let best = -1; let bestG = -1;
    list.forEach((k) => { if (staples[k].baseProtein > bestG) { bestG = staples[k].baseProtein; best = k; } });
    if (best >= 0) anchorIdx.add(best);
  });

  // Sum of a role's CURRENT grams-of-macro across a meal's staples, excluding k.
  const otherMacroInMeal = (list, k, macro) => {
    let s = 0;
    for (const j of list) if (j !== k) s += staples[j].g * staples[j].per[macro];
    return s;
  };

  // Sum of ALL other protein in a meal (every other staple, any role, at current
  // grams, plus the meal's fixed veg/free protein) — for the floored meal-TOTAL
  // protein ceiling (M-2). Non-floored keeps the role-only bound above, unchanged.
  const otherProteinInMeal = (pi, k) => {
    let s = fixedProteinByMeal.get(pi) || 0;
    for (const j of (byMealAll.get(pi) || [])) if (j !== k) s += staples[j].g * staples[j].per.protein;
    return s;
  };

  // kcal + protein are the hard gates, so weight them a touch higher.
  const terms = [
    { key: 'kcal', want: want.kcal, w: 2 },
    { key: 'protein', want: want.protein, w: 1.5 },
    { key: 'carbs', want: want.carbs, w: 1.2 },
    { key: 'fat', want: want.fat, w: 1 },
  ].filter((t) => t.want > 0);
  const cur = { kcal: consumed.kcal, protein: consumed.protein, carbs: consumed.carbs, fat: consumed.fat };

  // Fine sweeps in whole grams find the optimum; the kitchen sweeps after
  // them (founder ruling 2026-10-19) snap each staple to its kitchen-scale
  // step starting from that optimum, so the coarse grid never strands the
  // descent far from it.
  const FINE_SWEEPS = 16;
  const KITCHEN_SWEEPS = 8;
  let fineDone = false;
  for (let sweep = 0; sweep < FINE_SWEEPS + KITCHEN_SWEEPS; sweep += 1) {
    if (sweep < FINE_SWEEPS && fineDone) continue;
    const kitchen = sweep >= FINE_SWEEPS;
    let moved = false;
    for (let k = 0; k < staples.length; k += 1) {
      const st = staples[k];
      // total_m(x) = base_m + per_m·x, base_m = cur_m − per_m·g.
      // minimise Σ w·((base+per·x − want)/want)²  →  x* = −Σ[coef·(base−want)] / Σ[coef·per]
      let num = 0; let den = 0;
      for (const t of terms) {
        const base = cur[t.key] - st.per[t.key] * st.g;
        const coef = (t.w * st.per[t.key]) / (t.want * t.want);
        num += coef * (base - t.want);
        den += coef * st.per[t.key];
      }
      if (!(den > 0)) continue;
      let lo = st.lo; let hi = st.hi;
      if (perMeal) {
        // Tighten the box with this meal's per-macro budget (coordinate descent
        // with a projected coupled bound; deterministic and convergent).
        // Peri-workout timing lift (§15 item 5): only meals sitting in the
        // pre_workout/post_workout slot get a raised floor below; every other
        // meal's bounds are untouched (periLift is null for them).
        const periLift = PERI_WORKOUT_FLOOR_LIFT[placed[st.pi]?.slot] || null;
        if (st.role === 'protein' && st.per.protein > 0) {
          // Floored: cap by the meal's WHOLE protein (M-2); else the role-only cap.
          const other = balance.mealProteinCeilTotal
            ? otherProteinInMeal(st.pi, k)
            : otherMacroInMeal(byMealProtein.get(st.pi) || [], k, 'protein');
          hi = Math.min(hi, (pCeilG - other) / st.per.protein);
          if (anchorIdx.has(k)) {
            const floorFactor = periLift
              ? Math.max(balance.proteinFloorFactor, periLift.proteinFactor)
              : balance.proteinFloorFactor;
            lo = Math.max(lo, (evenP * floorFactor) / st.per.protein);
          }
        } else if (st.role === 'carb' && st.per.carbs > 0) {
          const other = otherMacroInMeal(byMealCarb.get(st.pi) || [], k, 'carbs');
          hi = Math.min(hi, (cCeilG - other) / st.per.carbs);
          if (periLift) lo = Math.max(lo, (evenC * periLift.carbFactor - other) / st.per.carbs);
        }
      }
      lo = Math.ceil(lo); hi = Math.floor(hi);
      if (hi < st.lo) hi = st.lo;   // never clamp below the food's own floor
      if (lo > hi) lo = hi;         // the ceiling wins if it crosses the anchor floor
      // Kitchen-scale grams on the kitchen sweeps: the step for the size,
      // kept inside the box, so a ceiling or floor is never crossed.
      let x;
      if (kitchen) {
        // The step below and the step above the optimum, both inside the
        // box; the better of the two for the objective, except that a step
        // which would take the day under the kcal floor loses to one that
        // does not (rounding never crosses the floor downward).
        const opt = -num / den;
        const step = kitchenStep(opt);
        const down = kitchenRoundWithin(Math.floor(opt / step) * step, lo, hi);
        const up = kitchenRoundWithin(Math.ceil(opt / step) * step, lo, hi);
        const score = (g) => {
          let e = 0;
          for (const t of terms) {
            const v = (cur[t.key] + st.per[t.key] * (g - st.g) - t.want) / t.want;
            e += t.w * v * v;
          }
          return e;
        };
        const underFloor = (g) => cur.kcal + st.per.kcal * (g - st.g) < kcalFloor;
        if (underFloor(down) !== underFloor(up)) x = underFloor(down) ? up : down;
        else x = score(down) <= score(up) ? down : up;
      } else {
        x = Math.round(-num / den);
        if (x < lo) x = lo; else if (x > hi) x = hi;
      }
      if (x !== st.g) {
        for (const t of terms) cur[t.key] += st.per[t.key] * (x - st.g);
        st.g = x;
        moved = true;
      }
    }
    if (!kitchen) fineDone = !moved;
    else if (!moved) break;
  }
  // Rounding never leaves the day under the kcal floor: while it does, the
  // staple whose next kitchen step adds the fewest kcal goes up one step,
  // within the food's own range. Deterministic (ties keep staple order).
  while (cur.kcal < kcalFloor) {
    let best = -1; let bestAdd = Infinity; let bestG = 0;
    staples.forEach((st, k) => {
      const nextG = st.g + kitchenStep(st.g);
      if (nextG > st.hi || !(st.per.kcal > 0)) return;
      const add = st.per.kcal * (nextG - st.g);
      if (add < bestAdd) { bestAdd = add; best = k; bestG = nextG; }
    });
    if (best < 0) break;
    const st = staples[best];
    for (const t of terms) cur[t.key] += st.per[t.key] * (bestG - st.g);
    st.g = bestG;
  }

  // Write solved grams back into NEW placed entries; recompute consumed from the
  // actual placed totals (the source of truth, incl. fixed saved-meal blocks and
  // the untouched veg/free items).
  const nextPlaced = placed.slice();
  staples.forEach((st) => {
    const p = nextPlaced[st.pi];
    const g = st.g;
    const newItems = p.items.map((it, i) => (i === st.ci ? {
      ...it, quantityG: g,
      kcal: r0(st.per.kcal * g), proteinG: r1(st.per.protein * g),
      carbsG: r1(st.per.carbs * g), fatG: r1(st.per.fat * g),
    } : it));
    nextPlaced[st.pi] = {
      ...p, items: newItems,
      components: p.components.map((cc, i) => (i === st.ci ? { ...cc, g } : cc)),
      totals: mealTotals(newItems),
    };
  });
  const nextConsumed = nextPlaced.reduce((acc, p) => ({
    kcal: r0(acc.kcal + p.totals.kcal), protein: r1(acc.protein + p.totals.protein),
    carbs: r1(acc.carbs + p.totals.carbs), fat: r1(acc.fat + p.totals.fat),
  }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  return { placed: nextPlaced, consumed: nextConsumed, changed: true };
}

// ─── The day assembler ──────────────────────────────────────────────────

/**
 * Assemble one day. Returns:
 * { target, slots: [{ slot, mealId, name, source, items, totals }],
 *   totals, residual, withinTolerance, seed }
 *
 * @param target  the day's target { kcal, proteinG, carbsG, fatG }
 *                plus band { kcalMin, kcalMax } taken from the engine
 *                target via the band ratio (passed in `band`).
 * @param targetFloored  did the engine raise this target to a safety floor?
 *                Threaded from the engine target (assembleWeekPlan) so the
 *                per-meal balance constraints degrade gracefully near a floor
 *                and never fight it (ED-safety; see the precision solver). A
 *                direct caller that does not know may omit it — the constraints
 *                are aggregate-safe and also self-relax on an infeasible day.
 */
export function assembleDayPlan({
  target,
  band,
  prefs: rawPrefs,
  seed = 1,
  recentlyUsed = new Map(),
  savedMeals = [],
  targetFloored = false,
  oilyAllowed = Infinity, // oily-fish meals this day may still hold (item 25)
} = {}) {
  const prefs = normalisePreferences(rawPrefs);
  const rng = mulberry32(seed);

  // ALLERGENS AND DIETARY RULES ARE ABSOLUTE (Campaign 17A job 6). Saved
  // meals used to enter this pool UNFILTERED, so a meal the user built months
  // ago could be placed into a fresh plan after they added the allergen it
  // contains. Both halves of the pool now pass the same exclusion rules; the
  // saved half is judged on its own items (planPreferences.savedMealAllowed),
  // and a meal whose ingredients cannot be judged is kept out of generation
  // whenever a safety rule is live.
  const pool = [
    ...filterMealsByPreferences(prefs, CURATED_MEALS).map(curatedCandidate),
    ...filterSavedMealsByPreferences(prefs, savedMeals.filter(Boolean)).map(savedCandidate),
  ];

  const slots = buildSlotList({
    mealsPerDay: prefs.mealsPerDay,
    periWorkout: prefs.periWorkoutSlots,
  });

  const want = {
    kcal: Number(target.kcal) || 0,
    protein: Number(target.proteinG) || 0,
    carbs: Number(target.carbsG) || 0,
    fat: Number(target.fatG) || 0,
  };

  // Campaign 17B job 5: does this user have ANY personal signal for us to have
  // built around? With none, a curated pick is honestly a sensible starting
  // choice rather than a personalised one, and the explanation says so.
  const hasPersonalHistory = savedMeals.length > 0
    || (prefs.pinnedMealIds || []).length > 0
    || !!prefs.rotationPool;

  let placed = [];
  const usedIds = new Set();
  let consumed = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

  const remaining = () => ({
    kcal: Math.max(0, want.kcal - consumed.kcal),
    protein: Math.max(0, want.protein - consumed.protein),
    carbs: Math.max(0, want.carbs - consumed.carbs),
    fat: Math.max(0, want.fat - consumed.fat),
  });

  // Pinned meals are placed FIRST (blueprint §3.3 step 2): "keep my oats
  // breakfast" claims its slot before the greedy fill, and its macros are
  // subtracted so the fill only chases what remains. Pin order is the
  // user's order; each pin takes the earliest unfilled compatible slot.
  const pinnedTaken = new Set(); // slot keys already claimed by a pin
  // Oily-fish cap: an explicit pin always wins and is counted; the greedy
  // fill then skips oily meals once the day's allowance is used.
  let oilyLeft = oilyAllowed;
  (prefs.pinnedMealIds || []).forEach((pinId) => {
    const cand = pool.find((c) => c.id === pinId && !usedIds.has(c.id));
    if (!cand) return; // pin no longer exists / excluded by diet: skip
    // A pin is explicit user intent: tagged meals take the earliest slot whose
    // character they fit; untagged (saved) meals pass any character.
    const slot = slots.find((s) => !pinnedTaken.has(s.key)
      && slotMatches(cand.slots, slotCharacterFor(s.key, prefs.mealsPerDay)));
    if (!slot) return;
    pinnedTaken.add(slot.key);
    usedIds.add(cand.id);
    if (cand.oily) oilyLeft -= 1;
    placed.push({ slot: slot.key, mealId: cand.id, name: cand.name, source: cand.source, items: cand.items, totals: cand.totals, components: cand.components, ...(cand.oily ? { oily: true } : {}), pinned: true, reason: MEAL_REASON.PINNED });
    consumed = {
      kcal: consumed.kcal + cand.totals.kcal,
      protein: consumed.protein + cand.totals.protein,
      carbs: consumed.carbs + cand.totals.carbs,
      fat: consumed.fat + cand.totals.fat,
    };
  });

  // Slots the greedy fill could not fill at all (character pool AND relaxed
  // pool both empty — e.g. a diet + exclusion combo with too few meals). A day
  // with a hole must be surfaced, not returned looking like an ordinary miss.
  const unfilledSlots = [];
  slots.forEach((slot, idx) => {
    if (pinnedTaken.has(slot.key)) return; // already filled by a pin
    const slotsLeft = slots.length - idx;
    const share = perMealMacros(remaining(), Math.max(1, slotsLeft - countPinnedAfter(slots, idx, pinnedTaken)));
    const matchKind = slotCharacterFor(slot.key, prefs.mealsPerDay);
    // Per-slot repetition policy (rethink §3.1, breakfast-variety evidence):
    // Meal 1 tolerates repetition across the week (most people happily repeat
    // a breakfast), so its variety penalty is heavily discounted; other slots
    // keep the full dial.
    const varietyScale = slot.key === 'meal_1' ? 0.25 : 1;

    const pickBest = (enforceCharacter) => {
      let best = null;
      let bestScore = -Infinity;
      pool.forEach((cand) => {
        if (usedIds.has(cand.id)) return;
        if (cand.oily && oilyLeft <= 0) return;
        if (enforceCharacter && matchKind) {
          // The greedy fill needs POSITIVE evidence for a character slot: a
          // candidate must carry a matching tag. Untagged (saved) meals do
          // not slip into Meal 1 just because they claim nothing.
          if (Array.isArray(matchKind)) {
            // The untagged guard exists for the curry-for-breakfast fix: a
            // curated meal that claims no character must not slip into a
            // character slot just because it claims nothing.
            //
            // FIRST-CLASS PERSONAL MEALS (Campaign 17B job 3). It also made the
            // user's OWN saved meals and recipes structurally unplaceable -
            // every slot character is an array, and a saved meal carries no
            // tags, so the guard rejected it from every slot on every day.
            // Being in the candidate pool meant nothing; a user who had built
            // their own dinners still got a plan assembled entirely from the
            // curated library.
            //
            // So a meal the user built themselves passes the guard, EXCEPT at
            // a breakfast-only slot. They know what their meal is; we do not,
            // and putting their chilli at Meal 1 would be the very thing the
            // original fix prevents.
            const untagged = !Array.isArray(cand.slots) || cand.slots.length === 0;
            if (untagged) {
              const breakfastOnly = matchKind.length === 1 && matchKind[0] === 'breakfast';
              if (cand.source !== 'saved' || breakfastOnly) return;
            }
          }
          if (!slotMatches(cand.slots, matchKind)) return;
        }

        let score = fitScore(share, cand.totals);
        // Variety: penalise meals used recently across the week; the dial
        // scales the penalty (0 = repeat freely for meal-prep).
        const lastUsed = recentlyUsed.get(cand.id);
        if (lastUsed !== undefined && prefs.variety > 0) {
          score -= varietyScale * prefs.variety * (0.6 / Math.max(1, lastUsed));
        }
        // 3-3-3 rotation pool: a soft pull towards the user's chosen staples.
        score += 0.15 * poolAffinity(cand, prefs.rotationPool);
        // FIRST-CLASS PERSONAL MEALS (Campaign 17B job 3). A meal the user
        // built themselves - a saved meal or one of their own recipes - is a
        // strong candidate, not a last resort: they should not have to
        // rebuild their own dinner from ingredients every week. Bounded and
        // small on purpose, so it nudges between meals that ALREADY fit
        // rather than dragging a badly-fitting one into the day, and applied
        // AFTER the preference filters, so it can never reach a meal the
        // user's dietary rules exclude.
        if (cand.source === 'saved') score += PERSONAL_MEAL_BONUS;
        // Peri-workout slot character (audit §15 item 5: RP-style timing
        // WITHOUT RP rigidity — a soft candidate-pick nudge, not a rule): low
        // fat going in; protein AND carbs out (the comment always said "carbs
        // out" but only protein was scored — completed here so a genuinely
        // carb-bearing meal, not just a protein-bearing one, is preferred for
        // the post-workout slot, matching what the per-meal solver below then
        // has room to size up).
        if (slot.kind === 'pre_workout') score -= (cand.totals.fat / 100);
        if (slot.kind === 'post_workout') score += (cand.totals.protein / 200) + (cand.totals.carbs / 300);
        // Seeded jitter: small enough never to outrank a clearly better fit,
        // large enough that regeneration reshuffles near-ties.
        score += (rng() - 0.5) * 0.08;

        if (score > bestScore + 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && best && cand.id < best.id)) {
          best = cand;
          bestScore = score;
        }
      });
      return best;
    };

    // Character first; if a diet/exclusion combo empties the character pool,
    // relax rather than leave the slot unfilled (a plan with a hole is worse
    // than a plan with an off-character meal).
    let best = pickBest(true);
    if (!best && matchKind) best = pickBest(false);

    if (best) {
      usedIds.add(best.id);
      if (best.oily) oilyLeft -= 1;
      // Campaign 17B job 5: WHY this meal, recorded as a code at the moment
      // the decision is made. Never inferred later from the meal's name.
      // Most specific reason wins: a meal that is both the user's own recipe
      // and a good macro fit is explained as their recipe, because that is
      // the reason that means something to them.
      const reason = best.source === 'saved'
        ? (String(best.id).startsWith('recipe:') ? MEAL_REASON.RECIPE : MEAL_REASON.SAVED_MEAL)
        : (hasPersonalHistory ? MEAL_REASON.MACRO_FIT : MEAL_REASON.GENERIC_START);
      placed.push({ slot: slot.key, mealId: best.id, name: best.name, source: best.source, items: best.items, totals: best.totals, components: best.components, reason, ...(best.oily ? { oily: true } : {}) });
      consumed = {
        kcal: consumed.kcal + best.totals.kcal,
        protein: consumed.protein + best.totals.protein,
        carbs: consumed.carbs + best.totals.carbs,
        fat: consumed.fat + best.totals.fat,
      };
    } else {
      unfilledSlots.push(slot.key);
    }
  });

  // Pins were pushed first; restore day order for the close-out + output.
  const slotOrderIndex = new Map(slots.map((s, i) => [s.key, i]));
  placed.sort((a, b) => (slotOrderIndex.get(a.slot) ?? 99) - (slotOrderIndex.get(b.slot) ?? 99));

  // ── Tolerance close-out: iterative macro-preserving rescales across the
  // day's staples until the day lands in the engine band — exactly what a
  // coach does when sizing a printed plan to a bigger or smaller eater.
  // Carb staples first, then fat, then protein staples ONLY while protein
  // is under-delivered; every portion clamps to the food's sane range and
  // rounds to 5 g. Saved meals are fixed blocks and are never rescaled.
  const kcalMin = Number(band?.kcalMin) || r0(want.kcal * 0.9);
  const kcalMax = Number(band?.kcalMax) || r0(want.kcal * 1.1);

  // One nudge on one staple of the role. Tries every untouched staple of
  // the role, largest portion first, and succeeds on the first that can
  // actually move (a staple already at its clamp is marked touched and
  // skipped, NOT allowed to abandon the role — the give-up-early bug the
  // engine review caught). Returns true when any staple moved.
  const rescaleOne = (role, touched) => {
    const candidates = [];
    placed.forEach((p, pi) => {
      if (!p.components) return;
      p.components.forEach((c, ci) => {
        if (roleOf(c.food) !== role) return;
        const id = `${pi}:${ci}`;
        if (touched.has(id)) return;
        candidates.push({ p, c, ci, pi, id });
      });
    });
    candidates.sort((a, b) => (b.c.g - a.c.g) || (a.id < b.id ? -1 : 1));

    for (const cand of candidates) {
      const { p, c, ci, pi, id } = cand;
      touched.add(id);
      const item = p.items[ci];
      const per100 = {
        kcal: (item.kcal / c.g) * 100,
        protein: (item.proteinG / c.g) * 100,
        carbs: (item.carbsG / c.g) * 100,
        fat: (item.fatG / c.g) * 100,
      };
      if (per100.kcal <= 0) continue;
      const kcalResidual = want.kcal - consumed.kcal;
      const newG = solveGramsForKcal({ currentG: c.g, per100Kcal: per100.kcal, kcalResidual, foodKey: c.food });
      const gDelta = newG - c.g;
      if (gDelta === 0) continue; // at its clamp: try the next staple
      const f = gDelta / 100;
      consumed = {
        kcal: r0(consumed.kcal + per100.kcal * f),
        protein: r1(consumed.protein + per100.protein * f),
        carbs: r1(consumed.carbs + per100.carbs * f),
        fat: r1(consumed.fat + per100.fat * f),
      };
      const newItems = p.items.map((it, i) => (i === ci ? {
        ...it,
        quantityG: newG,
        kcal: r0(per100.kcal * (newG / 100)),
        proteinG: r1(per100.protein * (newG / 100)),
        carbsG: r1(per100.carbs * (newG / 100)),
        fatG: r1(per100.fat * (newG / 100)),
      } : it));
      placed[pi] = {
        ...p,
        items: newItems,
        components: p.components.map((cc, i) => (i === ci ? { ...cc, g: newG } : cc)),
        totals: mealTotals(newItems),
      };
      return true;
    }
    return false;
  };

  // Drive the day to the TARGET, not merely into the ±10% band. rescaleOne
  // already solves each staple towards want.kcal; the loop must keep going until
  // the day is within a few kcal of target (or no staple can move), otherwise it
  // stops at the band edge and leaves the day up to ~10% under the user's
  // calories — meals that visibly don't fill the target (founder 2026-06-20).
  // Floor-safe: raising towards target never drops a day below the floor (target
  // is >= floor; a floored target IS the floor), and per-food clamps cap portion
  // sizes so a single staple can't balloon.
  const EXACT_TOL_KCAL = Math.max(10, Math.round(want.kcal * 0.005));
  const closeKcal = () => {
    const touched = new Set();
    let g = 0;
    while (Math.abs(consumed.kcal - want.kcal) > EXACT_TOL_KCAL && g < 20) {
      g += 1;
      if (rescaleOne('carb', touched)) continue;
      if (rescaleOne('fat', touched)) continue;
      // Protein staples grow only while UNDER target and protein itself is short
      // — a portion size decision, never a way to pad calories with protein.
      if (consumed.kcal < want.kcal
        && consumed.protein < want.protein
        && rescaleOne('protein', touched)) continue;
      break;
    }
    return g;
  };
  // Initial calorie close-out (a warm start before the precision solver).
  const guard = closeKcal();

  // ── Macro precision solver (founder 2026-06-23: hold all macros to ~1%) with
  // PER-MEAL BALANCE (founder 2026-07-04) ─────────────────────────────────────
  // solvePlacedStaples minimises the summed squared day-level %-deviation across
  // kcal/protein/carbs/fat. With per-meal balance on, each plate additionally
  // respects its protein anchor floor + protein/carb ceilings, so the day can no
  // longer be closed by dumping a macro onto one staple (the 500 g potato / 103 g
  // steak / 45 g-oats-vs-huge artefacts). The bounds are aggregate-safe, so this
  // is pure redistribution WITHIN the day — the day target is never changed.
  //
  // ED-SAFETY / graceful degradation. We ALWAYS solve WITH per-meal balance now,
  // choosing the factor set by whether the engine floored the target:
  //   - non-floored: PER_MEAL_BALANCE (unchanged from the 2026-07-04 build);
  //   - floored: FLOORED_PER_MEAL_BALANCE (M-2, founder-APPROVED) — a tighter
  //     protein ceiling (the even MEAN x 1.4, not a 0.55 g/kg cap that the floor
  //     makes physically impossible), so the audit's [26,122,19] near-floor plate
  //     evens out. It NEVER fights the floor: the day target is untouched, and if
  //     balance leaves the day out of the hard tolerance (kcal out of band, or
  //     protein short) while an unconstrained solve would have made it, we relax
  //     for this day and flag it — worst case is exactly the pre-M-2 solve.
  const inBand = (kc) => kc >= kcalMin && kc <= kcalMax;
  const dayTolerant = (s) => inBand(s.consumed.kcal) && s.consumed.protein >= want.protein * 0.85;
  let perMealBalanced = false;
  let perMealRelaxed = false;
  const balanceProfile = targetFloored ? FLOORED_PER_MEAL_BALANCE : PER_MEAL_BALANCE;
  const balanced = solvePlacedStaples({ placed, consumed, want, perMeal: true, balance: balanceProfile, kcalFloor: kcalMin });
  let solved = balanced;
  if (balanced.changed) {
    perMealBalanced = true;
    if (!dayTolerant(balanced)) {
      const free = solvePlacedStaples({ placed, consumed, want, perMeal: false, kcalFloor: kcalMin });
      if (free.changed && dayTolerant(free) && !dayTolerant(balanced)) {
        solved = free;
        perMealBalanced = false;
        perMealRelaxed = true;
      }
    }
    placed = solved.placed;
    consumed = solved.consumed;
  }

  const residual = {
    kcal: r0(want.kcal - consumed.kcal),
    protein: r1(want.protein - consumed.protein),
    carbs: r1(want.carbs - consumed.carbs),
    fat: r1(want.fat - consumed.fat),
  };
  // Split the pass/fail signals (food review E-m1) so a caller can narrate the
  // ACTUAL failure ("calories off" vs "protein short" vs "couldn't build the
  // day") instead of inferring it from the residual. A day with an unfilled
  // slot is never "within tolerance" — it is an incomplete plan, regardless of
  // where the partial macros land.
  const kcalWithinBand = consumed.kcal >= kcalMin && consumed.kcal <= kcalMax;
  const proteinMet = consumed.protein >= want.protein * 0.85;
  // Fat-tolerance signal (food audit P-1, 2026-06-16): the C/F split made the
  // assembler fat-aware, but fat was the one macro with no measured outcome.
  // Report whether fat landed within its adherence band (same 15% the diary
  // uses) as a SEPARATE signal — deliberately NOT folded into withinTolerance,
  // because calories + protein remain the hard gate and fat is hit by portion
  // give-and-take. This makes the C/F result observable to swaps/regenerate/UI
  // without destabilising plan acceptance.
  const fatWithinTolerance = within(consumed.fat, want.fat, ADHERENCE_TOLERANCE.fat);
  // Protein has a downside-only hard gate (proteinMet >= 85%); also REPORT a
  // symmetric in-band signal (food audit P-2) so an omnivore pool running well
  // OVER target is observable, parallel to fatWithinTolerance. Not part of the
  // hard verdict — protein overshoot is never a failure, just worth surfacing.
  const proteinWithinTolerance = within(consumed.protein, want.protein, ADHERENCE_TOLERANCE.protein);
  const withinTolerance = unfilledSlots.length === 0 && kcalWithinBand && proteinMet;
  // Actionable diagnosis (food audit P-4/P-5/P-6): why it missed + how far + a
  // hint. Pinned meals alone exceeding the ceiling is called out specifically.
  const pinnedKcal = placed.reduce((a, p) => a + (p.pinned ? p.totals.kcal : 0), 0);
  const diagnosis = diagnoseDayPlan({
    want, consumed, kcalMin, kcalMax, residual, unfilledSlots, proteinMet, pinnedKcal,
  });

  return {
    target: want,
    slots: placed,
    totals: {
      kcal: r0(consumed.kcal),
      protein: r1(consumed.protein),
      carbs: r1(consumed.carbs),
      fat: r1(consumed.fat),
    },
    residual,
    withinTolerance,
    kcalWithinBand,
    proteinMet,
    proteinWithinTolerance,
    fatWithinTolerance,
    diagnosis,
    unfilledSlots,
    // Observability (food audit P-7): how many gram-solve close-out passes this
    // day needed (0-20). A high count means the day only just fit; the service
    // emits it so slow-converging profiles are visible in production.
    closeOutIterations: guard,
    // Per-meal balance signals (founder 2026-07-04; floored path M-2 2026-07-04).
    // `perMealBalanced` = the per-meal protein-anchor + macro-split constraints
    // were applied to this day (now for floored targets too, with the tighter
    // FLOORED_PER_MEAL_BALANCE profile). `perMealRelaxed` = they were dropped
    // because they left the day out of tolerance (an infeasible pool), so the day
    // fell back to the unconstrained solve — the floor is never fought.
    // `targetFloored` = the engine floored this target; per-meal balance still
    // applies (M-2, founder-APPROVED) but never changes the day's calorie/protein
    // target, and self-relaxes rather than fight the floor.
    perMealBalanced,
    perMealRelaxed,
    targetFloored,
    seed,
  };
}

// ─── Local search by restart (food audit P-3) ───────────────────────────
//
// The greedy fill never backtracks, so an early high-fat (or high-kcal) pick can
// leave the late slots unable to land inside the band. assembleDayPlan is a PURE
// function of its seed, so the safe, deterministic fix is: when the first build
// misses tolerance, try a few more seeds and keep the BEST result. This can never
// return a worse day than the first attempt — the first is always a candidate, a
// within-tolerance day always wins the score, and ties keep the earlier day — and
// every candidate is a full assembleDayPlan output, so all band / floor / protein
// invariants are re-evaluated and preserved. The retries only run on a close-miss,
// so the common (already-good) path pays nothing.
const LOCAL_SEARCH_ATTEMPTS = 12;

function dayBandMiss(day, band) {
  const kcal = day?.totals?.kcal ?? 0;
  const min = Number(band?.kcalMin);
  const max = Number(band?.kcalMax);
  if (isFinite(min) && kcal < min) return min - kcal;
  if (isFinite(max) && kcal > max) return kcal - max;
  return 0;
}

// Lower is better. within-tolerance dominates, then a complete day (no unfilled
// slots), then protein met (the hard gate), then closeness to the kcal band, then
// a tiny fat tiebreak.
export function dayScore(day, band) {
  // Lower is better. Structural failures dominate (an unfilled slot, then a
  // protein shortfall); below that the ranker is MACRO TIGHTNESS — the summed
  // |residual|/target across all four macros — so best-of returns the day whose
  // macros land closest to target (founder 2026-06-23), not merely one that
  // scraped into the ±10% band.
  const r = day.residual || {};
  const t = day.totals || {};
  const wantOf = (k) => (t[k] || 0) + (r[k] || 0);
  const devSum = ['kcal', 'protein', 'carbs', 'fat'].reduce((s, k) => {
    const w = wantOf(k);
    return s + (w > 0 ? Math.abs(r[k] || 0) / w : 0);
  }, 0);
  return (day.unfilledSlots?.length ?? 0) * 1e6
    + (day.proteinMet ? 0 : 1e3)
    + dayBandMiss(day, band) * 10
    + devSum;
}

export function assembleDayPlanBestOf(args = {}, attempts = LOCAL_SEARCH_ATTEMPTS) {
  let best = assembleDayPlan(args);
  if (attempts <= 1) return best;
  let bestScore = dayScore(best, args.band);
  const baseSeed = Number(args.seed) || 1;
  // Always run every restart and keep the macro-tightest (per dayScore), rather
  // than stopping at the first day that merely scrapes the ±10% band.
  for (let a = 1; a < attempts; a += 1) {
    const cand = assembleDayPlan({ ...args, seed: baseSeed + a * 40503 });
    const score = dayScore(cand, args.band);
    if (score < bestScore) { best = cand; bestScore = score; }
  }
  return best;
}

// ─── The week assembler ─────────────────────────────────────────────────

// How much a meal the user built themselves is preferred over a curated one
// that fits the arithmetic slightly better. A PRODUCT HEURISTIC, written down
// as one: "Realistic continuity > mathematically prettier churn" (Campaign 17B
// job 3). Deliberately of the same order as the rotation-pool nudge above, so
// it competes with other soft preferences and never with a hard rule.
export const PERSONAL_MEAL_BONUS = 0.2;

// A plan week is seven days. It is a plan LENGTH, not a training schedule:
// every day carries the same target (one-daily-truth law, Campaign 17A).
export const DAYS_PER_PLAN_WEEK = 7;

/**
 * Assemble a week: per-day seeded assembly against ONE target, with
 * anti-repetition shared across the week (scaled by the variety dial;
 * variety 0 assembles a single day and repeats it - the meal-prep mode elite
 * competitors actually run).
 *
 * ONE DAILY TRUTH (Campaign 17A): every day of the week carries the SAME
 * engine target. What varies across the week is the FOOD, never the calories
 * or macros. There is no training/rest schedule input any more, because the
 * app does not know - and must not guess - which weekdays the athlete trains.
 *
 * @param engineTarget the calculateNutritionTargets output, verbatim
 */
export function assembleWeekPlan({ engineTarget, prefs: rawPrefs, seed = 1, savedMeals = [], oilyFishCap = DEFAULT_OILY_FISH_CAP } = {}) {
  const prefs = normalisePreferences(rawPrefs);
  // Meals of oily fish allowed across the week. Infinity means no limit; a
  // number is clamped to 0 to 7.
  const oilyCap = oilyFishCap === Infinity ? Infinity
    : (Number.isFinite(Number(oilyFishCap)) ? Math.min(7, Math.max(0, Math.round(Number(oilyFishCap)))) : DEFAULT_OILY_FISH_CAP);
  const dayTarget = {
    kcal: Number(engineTarget?.targetKcal) || 0,
    proteinG: Number(engineTarget?.proteinG) || 0,
    carbsG: Number(engineTarget?.carbsG) || 0,
    fatG: Number(engineTarget?.fatG) || 0,
  };
  const band = { kcalMin: engineTarget?.kcalMin, kcalMax: engineTarget?.kcalMax };
  // Thread the engine's floor flag so per-meal balance degrades gracefully near a
  // floor (ED-safety); the day flags it for Fable's review (see assembleDayPlan).
  const targetFloored = targetWasFloored(engineTarget);

  const days = [];
  if (prefs.variety === 0) {
    // Repeat / meal-prep: a PRECISE repeat — assemble ONE day and eat it every
    // day. The previous code assembled separate training and rest days with
    // different seeds, so identical-calorie days came out with the SAME meals
    // in a DIFFERENT ORDER — confusing, and not a repeat.
    // Oily-fish cap (item 25): a repeated day is eaten seven times, so it
    // holds no oily-fish meal (cap under 7), one at a cap of 7, unless the
    // user pinned one. An explicit pin always wins.
    const oneDay = assembleDayPlanBestOf({
      target: dayTarget, band, prefs, seed, savedMeals, targetFloored,
      oilyAllowed: oilyCap === Infinity ? Infinity : Math.floor(oilyCap / DAYS_PER_PLAN_WEEK),
    });
    for (let i = 0; i < DAYS_PER_PLAN_WEEK; i += 1) days.push(oneDay);
  } else {
    const recentlyUsed = new Map(); // mealId -> days since used
    let oilyUsed = 0;
    // Spread, not front-loaded: only evenly spaced days may hold one.
    const oilyOk = oilyCap === Infinity ? null : oilyFishDays(oilyCap, DAYS_PER_PLAN_WEEK);
    for (let i = 0; i < DAYS_PER_PLAN_WEEK; i += 1) {
      const day = assembleDayPlanBestOf({
        target: dayTarget, band, prefs, seed: seed + i * 7919, recentlyUsed, savedMeals, targetFloored,
        oilyAllowed: oilyCap === Infinity ? Infinity
          : (oilyOk.has(i) ? Math.max(0, Math.min(1, oilyCap - oilyUsed)) : 0),
      });
      oilyUsed += countOilyMeals(day);
      days.push(day);
      recentlyUsed.forEach((age, id) => recentlyUsed.set(id, age + 1));
      day.slots.forEach((s) => recentlyUsed.set(s.mealId, 1));
    }
  }

  return {
    days,
    dayTarget,
    seed,
    withinTolerance: days.every((d) => d.withinTolerance),
  };
}
