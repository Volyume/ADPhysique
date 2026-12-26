/**
 * livePrescription.js — Campaign 20 Phase 2, Stage 1+2: the authoritative
 * live set prescription resolver.
 *
 * Binding spec: docs/live-prescription-campaign-20-2026-08-16/
 * CAMPAIGN-20-PHASE-1-DESIGN.md (sections 8-18) and FOUNDER-RULINGS-2026-08-16.md.
 *
 * WHAT THIS MODULE OWNS: the single answer to "what should this set be?" for
 * a live workout, replacing the fragmented authorities traced in the design
 * doc's §3 (getBestAnchorSet, the ghost prefill, computeSetTargets' per-set
 * loop, stalledAdvice). It does NOT wire into any screen yet (Stage 1+2 only
 * builds the module + its tests; screen wiring is a later stage per §19).
 *
 * PURITY: `resolveSetPrescription` and every internal decision helper are
 * pure - no I/O, no Date.now(), no randomness, no React/React Native/store
 * imports. The only IO seam is `buildEvidencePacket`, which lazy-requires
 * `./database` (avoiding a static import that would pull expo-sqlite into
 * this module's graph) and does nothing but fetch + hand off to the pure
 * `assembleEvidencePacket`.
 *
 * CONFIDENCE BOUNDARIES (deterministic, see resolveConfidence()):
 *   - 'high'   SENIOR_RECOVERY_HOLD or USER_CHOICE_RESPECTED (both are known
 *              facts, not guesses); OR >=2 comparable, non-outlier-discounted
 *              history sessions whose top-load band classification
 *              (topped/in_band/missed) AGREES between the two most recent.
 *   - 'medium' exactly 1 comparable session (with or without today's
 *              evidence); OR >=2 comparable sessions whose top-load band
 *              classification DISAGREES between the two most recent
 *              ("minor conflict"); OR zero comparable sessions but today has
 *              working sets logged (today's evidence alone is real, just
 *              thin).
 *   - 'low'    FIRST_TIME_BAND, INSUFFICIENT_EVIDENCE (type-gated positions
 *              or history that failed §8 comparability), or zero comparable
 *              sessions AND no today evidence at all.
 * At 'low' confidence (outside FIRST_TIME_BAND, which has its own explicit
 * startingWeight-or-blank rule) the WEIGHT falls back to the factual
 * reference value rather than a manufactured number (Founder Ruling 1,
 * B-plus; §16).
 *
 * PROVENANCE: the 13 §17 codes plus LOAD_ADVANCE_AFTER_BREAK, exported frozen below. Every
 * prescription carries exactly one.
 *
 * BODYWEIGHT / REPS-ONLY LAW (CALC-5 / FR-C4-4, migrated here): an exercise
 * whose exerciseType is 'reps_only' NEVER receives a weight suggestion -
 * weight is forced null after every other computation, unconditionally.
 * `weight null on reps_only` is the explicit regression test's name.
 */

import { defaultIncrement, calculate1RM, MISTYPED_LOAD_FACTOR } from './algorithms';
import { kg as formatKg, KG_PER_LB } from './format';
import {
  bellAtOrBelowKg, dumbbellRackStep, kitFor, loadableAround, nextDumbbellLoadKg, nextKettlebellLoadKg, nextLoadable,
  prevDumbbellLoadKg, prevKettlebellLoadKg, prevLoadable,
} from './loadable';
import { withoutHeavySingle, loadForHigherRange } from './bestCoach/trainingEvidence';

// The bell ladders live with the rest of what kit can be loaded to (loadable.js); their importers find them here.
export {
  KETTLEBELL_LADDER_KG, nextDumbbellLoadKg, nextKettlebellLoadKg, prevDumbbellLoadKg, prevKettlebellLoadKg,
} from './loadable';

// ── Provenance vocabulary (§17) — 14 codes, one per prescription ──
export const PROVENANCE = Object.freeze({
  FIRST_TIME_BAND: 'FIRST_TIME_BAND',
  MATCH_LOAD_ADD_REP: 'MATCH_LOAD_ADD_REP',
  LOAD_ADVANCE_RANGE_TOPPED: 'LOAD_ADVANCE_RANGE_TOPPED',
  // The same earned step, taken while building back to the load from before a break.
  LOAD_ADVANCE_AFTER_BREAK: 'LOAD_ADVANCE_AFTER_BREAK',
  HOLD_BUILDING_RANGE: 'HOLD_BUILDING_RANGE',
  HOLD_EFFORT_UNKNOWN: 'HOLD_EFFORT_UNKNOWN',
  HOLD_EFFORT_VERY_HARD: 'HOLD_EFFORT_VERY_HARD',
  LOAD_DROP_CONSECUTIVE_MISS: 'LOAD_DROP_CONSECUTIVE_MISS',
  CURRENT_SESSION_STRONGER: 'CURRENT_SESSION_STRONGER',
  CURRENT_SESSION_FATIGUE_ADJUST: 'CURRENT_SESSION_FATIGUE_ADJUST',
  STABLE_BACKOFF_PATTERN: 'STABLE_BACKOFF_PATTERN',
  SENIOR_RECOVERY_HOLD: 'SENIOR_RECOVERY_HOLD',
  USER_CHOICE_RESPECTED: 'USER_CHOICE_RESPECTED',
  INSUFFICIENT_EVIDENCE: 'INSUFFICIENT_EVIDENCE',
});

// Set types that never feed evidence and are never prescribed for (§15).
const NEVER_ELIGIBLE_TYPES = new Set(['warmup', 'dropset', 'myo_reps', 'rest_pause']);
// Set types that DO carry evidence/prescription (straight, superset members
// - which are 'straight' rows on their own exercise id - and AMRAP, whose
// reps are capability-only, never structure evidence, §15).
const CAPABILITY_TYPES = new Set(['straight', 'amrap']);
const STRUCTURE_TYPES = new Set(['straight']); // AMRAP excluded from structure/expected-curve learning

/** 0 none, 1 slight, 2 moderate, 3 significant: the app's joint flag is 2 or more (CoachReviewScreen, mesocycle.js). */
const JOINT_FLAG_AT = 2;
/** The weekly review's own sentence for the same hold (weeklyCoach.js), word for word. */
export const JOINT_PAIN_HOLD_LINE = 'You flagged joint pain, so the plan stays as it is rather than adding work. If a movement hurts, swap it for a pain-free one, or add the pain under Injuries and limitations so your plan works around it.';

const FORTY_FIVE_DAYS_MS = 45 * 24 * 60 * 60 * 1000;

// ── Small pure numeric utilities ───────────────────────────────────────────

function roundQuarter(x) {
  return Math.round(x * 4) / 4;
}

function clamp(x, lo, hi) {
  return Math.min(hi, Math.max(lo, x));
}

// ── A1 (final certification 2026-09-05): the kettlebell bell ladder ───────
// Kettlebells come in discrete sizes. The corpus derives a generic
// `increment_kg` from compound/isolation only (exerciseCorpus/index.js
// deriveIncrementKg), so a compound bell row carried 2.5 kg and a 16 kg
// bell topped its range prefilled 18.5 kg - a weight that does not exist,
// directly contradicting the library plan descriptions the user just read
// ("move up to the next kettlebell size", seedRoutines.js:2075). The corpus
// stays generic; the snap lives HERE, in the one consumer that turns an
// increment into a prescribed load.
// The ladder itself is in loadable.js.

// Accepts the db/corpus `equipment_category` value ('kettlebell') and the
// raw free-text `equipment` string ('Kettlebell') alike.
function isKettlebell(equipmentCategory) {
  return String(equipmentCategory || '').toLowerCase().includes('kettlebell');
}

function isDumbbell(equipmentCategory) {
  return String(equipmentCategory || '').toLowerCase().includes('dumbbell');
}

// Engine review 2026-12-24 (3.10): the step DOWN after missed reps. On a bell it
// is the gap to the previous bell, never the gap to the next one up (12 kg less
// the 4 kg gap to 16 gave 8, past the 10 on the shelf); 0 on the lightest bell.
// Everything else drops by the ordinary increment.
function loadDropStep(weight, opts) {
  if (opts.units !== 'lbs' && weight > 0) {
    if (isKettlebell(opts.equipmentCategory)) return weight - (prevKettlebellLoadKg(weight) ?? weight);
    if (isDumbbell(opts.equipmentCategory)) return weight - (prevDumbbellLoadKg(weight) ?? weight);
  }
  return resolveLoadIncrement(weight, opts);
}

// Engine review 2026-12-24 (3.10): a trimmed bell load lands on the heaviest real
// bell at or under it. `base` is the load before the trim and says which rack the
// person is on (nextDumbbellLoadKg's rule). With no lighter bell, the base stays.
// `oneBellAtMost`: a same-day easing never takes a kettlebell down two sizes.
function snapTrimToBell(trimmed, base, { units, equipmentCategory }, oneBellAtMost = false) {
  if (units === 'lbs' || !(trimmed > 0) || !(trimmed < base)) return trimmed;
  if (isKettlebell(equipmentCategory)) {
    const bell = bellAtOrBelowKg(trimmed) ?? base;
    return oneBellAtMost ? Math.max(bell, prevKettlebellLoadKg(base) ?? base) : bell;
  }
  if (isDumbbell(equipmentCategory)) {
    if (trimmed < 10) return Math.floor(trimmed) || base;
    const step = dumbbellRackStep(base);
    return Math.floor(trimmed / step + 1e-9) * step;
  }
  return trimmed;
}

// The smallest load a bar or a stack can change by: a pair of 1.25 kg
// plates, or 5 lb. The coach's progression increment can be smaller than
// this (it is capped at 5% of the load, so 20 kg progresses by 1 kg), which
// is right for a prescription and wrong for a key the thumb presses: a step
// to 21 kg on a barbell is a load no one can put on (audit D7).
const LOADABLE_STEP_KG = 2.5;
const LOADABLE_STEP_LBS = 5;

/**
 * PURE. The keyboard bar's weight step in `direction` ('up' or 'down'): on
 * a bell, the gap to the next or the previous bell on the ladder or rack
 * (kg only, as the ladders are); otherwise the coach's own increment
 * (resolveLoadIncrement), floored at the loadable step. Always positive.
 */
export function resolveBarLoadStep(baseWeight, opts = {}, direction = 'up') {
  const w = Number.isFinite(baseWeight) ? baseWeight : 0;
  const { units = 'kg', equipmentCategory = null } = opts;
  const down = direction === 'down';
  if (units !== 'lbs' && isKettlebell(equipmentCategory)) {
    const bell = down ? prevKettlebellLoadKg(w) : nextKettlebellLoadKg(w);
    if (bell != null) return Math.round(Math.abs(w - bell) * 100) / 100;
  }
  if (units !== 'lbs' && isDumbbell(equipmentCategory)) {
    const bell = down ? prevDumbbellLoadKg(w) : nextDumbbellLoadKg(w);
    if (bell != null) return Math.round(Math.abs(w - bell) * 100) / 100;
  }
  const floor = units === 'lbs' ? LOADABLE_STEP_LBS : LOADABLE_STEP_KG;
  return Math.max(resolveLoadIncrement(w, opts), floor);
}

// Whether this lift is loaded in pounds. Stored loads are kilograms for everyone
// (gymLoad.js), so either the caller says so (`exercise.loadUnits`), or the load
// itself does: 102.058 kg is 225 lb and no kilogram plate makes it.
function loadsInPounds(kg, exercise) {
  if (exercise?.units === 'lbs') return false; // the numbers are pounds already
  if (exercise?.loadUnits) return exercise.loadUnits === 'lbs';
  if (exercise?.poundLoaded) return true; // normalizePacket read it off the last or pre-break weight
  if (!(kg > 0) || Math.abs(kg * 4 - Math.round(kg * 4)) < 1e-6) return false;
  const steps = kg / KG_PER_LB / (LOADABLE_STEP_LBS / 2);
  return Math.abs(steps - Math.round(steps)) * (LOADABLE_STEP_LBS / 2) < 0.012; // an import rounds to 10 g
}
const poundsToKg = (lb) => Math.round(lb * KG_PER_LB * 1000) / 1000; // three decimals, as gymLoad stores them

// Whether the target itself has to be a pound weight: the person loads in pounds, or (no unit passed) their record says so.
const targetsInPounds = (exercise) => !!exercise && exercise.units !== 'lbs'
  && (exercise.loadUnits ? exercise.loadUnits === 'lbs' : !!exercise.poundLoaded);

// The weights a pound target can be: every 2.5 lb below 25 lb, every 5 lb from there up (lead ruling, 25 Dec 2026).
const LIGHT_BELOW_LBS = 25;
const poundStep = (lb) => (lb < LIGHT_BELOW_LBS ? LOADABLE_STEP_LBS / 2 : LOADABLE_STEP_LBS);
const poundsAtMost = (lb) => Math.floor(lb / poundStep(lb) + 1e-3) * poundStep(lb);
const poundsAtLeast = (lb) => Math.ceil(lb / poundStep(lb) - 1e-3) * poundStep(lb);
const poundsAbove = (lb) => poundsAtMost(lb) + poundStep(lb + 0.01);
const poundsBelow = (lb) => poundsAtLeast(lb) - poundStep(lb - 0.01);
// The most a step up may change a pound load by: a tenth of it plus one step.
const mostPoundStep = (lb) => lb * 0.1 + poundStep(lb);

/**
 * A target for a person who loads in pounds: a weight they can put on (the nearest on the steps above; on a
 * kettlebell, the bell), never a quarter kilo shown as 200.1 or 230.4 lb. A weight they logged in pounds themselves
 * stays as it is. `from` is the load a step or a drop moved from and `way` where it was going (1 more, -1 less):
 * rounding never cancels the move, and never turns it round. `atMost` (a protective hold, a recovery week) never makes
 * the set harder. Stored kilograms in and out; anybody else's load comes back untouched.
 */
function poundTarget(kg, packet, { from = null, way = 0, atMost = false } = {}) {
  if (!targetsInPounds(packet?.exercise) || !(kg > 0)) return kg;
  if (way && !((kg - from) * way > 2e-3)) return poundTarget(from, packet, { atMost }); // nothing to step to: the load stays
  const assisted = packet.exercise.loadSemantics === 'assisted';
  const lb = kg / KG_PER_LB;
  const fromLb = way ? from / KG_PER_LB : null;
  const bells = isKettlebell(packet.exercise.equipmentCategory);
  const tooFar = !bells && way === (assisted ? -1 : 1) && Math.abs(lb - fromLb) > mostPoundStep(fromLb) + 0.01;
  const onKgGrid = Math.abs(kg * 4 - Math.round(kg * 4)) < 1e-6; // where every computed kilogram load sits
  const loggedInPounds = Math.abs(lb * 2 - Math.round(lb * 2)) < 0.024;
  if (loggedInPounds && !tooFar && !(way && onKgGrid)) return kg;
  if (!way && !onKgGrid && packet.today?.working?.some((w) => w.weight === kg)) return kg;
  if (bells) {
    // The kilogram ladder's bells are sold in pounds by the whole number: 16 kg is 35 lb, 20 kg is 44 lb.
    let bell = way < 0 ? bellAtOrBelowKg(kg + 0.1) : kg;
    while (way > 0 && Math.round(bell / KG_PER_LB) < fromLb + 0.5) bell = nextKettlebellLoadKg(bell);
    while (way < 0 && bell != null && Math.round(bell / KG_PER_LB) > fromLb - 0.5) bell = prevKettlebellLoadKg(bell);
    if (bell == null) return from;
    // Rounding down leaves a real bell its own name (24 kg is the 53 lb bell); anything else goes under.
    const under = atMost && !assisted && Math.abs((bellAtOrBelowKg(bell + 0.01) ?? 0) - bell) > 0.02;
    return poundsToKg(Math.max(1, under ? Math.floor(bell / KG_PER_LB) : Math.round(bell / KG_PER_LB)));
  }
  let to = Math.round(lb / poundStep(lb)) * poundStep(lb);
  if (atMost) to = assisted ? poundsAtLeast(lb) : poundsAtMost(lb);
  if (way > 0) to = Math.max(to, poundsAbove(fromLb));
  if (way < 0) to = Math.min(to, poundsBelow(fromLb));
  if (way === (assisted ? -1 : 1)) {
    const most = mostPoundStep(fromLb);
    to = assisted ? Math.max(to, poundsAtLeast(Math.max(0, fromLb - most))) : Math.min(to, poundsAtMost(fromLb + most));
  }
  // Under the lightest step only whole pounds are left.
  return poundsToKg(to > 0 ? to : Math.max(1, atMost && !assisted ? Math.floor(lb) : Math.round(lb)));
}

// The kit a kilogram target has to fit, or null: a person who loads in pounds (poundTarget), kit nobody has described, or
// an authored plan (`ownSteps`), whose weights and steps are its author's and are given exactly as they are.
const kilogramKit = (exercise) => (!exercise || exercise.ownSteps || exercise.units === 'lbs' || targetsInPounds(exercise) ? null
  : kitFor({ equipmentCategory: readEquipmentCategory(exercise), incrementKg: exercise.incrementKg, barKg: exercise.barKg }));

const wasLogged = (kg, packet) => [
  ...[...(packet.history ?? []), ...(packet.older ?? []), ...(packet.easedAside ?? [])].flatMap((s) => s.logged ?? s.working ?? []),
  ...(packet.today?.working ?? []),
].some((set) => set?.weight === kg);

// A stack somebody has lifted can be set to that weight, whatever its steps are (many go 7, 14, 21 kg or are marked in
// pounds). A logged half or quarter kilo off the steps is not one: that is where this engine's own sums used to land.
// A bar gets no such allowance: what it can carry is known, and the plate line under the box says the same.
function onLoggedStack(kg, kit, packet) {
  if (kit.kind !== 'stack' || (Math.abs(kg * 4 - Math.round(kg * 4)) < 1e-6 && Math.abs(kg - Math.round(kg)) > 1e-6)) return false;
  return wasLogged(kg, packet);
}

/**
 * No step asks for more than a tenth above the weight last lifted, on kit whose weights are known and in pounds. Where the kit's own
 * next weight is further than that (20 to 22.5 kg on a light bar, 16 to 20 kg on a kettlebell), the weight waits and the
 * reps go on past the range first. (An authored plan keeps its own steps.) On an assistance machine a tenth of the help says nothing about the work, so the
 * machine's own step stands there.
 */
const MOST_STEP = 1.1;
const REPS_PAST_THE_TOP = 2;
// Past 15% two reps over the range are not enough: by the Epley estimate, 14 reps at 5 kg leave none at 7.5. The best set
// then has to show the reps that leave the bottom of the range at the next weight, 20 at the most.
const BIG_STEP = 1.15;
const MOST_REPS_ASKED = 20;
const isBigStep = (next, from) => next > from * BIG_STEP + 1e-6;
const repsBeforeStep = (next, from, { min, max }) => (isBigStep(next, from)
  ? Math.max(max + REPS_PAST_THE_TOP, Math.min(MOST_REPS_ASKED, Math.ceil((30 + min) * (next / from) - 30 - 1e-6)))
  : max + REPS_PAST_THE_TOP);
const withinStep = (kg, from) => kg <= from * MOST_STEP + 1e-6;
// A step that is further than that asks for no more than a tenth, or for the next bell; loadTarget finds the weight.
const shortStep = (kit, kg, from) => (withinStep(kg, from) ? kg
  : (kit.kind === 'kettlebell' || kit.kind === 'dumbbell' ? nextLoadable(kit, from) : from * MOST_STEP));

// Whether that limit covers this lift: a person who loads in pounds (not on an authored plan), or known kit in kilograms.
const stepsInPounds = (exercise) => targetsInPounds(exercise) && !exercise.ownSteps;
// The same for a step up in pounds: the pound weight to go to, the next one up where a tenth is less than a step.
function poundStepUp(kg, from, packet) {
  if (withinStep(kg, from) || isKettlebell(packet.exercise.equipmentCategory)) return poundTarget(kg, packet, { from, way: 1 });
  const fromLb = from / KG_PER_LB;
  const most = poundsAtMost(fromLb * MOST_STEP);
  return poundsToKg(most > fromLb + 0.01 ? most : poundsAbove(fromLb));
}

/**
 * The one way a target becomes a weight that can be loaded, in either unit. Same arguments as poundTarget:
 *   - already loadable: untouched;
 *   - a step up (`way` towards harder): the heaviest loadable weight inside the step that is above `from`. A step can
 *     be smaller than the kit's own (5% of 20 kg is 1 kg on a bar that moves by 2.5); then it is the next one up;
 *   - a drop (`way` towards easier): the nearest one that is still below `from`;
 *   - a hold: the nearest, the easier one on a tie; with `atMost` (protective), or further than a tenth, never a harder one.
 * With nothing left to move to, the load stays at `from`. On an assistance machine less weight is harder, so all of it
 * is mirrored. Kit nobody has described: untouched.
 */
function loadTarget(kg, packet, { from = null, way = 0, atMost = false } = {}) {
  if (targetsInPounds(packet?.exercise)) return poundTarget(kg, packet, { from, way, atMost });
  const kit = packet?.authored ? null : kilogramKit(packet?.exercise);
  if (!kit || !(kg > 0)) return kg;
  if (way && !((kg - from) * way > 2e-3)) return loadTarget(from, packet, { atMost });
  const { on, under, over } = loadableAround(kit, kg, from ?? kg);
  if (on || onLoggedStack(kg, kit, packet)) return kg;
  const assisted = packet.exercise.loadSemantics === 'assisted';
  const [easier, harder] = assisted ? [over, under] : [under, over];
  if (!way) {
    // Nothing easier exists: a weight somebody lifted stands, rather than a hold or a drop asking for more.
    if (easier == null) return atMost || harder == null || wasLogged(kg, packet) ? kg : harder;
    return atMost || harder == null || (!assisted && !withinStep(harder, kg)) || Math.abs(kg - easier) <= Math.abs(harder - kg) ? easier : harder;
  }
  const stepsUp = way === (assisted ? -1 : 1);
  const near = stepsUp || atMost ? easier : loadTarget(kg, packet);
  if (near != null && (near - from) * way > 2e-3) return near;
  return (way > 0 ? nextLoadable(kit, from) : prevLoadable(kit, from)) ?? loadTarget(from, packet, { atMost });
}

// The step a kilogram bar or stack is loaded by: a pair of the smallest plates, or
// the lift's own increment where that is finer (1.25 kg on most isolation lifts).
const loadableStepKg = (incrementKg) => (incrementKg > 0 ? Math.min(incrementKg, LOADABLE_STEP_KG) : LOADABLE_STEP_KG);

// The next bell up from `bell` on the rack `base` is on (snapTrimToBell's rule).
function bellAbove(bell, base, equipmentCategory) {
  if (isKettlebell(equipmentCategory)) return nextKettlebellLoadKg(bell);
  return bell < 10 ? bell + 1 : bell + dumbbellRackStep(base);
}

// An eased load is one the bar, the stack or the rack can make. It rounds to the
// easier side, unless that passes `floor` (the least the easing may ask for); then
// it takes the next loadable weight the other way, never past `limit` (the most a
// return may ask for) and never as far as the base. If neither fits, as on a very
// light lift, half the step is tried, then the limit gives way, and failing that the
// load stays as computed.
// Bells have no half step: with none between the floor and the base (16 kg on a
// kettlebell rack), the one below the base is the only easier bell there is.
// On an assistance machine every direction is mirrored.
//
// Where that lands between two weights the kit can make (8.75 kg on a bar), it is the easier of them, even under the
// floor: like the bells, there is no other easier weight to give. With none at all, the base stays.
function snapEaseToLoadable(eased, base, exercise, opts = {}) {
  const snapped = easeToStep(eased, base, exercise, opts);
  if (targetsInPounds(exercise) && !exercise.ownSteps && isKettlebell(exercise.equipmentCategory) && !opts.assisted && eased > 0 && eased < base) {
    // A pound kettlebell is a kilogram bell by another name (18 kg is 40 lb). Between two of them it is the easier one:
    // 35 lb eases to 26 lb, not to 30.
    const inLb = (bell) => Math.round(bell / KG_PER_LB);
    const same = Math.max(4, Math.round(snapped / 2) * 2);
    if (Math.abs(inLb(same) - snapped / KG_PER_LB) < 0.02) return snapped;
    const under = bellAtOrBelowKg(snapped + 0.01);
    return under == null ? base : Math.min(base, poundsToKg(inLb(under)));
  }
  const kit = loadsInPounds(base, exercise) ? null : kilogramKit(exercise);
  if (!kit || !(eased > 0) || (opts.assisted ? eased <= base : eased >= base)) return snapped;
  const { on, under, over } = loadableAround(kit, snapped, base);
  return on ? snapped : (opts.assisted ? over : under) ?? base;
}

function easeToStep(eased, base, exercise, { assisted = false, oneBellAtMost = false, floor = null, limit = null } = {}) {
  if (!(eased > 0) || (assisted ? eased <= base : eased >= base)) return eased;
  const pounds = loadsInPounds(base, exercise);
  const inPounds = pounds || exercise?.units === 'lbs';
  const category = exercise?.equipmentCategory;
  if (!inPounds && !assisted && (isKettlebell(category) || isDumbbell(category))) {
    const bell = snapTrimToBell(eased, base, exercise, oneBellAtMost);
    if (floor == null || bell >= floor - 1e-6) return bell;
    const above = bellAbove(bell, base, category);
    return above < base ? above : bell;
  }
  const unit = pounds ? KG_PER_LB : 1;
  const value = eased / unit;
  const holdsFloor = (w) => floor == null || (assisted ? w * unit <= floor + 2e-3 : w * unit >= floor - 2e-3);
  const withinLimit = (w) => (assisted
    ? w * unit > base + 2e-3 && (limit == null || w * unit >= limit - 2e-3)
    : w * unit < base - 2e-3 && (limit == null || w * unit <= limit + 2e-3));
  const whole = inPounds ? LOADABLE_STEP_LBS : loadableStepKg(exercise?.incrementKg);
  for (const step of !inPounds && whole >= LOADABLE_STEP_KG ? [whole, whole / 2] : [whole]) {
    let easier = (assisted ? Math.ceil(value / step - 1e-4) : Math.floor(value / step + 1e-4)) * step;
    let harder = assisted ? easier - step : easier + step;
    if (pounds) {
      easier = assisted ? poundsAtLeast(value) : poundsAtMost(value);
      harder = assisted ? poundsBelow(easier) : poundsAbove(easier);
    }
    const on = holdsFloor(easier) && easier > 0 ? easier : (holdsFloor(harder) && withinLimit(harder) ? harder : null);
    if (on != null) return pounds ? poundsToKg(on) : on;
  }
  // Nothing loadable between the floor and the limit: the first loadable weight above
  // the floor, so the easing is a little smaller rather than a weight no one can load.
  const step = inPounds || whole < LOADABLE_STEP_KG ? whole : whole / 2;
  let nearest = floor == null ? null : (assisted ? Math.floor(floor / unit / step + 1e-3) : Math.ceil(floor / unit / step - 1e-3)) * step;
  if (pounds && floor != null) nearest = assisted ? poundsAtMost(floor / unit) : poundsAtLeast(floor / unit);
  if (nearest != null && (assisted ? nearest * unit > base + 2e-3 : nearest * unit < base - 2e-3)) return pounds ? poundsToKg(nearest) : nearest;
  if (pounds) {
    // Too light for a step inside the floor: a whole pound, or no easing where that is the same weight.
    const whole1 = poundsToKg(Math.round(value));
    return whole1 > 0 && (assisted ? whole1 > base : whole1 < base) ? whole1 : base;
  }
  return eased;
}

// The one place the packet's exercise row is read for its equipment, so a
// caller may supply any of the three shapes the data layer produces.
function readEquipmentCategory(exercise) {
  const raw = exercise?.equipmentCategory ?? exercise?.equipment_category ?? exercise?.equipment ?? null;
  if (raw == null) return null;
  const s = String(raw).trim();
  return s ? s.toLowerCase() : null;
}

function median(nums) {
  const arr = (nums || []).filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  if (!arr.length) return NaN;
  const mid = Math.floor(arr.length / 2);
  return arr.length % 2 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
}

function classifyReps(reps, band) {
  if (reps >= band.max) return 'topped';
  if (reps < band.min) return 'missed';
  return 'in_band';
}

// §4/§13.2: expected within-session decline per position. The design gives a
// range ("0-1 for isolation/accessory"); resolved conservatively to the
// range's lower bound (0) so the resolver never demands MORE decline than
// evidence requires for smaller-fatigue movements. Compounds keep the
// pinned 1 rep/position.
function declinePerPosition(category) {
  if (category === 'isolation' || category === 'accessory') return 0;
  return 1; // compound (default)
}

// ── §10.2/§10.4: the ONE increment source of truth ─────────────────────────
// increment = incrementKg ?? defaultIncrement(weight, units, category),
// capped at 5% of the base load, rounded to the 0.25 grid, floored at 0.25.
// computeSetTargets' existing maths (algorithms.js:488-498), kept
// byte-for-byte and promoted to the single authority (design §10.2).
export function resolveLoadIncrement(baseWeight, {
  incrementKg = null, units = 'kg', category = 'compound', equipmentCategory = null,
} = {}) {
  const w = Number.isFinite(baseWeight) ? baseWeight : 0;
  // A1: on a kettlebell the increment is not a number of plates, it is the
  // gap to the next bell on the shelf. Returns EARLY, above the 5% cap and
  // the 0.25 grid, because both would un-snap it (5% of 16 kg is 0.8 kg);
  // every ladder value is a whole kilo, so roundQuarter downstream is a
  // no-op on the resulting load. kg only: the ladder is a kg ladder and an
  // lbs user's logged numbers are lbs, so snapping those to it would invent
  // bells just as surely as +2.5 kg did.
  if (units !== 'lbs' && isKettlebell(equipmentCategory)) {
    const nextBell = nextKettlebellLoadKg(w);
    if (nextBell != null) return nextBell - w;
  }
  // The same early return for a dumbbell rack (addendum 34): the step is the
  // gap to the next bell, above the 5% cap and the 0.25 grid.
  if (units !== 'lbs' && isDumbbell(equipmentCategory)) {
    const nextBell = nextDumbbellLoadKg(w);
    if (nextBell != null) return nextBell - w;
  }
  const raw = incrementKg != null && Number.isFinite(Number(incrementKg))
    ? Number(incrementKg)
    : defaultIncrement(w, units, category);
  const cappedByPercent = w > 0 ? Math.min(raw, w * 0.05) : raw;
  const rounded = roundQuarter(cappedByPercent);
  return Math.max(0.25, rounded);
}

// The downward-only readiness/re-entry load trim. Deliberately NOT imported
// from sessionAdjustments.js: that module statically imports database.js
// (native modules), which would pull IO into this pure module's import
// graph purely to reuse one one-line formula. Mirrors
// sessionAdjustments.applyReadinessToLoad byte-for-byte (same floor-to-0.25
// downward-only rounding); the two are pinned to stay identical by the
// properties suite's cross-check test.
function applyDownwardLoadTrim(weight, loadFactor) {
  if (!Number.isFinite(weight) || weight <= 0) return weight;
  const trimmed = Math.floor(weight * loadFactor * 4) / 4;
  if (trimmed <= 0) return weight;
  return Math.min(weight, trimmed);
}

// ── Assistance machines (engine review 2026-12-24, 3.8) ────────────────────
// On an assisted pull-up or dip the entered weight is the machine's HELP, so
// every comparison inverts (algorithms.js detectPR, D107-2): the hardest set is
// the one with the least help, a step up takes help away, and a drop or an easing
// adds it. normalizePacket stamps `assisted` on each session, on today and on the
// options; without the stamp every path below is unchanged.
const harderLoad = (weight, step, assisted) => Math.max(0, roundQuarter(assisted ? weight - step : weight + step));
const easierLoad = (weight, step, assisted) => Math.max(0, roundQuarter(assisted ? weight + step : weight - step));

// The mirror of applyDownwardLoadTrim: a 10% easing is 10% more help, rounded
// up to the 0.25 grid so rounding never makes the set harder.
function applyAssistanceEase(weight, loadFactor) {
  if (!Number.isFinite(weight) || weight <= 0) return weight;
  return Math.max(weight, Math.ceil(weight * (2 - loadFactor) * 4 - 1e-9) / 4);
}

// ── Session-level pure readers ─────────────────────────────────────────────

// T6 (elite coaching standards round one, 2026-12-20): the effort rating must
// not punish the effort the plan asks for. In a block week whose target is one
// rep in reserve or closer an honest "Hard" (4) IS the prescribed
// effort, so it reads as "met" (performance grade 2), "Brutal" (5) reads as
// "struggled" (3), and for the double-progression advance a "Hard" (4) counts
// as a supportive rating (3). Every other week (two or more reps in reserve, a
// recovery week, or a week whose target is unknown) is byte-identical to before.
// This reads the WEEK's target only; no per-set effort is ever captured (D14/D19). Only the DERIVED
// grade changes; the stored 1-5 session rating is never rewritten.
export const EFFORT_AT_PRESCRIBED_RIR_MAX = 1;

function isHardEffortWeek(weekRir, isDeload = false) {
  if (isDeload) return false;
  if (weekRir == null || weekRir === '') return false;
  const r = Number(weekRir);
  return Number.isFinite(r) && r <= EFFORT_AT_PRESCRIBED_RIR_MAX;
}

// Session rating (1 very easy .. 5 brutal) -> the adaptive engine's performance
// grade (1 exceeded, 2 met, 3 struggled, 4 failed). Unrated -> null.
const PERFORMANCE_FROM_RATING = [0, 1, 1, 2, 3, 4];
export function sessionPerformanceGrade(sessionDifficulty, weekRir = null, isDeload = false) {
  const base = PERFORMANCE_FROM_RATING[sessionDifficulty] ?? null;
  if (base == null) return null;
  if (isHardEffortWeek(weekRir, isDeload)) {
    if (sessionDifficulty === 4) return 2;
    if (sessionDifficulty === 5) return 3;
  }
  return base;
}

// The rating the load-progression rule reads: "Hard" in a one-rep-in-reserve
// week counts as the supportive 3 (so a topped range can advance); everything
// else, including "Brutal" (5), is the stored rating unchanged.
function effectiveDifficulty(difficulty, weekRir) {
  const sd = difficulty == null ? NaN : Number(difficulty);
  if (sd === 4 && isHardEffortWeek(weekRir)) return 3;
  return sd;
}


// The top (heaviest) working/capability load in a session, the best reps
// demonstrated AT that load, and the set rows that sit at that load.
// Capability evidence = straight + AMRAP rows (§15); AMRAP reps are
// capability-only (still count for W/R_top) but are excluded from
// structure/expected-curve learning elsewhere (STRUCTURE_TYPES).
// F-063 (owner 11 Dec, register s7): the rep-based fallback for an UNRATED
// session. A topped range with no Difficulty answer used to hold forever
// (HOLD_EFFORT_UNKNOWN) for a lifter who never rates. The reps now stand in
// for the rating, conservatively: the load advances only when the session
// before it was ALSO topped at the same load, on every set at that load,
// with nothing missed, and was not rated very hard (4+). One unrated topped
// session still holds. A very-hard rating is never overridden; a supportive
// rating (1-3) still advances on its own, as before.
// `climbing`: the way back to the weight from before a break, where one topped
// session is enough, because the old weight has been lifted before. Every working set
// must be at the session's top weight and at the top of the range: with lighter sets
// among them the reps say too little to stand in for the rating.
function unratedRepFallbackSupports(usable, top, ceilingFor, climbing = false) {
  if (climbing && top.W > 0 && usable[0].working.every((x) => x.weight === top.W && x.reps >= ceilingFor(usable[0]))) return true;
  if (!(usable.length >= 2) || !(top.W > 0)) return false;
  const prior = usable[1];
  if (prior.shortened) return false; // fewer sets by choice cannot vouch for a raise either
  const priorTop = topLoadAndReps(prior);
  if (!priorTop || priorTop.W !== top.W || !priorTop.atW.length) return false;
  const ceiling = ceilingFor(prior);
  if (!priorTop.atW.every((x) => x.reps >= ceiling)) return false;
  const pd = effectiveDifficulty(prior.difficulty, prior.weekRir);
  return !(Number.isFinite(pd) && pd >= 4);
}

// Every working set at or above the bottom of the range it was done in.
const noSetMissed = (session) => session.working.every((w) => w.reps >= session.band.min);

// A session that fell short, or was rated 4 or 5: what follows it is never rounded up.
const wentBadly = (session) => !!session && (!noSetMissed(session) || session.difficulty >= 4
  || effectiveDifficulty(session.difficulty, session.weekRir) >= 4);

// Two sessions running at one weight with every set there at the top of its range, the last of them counted too.
function twoCleanSessions(usable, last) {
  const [recent] = usable;
  return !recent.shortened && last.atW.every((x) => x.reps >= recent.band.max)
    && unratedRepFallbackSupports(usable, last, (session) => session.band.max);
}

function topLoadAndReps(session) {
  const capability = (session?.working || []).filter((s) => CAPABILITY_TYPES.has(s.setType));
  if (!capability.length) return null;
  const W = session.assisted
    ? capability.reduce((m, s) => Math.min(m, s.weight), Infinity)
    : capability.reduce((m, s) => Math.max(m, s.weight), 0);
  const atW = capability.filter((s) => s.weight === W);
  const R_top = atW.reduce((m, s) => Math.max(m, s.reps), 0);
  return { W, R_top, atW };
}

// §13.3: canonical calculate1RM over THIS module's own already-filtered
// capability rows (not isE1rmEligibleRow, which allows dropset through -
// dropset is excluded from live-prescription evidence per §15, so the two
// eligibility laws are deliberately different here).
function sessionTopE1rm(session) {
  let best = 0;
  for (const s of session?.working || []) {
    if (!CAPABILITY_TYPES.has(s.setType)) continue;
    if (!(s.weight > 0) || !(s.reps > 0)) continue;
    const est = calculate1RM(s.weight, s.reps);
    if (est > best) best = est;
  }
  return best;
}

// §13.3: a comparable session whose top e1RM sits >10% below the window
// median is discounted from LEARNING (structure, expected-curve, and -
// per scenario 45's explicit requirement that "opening resolves from
// remaining comparable sessions" - the opening-load gate too). Still shown
// as history (the caller's `history` array, unaffected by this filter,
// still contains it for the reference row). A single session can never be
// its own outlier (nothing to compare it to).
//
// Nor is the first session back after a break (`afterBreak`, stamped by
// assembleEvidencePacket from the dates). It is light because the coach asked
// for that (layoffTier), so it is a planned easy day, not a bad one. Dropping
// it sent the next session to the weight from before the break plus a step:
// 100 kg, 30 days off, 85 kg as asked, then 102.5 kg four days later. Kept, it
// is the latest evidence and the ordinary rules step on from it, as they
// already did after breaks past the 45-day window. A poor session after it is
// still judged against the median and still dropped.
export function discountOutliers(comparableHistory) {
  const list = Array.isArray(comparableHistory) ? comparableHistory : [];
  if (list.length <= 1) return list;
  if (list[0]?.assisted) return list; // no estimated max exists on an assistance number
  const tops = list.map(sessionTopE1rm);
  const positive = tops.filter((t) => t > 0);
  if (positive.length === 0) return list;
  const med = median(positive);
  if (!(med > 0)) return list;
  return list.filter((s, i) => s?.afterBreak || tops[i] === 0 || tops[i] >= med * 0.9);
}

// ── Register D227 (spec E1, H4): the AUTHORED plan's double progression ────
//
// The founder's document, section 4: keep the load until EVERY working set at
// the top load reaches the top of the rep range at or inside the target effort
// (the session's effort rating no harder than planned, the house FQ-3 read),
// then add one increment and restart at the bottom of the range. Increments
// are the slot's own when the plan writes one, else 5 kg for a compound and
// 2.5 kg for an isolation exercise (machine stacks), never capped at 5% of the
// load. Lateral raises and reverse flies (`repsFirst`) progress by reps up to
// 20 first when the next increment would drop reps by more than 4: read from
// the last time the load went up on the exercise, else a stack step of more
// than 10% of the load. Ramp weeks hold or match the load (progression is a
// Growth-phase tool); the reduction week holds the load at the bottom of the
// range, stopping 3 or more reps short (H4). The house consecutive-miss drop
// still applies: a real regression is never masked.
export const AUTHORED_REPS_FIRST_CEILING = 20;
const AUTHORED_REPS_FIRST_DROP = 4;
const AUTHORED_REPS_FIRST_STEP_SHARE = 0.10;

export function authoredIncrementKg(authored, units = 'kg') {
  const own = Number(authored?.increment);
  if (Number.isFinite(own) && own > 0) return own;
  const kg = authored?.kind === 'isolation' ? 2.5 : 5;
  return units === 'lbs' ? (authored?.kind === 'isolation' ? 5 : 10) : kg;
}

// Whether a reps-first exercise should build reps to 20 before the next load.
function authoredRepsFirstActive(usable, W, inc) {
  for (let i = 0; i + 1 < usable.length; i++) {
    const newer = topLoadAndReps(usable[i]);
    const older = topLoadAndReps(usable[i + 1]);
    if (newer && older && newer.W > older.W) return (older.R_top - newer.R_top) > AUTHORED_REPS_FIRST_DROP;
  }
  return W > 0 && (inc / W) > AUTHORED_REPS_FIRST_STEP_SHARE;
}

function authoredOpeningLoad(comparableHistory, band, opts) {
  const a = opts.authored;
  const units = opts.units ?? 'kg';
  const usable = discountOutliers(comparableHistory);
  if (!usable.length) {
    return { weight: null, provenance: PROVENANCE.INSUFFICIENT_EVIDENCE, sourceAt: null };
  }
  const recent = usable[0];
  const top = topLoadAndReps(recent);
  if (!top) {
    return { weight: null, provenance: PROVENANCE.INSUFFICIENT_EVIDENCE, sourceAt: recent.at ?? null };
  }
  const recentBand = recent.band || band;
  const inc = authoredIncrementKg(a, units);
  const sourceAt = recent.at ?? null;
  // The house consecutive-miss drop, unchanged (a real regression).
  if (classifyReps(top.R_top, recentBand) === 'missed' && usable.length >= 2) {
    const priorTop = topLoadAndReps(usable[1]);
    if (priorTop && classifyReps(priorTop.R_top, usable[1].band || band) === 'missed' && top.W > 0) {
      return { weight: easierLoad(top.W, inc, opts.assisted), provenance: PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS, sourceAt };
    }
  }
  if (a.phase === 'reduction') {
    return { weight: top.W, provenance: PROVENANCE.HOLD_BUILDING_RANGE, sourceAt, repsTarget: band.min };
  }
  if (a.phase !== 'growth') {
    // Ramp weeks: hold or match the load; reps may still build in the range.
    return { weight: top.W, provenance: PROVENANCE.MATCH_LOAD_ADD_REP, sourceAt };
  }
  const repsCeiling = a.repsFirst === true && band.max < AUTHORED_REPS_FIRST_CEILING
    && authoredRepsFirstActive(usable, top.W, inc)
    ? AUTHORED_REPS_FIRST_CEILING : band.max;
  const everySetTopped = top.atW.length > 0 && top.atW.every((x) => x.reps >= repsCeiling);
  if (everySetTopped && top.W > 0) {
    const sd = effectiveDifficulty(recent.difficulty, recent.weekRir);
    if (Number.isFinite(sd) && sd >= 1 && sd <= 3) {
      return { weight: harderLoad(top.W, inc, opts.assisted), provenance: PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED, sourceAt };
    }
    if (!Number.isFinite(sd) && unratedRepFallbackSupports(usable, top, () => repsCeiling, opts.climbing)) {
      return { weight: harderLoad(top.W, inc, opts.assisted), provenance: PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED, sourceAt };
    }
    return {
      weight: top.W,
      provenance: Number.isFinite(sd) && sd >= 4 ? PROVENANCE.HOLD_EFFORT_VERY_HARD : PROVENANCE.HOLD_EFFORT_UNKNOWN,
      sourceAt,
      ...(repsCeiling !== band.max ? { repsCeiling } : {}),
    };
  }
  return {
    weight: top.W,
    provenance: PROVENANCE.MATCH_LOAD_ADD_REP,
    sourceAt,
    ...(repsCeiling !== band.max ? { repsCeiling } : {}),
  };
}

// ── §10: LOAD-PROGRESSION RULE — next session's opening/top-set load ──────
//
// `comparableHistory` must already be §8-comparable (assembleEvidencePacket
// does this) and newest-first. Judges the EXERCISE on its top working load,
// not per ordinal set (design's amendment to computeSetTargets' per-set
// loop, §10 preamble). Outlier-discounted internally (§13.3 / scenario 45).
export function nextSessionOpeningLoad(comparableHistory, band, opts = {}) {
  const { incrementKg = null, units = 'kg', category = 'compound', equipmentCategory = null, assisted = false } = opts;
  // Register D227 (spec E1): an AUTHORED plan's exercise progresses by the
  // founder's own double progression. Every other exercise takes the house
  // rule below, unchanged.
  if (opts.authored && typeof opts.authored === 'object') {
    return authoredOpeningLoad(comparableHistory, band, opts);
  }
  const usable = discountOutliers(comparableHistory);
  if (!usable.length) {
    return { weight: null, provenance: PROVENANCE.INSUFFICIENT_EVIDENCE, sourceAt: null };
  }
  const recent = usable[0];
  const top = topLoadAndReps(recent);
  if (!top) {
    return { weight: null, provenance: PROVENANCE.INSUFFICIENT_EVIDENCE, sourceAt: recent.at ?? null };
  }
  const recentBand = recent.band || band;
  const clsTop = classifyReps(top.R_top, recentBand);
  const anyMissedAtW = top.atW.some((s) => classifyReps(s.reps, recentBand) === 'missed');

  // §10.3 DROP: even the BEST set at W missed repsMin in TWO consecutive
  // comparable (non-discounted) sessions. A single miss holds and rebuilds.
  if (clsTop === 'missed') {
    if (usable.length >= 2) {
      const prior = usable[1];
      const priorTop = topLoadAndReps(prior);
      const priorBand = prior.band || band;
      const priorMissed = priorTop && classifyReps(priorTop.R_top, priorBand) === 'missed';
      if (priorMissed && top.W > 0) {
        const dec = loadDropStep(top.W, { incrementKg, units, category, equipmentCategory });
        return {
          weight: easierLoad(top.W, dec, assisted),
          // On the lightest bell there is nothing to step down to: hold and rebuild.
          provenance: dec > 0 ? PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS : PROVENANCE.HOLD_BUILDING_RANGE,
          sourceAt: recent.at ?? null,
        };
      }
    }
    return { weight: top.W, provenance: PROVENANCE.HOLD_BUILDING_RANGE, sourceAt: recent.at ?? null };
  }

  // §10.1 ADVANCE: range mastered at W, nothing at W missed, effort (FQ-3)
  // corroborates, and W > 0 (FR-C4-4: never a load instruction on an
  // unloaded/bodyweight top set).
  if (clsTop === 'topped' && !anyMissedAtW && top.W > 0) {
    const sd = effectiveDifficulty(recent.difficulty, recent.weekRir);
    const effortSupports = Number.isFinite(sd) && sd >= 1 && sd <= 3;
    const effortVeryHard = Number.isFinite(sd) && sd >= 4;
    if (effortSupports) {
      const inc = resolveLoadIncrement(top.W, { incrementKg, units, category, equipmentCategory });
      return {
        weight: harderLoad(top.W, inc, assisted),
        provenance: PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED,
        sourceAt: recent.at ?? null,
      };
    }
    if (effortVeryHard) {
      return { weight: top.W, provenance: PROVENANCE.HOLD_EFFORT_VERY_HARD, sourceAt: recent.at ?? null };
    }
    if (!Number.isFinite(sd)
      && unratedRepFallbackSupports(usable, top, (prior) => (prior.band || band).max, opts.climbing)) {
      const inc = resolveLoadIncrement(top.W, { incrementKg, units, category, equipmentCategory });
      return {
        weight: harderLoad(top.W, inc, assisted),
        provenance: PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED,
        sourceAt: recent.at ?? null,
      };
    }
    return { weight: top.W, provenance: PROVENANCE.HOLD_EFFORT_UNKNOWN, sourceAt: recent.at ?? null };
  }

  // In band (or topped-but-W<=0, i.e. bodyweight - CALC-5 pin: never
  // advances a zero/unloaded top regardless of reps). Ordinary continuation.
  return { weight: top.W, provenance: PROVENANCE.MATCH_LOAD_ADD_REP, sourceAt: recent.at ?? null };
}

// ── §13.1: back-off structure detection (Law E amendment) ─────────────────
//
// A stable back-off exists at position `pos` when >=2 of the last 3
// (outlier-discounted) comparable sessions show ratio_p = weight_p/topWeight
// <= 0.95, agreeing within 0.05 of each other. One session can NEVER create
// one (adversarial property, Stage 14). AMRAP rows are excluded (structure
// learning, §15) via STRUCTURE_TYPES.
export function stableBackoffRatio(comparableHistory, pos) {
  const usable = discountOutliers(comparableHistory);
  const ratios = [];
  for (const session of usable) {
    const top = topLoadAndReps(session);
    if (!top || !(top.W > 0)) continue;
    const set = (session.working || []).find((s) => s.pos === pos && STRUCTURE_TYPES.has(s.setType));
    if (!set || !(set.weight >= 0)) continue;
    ratios.push(set.weight / top.W);
  }
  if (ratios.length < 2) return null;
  // A back-off set is an easier one: a lighter load, or more help on an assistance machine.
  const low = ratios.filter((r) => (usable[0]?.assisted ? r >= 1.05 : r <= 0.95));
  if (low.length < 2) return null;
  for (let i = 0; i < low.length; i++) {
    const agreeing = low.filter((r) => Math.abs(r - low[i]) <= 0.05);
    if (agreeing.length >= 2) {
      return { ratio: median(agreeing), support: agreeing.length };
    }
  }
  return null;
}

// ── §13.2/§11: expected-reps curve ─────────────────────────────────────────
//
// Mid-session: once position (pos-1) or earlier has been logged today,
// re-bases off TODAY's most recent logged position (§11's decline formula).
// Otherwise: the learned/prior value from comparable history at `pos`
// (median of however many comparable sessions logged that exact position -
// median-of-1 degrades gracefully to "that one session's value", which is
// ordinary REFERENCE evidence per the §7 hierarchy, not the stricter
// >=2-session INTENT claim that §13.4 reserves for back-off ratio /
// consecutive-miss; see module report for the full rationale). Falls back to
// the nearest lower position with data, decline-adjusted, when `pos` itself
// has never been observed (e.g. a new Set 4, scenario 22); with NO data
// anywhere, a neutral band.max-based decline chain.
function expectedRepsFromHistory(pos, comparableHistory, band, category) {
  const usable = discountOutliers(comparableHistory);
  const decline = declinePerPosition(category);
  for (let q = pos; q >= 1; q--) {
    const obs = [];
    for (const s of usable) {
      const set = (s.working || []).find((w) => w.pos === q && STRUCTURE_TYPES.has(w.setType));
      if (set && Number.isFinite(set.reps)) obs.push(set.reps);
    }
    if (obs.length > 0) {
      return clamp(median(obs) - decline * (pos - q), band.min, band.max);
    }
  }
  return clamp(band.max - decline * (pos - 1), band.min, band.max);
}

export function expectedReps({ pos, comparableHistory = [], today = { working: [] }, band, category = 'compound' }) {
  const decline = declinePerPosition(category);
  const priorToday = (today.working || [])
    .filter((s) => s.pos < pos)
    .sort((a, b) => b.pos - a.pos)[0];
  if (priorToday) {
    const gap = Math.max(1, pos - priorToday.pos);
    return clamp(priorToday.reps - decline * gap, band.min, band.max);
  }
  return expectedRepsFromHistory(pos, comparableHistory, band, category);
}

// ── §12: CURRENT-SESSION ADAPTATION RULE ───────────────────────────────────
// The ±2-rep noise floor is implicit: adjustWeaker only fires on a genuine
// below-band miss or a >=3-rep-below-expected in-band shortfall (both
// already outside any ±2 noise reading), and adjustStronger only fires on a
// >=repsMax+2 overshoot. Anything inside that leaves both `changed: false`.

// §12.2: today's LAST logged working set fell short. Below repsMin -> drop
// one increment, honest target repsMin. In-band but >=3 below the
// (history-based, NOT today-rebased - avoids self-reference) expected curve
// -> HOLD the load, target drops to that honest expected-curve value (never
// the historical peak, never a fresh +1 beat demand).
export function adjustWeaker({ today, band, comparableHistory = [], category = 'compound' }) {
  const sets = today?.working || [];
  if (!sets.length) return { changed: false };
  const last = sets[sets.length - 1];
  if (last.reps < band.min) {
    return {
      changed: true,
      drop: true,
      basisWeight: last.weight,
      repsTargetOverride: band.min,
      provenance: PROVENANCE.CURRENT_SESSION_FATIGUE_ADJUST,
    };
  }
  const expected = expectedRepsFromHistory(last.pos, comparableHistory, band, category);
  if (Number.isFinite(expected) && (expected - last.reps) >= 3) {
    const decline = declinePerPosition(category);
    const rebased = clamp(last.reps - decline, band.min, band.max);
    return {
      changed: true,
      drop: false,
      repsTargetOverride: rebased,
      provenance: PROVENANCE.CURRENT_SESSION_FATIGUE_ADJUST,
    };
  }
  return { changed: false };
}

// §12.1: overshoot ADD. Bounded to ONE step, never compounding (inferred
// from today's own logged loads: once any set today is already heavier than
// the day's first set, an add has effectively already happened/been chosen,
// so a further overshoot never re-fires it - the resolver is stateless and
// re-derives everything from the packet, so this is the only pure way to
// enforce "at most once" without hidden memory). Founder Ruling 2 (ABSOLUTE):
// disabled outright under deload/recovery, block-finished, re-entry easing,
// or an active readiness reduction - never merely trimmed.
export function adjustStronger({ today, band, senior = {} }) {
  const sets = today?.working || [];
  if (!sets.length) return { changed: false };
  const seniorBlocks = !!(senior.isDeload || senior.blockFinished
    || senior.reEntryEaseActive || senior.readinessReductionActive);
  if (seniorBlocks) return { changed: false };
  const anySubBand = sets.some((s) => s.reps < band.min);
  if (anySubBand) return { changed: false };
  const last = sets[sets.length - 1];
  const overshoot = last.reps >= band.max + 2;
  if (!overshoot) return { changed: false };
  const firstWeight = sets[0].weight;
  const alreadyAdvanced = sets.some((s) => (today.assisted ? s.weight < firstWeight : s.weight > firstWeight));
  if (alreadyAdvanced) return { changed: false };
  return {
    changed: true,
    add: true,
    basisWeight: last.weight,
    repsTargetOverride: band.min,
    provenance: PROVENANCE.CURRENT_SESSION_STRONGER,
  };
}

// ── §9.4: user override detection (Law G) ──────────────────────────────────
// A logged weight/reps that differs from the presented prescription by more
// than half an increment / more than 2 reps counts as a deliberate choice.
// Exported for the (later) screen-wiring stage; not called internally here -
// override state is a packet INPUT (today.overrideLoad/overrideReps),
// resolved by whatever already showed the athlete a prescription.
export function detectLoadOverride(loggedWeight, prescribedWeight, opts = {}) {
  if (!Number.isFinite(loggedWeight) || !Number.isFinite(prescribedWeight)) return null;
  const basis = prescribedWeight > 0 ? prescribedWeight : loggedWeight;
  const halfInc = resolveLoadIncrement(basis, opts) / 2;
  return Math.abs(loggedWeight - prescribedWeight) > halfInc ? loggedWeight : null;
}

export function detectRepsOverride(loggedReps, prescribedReps) {
  if (!Number.isFinite(loggedReps) || !Number.isFinite(prescribedReps)) return null;
  return Math.abs(loggedReps - prescribedReps) > 2 ? loggedReps : null;
}

// ── §9.1: evidence packet assembly (pure) ──────────────────────────────────

function num(v) {
  // Number(null) is 0 and Number(undefined) is NaN — both must map to "not
  // supplied" (null), never to a fabricated 0. Explicit nullish guard first.
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// Normalise one raw session's raw set rows into { pos, weight, reps, setType }
// eligible working rows, sorted by position. Tolerant of camelCase/snake_case
// DB rows and hand-built test fixtures alike. Never throws.
function normalizeWorkingRows(rowsRaw, exerciseId) {
  const rows = [];
  for (const r of Array.isArray(rowsRaw) ? rowsRaw : []) {
    if (!r || typeof r !== 'object') continue;
    if (exerciseId != null) {
      const rid = r.exerciseId ?? r.exercise_id;
      if (rid != null && rid !== exerciseId) continue;
    }
    const setType = r.setType ?? r.set_type ?? 'straight';
    if (NEVER_ELIGIBLE_TYPES.has(setType)) continue;
    if (!CAPABILITY_TYPES.has(setType)) continue; // unknown/unhandled types: conservatively ineligible
    // EL-7 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md):
    // any row with a non-null evidence_class (circuit / ballistic /
    // circuit_ballistic) is never structure or capability evidence - a
    // circuit round's transition-rest stations and a ballistic movement's
    // non-maximal reps are not a top-set strength effort. Excluded here,
    // at the single row-ingestion gate, rather than re-checked at every
    // CAPABILITY_TYPES/STRUCTURE_TYPES read site below.
    const evidenceClass = r.evidenceClass ?? r.evidence_class ?? null;
    if (evidenceClass != null) continue;
    const weight = num(r.weight);
    const reps = num(r.actualReps ?? r.actual_reps ?? r.reps);
    // Malformed-row exclusion: non-finite/negative weight, non-finite/non-positive reps.
    if (weight == null || weight < 0) continue;
    if (reps == null || reps <= 0) continue;
    const tMin = num(r.targetRepsMin ?? r.target_reps_min);
    const tMax = num(r.targetRepsMax ?? r.target_reps_max);
    const createdAt = num(r.createdAt ?? r.created_at) || 0;
    const rawPos = num(r.setNumber ?? r.set_number ?? r.pos);
    rows.push({
      pos: rawPos != null && rawPos > 0 ? rawPos : null,
      weight, reps, setType, createdAt,
      targetRepsMin: tMin, targetRepsMax: tMax,
    });
  }
  // Determinism (Stage 14): sort by createdAt so row ORDER in the raw input
  // never matters, only identity/timestamp does.
  rows.sort((a, b) => (a.createdAt - b.createdAt) || 0);
  const used = new Set(rows.filter((r) => r.pos != null).map((r) => r.pos));
  let nextAuto = 1;
  const working = rows.map((r) => {
    if (r.pos != null) return { pos: r.pos, weight: r.weight, reps: r.reps, setType: r.setType };
    while (used.has(nextAuto)) nextAuto++;
    used.add(nextAuto);
    return { pos: nextAuto++, weight: r.weight, reps: r.reps, setType: r.setType };
  }).sort((a, b) => a.pos - b.pos);
  const bandSample = rows.find((r) => r.targetRepsMin != null && r.targetRepsMax != null);
  return {
    working,
    band: bandSample ? { min: bandSample.targetRepsMin, max: bandSample.targetRepsMax } : null,
  };
}

// Returns from a break, read from the dates: more than LAYOFF_DAYS between one
// session and the next, the same day count isLayoff reads, over every session
// given (a recovery week or another rep range is training, so it fills a gap).
//
// The return belongs to the first session the coach can learn from (`teaches`:
// this rep range, not a recovery week), which is marked `afterBreak`. A session
// after the break that does not teach is marked `sinceBreak` and does not use the
// return up. If none has taught yet, today is the return: `waitingDays`.
function markReturnsFromBreak(sessions, now) {
  const marked = sessions.map((s) => ({ ...s }));
  let prev = null;
  let taught = false;
  let waitingDays = 0;
  for (const s of marked.filter((x) => x.at > 0 && x.at <= now).sort((a, b) => a.at - b.at)) {
    const days = prev == null ? 0 : Math.floor((s.at - prev) / (24 * 60 * 60 * 1000));
    if (days > LAYOFF_DAYS && taught) waitingDays = Math.max(waitingDays, days);
    prev = s.at;
    if (s.teaches) {
      if (waitingDays) s.afterBreak = true;
      waitingDays = 0;
      taught = true;
    } else if (waitingDays) s.sinceBreak = true;
  }
  return { marked, waitingDays };
}

/**
 * PURE assembler (design §9.1). Takes already-fetched raw rows and returns
 * the evidence packet. Applies §8 comparability: eligibility (row-level,
 * above), band-overlap re-basing (>=50% of today's band width), the 45-day
 * recency bound, deload-session exclusion, and malformed-row exclusion.
 * Sessions that fail band-overlap or recency stay IN `history` (marked
 * `comparable: false`) so the reference row can still show real history
 * (Law A: never fabricate, never hide) — they are only excluded from
 * progression LEARNING, which every internal helper reads via
 * `history.filter(s => s.comparable)`. Deload sessions are the one true
 * exclusion (§8.5: "excluded from progression evidence", not reference-only).
 * A session with zero raw rows for this exercise (rather than zero VALID
 * rows) is not created in the first place by the caller, so `history.length
 * === 0` reliably means "this exercise has no logged history at all" -
 * exactly the FIRST_TIME_BAND condition; a session that exists but is all
 * malformed/incomparable still counts as "history exists" (INSUFFICIENT_
 * EVIDENCE, not FIRST_TIME_BAND — scenario 44 vs scenario 1/2).
 * A raw session may carry `eased: true`: its weights were lowered on purpose, by the
 * lifter's readiness answer or their choice to ease back in. It stays in `history`;
 * the resolver decides from the session before it (setEasedAside). A caller therefore
 * reads three sessions that are neither eased nor from a recovery week, up to six in all.
 * `shortened: true` (database.stampShortenedSessions) says the person left out some of this
 * lift's sets that day by choice: no raise comes from it (openingLoadFor).
 * Never throws on garbage input.
 */
export function assembleEvidencePacket(input) {
  try {
    const {
      exercise = {},
      prescription = {},
      senior = {},
      rawHistory = [],
      rawToday = [],
      overrideLoad = null,
      overrideReps = null,
      now: nowInput,
    } = input || {};
    // Pure: never reads the clock. A caller that omits `now` gets the most
    // CONSERVATIVE fallback (effectively "infinitely far in the future"), so
    // every session reads as stale/reference-only rather than silently
    // treating unknown-age history as fresh comparable evidence.
    const now = Number.isFinite(nowInput) ? nowInput : Number.MAX_SAFE_INTEGER;

    const exerciseId = exercise?.id ?? null;
    const repsMinIn = num(prescription?.repsMin);
    const repsMaxIn = num(prescription?.repsMax);
    const repsMin = repsMinIn != null ? repsMinIn : 8;
    const repsMax = repsMaxIn != null ? Math.max(repsMaxIn, repsMin) : Math.max(12, repsMin);
    const todayBand = { min: repsMin, max: repsMax };

    // A session whose raw rows are ALL tagged for a DIFFERENT exercise id
    // never belongs to this exercise's history at all (comparability rule
    // §8.1) — it is dropped before normalisation, not merely filtered down
    // to zero working rows. That distinction matters: a session that
    // genuinely belongs here but is all malformed/ineligible still counts
    // as "this exercise has history" (INSUFFICIENT_EVIDENCE, scenario 44);
    // a session that never belonged here at all must not count as history
    // for THIS exercise (scenario 41's superset non-cross-pollination).
    const belongsToExercise = (raw) => {
      if (exerciseId == null) return true;
      const rowsRaw = Array.isArray(raw) ? raw : (Array.isArray(raw?.sets) ? raw.sets : []);
      if (!rowsRaw.length) return true; // nothing to disqualify it on
      return rowsRaw.some((r) => {
        const rid = r?.exerciseId ?? r?.exercise_id;
        return rid == null || rid === exerciseId;
      });
    };

    const normalizedSessions = (Array.isArray(rawHistory) ? rawHistory : [])
      .filter(belongsToExercise)
      .map((raw) => {
        const rowsRaw = Array.isArray(raw) ? raw : (Array.isArray(raw?.sets) ? raw.sets : []);
        const meta = Array.isArray(raw) ? {} : (raw || {});
        const { working, band } = normalizeWorkingRows(rowsRaw, exerciseId);
        const at = num(meta.at ?? meta.startedAt ?? meta.started_at)
          ?? rowsRaw.reduce((m, r) => Math.max(m, num(r?.createdAt ?? r?.created_at) || 0), 0);
        let diff = meta.difficulty ?? meta.sessionDifficulty ?? meta.session_difficulty;
        diff = diff == null ? null : Number(diff);
        if (!Number.isFinite(diff) || diff < 1 || diff > 5) diff = null;
        const isDeload = !!(meta.isDeload ?? meta.is_deload);
        // Engine review 2026-12-24 (4.7): moderate or significant joint pain on the
        // session, or on any of this exercise's own sets.
        const jointFlag = [meta.jointDiscomfort ?? meta.joint_discomfort, ...rowsRaw.map((r) => r?.jointDiscomfort ?? r?.joint_discomfort)]
          .some((v) => (num(v) ?? 0) >= JOINT_FLAG_AT);
        // CC30 (section 7 matrix): a session the caller stamped as trained
        // under a capability episode stays VISIBLE history but is never
        // comparable learning evidence. Neutral provenance field only -
        // this module remains capability-blind.
        const capabilityConstrained = !!meta.capabilityConstrained;
        // T6: the reps-in-reserve target of the session's block week (stored on its week row), when the caller knows it.
        const weekRirRaw = meta.weekRir ?? meta.week_rir;
        const weekRir = Number.isFinite(Number(weekRirRaw)) && weekRirRaw != null && weekRirRaw !== '' ? Number(weekRirRaw) : null;
        return { at: at || 0, difficulty: diff, weekRir, isDeload, capabilityConstrained, ...(jointFlag ? { jointFlag } : {}), ...(meta.eased === true ? { eased: true } : {}), ...(meta.shortened === true ? { shortened: true } : {}), band: band ?? todayBand, working };
      });

    const anyEased = normalizedSessions.some((s) => s.eased);
    if (anyEased) {
      // An eased session next to a recovery week: "last time" and "the session before it" are not said of it.
      const byDate = [...normalizedSessions].sort((a, b) => b.at - a.at);
      byDate.forEach((s, i) => { if (s.eased && (byDate[i - 1]?.isDeload || byDate[i + 1]?.isDeload)) s.besideRecovery = true; });
    }
    // Recovery weeks never teach, but pain reported in the latest session still counts when it was one.
    const newest = normalizedSessions.reduce((m, s) => (s.working.length && s.at <= now && !(m?.at >= s.at) ? s : m), null);
    const lifted = newest?.isDeload && (newest.jointFlag || senior?.isDeload)
      ? topLoadAndReps({ ...newest, assisted: (exercise?.loadSemantics ?? exercise?.load_semantics) === 'assisted' })?.W : null;
    const soreRecovery = lifted > 0 && newest.jointFlag ? { weight: lifted } : null;
    const { marked, waitingDays } = markReturnsFromBreak(normalizedSessions.map((s) => {
        const overlapWidth = Math.max(0, Math.min(s.band.max, todayBand.max) - Math.max(s.band.min, todayBand.min));
        const todayWidth = todayBand.max - todayBand.min;
        const bandOk = todayWidth > 0
          ? (overlapWidth / todayWidth) >= 0.5
          : (s.band.min === todayBand.min && s.band.max === todayBand.max);
        // Campaign 21 temporal finding 6: the recency bound must reject
        // FUTURE-dated sessions too - a clock-skewed row would otherwise
        // produce a negative gap that trivially passes the recent check.
        const recentOk = s.at > 0 && s.at <= now && (now - s.at) <= FORTY_FIVE_DAYS_MS;
        const teaches = bandOk && s.working.length > 0 && !s.capabilityConstrained && !s.isDeload;
        // `stale`: too old to work from, said of a session in another rep range (this range
        // has pastWindow). Read only when an eased session is looked past.
        return { ...s, teaches, comparable: teaches && recentOk, ...(anyEased && !teaches && !recentOk ? { stale: true } : {}) };
    }), now);
    const readSessions = marked
      .filter((s) => !s.isDeload) // §8.5: deload sessions never enter history at all
      // `pastWindow`: left out for its age alone. It never teaches, but it still says
      // what was lifted before a break (preBreakLoad).
      .map(({ teaches, ...s }) => ({ ...s, ...(teaches && !s.comparable && s.at > 0 && s.at <= now ? { pastWindow: true } : {}) }))
      .sort((a, b) => b.at - a.at);
    // The coach learns from the latest three. Any the caller read beyond them say what
    // was lifted before a break (preBreakLoad), and take the place of a session set
    // aside as eased (setEasedAside).
    const historySessions = readSessions.slice(0, 3);
    const older = readSessions.slice(3);

    const { working: todayWorking } = normalizeWorkingRows(
      Array.isArray(rawToday) ? rawToday : [],
      exerciseId,
    );

    // Nothing since the break has taught the coach, so today is still the return
    // and is eased by the length of that break. The load it eases must be one from
    // before the break, or the easing would be taken off twice.
    const daysSinceLast = num(senior?.layoffDays);
    const firstBack = waitingDays > (daysSinceLast ?? 0)
      && (historySessions.some((s) => s.comparable) || !!(historySessions[0] && !historySessions[0].sinceBreak));

    const readinessTweak = senior?.readinessTweak ?? null;
    const derivedReEntry = !!(readinessTweak && readinessTweak.reduces
      && readinessTweak.because === 'athlete_reentry_choice');
    const derivedReadinessCut = !!(readinessTweak && readinessTweak.reduces
      && readinessTweak.because !== 'athlete_reentry_choice');

    return {
      exercise: {
        id: exerciseId,
        exerciseType: exercise?.exerciseType ?? 'weight_reps',
        category: exercise?.category ?? 'compound',
        // A1: carried so the increment resolver can snap a kettlebell to the
        // next real bell size. Additive and optional - a caller that omits it
        // gets exactly the previous behaviour.
        equipmentCategory: readEquipmentCategory(exercise),
        incrementKg: num(exercise?.incrementKg),
        // Optional: the person's bar in kilograms (20 when absent).
        ...(num(exercise?.barKg) > 0 ? { barKg: num(exercise.barKg) } : {}),
        // 3.8: what the logged weight means ('assisted' inverts the direction).
        loadSemantics: exercise?.loadSemantics ?? exercise?.load_semantics ?? null,
        units: exercise?.units === 'lbs' ? 'lbs' : 'kg',
        // Optional: the unit the plates are in ('kg' | 'lbs'); stored loads stay kilograms.
        ...(exercise?.loadUnits ? { loadUnits: exercise.loadUnits === 'lbs' ? 'lbs' : 'kg' } : {}),
      },
      prescription: {
        repsMin, repsMax,
        targetSets: num(prescription?.targetSets),
        startingWeight: num(prescription?.startingWeight),
        goal: prescription?.goal ?? null,
      },
      senior: {
        isDeload: !!senior?.isDeload,
        deloadTargets: Array.isArray(senior?.deloadTargets) ? senior.deloadTargets : null,
        blockFinished: !!senior?.blockFinished,
        readinessTweak,
        layoffDays: firstBack ? waitingDays : daysSinceLast,
        ...(firstBack ? { firstBack: true } : {}),
        reEntryEaseActive: senior?.reEntryEaseActive != null ? !!senior.reEntryEaseActive : derivedReEntry,
        readinessReductionActive: senior?.readinessReductionActive != null
          ? !!senior.readinessReductionActive : derivedReadinessCut,
      },
      history: historySessions,
      ...(older.length ? { older } : {}),
      ...(soreRecovery ? { soreRecovery } : {}),
      ...(lifted > 0 && senior?.isDeload ? { recoveryLifted: lifted } : {}),
      // Register D227 (spec E1): the authored plan's progression context
      // ({ phase, kind, repsFirst, increment }), or null for every other plan.
      authored: normalizeAuthored(input?.authored),
      today: {
        working: todayWorking,
        overrideLoad: num(overrideLoad),
        overrideReps: num(overrideReps),
      },
    };
  } catch (_e) {
    // Robustness requirement: never throw on garbage input. Fall back to a
    // minimal, valid, first-time-shaped packet.
    return {
      exercise: {
        id: null, exerciseType: 'weight_reps', category: 'compound',
        equipmentCategory: null, incrementKg: null, units: 'kg',
      },
      prescription: { repsMin: 8, repsMax: 12, targetSets: null, startingWeight: null, goal: null },
      senior: {
        isDeload: false, deloadTargets: null, blockFinished: false, readinessTweak: null,
        layoffDays: null, reEntryEaseActive: false, readinessReductionActive: false,
      },
      history: [],
      today: { working: [], overrideLoad: null, overrideReps: null },
    };
  }
}

/**
 * The thin async IO seam (design §19). Fetches getLastNWorkoutSets (three sessions that were not eased, six at most) and,
 * for each returned session, getWorkoutById (for its startedAt + the
 * previous session's difficulty rating) — the two calls the design names —
 * then hands off to assembleEvidencePacket for ALL decision logic. Lazy-
 * requires database.js (house convention: avoids a static import cycle and
 * keeps this pure module's own import graph free of native modules).
 *
 * Each session also reads its block-week row, for the week's effort target and
 * for whether it was a recovery week (§8.5: those sessions never enter history).
 */
const SESSIONS_READ_AT_MOST = 6;
export async function buildEvidencePacket({
  exerciseId,
  currentWorkoutId,
  exercise = {},
  prescription = {},
  senior = {},
  rawToday = [],
  overrideLoad = null,
  overrideReps = null,
  now = Date.now(),
  authored = null,
} = {}) {
  // eslint-disable-next-line global-require
  const { getLastNWorkoutSets, getWorkoutById, getMesocycleWeekById, stampCapabilityConstrainedSessions, stampShortenedSessions } = require('./database');
  let sessionsRaw = [];
  try {
    sessionsRaw = await getLastNWorkoutSets(exerciseId, currentWorkoutId, SESSIONS_READ_AT_MOST);
  } catch (_e) {
    sessionsRaw = [];
  }
  const rawHistory = [];
  let counted = 0; // an eased session does not use up one of the three
  for (const sets of sessionsRaw || []) {
    if (counted === 3) break;
    const workoutId = sets?.[0]?.workoutId ?? sets?.[0]?.workout_id ?? null;
    let workout = null;
    if (workoutId != null) {
      try {
        workout = await getWorkoutById(workoutId);
      } catch (_e) {
        workout = null;
      }
    }
    // T6: the reps-in-reserve target of that session's block week, read from the week row
    // the workout already points at (no new storage). Unknown stays null.
    let weekRir = null;
    let isDeload = false;
    const weekRowId = workout?.mesocycleWeekId ?? workout?.mesocycle_week_id ?? null;
    if (weekRowId) {
      try {
        const wkRow = await getMesocycleWeekById(weekRowId);
        const r = wkRow?.rir_target ?? wkRow?.rirTarget;
        weekRir = r == null || !Number.isFinite(Number(r)) ? null : Number(r);
        isDeload = !!(wkRow?.is_deload ?? wkRow?.isDeload);
      } catch (_e) {
        weekRir = null;
      }
    }
    // The one readiness answer that lowers the weights (sessionAdjustments READINESS_RULES).
    const eased = (workout?.preWorkoutIntent ?? workout?.pre_workout_intent) === 'below_par';
    if (!eased) counted += 1;
    rawHistory.push({
      at: workout?.startedAt ?? workout?.started_at ?? null,
      difficulty: workout?.sessionDifficulty ?? workout?.session_difficulty ?? null,
      jointDiscomfort: workout?.jointDiscomfort ?? workout?.joint_discomfort ?? null,
      weekRir,
      isDeload,
      eased,
      sets,
    });
  }
  // CC30: the storage layer stamps sessions trained under a capability
  // episode; the pure assembler reads only the stamp. userId comes off
  // the set rows themselves (this wrapper's signature is unchanged).
  let stampedHistory = rawHistory;
  try {
    const rowUserId = sessionsRaw?.[0]?.[0]?.userId ?? sessionsRaw?.[0]?.[0]?.user_id ?? null;
    if (rowUserId) {
      stampedHistory = await stampCapabilityConstrainedSessions(rowUserId, exerciseId, rawHistory);
    }
  } catch (_e) { stampedHistory = rawHistory; }
  try {
    stampedHistory = await stampShortenedSessions(exerciseId, stampedHistory) ?? stampedHistory;
  } catch (_e) { /* best effort: no stamp */ }
  return assembleEvidencePacket({
    exercise: { id: exerciseId, ...exercise },
    prescription,
    senior,
    rawHistory: stampedHistory,
    rawToday,
    overrideLoad,
    overrideReps,
    now,
    // D227 E1: the authored plan's progression context, when the caller has one.
    authored,
  });
}

// D227 E1: the authored context a packet may carry, or null.
function normalizeAuthored(a) {
  if (!a || typeof a !== 'object') return null;
  const phase = typeof a.phase === 'string' ? a.phase : null;
  if (!phase) return null;
  const increment = Number(a.increment);
  return {
    phase,
    kind: a.kind === 'isolation' ? 'isolation' : 'compound',
    repsFirst: a.repsFirst === true,
    ...(Number.isFinite(increment) && increment > 0 ? { increment } : {}),
  };
}

// ── resolveSetPrescription internals ───────────────────────────────────────

function normalizePosition(position) {
  if (typeof position === 'number') return { index: position, setType: 'straight', evidenceClass: null };
  const index = Number.isFinite(position?.index) ? position.index : 1;
  return {
    index,
    setType: position?.setType ?? 'straight',
    // EL-7/EL-10: the position CURRENTLY being prescribed, when it sits
    // inside a circuit group or on a ballistic exercise. Read defensively;
    // absent for every non-campaign caller.
    evidenceClass: position?.evidenceClass ?? position?.evidence_class ?? null,
  };
}

/**
 * Engine review 2026-12-24 (4.7): one mistyped load must not become the next
 * suggestion. A load is left out of the evidence when it is more than three
 * times the best of every other session (however many sets repeat it: the next
 * box fills in from the last), or when it is a single set more than one and a
 * half times both the best of the other comparable sessions and every other set
 * that day. With nothing to compare against it stays. Two sessions at a new load
 * vouch for each other, so a real jump is believed the next time it is done. The
 * sets as logged stay on the session (`logged`) for the reference row.
 */
const LONE_LOAD_FACTOR = 1.5;
function withoutMistypedEvidence(history) {
  if (history.some((s) => s.assisted || s.logged)) return history;
  const best = (sets) => sets.reduce((m, w) => Math.max(m, w.weight), 0);
  return history.map((s, i) => {
    const others = history.filter((_, j) => j !== i);
    const anyBest = best(others.flatMap((o) => o.working));
    const comparableBest = best(others.filter((o) => o.comparable).flatMap((o) => o.working));
    // Best coach 5.2 item 3 (D276): nor does a heavy single done before the real sets.
    const sets = withoutHeavySingle(s.working, s.band);
    const working = sets.filter((w) => {
      const rest = s.working.filter((x) => x !== w);
      if (anyBest > 0 && w.weight > anyBest * MISTYPED_LOAD_FACTOR) return false;
      if (rest.length < 2 && !(comparableBest > 0)) return true;
      const lone = rest.every((x) => w.weight > x.weight * LONE_LOAD_FACTOR);
      return !(lone && w.weight > (comparableBest > 0 ? comparableBest * LONE_LOAD_FACTOR : best(rest) * MISTYPED_LOAD_FACTOR));
    });
    return working.length === s.working.length ? s
      : { ...s, working, logged: s.working, comparable: s.comparable && working.length > 0 };
  });
}

/**
 * A session whose weights were lowered on purpose (`eased`) is not evidence of what
 * the lifter can do, so it is set aside and the decision is made from the session
 * before it: due 102.5 kg, one tired day at 95 kg, then 102.5 kg again.
 *
 * It is set aside only when all of these hold; otherwise the ordinary rules read it:
 *   - no working set fell below its range, and no joint pain was reported on it;
 *   - its top load was easier than the one then due. A lifter who answered "below
 *     par" and lifted the full weight anyway has shown that weight;
 *   - it is not the first session back after a break (`afterBreak`): that one is light
 *     because of the break, and the climb back starts from it;
 *   - the most recent session before it that is not set aside is inside the 45-day
 *     evidence limit. The engine never reaches past that limit for an older weight.
 * A session set aside does not use up one of the three the coach learns from: the next
 * one read takes its place. It has already counted as training in markReturnsFromBreak,
 * so setting it aside never makes a break. Sessions come newest first; so do the ones set aside.
 */
function setEasedAside(history, older, { exercise, authored }) {
  const all = [...history, ...(older ?? [])];
  // Reps only: no weight was lowered. Every session eased: the ordinary rules read them.
  if (exercise.exerciseType === 'reps_only' || !all.some((s) => s.eased)) return { history, older, easedAside: [] };
  const inRange = (s) => s.comparable || !!s.pastWindow;
  const sameRange = (a, b) => (inRange(a) || inRange(b) ? inRange(a) && inRange(b)
    : a.band.min === b.band.min && a.band.max === b.band.max);
  const tooOld = (s) => (inRange(s) ? !s.comparable : !!s.stale);
  const opts = loadOptions({ exercise, authored });
  const aside = new Set();
  const noBase = new Set(); // eased, with nothing recent enough before them: ordinary evidence
  for (let i = all.length - 1; i >= 0; i -= 1) {
    const s = all[i];
    if (!s.eased || s.afterBreak || s.jointFlag || !s.working.length || !noSetMissed(s)) continue;
    const peers = all.filter((x) => x.working.length && sameRange(x, s));
    const before = peers.filter((x) => all.indexOf(x) > i && !aside.has(x));
    const base = before.find((x) => !noBase.has(x));
    if (!base || tooOld(base) || !peers.some((x) => !x.eased)) { noBase.add(s); continue; }
    const done = topLoadAndReps(s)?.W;
    const then = { exercise: { ...exercise, ...(poundsOnRecord(before, null, exercise) ? { poundLoaded: true } : {}) }, history: before.slice(0, 3), older: before.slice(3) };
    // In kilograms the target of that day is the smaller of the sum and the weight it is loaded as: older builds asked
    // for the sum itself.
    const asked = openingLoadFor(then, then.history.filter((x) => !tooOld(x)), s.band, opts);
    const due = !kilogramKit(then.exercise) || asked.weight == null ? asked.weight
      : (opts.assisted ? Math.max : Math.min)(asked.weight, loadTarget(asked.weight, then, asked.rounding));
    // A pound weight never matches a kilogram target exactly: a quarter of its smallest step is not an easing.
    const pounds = exercise.units === 'lbs' ? LOADABLE_STEP_LBS / 4 : (loadsInPounds(done, then.exercise) ? (LOADABLE_STEP_LBS / 4) * KG_PER_LB : 0);
    const slack = Math.max(2e-3, pounds);
    const did = poundTarget(done, then); // the target is a pound weight, so what was done is read as one too
    if (due > 0 && (opts.assisted ? did > due + slack : did < due - slack)) aside.add(s);
  }
  if (!aside.size) return { history, older, easedAside: [] };
  const kept = all.filter((s) => !aside.has(s));
  return {
    history: kept.slice(0, 3),
    older: kept.length > 3 ? kept.slice(3) : null,
    easedAside: all.filter((s) => aside.has(s)),
  };
}

// Which plates a climb and an easing round to: a weight logged in pounds says so for the
// whole session, however a later one was rounded. The caller's own `loadUnits` wins.
function poundsOnRecord(history, older, exercise) {
  if (exercise?.units === 'lbs' || exercise?.loadUnits) return false;
  return [topLoadAndReps(history[0])?.W, preBreakLoad({ history, older })].some((kg) => loadsInPounds(kg, null));
}

/**
 * The packet the decision is made from: the same one, or, when an eased session was set
 * aside, the packet without it plus `easedAside`. For a reader that looks at `history`
 * itself (askForFeedback/reasons.js), so that it reads what the resolver read.
 */
export function decisionEvidence(packet) {
  const p = normalizePacket(packet);
  return p.easedAside ? p : packet;
}

// Defensive re-normalisation so resolveSetPrescription is robust to
// hand-built test packets, not only ones that passed through
// assembleEvidencePacket. Does NOT re-run comparability filtering (that is
// assembleEvidencePacket's job) — only fills gaps/coerces types.
function normalizePacket(packet) {
  const p = packet || {};
  const repsMin = Number.isFinite(p.prescription?.repsMin) ? p.prescription.repsMin : 8;
  const repsMaxRaw = Number.isFinite(p.prescription?.repsMax) ? p.prescription.repsMax : Math.max(12, repsMin);
  const repsMax = Math.max(repsMaxRaw, repsMin);
  const assisted = p.exercise?.loadSemantics === 'assisted';
  const clean = (sessions) => (Array.isArray(sessions) ? sessions : []).map((s) => ({
    ...(assisted ? { assisted } : {}),
    ...(s?.jointFlag ? { jointFlag: true } : {}),
    ...(s?.afterBreak ? { afterBreak: true } : {}),
    ...(s?.sinceBreak ? { sinceBreak: true } : {}),
    ...(s?.pastWindow ? { pastWindow: true } : {}),
    ...(s?.eased ? { eased: true } : {}),
    ...(s?.shortened ? { shortened: true } : {}),
    ...(s?.besideRecovery ? { besideRecovery: true } : {}),
    ...(s?.stale ? { stale: true } : {}),
    ...(Array.isArray(s?.logged) ? { logged: s.logged } : {}),
    at: Number.isFinite(s?.at) ? s.at : 0,
    difficulty: Number.isFinite(s?.difficulty) ? s.difficulty : null,
    weekRir: Number.isFinite(s?.weekRir) ? s.weekRir : null,
    comparable: !!s?.comparable,
    band: (s?.band && Number.isFinite(s.band.min) && Number.isFinite(s.band.max))
      ? s.band : { min: repsMin, max: repsMax },
    working: (Array.isArray(s?.working) ? s.working : [])
      .filter((w) => w && Number.isFinite(w.pos) && Number.isFinite(w.weight) && Number.isFinite(w.reps))
      .map((w) => ({ pos: w.pos, weight: w.weight, reps: w.reps, setType: w.setType ?? 'straight' }))
      .sort((a, b) => a.pos - b.pos),
  }));
  const historyRead = withoutMistypedEvidence(clean(p.history));
  const olderRead = Array.isArray(p.older) && p.older.length
    ? withoutMistypedEvidence([...clean(p.history), ...clean(p.older)]).slice(historyRead.length) : null;
  // The heaviest load on record: a load over MISTYPED_LOAD_FACTOR times it today is a slip too.
  const bestLogged = assisted ? 0 : historyRead.reduce((m, s) => s.working.reduce((x, w) => Math.max(x, w.weight), m), 0);
  const believable = (kg) => !(bestLogged > 0 && kg > bestLogged * MISTYPED_LOAD_FACTOR);
  const authored = normalizeAuthored(p.authored);
  const exercise = {
    id: p.exercise?.id ?? null,
    exerciseType: p.exercise?.exerciseType ?? 'weight_reps',
    category: p.exercise?.category ?? 'compound',
    equipmentCategory: readEquipmentCategory(p.exercise),
    incrementKg: Number.isFinite(p.exercise?.incrementKg) ? p.exercise.incrementKg : null,
    ...(p.exercise?.barKg > 0 ? { barKg: p.exercise.barKg } : {}),
    ...(assisted ? { loadSemantics: 'assisted' } : {}),
    units: p.exercise?.units === 'lbs' ? 'lbs' : 'kg',
    ...(p.exercise?.loadUnits ? { loadUnits: p.exercise.loadUnits } : {}),
    ...(authored ? { ownSteps: true } : {}),
  };
  const { history, older, easedAside } = setEasedAside(historyRead, olderRead, { exercise, authored });
  // Already set aside by an earlier pass over the same packet: kept for the words and the reference row.
  const aside = [...easedAside, ...(Array.isArray(p.easedAside) ? clean(p.easedAside) : [])];
  if (poundsOnRecord(history, older, exercise)) exercise.poundLoaded = true;
  return {
    exercise,
    prescription: {
      repsMin, repsMax,
      startingWeight: Number.isFinite(p.prescription?.startingWeight) ? p.prescription.startingWeight : null,
    },
    senior: {
      isDeload: !!p.senior?.isDeload,
      deloadTargets: Array.isArray(p.senior?.deloadTargets) ? p.senior.deloadTargets : null,
      blockFinished: !!p.senior?.blockFinished,
      readinessTweak: p.senior?.readinessTweak ?? null,
      layoffDays: Number.isFinite(p.senior?.layoffDays) ? p.senior.layoffDays : null,
      ...(p.senior?.firstBack ? { firstBack: true } : {}),
      reEntryEaseActive: !!p.senior?.reEntryEaseActive,
      readinessReductionActive: !!p.senior?.readinessReductionActive,
    },
    history,
    ...(older ? { older } : {}),
    ...(p.recoveryLifted > 0 ? { recoveryLifted: p.recoveryLifted } : {}),
    ...(p.soreRecovery?.weight > 0 ? { soreRecovery: { weight: p.soreRecovery.weight } } : {}),
    ...(aside.length ? { easedAside: aside } : {}),
    authored,
    today: {
      ...(assisted ? { assisted } : {}),
      working: (Array.isArray(p.today?.working) ? p.today.working : [])
        .filter((w) => w && Number.isFinite(w.pos) && Number.isFinite(w.weight) && Number.isFinite(w.reps) && believable(w.weight))
        .map((w) => ({ pos: w.pos, weight: w.weight, reps: w.reps, setType: w.setType ?? 'straight' }))
        .sort((a, b) => a.pos - b.pos),
      overrideLoad: Number.isFinite(p.today?.overrideLoad) && believable(p.today.overrideLoad) ? p.today.overrideLoad : null,
      overrideReps: Number.isFinite(p.today?.overrideReps) ? p.today.overrideReps : null,
    },
  };
}

// The factual same-position value from the single most recent history
// session, REGARDLESS of comparability (Law A: the reference row is never
// fabricated and never hidden just because the session wasn't comparable).
function referenceFor(history, posIndex) {
  const list = Array.isArray(history) ? history : [];
  if (!list.length) return null;
  const set = (list[0].logged || list[0].working || []).find((w) => w.pos === posIndex);
  return set ? { weight: set.weight, reps: set.reps } : null;
}

function resolveConfidence({ comparableHistory, today, provenance }) {
  if (provenance === PROVENANCE.SENIOR_RECOVERY_HOLD) return 'high';
  if (provenance === PROVENANCE.USER_CHOICE_RESPECTED) return 'high';
  if (provenance === PROVENANCE.FIRST_TIME_BAND) return 'low';
  if (provenance === PROVENANCE.INSUFFICIENT_EVIDENCE) return 'low';
  const usable = discountOutliers(comparableHistory || []);
  const hasToday = !!(today?.working?.length);
  if (usable.length === 0) return hasToday ? 'medium' : 'low';
  if (usable.length === 1) return 'medium';
  const a = topLoadAndReps(usable[0]);
  const b = topLoadAndReps(usable[1]);
  if (a && b) {
    const ca = classifyReps(a.R_top, usable[0].band);
    const cb = classifyReps(b.R_top, usable[1].band);
    if (ca !== cb) return 'medium';
  }
  return 'high';
}

// G2 / item 17 (owner 2026-10-20): a layoff is MORE than 14 days since the
// exercise was last logged (was 7), so a once-a-week lift whose day drifts
// by a day or two is never cut. Integer day count, same `floor` the screen
// uses, so 14 days is still not a layoff and 15 is.
export const LAYOFF_DAYS = 14;
function isLayoff(senior) {
  return Number.isFinite(senior?.layoffDays) && senior.layoffDays > LAYOFF_DAYS;
}

// T5 (elite coaching standards round one, 2026-12-20; lead ruling): a return is
// graded by the length of the break and is never more aggressive than the flat
// 0.90 it replaces. 15-28 days: load x0.90 (as before). 29-56 days: load x0.85
// and one set fewer per exercise (never below two) for the first session back.
// Over 56 days: load x0.80 and the same one set fewer. ONE table: the resolver
// below reads the load factor. The set step is not applied anywhere yet: the
// logger only knows days per exercise, so a per-session set trim would tell
// people who train every week that they have been away. (reEntryCheck.js stays a pure
// question-asker: its law forbids computing a load or a set count.)
export const LAYOFF_LOAD_FLOOR = 0.8; // no easing asks for less than this share of the load, rounding to a loadable weight included. Two exceptions: a bell with no other between it and the floor steps to the one below, and the longest breaks (layoffTier past 90 days) have a lower share of their own
export function layoffTier(days) {
  if (days === null || days === undefined || days === '') return { tier: 0, loadFactor: 1, setDelta: 0 };
  const d = Number(days);
  if (!Number.isFinite(d) || d <= LAYOFF_DAYS) return { tier: 0, loadFactor: 1, setDelta: 0 };
  if (d <= 28) return { tier: 1, loadFactor: 0.9, setDelta: 0 };
  if (d <= 56) return { tier: 2, loadFactor: 0.85, setDelta: -1 };
  if (d <= 90) return { tier: 3, loadFactor: LAYOFF_LOAD_FLOOR, setDelta: -1 };
  // Best coach 5.2 item 1 (D276): past three months 25% lighter, past six months 30%.
  return { tier: 4, loadFactor: d <= 180 ? 0.75 : 0.7, setDelta: -1 };
}

// §9.3 step 4: the working load for TODAY, in precedence order (user
// override > today's evidence with adjustWeaker/adjustStronger >
// nextSessionOpeningLoad). `sessionDriven: true` marks that an EXPLICIT
// today-evidence event fired (weaker/stronger/layoff/blockFinished/user
// override) — structure (§13) is skipped in that case because current-
// session evidence (§7 hierarchy tier 3) outranks stable structure (tier 4).

/**
 * The load last lifted in this rep range before the latest break, while a session
 * from before it is still among those read (one past the 45-day window counts: it
 * is still what was lifted, and so does one in `older`, read but too far back to
 * learn from). Null when there was no break, when that session has left, or when the
 * load has been matched in range since.
 */
export function preBreakLoad(packet) {
  const read = [...(packet?.history ?? []), ...(packet?.older ?? [])].filter((s) => s.comparable || s.pastWindow);
  const back = read.findIndex((s) => s.afterBreak);
  if (back < 0) return null;
  const before = read.slice(back + 1);
  const earlier = before.findIndex((s) => s.afterBreak); // an earlier break ends the stretch
  const top = topLoadAndReps(discountOutliers(earlier < 0 ? before : before.slice(0, earlier + 1))[0]);
  if (!top || !(top.W > 0)) return null;
  const matched = read.slice(0, back + 1).some((s) => {
    const done = topLoadAndReps(s);
    if (!done) return false;
    // In pounds, 220 lb matches a 100 kg (220.5 lb) lift from before: it is what that weight is asked for as.
    // In kilograms a 101 kg lift on a bar is matched by the 100 it can be loaded as.
    const asked = loadTarget(top.W, packet, targetsInPounds(packet?.exercise) ? {} : { from: done.W, atMost: true });
    return (s.assisted ? done.W <= Math.max(top.W, asked) : done.W >= Math.min(top.W, asked)) && done.R_top >= s.band.min;
  });
  return matched ? null : top.W;
}

// Building back after a break. Strength returns quickly, so a step the ordinary
// rule has earned covers HALF the gap still left to the load from before the
// break, but never more than a tenth of that load. It is always a weight the lift
// can be loaded with, at least one loadable step up, and never past the old load.
// Holds and drops are untouched. Once that load is matched, or its session is no
// longer among those read, ordinary steps carry on.
const CLIMB_STEP_CAP = 0.1;

// The load being climbed from and the one before the break, or null when there is no climb.
function climbInProgress(packet, comparableHistory, { assisted }) {
  const old = preBreakLoad(packet);
  const from = topLoadAndReps(discountOutliers(comparableHistory)[0])?.W;
  return old != null && from > 0 && (assisted ? from > old : from < old) ? { old, from } : null;
}

function climbAfterBreak(opening, climb, packet, opts) {
  if (!climb || opening.provenance !== PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED) return opening;
  const { old, from } = climb;
  const { assisted } = opts;
  const pounds = loadsInPounds(from, packet.exercise);
  const grid = opts.units === 'lbs' ? LOADABLE_STEP_LBS : loadableStepKg(opts.incrementKg);
  const kit = pounds ? null : kilogramKit(packet.exercise);
  const next = (w) => {
    if (kit) return (assisted ? prevLoadable(kit, w) : nextLoadable(kit, w)) ?? 0;
    if (!pounds && opts.units !== 'lbs' && !assisted) {
      const bell = isKettlebell(opts.equipmentCategory) ? nextKettlebellLoadKg(w)
        : (isDumbbell(opts.equipmentCategory) ? nextDumbbellLoadKg(w) : null);
      if (bell != null) return bell;
    }
    // The next kettlebell, by its name in pounds: 26 lb, then 35 lb.
    if (pounds && !assisted && isKettlebell(opts.equipmentCategory)) return poundsToKg(Math.round(nextKettlebellLoadKg(w + 0.25) / KG_PER_LB));
    if (pounds) return poundsToKg(Math.max(0, assisted ? poundsBelow(w / KG_PER_LB) : poundsAbove(w / KG_PER_LB)));
    const steps = w / grid;
    return Math.max(0, (assisted ? Math.ceil(steps - 1e-3) - 1 : Math.floor(steps + 1e-3) + 1) * grid);
  };
  const most = Math.min(Math.abs(old - from) / 2, old * CLIMB_STEP_CAP);
  // The larger of that and the ordinary step, whichever loadable weight is at or under it.
  const furthest = Math.max(most, Math.abs(opening.weight - from));
  const reach = (kit && !assisted ? Math.min(furthest, from * (MOST_STEP - 1)) : furthest) + 1e-6;
  let L = next(from);
  for (let w = next(L); w > 0 && Math.abs(w - from) <= reach; w = next(w)) L = w;
  const top = kit ? loadTarget(old, packet, { from, atMost: true }) : old;
  return { ...opening, weight: (assisted ? Math.max : Math.min)(L, top), provenance: PROVENANCE.LOAD_ADVANCE_AFTER_BREAK };
}

const ADVANCES = new Set([PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED, PROVENANCE.LOAD_ADVANCE_AFTER_BREAK]);

const HOLDS = new Set([PROVENANCE.MATCH_LOAD_ADD_REP, PROVENANCE.HOLD_BUILDING_RANGE, PROVENANCE.HOLD_EFFORT_UNKNOWN, PROVENANCE.HOLD_EFFORT_VERY_HARD]);

// Joint pain reported the last time this exercise was done, a recovery week included.
const soreLast = (packet) => !!(packet.history[0]?.jointFlag || packet.soreRecovery);

/**
 * Joint pain last time, the first day back after a break and a finished block never ask for more than was lifted last:
 * today's heaviest set, or the latest session's. On an assistance machine that is never less help. Every unit and kit.
 * An authored plan keeps its own answers after a break and at the end of a block; joint pain comes before the plan.
 */
function noMoreThanLast(kg, packet) {
  if (kg == null || !(soreLast(packet) || (!packet.authored && (isLayoff(packet.senior) || packet.senior.blockFinished)))) return kg;
  const assisted = packet.exercise.loadSemantics === 'assisted';
  const today = packet.today.working.map((w) => w.weight);
  // Back in another rep range first: this range still returns from what was lifted in it before the break.
  const before = (!soreLast(packet) && packet.senior.firstBack && packet.history.find((s) => s.comparable)) || packet.history[0];
  const lifted = today.length ? (assisted ? Math.min(...today) : Math.max(...today))
    : packet.soreRecovery?.weight ?? topLoadAndReps(before)?.W;
  if (!(lifted > 0) || (assisted ? kg >= lifted : kg <= lifted)) return kg;
  // Kilograms lifted today stand as they are, unless it is a bar's plates or a pound weight that has to make them.
  return today.length && !targetsInPounds(packet.exercise) && kilogramKit(packet.exercise)?.kind !== 'bar' ? lifted : loadTarget(lifted, packet, { atMost: true });
}

/**
 * A recovery week's own target, never harder than the heaviest set of the latest session, one in the same recovery week
 * included (a session eased on purpose is looked past, as everywhere else). Sets that build up in weight keep doing so, unless today's were lighter than the plan: then today's heaviest
 * is the most the next one asks for. (An authored plan's recovery weights are its author's.)
 */
function recoveryTarget(kg, packet, latest) {
  const target = loadTarget(kg, packet, { atMost: true });
  if (packet.authored) return target;
  const assisted = packet.exercise.loadSemantics === 'assisted';
  const easierOf = assisted ? Math.max : Math.min;
  const heaviest = assisted ? Math.min : Math.max;
  const capped = (load, limit) => (limit > 0 && load > 0 && easierOf(load, limit) !== load ? loadTarget(limit, packet, { atMost: true }) : load);
  const last = packet.recoveryLifted ?? topLoadAndReps(latest)?.W;
  const planned = (load) => capped(loadTarget(load, packet, { atMost: true }), last);
  const today = packet.today.working;
  if (!today.length) return planned(kg);
  const rows = packet.senior.deloadTargets;
  const asked = heaviest(...today.map((_, i) => planned(rows[Math.min(i, rows.length - 1)]?.weight)).filter(Number.isFinite));
  const lifted = heaviest(...today.map((w) => w.weight));
  return Math.abs(asked - lifted) > 2e-3 && easierOf(asked, lifted) === lifted ? capped(planned(kg), lifted) : planned(kg);
}

// Engine review 2026-12-24 (4.7): joint pain reported the last time this exercise
// was done holds its load. Only an increase is stopped; a hold or a drop stands.
// D320: so does a lift that did fewer sets last time by choice (`shortened`). One good
// set is less evidence than the sets the plan asked for, so no raise comes from it.
function openingLoadFor(packet, comparableHistory, band, opts) {
  const climb = climbInProgress(packet, comparableHistory, opts);
  // Joint pain holds, rated or not; with no weight to step (reps only) there is nothing to climb.
  const climbing = !!climb && !soreLast(packet) && packet.exercise.exerciseType !== 'reps_only';
  let computed = climbAfterBreak(nextSessionOpeningLoad(comparableHistory, band, climbing ? { ...opts, climbing } : opts), climb, packet, opts);
  const usable = discountOutliers(comparableHistory);
  const source = usable[0];
  const last = topLoadAndReps(source);
  const top = last?.W;
  const up = opts.assisted ? -1 : 1;
  const way = ADVANCES.has(computed.provenance) ? up : (computed.provenance === PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS ? -up : 0);
  const kit = kilogramKit(packet.exercise);
  const pounds = stepsInPounds(packet.exercise);
  const capped = (!!kit || pounds) && way === up && !opts.assisted && computed.weight != null;
  if (capped && kit) computed = { ...computed, weight: shortStep(kit, computed.weight, top) };
  // A kilogram target is rounded once, at the very end, so an easing starts from the sum and not from a rounded weight:
  // `rounding` says how (loadTarget).
  const rounding = { from: top, way };
  const opening = targetsInPounds(packet.exercise) && computed.weight != null
    ? { ...computed, weight: capped ? poundStepUp(computed.weight, top, packet)
      : poundTarget(way ? computed.weight : top, packet, { from: top, way, atMost: !way && pounds && (wentBadly(packet.history[0]) || wentBadly(source)) }) }
    : { ...computed, ...(kit && way ? { rounding } : {}) };
  // Nothing on the kit to move to: the lightest weight holds, as the lightest bell does.
  const stays = !!kit && !!way && !((loadTarget(computed.weight, packet, rounding) - top) * way > 2e-3);
  if (stays && way !== up) return { ...computed, weight: top, provenance: PROVENANCE.HOLD_BUILDING_RANGE };
  if (!ADVANCES.has(opening.provenance)) return opening;
  const joint = soreLast(packet);
  // The last of the assistance holds too, with the reps kept at the top of the range.
  if (!joint && !packet.history[0]?.shortened && !source.shortened) {
    if (stays) return { ...computed, weight: top, repsTarget: band.max };
    const next = !capped ? null : kit ? loadTarget(computed.weight, packet, rounding) : opening.weight;
    if (next == null || withinStep(next, top)) return opening;
    // A step of more than a tenth is taken once the best set shows the reps for it (repsBeforeStep) or, up to 15%, after
    // two sessions with every set at the top of the range.
    const big = isBigStep(next, top);
    if (last.R_top >= repsBeforeStep(next, top, big ? band : source.band || band) || (!big && twoCleanSessions(usable, last))) return opening;
    return { weight: poundTarget(top, packet), provenance: PROVENANCE.HOLD_BUILDING_RANGE, sourceAt: opening.sourceAt, repsTarget: repsBeforeStep(next, top, band), nextStepKg: next };
  }
  return {
    weight: poundTarget(top, packet, { atMost: true }), provenance: PROVENANCE.HOLD_BUILDING_RANGE, sourceAt: opening.sourceAt, ...(joint ? { jointHeld: true } : { shortHeld: true }),
  };
}

/** 5.2 item 4 (D277): the eased weight and the set it came from, when last time was in a lower rep range. Else null. */
function higherRangeLoad(packet, posIndex, band) {
  if (packet.exercise.loadSemantics === 'assisted' || packet.exercise.exerciseType === 'reps_only') return null;
  const session = packet.history.find((s) => s.working.some((w) => w.pos === posIndex));
  const from = session?.working.find((w) => w.pos === posIndex);
  const lighter = from ? loadForHigherRange({ weight: from.weight, reps: from.reps, fromBand: session.band, toBand: band }) : null;
  if (lighter == null) return null;
  const weight = poundTarget(snapTrimToBell(applyDownwardLoadTrim(from.weight, lighter / from.weight), from.weight, packet.exercise), packet, { from: from.weight, way: -1 });
  return weight > 0 && weight < from.weight ? { weight, from, session } : null;
}

// The return is still to come in this range (`firstBack`) and the sessions since the
// break were in a lower one: the weight they support at today's range, or null.
function firstBackCeiling(packet, posIndex, band) {
  const lighter = higherRangeLoad(packet, posIndex, band);
  return lighter ? snapEaseToLoadable(lighter.weight, lighter.from.weight, packet.exercise) : null;
}

function loadOptions(packet) {
  const { exercise } = packet;
  return {
    assisted: exercise.loadSemantics === 'assisted',
    incrementKg: exercise.incrementKg,
    units: exercise.units,
    category: exercise.category,
    equipmentCategory: exercise.equipmentCategory,
    // D227 E1: present only for an exercise of an AUTHORED plan.
    ...(packet.authored ? { authored: packet.authored } : {}),
  };
}

function determineWorkingLoad({ packet, comparableHistory, band, pos }) {
  const { today, senior, exercise } = packet;
  const assisted = exercise.loadSemantics === 'assisted';
  const opts = loadOptions(packet);

  if (today.overrideLoad != null) {
    return { L: today.overrideLoad, provenance: PROVENANCE.USER_CHOICE_RESPECTED, repsOverride: null, sessionDriven: true };
  }

  if (today.working.length > 0) {
    const L0 = assisted
      ? today.working.reduce((m, s) => Math.min(m, s.weight), Infinity)
      : today.working.reduce((m, s) => Math.max(m, s.weight), 0);

    const weaker = adjustWeaker({ today, band, comparableHistory, category: exercise.category });
    if (weaker.changed) {
      const rounding = { from: weaker.basisWeight, way: assisted ? 1 : -1 };
      const L = weaker.drop
        ? poundTarget(easierLoad(weaker.basisWeight, loadDropStep(weaker.basisWeight, opts), assisted), packet, rounding)
        : L0;
      return { L, ...(weaker.drop ? { rounding } : {}), provenance: weaker.provenance, repsOverride: weaker.repsTargetOverride, sessionDriven: true };
    }

    const stronger = adjustStronger({ today, band, senior });
    let nextStepKg = null;
    // Nor on the first day back after a break: today's weight has been shown, and the next session steps on from it.
    if (stronger.changed && !soreLast(packet) && (packet.authored || !isLayoff(senior))) {
      const kit = kilogramKit(exercise);
      const wanted = harderLoad(L0, resolveLoadIncrement(L0, opts), assisted);
      const step = kit && !assisted ? shortStep(kit, wanted, L0) : wanted;
      // Building back after a break: a step within the session stops at the old load too.
      const old = preBreakLoad(packet);
      const passes = old != null && (assisted ? L0 > old && step < old : L0 < old && step > old);
      const rounding = { from: L0, way: assisted ? -1 : 1 };
      const pounds = stepsInPounds(exercise) && !assisted;
      const L = pounds ? poundStepUp(passes ? old : step, L0, packet) : poundTarget(passes ? old : step, packet, rounding);
      const raise = { L, rounding, provenance: stronger.provenance, repsOverride: stronger.repsTargetOverride, sessionDriven: true };
      if (!kit && (!pounds || withinStep(L, L0))) return raise;
      const isHarder = (a, b) => (assisted ? a < b - 2e-3 : a > b + 2e-3);
      const loaded = kit ? loadTarget(L, packet, rounding) : L;
      if (kit && old != null && isHarder(old, L0) && isHarder(loaded, old)) raise.L = loadTarget(old, packet, { from: L0, atMost: true });
      // With no loadable weight to step to, today's weight is held below.
      if (isHarder(loaded, L0) && isHarder(raise.L, L0)) {
        if (assisted || withinStep(loaded, L0)) return raise;
        nextStepKg = loaded; // too far for the middle of a workout: the weight holds and the next session decides
      }
    }

    // Default: hold at today's demonstrated load (§12.1's HOLD rule — never
    // reverts below today's evidence). Label CURRENT_SESSION_STRONGER only
    // when today's load genuinely beats what history alone shows at this
    // position (Law B actually engaged); otherwise it is ordinary
    // continuation, MATCH_LOAD_ADD_REP (scenario 20's noise case must NOT
    // flip labels merely because today has sets logged).
    const histRef = comparableHistory[0]?.working.find((w) => w.pos === pos && w.setType === 'straight');
    const halfInc = resolveLoadIncrement(L0, opts) / 2;
    const provenance = (histRef && (assisted ? L0 < histRef.weight - halfInc : L0 > histRef.weight + halfInc))
      ? PROVENANCE.CURRENT_SESSION_STRONGER
      : PROVENANCE.MATCH_LOAD_ADD_REP;
    return { L: L0, provenance, repsOverride: null, sessionDriven: false, ...(nextStepKg ? { nextStepKg } : {}) };
  }

  // No today evidence yet: senior opening-time overrides (§10.5 layoff,
  // §14 block-finished) come before the ordinary next-session gate. Both
  // are resolved the SAME way: never let the ADVANCE gate fire (cap at the
  // most recent session's top load), but still respect a genuine
  // consecutive-miss DROP (a real regression is not masked by "recovery"),
  // and still let back-off STRUCTURE apply (sessionDriven: false) so a
  // senior state's own hold composes with an existing back-off exactly the
  // way the un-flagged resolve would — the only guaranteed way to satisfy
  // "a senior flag never makes the prescription MORE aggressive" (Stage 14)
  // against every history shape, not only the common case where the
  // session's heaviest set happens to sit at position 1.
  if (isLayoff(senior) || senior.blockFinished) {
    const usable = discountOutliers(comparableHistory);
    const top = usable.length ? topLoadAndReps(usable[0]) : null;
    if (top && top.W > 0) {
      const opening = openingLoadFor(packet, comparableHistory, band, opts);
      const capped = opening.weight != null
        ? (assisted ? Math.max(opening.weight, top.W) : Math.min(opening.weight, top.W))
        : top.W;
      const layoff = isLayoff(senior);
      return {
        L: capped,
        ...(capped === opening.weight && opening.rounding ? { rounding: opening.rounding } : {}),
        atMost: true, // rounded once, after any easing, and never to a harder weight than this
        provenance: PROVENANCE.SENIOR_RECOVERY_HOLD,
        // G2 / item 17 (owner 2026-10-20): a layoff trims the LOAD only; the
        // rep target is last time's reps exactly (no plus one),
        // never above the un-flagged baseline's reps (older-lifter property,
        // owner 2026-10-20: strict). A finished block keeps its reset.
        repsOverride: (layoff && !senior.blockFinished) ? null : band.min,
        layoffReps: layoff && !senior.blockFinished,
        sessionDriven: false,
        seniorMultiplier: layoff ? layoffTier(senior.layoffDays).loadFactor : null, // T5: graded 0.90 / 0.85 / 0.80 (was a flat 0.9, §10.5); block-finished has none
      };
    }
  }

  const opening = openingLoadFor(packet, comparableHistory, band, opts);
  return {
    L: opening.weight,
    ...(opening.rounding ? { rounding: opening.rounding } : {}),
    provenance: opening.provenance,
    // D227 (E1, H4): the authored rule's own rep target (the reduction week's
    // bottom of the range) and reps-first ceiling; absent on every other plan.
    // The reps past the range before a big step are asked of the first set: it is the best set that has to show them.
    repsOverride: Number.isFinite(opening.repsTarget) && !(opening.nextStepKg && pos > 1) ? opening.repsTarget : null,
    sessionDriven: false,
    ...(opening.nextStepKg ? { nextStepKg: opening.nextStepKg } : {}),
    ...(Number.isFinite(opening.repsCeiling) ? { repsCeiling: opening.repsCeiling } : {}),
    ...(opening.shortHeld ? { shortHeld: true } : {}),
    ...(opening.jointHeld || opening.shortHeld ? { atMost: true } : {}),
  };
}

/**
 * G2 / item 17: the WHY behind the two lowerings the Exercise info sheet
 * explains (layoff, consecutive miss). Pure; reads the same inputs as
 * resolveSetPrescription and reports only what it actually did at set 1.
 * Not shown on the set card (founder order 2026-08-17).
 *
 * @returns {{layoff:({days:number,fromWeight:number,toWeight:number}|null),
 *   consecutiveMiss:({fromWeight:number,toWeight:number}|null)}}
 */
export function explainPrescription(packet) {
  const none = { layoff: null, consecutiveMiss: null };
  const p0 = normalizePacket(packet);
  // Judged as at the START of the exercise, so the reasons stay readable
  // after sets are logged (the opening suggestion is what they explain).
  const p = { ...p0, today: { working: [], overrideLoad: null, overrideReps: null } };
  if (p.senior.isDeload) return none;
  if (p.exercise.exerciseType === 'duration' || p.exercise.exerciseType === 'distance' || p.exercise.exerciseType === 'reps_only') return none;
  const comparable = p.history.filter((s) => s.comparable);
  // On an assistance machine an easing raises the number; the copy says so.
  const help = p.exercise.loadSemantics === 'assisted' ? { assisted: true } : {};
  const back = {
    ...(p.senior.firstBack ? { firstBack: true } : {}),
  };
  // The eased sessions looked past to reach the session this works from.
  const since = (base) => { const e = easedSince(p, base); return e ? { easedAside: e } : {}; };
  if (!comparable.length) {
    // Past the 45-day evidence window the eased load starts from the last actual set (3.9).
    const rx0 = resolveSetPrescription(p, 1);
    const base = p.history.find((s) => s.working.some((w) => w.pos === 1));
    const from = base?.working.find((w) => w.pos === 1).weight;
    if (!isLayoff(p.senior) || !(help.assisted ? from < rx0.weight : from > rx0.weight)) return none;
    return { layoff: { days: p.senior.layoffDays, fromWeight: from, toWeight: rx0.weight, ...help, ...back, ...since(base) }, consecutiveMiss: null };
  }
  const usable = discountOutliers(comparable);
  const top = usable.length ? topLoadAndReps(usable[0]) : null;
  if (!top || !(top.W > 0)) return none;
  const rx = resolveSetPrescription(p, 1);
  if (!Number.isFinite(rx.weight)) return none;
  if (isLayoff(p.senior)) {
    return { layoff: { days: p.senior.layoffDays, fromWeight: top.W, toWeight: rx.weight, ...help, ...back, ...since(usable[0]) }, consecutiveMiss: null };
  }
  if (rx.provenance === PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS) {
    return { layoff: null, consecutiveMiss: { fromWeight: top.W, toWeight: rx.weight, ...help, ...since(usable[0]), ...(easedAfter(p, usable[1]) ? { counted: true } : {}) } };
  }
  return none;
}

/**
 * G2 / item 17: the Exercise info sheet's wording for explainPrescription's
 * output, in the "Eased for today" style (title, reason, signal). Returns
 * null when nothing needs explaining. The weights are stored kilograms; `units`
 * ('kg' | 'lbs') is the unit the person reads them in (F-174).
 * @returns {({title:string, reason:string, signal:string}|null)}
 */
// Why a load is eased after a break. `firstBack`: something was logged since the
// break (a recovery week, another rep range), so "since you last did it" is untrue.
function breakLine(days, firstBack, noun) {
  return firstBack
    ? `You had a ${days}-day break from this ${noun}, and this is your first normal session back in this rep range`
    : `It has been ${days} days since you last did this ${noun}`;
}

// The weight a lowering starts from. `easedAside`: the sessions since were eased on
// purpose, and the coach works from the one before them.
function usedLine(weight, kg, { firstBack, easedAside }) {
  if (firstBack) return `Before the break you used ${kg(weight)}.`;
  return easedAside
    ? `${easedLead(easedAside)}, so this works from the ${kg(weight)} you used before ${easedAside.count === 1 ? 'that' : 'them'}.`
    : `Last time you used ${kg(weight)}.`;
}
function helpLine({ fromWeight, toWeight, easedAside }, kg) {
  return easedAside ? `${usedLine(fromWeight, kg, { easedAside })} Today's suggestion is ${kg(toWeight)} of assistance.` : assistanceLine(fromWeight, toWeight, kg);
}

export function prescriptionReasonCopy(reasons, units = 'kg') {
  const kg = (n) => (units === 'lbs' ? formatKg(n, { units: 'lbs' }) : `${Number(Number(n).toFixed(2))} kg`);
  if (reasons?.layoff?.assisted) {
    const { days, firstBack } = reasons.layoff;
    return {
      title: 'Eased after a break',
      reason: `${breakLine(days, firstBack, 'lift')}, so today's suggestion gives you a little more help while you ease back in.`,
      signal: helpLine(reasons.layoff, kg),
    };
  }
  if (reasons?.consecutiveMiss?.assisted) {
    const { fromWeight, counted } = reasons.consecutiveMiss;
    return {
      title: 'More help to rebuild',
      reason: `${counted ? 'The last two sessions your coach counted' : `Your last two sessions with ${kg(fromWeight)} of assistance`} finished below the rep range, so today's suggestion gives you a little more help to build your reps back up.`,
      signal: helpLine(reasons.consecutiveMiss, kg),
    };
  }
  if (reasons?.layoff) {
    const { days, fromWeight, toWeight, firstBack, easedAside } = reasons.layoff;
    return {
      title: 'Eased after a break',
      reason: `${breakLine(days, firstBack, 'lift')}, so today's suggestion starts a little lighter while you ease back in.`,
      signal: `${usedLine(fromWeight, kg, { firstBack, easedAside })} Today's suggestion is ${kg(toWeight)}.`,
    };
  }
  if (reasons?.consecutiveMiss) {
    const { fromWeight, toWeight, easedAside, counted } = reasons.consecutiveMiss;
    return {
      title: 'Lowered to rebuild',
      reason: `${counted ? 'The last two sessions your coach counted' : `Your last two sessions at ${kg(fromWeight)}`} finished below the rep range, so today's suggestion steps down a little to help you build your reps back up.`,
      signal: `${usedLine(fromWeight, kg, { easedAside })} Today's suggestion is ${kg(toWeight)}.`,
    };
  }
  return null;
}

// ── On-demand "Why this target" (brief section 10, decision 4) ────────────
//
// Pure copy builder. Calls resolveSetPrescription for the recommendation and
// READS the same helpers it used (never changes them), so every figure in the
// text is the packet's own: the recommendation, the prescribed range, the
// previous sets the engine judged, and any readiness, layoff, deload or
// session adjustment that applied. Shown only when the person asks, from the
// "Why this target" row; never on the set card. No I/O, no AI, no network.
//
// Returns { available, title, sections: [{ heading, lines: string[] }] }.
// `available: false` is the plain "nothing to explain" state: the title says
// so and the one section says why. Nothing is invented there.
export const WHY_NO_RECOMMENDATION_TITLE = 'No target yet';

function whyNone(line) {
  return { available: false, title: WHY_NO_RECOMMENDATION_TITLE, sections: [{ heading: null, lines: [line] }] };
}

// Whether the sentence for this decision only reads right for a load that is
// lifted: it says the weight went up or down, which an assistance machine inverts.
function speaksOfLoadDirection(p, prov, comparable) {
  if (p.senior.isDeload) return false;
  const band = { min: p.prescription.repsMin, max: p.prescription.repsMax };
  if (prov === PROVENANCE.CURRENT_SESSION_STRONGER) return adjustStronger({ today: p.today, band, senior: p.senior }).changed;
  if (prov === PROVENANCE.CURRENT_SESSION_FATIGUE_ADJUST) {
    return !!adjustWeaker({ today: p.today, band, comparableHistory: comparable, category: p.exercise.category }).drop;
  }
  if (prov === PROVENANCE.USER_CHOICE_RESPECTED) return false;
  return ADVANCES.has(prov) || prov === PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS
    || prov === PROVENANCE.STABLE_BACKOFF_PATTERN || prov === PROVENANCE.SENIOR_RECOVERY_HOLD
    || (p.senior.readinessTweak?.reduces && p.senior.readinessTweak.loadFactor < 1);
}

// What to do with the help on an assistance machine, where less is harder.
function assistanceLine(from, to, wt) {
  if (Math.abs(to - from) < 0.001) return `Keep the assistance at ${wt(to)}.`;
  return to < from
    ? `Use a little less assistance today: ${wt(to)}, down from ${wt(from)}.`
    : `Use a little more assistance today: ${wt(to)}, up from ${wt(from)}.`;
}

// explainRecommendation for an assistance machine when the help changes: the
// ordinary sentences speak of a heavier or lighter weight, which it inverts.
function explainAssistance({ p, pos, rx, prov, last, top, usable, comparable, range, wt, reps }) {
  const W = rx.weight;
  const todaySets = p.today.working;
  const lastToday = todaySets.length ? todaySets[todaySets.length - 1] : null;
  const inSession = prov === PROVENANCE.CURRENT_SESSION_STRONGER || prov === PROVENANCE.CURRENT_SESSION_FATIGUE_ADJUST;
  const from = inSession ? lastToday?.weight : (top?.W ?? rx.reference?.weight);
  if (!Number.isFinite(from)) return whyNone('There is no target for this set to explain.');
  const aside = inSession || todaySets.length ? null : easedAsideLine(p, last, `${wt(top?.W ?? from)} of assistance`);
  const same = Math.abs(W - from) < 0.001;
  const why = aside
    ? [aside, same ? `Today's assistance is the same as in that session: ${wt(W)}.` : `Today's assistance is ${wt(W)}, ${W < from ? 'down' : 'up'} from ${wt(from)} in that session.`]
    : [assistanceLine(from, W, wt)];
  if (prov === PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED) why.push(`You reached the top of your ${range} range ${aside ? 'in that session' : 'last time'}.`);
  else if (prov === PROVENANCE.LOAD_ADVANCE_AFTER_BREAK) why.push(climbLine(W, preBreakLoad(p), wt, true));
  else if (prov === PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS) why.push(`Your best set fell below the bottom of your ${range} range ${lastTwoSessions(p, usable)}. The extra help lets you build your reps back up.`);
  else if (prov === PROVENANCE.CURRENT_SESSION_STRONGER) why.push(`Your last set today was ${reps(lastToday.reps)}, at least two above the top of your ${range} range.`);
  else if (prov === PROVENANCE.CURRENT_SESSION_FATIGUE_ADJUST) why.push(`Your last set today was ${reps(lastToday.reps)}, below the bottom of your ${range} range.`);
  else if (prov === PROVENANCE.STABLE_BACKOFF_PATTERN) why.push(`In ${stableBackoffRatio(comparable, pos.index)?.support ?? 2} of your recent sessions, set ${pos.index} used more assistance than your hardest set. Your coach follows that pattern.`);
  else if (isLayoff(p.senior)) why.push(`${breakLine(p.senior.layoffDays, p.senior.firstBack, 'exercise')}, so the extra help lets you ease back in.`);
  else if (prov === PROVENANCE.SENIOR_RECOVERY_HOLD) why.push(`Your training block has finished, so your next set never asks for more than ${aside ? 'you did in that session' : 'last time'}.`);
  const tweak = p.senior.readinessTweak;
  if (tweak?.reduces && tweak.loadFactor < 1) {
    why.push(tweak.because === 'athlete_reentry_choice'
      ? 'You chose to ease back in, so the assistance is a little higher.'
      : 'Your readiness answer today raised the assistance a little.');
  }
  const setLine = (s) => `Set ${s.pos}: ${reps(s.reps)} with ${wt(s.weight)} of assistance`;
  const sections = [{
    heading: 'Target',
    lines: [`Your prescribed range is ${range} reps.`, rx.repsTarget != null
      ? `Target for set ${pos.index}: ${reps(rx.repsTarget)} with ${wt(W)} of assistance.`
      : `Target for set ${pos.index}: ${wt(W)} of assistance.`],
  }];
  const rows = (last?.working || []).filter((s) => CAPABILITY_TYPES.has(s.setType));
  if (rows.length) sections.push({ heading: easedAsideLine(p, last, '') ? BASIS_HEADING : 'Last time', lines: rows.map(setLine) });
  if (todaySets.length) sections.push({ heading: 'Today so far', lines: todaySets.map(setLine) });
  sections.push({ heading: 'Why', lines: why });
  if (aside) return { available: true, title: `Assistance today: ${wt(W)}`, sections };
  const word = same ? 'Same' : (W < from ? 'Less' : 'More');
  return { available: true, title: `${word} assistance: ${wt(W)}`, sections };
}

// The eased sessions the decision looks past to reach `base`, or null: how many, and
// `apart` when something else was done since too (an off day, another rep range, a
// recovery week), so that neither "last time" nor "the session before it" would be true.
function easedSince(p, base) {
  const eased = base ? (p.easedAside ?? []).filter((s) => s.at > base.at) : [];
  if (!eased.length) return null;
  return { count: eased.length, apart: p.history.some((s) => s.at > base.at) || eased.some((s) => s.besideRecovery) };
}
const easedLead = ({ count, apart }) => {
  if (apart) return count === 1 ? 'A recent session was eased on purpose' : 'Recent sessions were eased on purpose';
  return count === 1 ? 'Last time was eased on purpose' : `Your last ${['two', 'three', 'four', 'five'][count - 2] ?? count} sessions were eased on purpose`;
};
// Whether an eased session was looked past since `session`, so the sessions from there
// to today are the ones the coach counted and not simply the last two or three.
const easedAfter = (p, session) => !!session && (p.easedAside ?? []).some((s) => s.at > session.at);
const lastTwoSessions = (p, usable) => (easedAfter(p, usable[1]) ? 'in the last two sessions your coach counted' : 'in your last two sessions');

// Said first when the decision looks past an eased session (setEasedAside), else null.
function easedAsideLine(p, base, load) {
  const since = easedSince(p, base);
  if (!since) return null;
  if (since.apart) return `${easedLead(since)}, so your coach works from an earlier one: ${load}.`;
  return `${easedLead(since)}, so your coach works from the session before ${since.count === 1 ? 'it' : 'them'}: ${load}.`;
}
const BASIS_HEADING = 'Session your coach works from';

// The step of a climb back after a break, in words.
function climbLine(to, old, wt, assisted = false) {
  const what = assisted ? `${wt(to)} of assistance` : wt(to);
  const before = assisted ? `the ${wt(old)} you used before` : `the ${wt(old)} you lifted before`;
  return Math.abs(to - old) < 0.001
    ? `Stepping back up after your break: ${what} today, the same as before it.`
    : `Stepping back up after your break: ${what} today, towards ${before}.`;
}

// Whether rounding to a loadable weight moved an easing by more than a point from
// the share the rule asked for. Then the weight is said instead of a percentage.
const roundingMoved = (askedPct, from, to) => from > 0 && Math.abs((1 - to / from) * 100 - askedPct) > 1;

/**
 * Best coach 2.5, a plateau forming: the last two workouts on this exercise had the
 * same best set, one short of the plateau rule. Said in the "Why" sheet, where the
 * person is about to lift. Null when they differ or either is missing.
 */
function flatRunLine(p, usable, wt, reps) {
  if (usable.length < 2) return null;
  const [a, b] = [topLoadAndReps(usable[0]), topLoadAndReps(usable[1])];
  if (!a || !b || a.W !== b.W || a.R_top !== b.R_top) return null;
  const c = usable[2] ? topLoadAndReps(usable[2]) : null;
  const three = !!c && c.W === a.W && c.R_top === a.R_top;
  const run = easedAfter(p, usable[three ? 2 : 1])
    ? `in the last ${three ? 'three' : 'two'} sessions your coach counted` : `${three ? 'three times' : 'twice'} running`;
  return `You have matched ${wt(a.W)} for ${reps(a.R_top)} ${run}. One more rep on your first set keeps it moving.`;
}

export function explainRecommendation(packet, position = 1) {
  const p = normalizePacket(packet);
  const pos = normalizePosition(position);
  const u = p.exercise.units;
  const num = (n) => `${Number(Number(n).toFixed(2))}`;
  // Stored kilograms, said in pounds to a person who loads in them.
  const wt = (n) => (p.exercise.loadUnits === 'lbs' && u === 'kg' ? formatKg(n, { units: 'lbs' }) : `${num(n)} ${u}`);
  const reps = (n) => `${num(n)} ${Number(n) === 1 ? 'rep' : 'reps'}`;
  const band = p.prescription;
  const range = band.repsMin === band.repsMax ? `${band.repsMin}` : `${band.repsMin}–${band.repsMax}`;

  const t = p.exercise.exerciseType;
  if (t === 'duration' || t === 'distance' || t === 'reps_only') {
    return whyNone('Your coach does not suggest a weight for this kind of exercise.');
  }
  if (pos.setType !== 'straight' && pos.setType !== 'amrap') {
    return whyNone('Targets are set for working sets only, so this set has none.');
  }
  if (pos.evidenceClass != null) {
    return whyNone('No target is set inside a circuit or for explosive exercises such as swings and jumps.');
  }

  const rx = resolveSetPrescription(p, pos);
  const prov = rx.provenance;
  const comparable = p.history.filter((s) => s.comparable);
  const usable = discountOutliers(comparable);
  const last = usable.length ? usable[0] : null;
  const top = last ? topLoadAndReps(last) : null;

  if (prov === PROVENANCE.INSUFFICIENT_EVIDENCE || rx.weight == null) {
    if (prov === PROVENANCE.FIRST_TIME_BAND) {
      return whyNone(`You have not logged this exercise before, and your plan gives no starting weight. Pick a weight you can lift for ${range} reps today, log it, and your next workout has a target.`);
    }
    const eased = rx.weight != null && !isLayoff(p.senior) ? higherRangeLoad(p, pos.index, { min: band.repsMin, max: band.repsMax }) : null;
    if (eased && rx.weight < eased.from.weight) {
      const looksPast = easedAsideLine(p, eased.session, wt(eased.from.weight));
      return { available: true, title: `Drop to ${wt(rx.weight)}`, sections: [{ heading: 'Why', lines: [...(looksPast ? [looksPast] : []), `Your plan has moved this exercise to ${range} reps. ${looksPast ? 'In that session' : 'Last time'} you did ${reps(eased.from.reps)} at ${wt(eased.from.weight)}, so the weight comes down to one you can lift for ${band.repsMin}.`] }] };
    }
    const lines = [`There are no recent sets on this exercise to build a target from. Pick a weight you can lift for ${range} reps today, log it, and your next workout has a target. Workouts older than 45 days, or logged in a very different rep range, are not used.`];
    return { available: false, title: WHY_NO_RECOMMENDATION_TITLE, sections: [{ heading: null, lines }] };
  }

  if (p.exercise.loadSemantics === 'assisted' && speaksOfLoadDirection(p, prov, comparable)) {
    return explainAssistance({ p, pos, rx, prov, last, top, usable, comparable, range, wt, reps });
  }

  const W = rx.weight;
  const baseW = top ? top.W : null;
  const tweak = p.senior.readinessTweak;
  const deloadNow = p.senior.isDeload && Array.isArray(p.senior.deloadTargets) && p.senior.deloadTargets.length > 0;
  const trimPct = tweak && tweak.reduces && Number.isFinite(tweak.loadFactor) && tweak.loadFactor < 1 && !deloadNow
    ? Math.round((1 - tweak.loadFactor) * 100) : null;
  // The size of a step up is told at the weight the decision was made at. Taken from today's weight after a readiness
  // cut, the same sentence read "a step up of -5 kg" (100 kg topped, 102.5 kg decided, eased to 95 kg). The readiness
  // line further down then says what today's answer took off. No size is named when there is none to name.
  const decidedW = trimPct != null ? resolveSetPrescription({ ...p, senior: { ...p.senior, readinessTweak: null } }, pos).weight : W;
  const stepUp = top && Number.isFinite(decidedW) && decidedW > top.W ? ` of ${wt(decidedW - top.W)}` : '';
  const todaySets = p.today.working;
  const lastToday = todaySets.length ? todaySets[todaySets.length - 1] : null;
  const authored = p.authored;
  const why = [];
  // The decision looks past an eased session: that is said first, and "last time" is not
  // said of the session before it. Once sets are logged today, today decides.
  const aside = last && !todaySets.length && p.today.overrideLoad == null && !deloadNow ? easedAsideLine(p, last, `${wt(top?.W)}${p.exercise.loadSemantics === 'assisted' ? ' of assistance' : ''}`) : null;
  const lastTime = aside ? 'in that session' : 'last time';
  const lastTwo = lastTwoSessions(p, usable);
  const keep = aside ? 'Back to' : 'Keep'; // the eased weight was the last one lifted
  let title;
  if (rx.nextStepKg) {
    // The next weight on the kit is more than a tenth heavier, so reps come first.
    title = `${todaySets.length ? 'Keep' : keep} ${wt(W)}${trimPct == null ? ' and add reps' : ''}`;
    const during = todaySets.length > 0 && !!lastToday;
    const from = during ? Math.max(...todaySets.map((x) => x.weight)) : top?.W;
    const big = isBigStep(rx.nextStepKg, from);
    const needed = repsBeforeStep(rx.nextStepKg, from, { min: band.repsMin, max: band.repsMax });
    const next = `The next weight this kit loads is ${wt(rx.nextStepKg)}.`;
    if (during) {
      const shown = todaySets.some((x) => x.weight === from && x.reps >= needed);
      const then = big && shown ? 'That is enough reps, so the step up waits for your next workout.'
        : big && trimPct == null ? `Reach ${needed} reps first.` : (trimPct == null ? 'Add reps first.' : 'More reps come first.');
      why.push(`Your last set today was ${reps(lastToday.reps)} at ${wt(lastToday.weight)}, above your ${range} range. ${next} ${then}`);
    } else {
      const first = trimPct != null ? 'More reps come first' : (big ? `Reach ${needed} reps first` : 'Add reps first');
      why.push(`You reached the top of your rep range at ${wt(from)} ${lastTime}. ${next} ${first}: it steps up once your best set reaches ${needed}${big ? '' : `, or once every set at ${wt(from)} reaches ${band.repsMax} two sessions running`}.`);
    }
  }

  if (!why.length) switch (prov) {
    case PROVENANCE.FIRST_TIME_BAND:
      title = `Start at ${wt(W)}`;
      why.push(`You have not logged this exercise before, so there is no history to build on. Your plan sets the starting weight at ${wt(W)}.`);
      break;
    case PROVENANCE.MATCH_LOAD_ADD_REP:
      title = `${keep} ${wt(W)} and add a rep`;
      if (todaySets.length) {
        why.push(`Your sets so far today are in line with your history, so the weight stays at ${wt(W)} and the rep target follows how today is going.`);
      } else if (authored && authored.phase !== 'growth') {
        why.push(`This is a ramp week in your plan, so the weight matches ${aside ? 'that session' : 'last time'} (${wt(W)}) while your reps build.`);
      } else if (top) {
        why.push(`Your best sets ${lastTime} were ${reps(top.R_top)} at ${wt(top.W)}, inside your ${range} rep range. Your coach keeps the weight and asks for one more rep before adding weight.`);
        const flat = flatRunLine(p, usable, wt, reps);
        if (flat) why.push(flat);
      }
      break;
    case PROVENANCE.HOLD_BUILDING_RANGE:
      title = `${keep} ${wt(W)} and build your reps`;
      if (authored && authored.phase === 'reduction') {
        why.push(`This is a recovery week in your plan, so the weight stays at ${wt(W)} and your reps restart from ${band.repsMin}.`);
      } else if (openingLoadFor(p, comparable, { min: band.repsMin, max: band.repsMax }, loadOptions(p)).jointHeld) {
        title = `${keep} ${wt(W)}`;
        why.push(JOINT_PAIN_HOLD_LINE);
      } else if (top && openingLoadFor(p, comparable, { min: band.repsMin, max: band.repsMax }, loadOptions(p)).shortHeld) {
        title = `${keep} ${wt(W)}`;
        why.push(`You reached the top of your rep range at ${wt(top.W)}, but you chose to do fewer sets that day. Your coach holds the weight until you have done it for all your sets.`);
      } else if (top) {
        why.push(`Your best set ${lastTime} was ${reps(top.R_top)} at ${wt(top.W)}, below the bottom of your ${range} range. One session below the range holds the weight so you can build back up. Your coach only lowers it after two in a row.`);
      }
      break;
    case PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED:
      title = `Increase to ${wt(W)}`;
      if (top && last.difficulty == null) {
        // The unrated fallback: no effort rating, so two topped sessions in a row carried the increase.
        why.push(`You reached the top of your rep range at ${wt(top.W)} on every set ${lastTwo}. No effort rating was recorded, so the reps alone supported a step up${stepUp}. Your reps restart from ${band.repsMin} at the new weight.`);
      } else if (top) {
        why.push(`You reached the top of your rep range at ${wt(top.W)} ${lastTime}, and the effort you recorded supported a step up${stepUp}. Your reps restart from ${band.repsMin} at the new weight.`);
      }
      break;
    case PROVENANCE.LOAD_ADVANCE_AFTER_BREAK: {
      const old = preBreakLoad(p);
      title = `Increase to ${wt(W)}`;
      if (top && old != null) {
        why.push(climbLine(W, old, wt));
        why.push(`You reached the top of your rep range at ${wt(top.W)} ${lastTime}, so you are ready for it. Your reps restart from ${band.repsMin} at the new weight.`);
      }
      break;
    }
    case PROVENANCE.HOLD_EFFORT_UNKNOWN:
      title = `${keep} ${wt(W)}`;
      if (top) {
        why.push(`You reached the top of your rep range at ${wt(top.W)} ${lastTime}, but no effort rating was recorded for that session, so the weight is held rather than increased.`);
      }
      break;
    case PROVENANCE.HOLD_EFFORT_VERY_HARD:
      title = `${keep} ${wt(W)}`;
      if (top) {
        const d = last && Number.isFinite(last.difficulty) ? ` (you rated it ${num(last.difficulty)} out of 5)` : '';
        why.push(`You reached the top of your rep range at ${wt(top.W)} ${lastTime}, but you recorded that session as very hard${d}, so the weight is held rather than increased.`);
      }
      break;
    case PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS:
      title = aside ? `Rebuild at ${wt(W)}` : `Reduce to ${wt(W)}`;
      if (top) {
        const prior = usable[1] ? topLoadAndReps(usable[1]) : null;
        const priorBit = prior ? ` (${reps(top.R_top)} ${easedAfter(p, usable[1]) ? `in the later one and ${reps(prior.R_top)} in the earlier one` : `last time and ${reps(prior.R_top)} the time before`})` : '';
        why.push(`Your best set at ${wt(top.W)} fell below the bottom of your ${range} range ${lastTwo}${priorBit}. The weight steps down ${aside ? `from there by ${wt(top.W - W)}` : `by ${wt(top.W - W)}`} so you can build your reps back up.`);
      }
      break;
    case PROVENANCE.CURRENT_SESSION_STRONGER: {
      const up = adjustStronger({ today: p.today, band: { min: band.repsMin, max: band.repsMax }, senior: p.senior });
      if (up.changed && lastToday && Math.abs(W - lastToday.weight) > 2e-3) {
        title = `Increase to ${wt(W)}`;
        why.push(`Your last set today was ${reps(lastToday.reps)} at ${wt(lastToday.weight)}, at least two above the top of your ${range} range. The weight steps up and your reps restart from ${band.repsMin}.`);
      } else {
        title = `Keep ${wt(W)}`;
        why.push(`You are lifting more today than your history shows at this set, so the weight holds at ${wt(W)}, what you have shown today.`);
      }
      break;
    }
    case PROVENANCE.CURRENT_SESSION_FATIGUE_ADJUST: {
      const dn = adjustWeaker({ today: p.today, band: { min: band.repsMin, max: band.repsMax }, comparableHistory: comparable, category: p.exercise.category });
      if (dn.changed && dn.drop && lastToday) {
        title = `Reduce to ${wt(W)}`;
        why.push(`Your last set today was ${reps(lastToday.reps)} at ${wt(lastToday.weight)}, below the bottom of your ${range} range, so the weight steps down to ${wt(W)}.`);
      } else if (lastToday) {
        title = `Keep ${wt(W)}`;
        why.push(`Your last set today was ${reps(lastToday.reps)}, at least three below what your history suggests for that set. The weight holds at ${wt(W)} and the rep target is lowered to ${num(rx.repsTarget)}.`);
      }
      break;
    }
    case PROVENANCE.STABLE_BACKOFF_PATTERN: {
      title = `${wt(W)} for set ${pos.index}`;
      const bo = stableBackoffRatio(comparable, pos.index);
      if (bo && baseW) {
        why.push(`In ${bo.support} of your recent sessions, set ${pos.index} was lighter than your top weight of ${wt(baseW)}, at about ${Math.round(bo.ratio * 100)}% of it. Your coach follows that pattern.`);
      }
      break;
    }
    case PROVENANCE.SENIOR_RECOVERY_HOLD:
      if (deloadNow) {
        title = `Recovery week: ${wt(W)}`;
        why.push(`This is your recovery week, so this set comes from your recovery week plan: ${wt(W)} for ${reps(rx.repsTarget)}.`);
      } else if (isLayoff(p.senior)) {
        title = `Ease to ${wt(W)}`;
        const tierPct = Math.round((1 - layoffTier(p.senior.layoffDays).loadFactor) * 100);
        const moved = roundingMoved(tierPct, baseW, W);
        why.push(`${breakLine(p.senior.layoffDays, p.senior.firstBack, 'exercise')}. The weight is capped at what you used ${p.senior.firstBack ? 'before the break' : lastTime}${baseW ? ` (${wt(baseW)})` : ''} and ${moved ? 'eased' : `reduced by about ${tierPct}%`} to ${wt(W)}. ${p.senior.firstBack ? 'Your reps ask for no more than you did before.' : `Your reps ask for what you did ${lastTime}, no more.`}`);
      } else {
        title = `${aside ? 'Back to' : 'Hold at'} ${wt(W)}`;
        why.push(`Your training block has finished, so the weight is held at no more than ${aside ? 'you lifted in that session' : 'last time'}${baseW ? ` (${wt(baseW)})` : ''} and your reps restart from ${band.repsMin}.`);
      }
      break;
    case PROVENANCE.USER_CHOICE_RESPECTED:
      if (Math.abs(p.today.overrideLoad - W) > 0.13) {
        title = `Ease to ${wt(W)}`;
        why.push(`You changed the weight to ${wt(p.today.overrideLoad)} today. ${tweak?.because === 'athlete_reentry_choice' ? 'You chose to ease back in' : 'Your readiness answer today asks for an easier session'}, so the next set is eased to ${wt(W)}.`);
        break;
      }
      title = `Your weight: ${wt(W)}`;
      why.push(`You changed the weight to ${wt(W)} today, so your coach keeps your choice for the rest of this exercise.`);
      break;
    default:
      return whyNone('There is no target for this set to explain.');
  }
  if (!why.length) {
    // The branch fired but the data to describe it is not in the packet: say
    // nothing invented.
    return whyNone('There is no target for this set to explain.');
  }
  if (aside) why.unshift(aside);
  // A held weight that was rounded to one the kit can make: say so, as the sentence above names the one lifted.
  if (kilogramKit(p.exercise) && HOLDS.has(prov) && trimPct == null && !todaySets.length && Number.isFinite(top?.W) && Math.abs(W - top.W) > 2e-3
    && [false, true].some((atMost) => loadTarget(top.W, p, { atMost }) === W)) {
    why.push(`${wt(top.W)} cannot be loaded exactly, so today's weight is ${wt(W)}.`);
  }
  if (trimPct != null && prov !== PROVENANCE.USER_CHOICE_RESPECTED) {
    // Against the same set without the answer, so the words match what was taken off.
    const plain = { ...p, senior: { ...p.senior, readinessTweak: null } };
    // A hold is compared with the weight lifted, not with what that rounds to.
    const untrimmed = kilogramKit(p.exercise) && HOLDS.has(prov) && top && !todaySets.length ? roundQuarter(top.W) : resolveSetPrescription(plain, pos).weight;
    const fresh = { working: [], overrideLoad: null, overrideReps: null };
    const opensAt = (packetNow) => resolveSetPrescription({ ...packetNow, today: { ...p.today, ...fresh } }, 1).weight;
    const lowered = untrimmed !== W || opensAt(plain) !== opensAt(p);
    const moved = roundingMoved(trimPct, untrimmed, W);
    if (!lowered) {
      // The answer took nothing off this lift, so nothing is claimed.
    } else if (tweak.because === 'athlete_reentry_choice') {
      why.push(moved ? `You chose to ease back in, so this is eased to ${wt(W)}.` : `You chose to ease back in, so the weight is reduced by about ${trimPct}%.`);
    } else {
      why.push(moved ? `Your readiness answer today eased this to ${wt(W)}.` : `Your readiness answer today reduced the weight by about ${trimPct}%.`);
    }
    if (lowered && prov !== PROVENANCE.SENIOR_RECOVERY_HOLD) title = `Ease to ${wt(W)}`;
  }

  const targetLines = [`Your prescribed range is ${range} reps.`];
  targetLines.push(rx.repsTarget != null
    ? `Target for set ${pos.index}: ${reps(rx.repsTarget)} at ${wt(W)}.`
    : `Target for set ${pos.index}: ${wt(W)}.`);
  const sections = [{ heading: 'Target', lines: targetLines }];
  if (last && !deloadNow) {
    const rows = (last.working || []).filter((s) => CAPABILITY_TYPES.has(s.setType));
    if (rows.length) sections.push({ heading: easedAsideLine(p, last, '') ? BASIS_HEADING : 'Last time', lines: rows.map((s) => `Set ${s.pos}: ${reps(s.reps)} at ${wt(s.weight)}`) });
  }
  if (todaySets.length) {
    sections.push({ heading: 'Today so far', lines: todaySets.map((s) => `Set ${s.pos}: ${reps(s.reps)} at ${wt(s.weight)}`) });
  }
  sections.push({ heading: 'Why', lines: why });
  return { available: true, title, sections };
}

// The least an easing may ask for of `load` (on an assistance machine: the most help).
const leastEased = (load, assisted) => (assisted ? applyAssistanceEase : applyDownwardLoadTrim)(load, LAYOFF_LOAD_FLOOR);

// Step 7 of the pipeline: the readiness or re-entry easing, then the layoff tier,
// on one load. Downward only (on an assistance machine: more help only).
function applySeniorTrims(load, { tweak, layoffFactor, assisted, exercise }) {
  if (load == null || !Number.isFinite(load)) return load;
  const trim = assisted ? applyAssistanceEase : applyDownwardLoadTrim;
  const tweakActive = !!(tweak && tweak.reduces && Number.isFinite(tweak.loadFactor) && tweak.loadFactor < 1);
  const layoff = Number.isFinite(layoffFactor) && layoffFactor < 1;
  const tweaked = tweakActive ? trim(load, tweak.loadFactor) : load;
  // The floor of every easing, and the flat 0.90 a return never asks for more than (T5).
  const floor = trim(load, layoff ? Math.min(LAYOFF_LOAD_FLOOR, layoffFactor) : LAYOFF_LOAD_FLOOR);
  const flat = layoff ? trim(tweaked, 0.9) : null;
  let L = layoff ? trim(tweaked, layoffFactor) : tweaked;
  // T5: the graded return and an easing answer compose, but never below the floor
  // (and never above the old stacked result: small loads sit on the 0.25 grid).
  if (layoff && assisted) L = Math.min(L, floor);
  else if (layoff && L < floor) L = Math.min(floor, flat);
  return snapEaseToLoadable(L, load, exercise, { assisted, oneBellAtMost: !layoff, floor, limit: flat });
}

/**
 * PURE, deterministic. Same packet + position in, same Prescription out,
 * always. Implements the §9.3 precedence pipeline exactly: senior deload
 * gate -> type gate -> first-time -> working-load determination -> back-off
 * structure shaping -> rep target -> readiness/layoff senior trim (LAST,
 * downward only) -> confidence + provenance + prefill.
 *
 * @param {object} packet    an evidence packet (assembleEvidencePacket output,
 *                           or any object matching its shape)
 * @param {number|{index:number,setType:string}} position  1-based set
 *                           position; a bare number defaults setType to
 *                           'straight'
 * @param {boolean} [weightOnly]  internal: the caller reads the weight and not the reps
 * @returns {{weight:(number|null), repsTarget:(number|null),
 *   repsBand:{min:number,max:number}, provenance:string,
 *   confidence:('high'|'medium'|'low'), prefill:boolean,
 *   reference:({weight:number,reps:number}|null)}}
 */
export function resolveSetPrescription(packet, position, weightOnly = false) {
  const p = normalizePacket(packet);
  const pos = normalizePosition(position);
  const band = { min: p.prescription.repsMin, max: p.prescription.repsMax };
  const comparableHistory = p.history.filter((s) => s.comparable);
  const referenceRow = referenceFor(p.history, pos.index);
  // The row shown is the last set actually done, an eased one included (Law A).
  const latest = [...p.history, ...(p.easedAside ?? [])].sort((a, b) => b.at - a.at);
  const shownRow = p.easedAside ? referenceFor(latest, pos.index) : referenceRow;

  // 1. SENIOR: deload owns its session outright (Law F).
  if (p.senior.isDeload && Array.isArray(p.senior.deloadTargets) && p.senior.deloadTargets.length) {
    const idx = Math.max(0, Math.min(pos.index - 1, p.senior.deloadTargets.length - 1));
    const row = p.senior.deloadTargets[idx] || {};
    // Never rounded up in a recovery week, and never above what was lifted last.
    const w = Number.isFinite(row.weight) ? noMoreThanLast(recoveryTarget(row.weight, p, p.history[0] ?? latest[0]), p) : null;
    const r = Number.isFinite(row.reps) ? row.reps : band.min;
    return {
      weight: w,
      repsTarget: r,
      repsBand: { ...band },
      provenance: PROVENANCE.SENIOR_RECOVERY_HOLD,
      confidence: 'high',
      prefill: true,
      reference: shownRow,
    };
  }

  // 2. TYPE GATE (§15): excluded constructs get history only, no intelligence.
  const excludedExerciseType = p.exercise.exerciseType === 'duration' || p.exercise.exerciseType === 'distance';
  // EL-10 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md):
  // circuit progression is a display rule, not an automatic load step - a
  // position inside a circuit group, or on a ballistic exercise, gets
  // history only, same as an excluded set type.
  const excludedSetType = pos.setType === 'dropset' || pos.setType === 'myo_reps'
    || pos.setType === 'rest_pause' || pos.setType === 'warmup' || pos.evidenceClass != null;
  if (excludedExerciseType || excludedSetType) {
    return {
      weight: null,
      repsTarget: band.min,
      repsBand: { ...band },
      provenance: PROVENANCE.INSUFFICIENT_EVIDENCE,
      confidence: 'low',
      prefill: false,
      reference: shownRow,
    };
  }

  const noHistoryAtAll = p.history.length === 0;
  const noTodayEvidence = p.today.working.length === 0;

  // 3. FIRST-TIME: no history at all (never logged) AND nothing today.
  if (noHistoryAtAll && noTodayEvidence) {
    // In kilograms the starting weight stays as the person typed it.
    const sw = poundTarget(p.prescription.startingWeight, p);
    return {
      weight: sw != null ? sw : null,
      repsTarget: band.min,
      repsBand: { ...band },
      provenance: PROVENANCE.FIRST_TIME_BAND,
      confidence: 'low',
      prefill: sw != null,
      reference: null,
    };
  }

  // 4. WORKING LOAD (Laws B, G).
  const working = determineWorkingLoad({ packet: p, comparableHistory, band, pos: pos.index });
  let L = working.L;
  let provenance = working.provenance;
  let rounding = working.rounding ?? {};
  const kit = kilogramKit(p.exercise);
  const tweak = p.senior.readinessTweak;
  const trimmed = !!tweak?.reduces && tweak.loadFactor < 1;
  const joint = soreLast(p);
  // A sore joint, missed reps or a very hard session last time, or an eased day: never harder than the target, whatever
  // set the weight.
  const badly = wentBadly(p.history[0]) || wentBadly(discountOutliers(comparableHistory)[0]) || p.today.working.some((w) => w.reps < band.min);
  const careful = !!working.atMost || (!!kit && (trimmed || joint || badly)) || (targetsInPounds(p.exercise) && !p.exercise.ownSteps && (joint || badly));

  // 5. STRUCTURE (Law E, §13): skipped when an explicit today-evidence event
  // already decided the load (§7: current-session evidence outranks
  // structure) or when the user's override is in force (Law G outranks both).
  let backoff = null;
  if (p.today.overrideLoad == null && !working.sessionDriven && L != null) {
    backoff = stableBackoffRatio(comparableHistory, pos.index);
    if (backoff) {
      // Lighter than the top set as it will be loaded, so the two never round to the same weight.
      const topSet = kilogramKit(p.exercise) ? loadTarget(L, p, { ...rounding, atMost: careful }) : L;
      rounding = { from: topSet, way: p.exercise.loadSemantics === 'assisted' ? 1 : -1 };
      L = poundTarget(roundQuarter(L * backoff.ratio), p, { ...rounding, atMost: !!working.atMost });
      provenance = PROVENANCE.STABLE_BACKOFF_PATTERN;
    }
  }

  // 6. REP TARGET (§11 beat rule + §13 expected-curve prior).
  let repsTarget;
  if (working.repsOverride != null && !(trimmed && working.nextStepKg)) { // an eased day asks for no reps past the range
    repsTarget = working.repsOverride;
  } else if (ADVANCES.has(provenance) || provenance === PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS) {
    repsTarget = band.min; // fresh range at the new load
  } else if (provenance === PROVENANCE.INSUFFICIENT_EVIDENCE) {
    repsTarget = band.min;
  } else if (working.layoffReps) {
    // G2 / item 17 (owner 2026-10-20): first session after a break asks for
    // exactly last time's reps at this position (no plus one), inside the
    // band. STRICT older-lifter property: never above what the same history
    // without the layoff flag would ask for. Where that baseline would
    // ADVANCE the load its reps restart at the band floor, so the layoff
    // keeps that reset rather than showing more reps than an unflagged
    // session (a senior flag never makes the prescription more aggressive).
    const E = expectedReps({ pos: pos.index, comparableHistory, today: p.today, band, category: p.exercise.category });
    const last = referenceRow && Number.isFinite(referenceRow.reps) ? referenceRow.reps : E;
    repsTarget = clamp(last, band.min, band.max);
    const baselineReps = weightOnly ? null : resolveSetPrescription({ ...p, senior: { ...p.senior, layoffDays: null } }, position).repsTarget;
    if (Number.isFinite(baselineReps)) repsTarget = Math.min(repsTarget, baselineReps);
  } else {
    const E = expectedReps({ pos: pos.index, comparableHistory, today: p.today, band, category: p.exercise.category });
    // D227 E1: a reps-first exercise of an authored plan builds to 20.
    const repCap = Number.isFinite(working.repsCeiling) ? working.repsCeiling : band.max;
    repsTarget = clamp(Math.min(E + 1, repCap), band.min, repCap);
    // G2 / item 17 (owner 2026-10-20): the range was topped but the load
    // holds (effort unknown or very hard). Reps may rise to last time's reps
    // at this position, never past them, so the box is not lower than what
    // the lifter just did. Only these two holds, and the one after fewer sets
    // by choice (D320); band.max still caps every other path.
    if ((provenance === PROVENANCE.HOLD_EFFORT_UNKNOWN || provenance === PROVENANCE.HOLD_EFFORT_VERY_HARD || working.shortHeld)
      && referenceRow && Number.isFinite(referenceRow.reps) && referenceRow.reps > repsTarget) {
      repsTarget = referenceRow.reps;
    }
  }

  // AMRAP positions: capability/load only, never a numeric rep target (§15).
  if (pos.setType === 'amrap') {
    repsTarget = null;
  }

  // 7. SENIOR TRIM: readiness/re-entry AND the layoff 0.9 factor, applied
  // LAST, downward only. Both trims are independent mechanisms (a genuine
  // training-gap layoff and a same-day readiness answer can coexist) so
  // they compose rather than picking one — unlike readiness/re-entry
  // easing, which share one magnitude and are never stacked upstream.
  const assisted = p.exercise.loadSemantics === 'assisted';
  const seniorTrim = (load, layoffFactor) => applySeniorTrims(load, { tweak, layoffFactor, assisted, exercise: p.exercise });
  const untrimmed = L;
  const buildingBack = preBreakLoad(p) != null;
  const [harder, easier] = assisted ? [Math.min, Math.max] : [Math.max, Math.min];
  const backoffFrom = (top) => {
    const eased = top * backoff.ratio;
    return snapEaseToLoadable(eased, top, p.exercise, { assisted, floor: leastEased(eased, assisted), limit: eased });
  };
  if (noTodayEvidence && p.today.overrideLoad == null) {
    if (backoff && buildingBack && !trimmed && !working.seniorMultiplier) L = backoffFrom(working.L);
    L = seniorTrim(L, working.seniorMultiplier);
  } else if (L != null && (trimmed || (backoff && (buildingBack || isLayoff(p.senior))))) {
    // A set already logged today was opened at the eased weight, so the easing is not
    // taken off it again, whatever the set number: only a load still harder than the
    // session's eased opening comes down, and no further than that opening. With no
    // opening to compare with, today's own weight stands.
    const start = { ...p, today: { ...p.today, working: [], overrideLoad: null, overrideReps: null } };
    const opensAt = (index) => resolveSetPrescription(start, { ...pos, index }, true).weight;
    const setsLogged = p.history.reduce((m, h) => Math.max(m, ...h.working.map((w) => w.pos)), 1);
    const own = opensAt(pos.index);
    const openings = [own, ...Array.from({ length: Math.min(pos.index - 1, setsLogged) }, (_, i) => opensAt(i + 1))];
    const known = openings.filter((w) => w != null);
    const opened = known.length ? harder(...known) : null;
    const isHarder = (w) => (assisted ? w < opened - 2e-3 : w > opened + 2e-3);
    let top = backoff ? working.L : L;
    if (trimmed && opened != null && isHarder(top)) top = harder(seniorTrim(top, null), opened);
    L = top;
    if (backoff) {
      // The back-off set planned at the start stands when the session is going to plan.
      L = backoffFrom(top);
      if (own != null) L = Math.abs(top - opened) <= 2e-3 ? own : (isHarder(top) ? harder : easier)(L, own);
    }
  }
  // The first session back was in a lower rep range: never more than it supports here.
  const supported = p.senior.firstBack && working.seniorMultiplier ? firstBackCeiling(p, pos.index, band) : null;
  if (supported != null && L != null) L = Math.min(L, supported);
  // A pound load in an eased session or on the way back is kept to the gram, carried
  // over or not: on the kilogram grid 165 lb would read as 164.8 lb from set 2.
  const exactPounds = L != null && (trimmed || isLayoff(p.senior) || buildingBack) && loadsInPounds(L, p.exercise);

  // Bodyweight / reps-only law (CALC-5 / FR-C4-4, migrated here): weight
  // suggestions are NEVER produced for unloaded work, unconditionally last.
  if (p.exercise.exerciseType === 'reps_only') {
    L = null;
  }

  const confidence = resolveConfidence({ comparableHistory, today: p.today, provenance });

  // A weight the person chose or logged today stands exactly (a logged bar weight only if that bar makes it); every
  // other target is one they can load.
  const theirs = provenance === PROVENANCE.USER_CHOICE_RESPECTED || (!!kit && kit.kind !== 'bar' && p.today.working.some((w) => w.weight === L));
  const keepExact = kit || targetsInPounds(p.exercise) ? theirs : exactPounds;
  const rounded = (kg) => {
    if (!kit) return targetsInPounds(p.exercise) ? loadTarget(kg, p, { atMost: careful }) : roundQuarter(kg);
    if (L !== untrimmed) return loadTarget(kg, p, { atMost: careful });
    // An easing with nothing lighter to give does not leave the step up standing either.
    if (trimmed && rounding.way === (assisted ? -1 : 1)) return loadTarget(rounding.from, p, { atMost: true });
    return loadTarget(kg, p, { ...rounding, atMost: careful });
  };
  let finalWeight = (L == null || !Number.isFinite(L)) ? null : Math.max(0, keepExact ? L : rounded(L));
  // Ruling 1 (B-plus): LOW confidence never manufactures a recommendation —
  // it falls back to the factual last-actual reference instead.
  if (provenance === PROVENANCE.INSUFFICIENT_EVIDENCE && referenceRow) {
    // The reference row shows the set as logged; the suggestion never repeats a mistyped one.
    const believed = p.history.map((s) => s.working.find((w) => w.pos === pos.index)).find(Boolean);
    finalWeight = believed ? believed.weight : null;
    // Best coach 5.2 item 4 (D277): the plan moved to a higher rep range, so the weight comes down to fit it.
    const fits = higherRangeLoad(p, pos.index, band);
    finalWeight = fits?.weight ?? finalWeight;
    // Engine review 2026-12-24 (3.9): the ruled return after a break (D237 item 17,
    // layoffTier) and the "I haven't trained" easing hold on this fallback too.
    // Past 45 days no session is comparable, so the longest breaks land here and
    // used to get the full old load. With no break it stays the last actual.
    const layoff = isLayoff(p.senior);
    if (p.exercise.exerciseType !== 'reps_only'
      && (layoff || (tweak && tweak.because === 'athlete_reentry_choice'))) {
      finalWeight = seniorTrim(finalWeight, layoff ? layoffTier(p.senior.layoffDays).loadFactor : null);
    }
    finalWeight = loadTarget(finalWeight, p, { atMost: layoff || careful, ...(kit && fits && !layoff ? { from: fits.from.weight, way: -1 } : {}) });
  }

  // A weight the person set themselves today stands.
  if (p.today.overrideLoad == null) finalWeight = noMoreThanLast(finalWeight, p);
  // Held because the kit's next weight is too far: which one it is, for the words beside the target.
  const nextStepKg = !backoff && finalWeight != null && provenance !== PROVENANCE.SENIOR_RECOVERY_HOLD ? working.nextStepKg : null;

  const prefill = (excludedExerciseType || excludedSetType)
    ? false
    : (provenance === PROVENANCE.FIRST_TIME_BAND ? (finalWeight != null) : true);

  return {
    weight: finalWeight,
    repsTarget: repsTarget == null ? null : Math.round(repsTarget),
    repsBand: { ...band },
    provenance,
    confidence,
    prefill,
    reference: shownRow,
    ...(nextStepKg ? { nextStepKg } : {}),
  };
}
