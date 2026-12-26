/**
 * progressHome.js - the redesigned Progress tab's view-models and wording
 * (LOC-742 Step 6; plan section 3, Step 6; review items 18, 48, 53, 55).
 *
 * Pure: no I/O, no store, no engine import. Everything here re-presents what
 * the existing producers already return, so the new tab can never disagree
 * with the screens it opens:
 *   - Strength and the Lifts list read ONE pass (`computeStrengthLifts`,
 *     pillars.js), so "9 of 18" is the length of the list under it (items 48
 *     and 55, F-238);
 *   - Bodyweight reads `bodyPillarCopy` over the shared weight-trend
 *     derivation, so its figure is withheld exactly when that derivation says
 *     so (calm mode, an open ED flag, a failed read) and by nothing local;
 *   - Training this week reads the plan-week and volume-strip builders Train
 *     reads.
 * No target, floor or coaching verdict is produced here.
 *
 * Gym loads are STORED in kilograms and written in the person's own unit (`units`, kg or lbs), converted by format.loadIn, and are
 * drawn with a no-break space ("100 kg", "220.5 lb"). Body weight is a
 * separate path: `formatBodyWeight` in units.js, not the gym-load producer.
 */
import { formatNumber, loadIn, NBSP } from '../format';
import { formatCount, formatDate, joinFigureUnit } from '../displayFormat';
import { formatBodyWeight, formatApproxBodyWeightRate } from '../units';
import { bodyPillarCopy } from './pillars';
import { trendDirection, twoWeekWindowPhrase } from '../weightTrend';
import { weightVerdictLines } from '../bodyMetricsDisplay';
import { PLAN_WORKOUTS_LABEL, WEEK_WORKOUTS_LABEL } from './weeklyWorkoutCount';

/** S12 (LOC-754): says what "stronger" means in the Strength section. */
export const STRENGTH_EXPLAINER = 'Exercises where your best set improved in the last 30 days';

/** The headline's label beside its ring. */
export const STRENGTH_LABEL = 'Exercises getting stronger';

/** The label the approved card carries (review item 18). */
export const PERSONAL_BEST_LABEL = 'Latest personal best';

const unitWord = (units) => (units === 'lbs' ? 'lb' : 'kg');

/**
 * A gym load in the person's own unit with its unit kept beside it: "100 kg".
 * @param {number} value
 * @param {'kg'|'lbs'} [units]
 */
export function formatGymLoad(value, units = 'kg') {
  if (value == null || !Number.isFinite(Number(value))) return '';
  // `value` is stored kilograms; pounds are converted here (F-174).
  return `${formatNumber(Number(loadIn(value, units)))}${NBSP}${unitWord(units)}`;
}

/**
 * A body-weight line with every figure kept beside its unit (review item 60):
 * "Mon 23 Nov · 92.4 kg" never wraps to "92.4" over "kg", and "14 st 9 lb"
 * keeps its stone and its pounds whole. joinFigureUnit covers kg, lb and the
 * rest; stones are added here (they are only a body-weight unit).
 * @param {string} text
 */
export function keepFigureWithUnit(text) {
  const joined = joinFigureUnit(text);
  return typeof joined === 'string' ? joined.replace(/(\d) (st)(?![A-Za-z0-9])/g, `$1${NBSP}$2`) : joined;
}

/** "100 kg × 5": a best set, the multiplication sign and the reps. */
export function formatBestSet(lift, units = 'kg') {
  if (!lift) return '';
  return `${formatGymLoad(lift.weight, units)} × ${lift.reps}`;
}

/**
 * The Strength section's headline from the shared pass.
 * `improved` is `improvedLifts.length`, not a second count. With nothing
 * compared yet there is no headline (it would read "0 of 0"): `null`, and the
 * caller shows the pillar's own starting-point line.
 *
 * @param {{ improvedLifts: Array<object>, comparedCount: number }} summary
 * @returns {{ improved: number, compared: number, text: string, spoken: string } | null}
 */
export function strengthHeadline(summary) {
  const compared = Number(summary?.comparedCount) || 0;
  if (!(compared > 0)) return null;
  const improved = Array.isArray(summary?.improvedLifts) ? summary.improvedLifts.length : 0;
  const text = `${formatCount(improved)} of ${formatCount(compared)}`;
  return {
    improved,
    compared,
    text,
    spoken: `${text} ${STRENGTH_LABEL.toLowerCase()}. ${STRENGTH_EXPLAINER}.`,
  };
}

/**
 * The Latest personal best card: the newest new best in the window (the pillar's own
 * `featuredBest`), as the label, the lift, its best set and the day. Null with no new best.
 * @param {{ featuredBest?: object|null }} summary
 * @param {'kg'|'lbs'} units
 */
export function personalBestCard(summary, units) {
  const best = summary?.featuredBest;
  if (!best) return null;
  const reps = `${best.reps} rep${best.reps === 1 ? '' : 's'}`;
  return {
    label: PERSONAL_BEST_LABEL,
    name: best.exerciseName,
    exerciseId: best.exerciseId,
    detail: [`${formatGymLoad(best.weight, units)} × ${reps}`, Number.isFinite(best.at) && best.at > 0 ? formatDate(new Date(best.at), 'short') : null].filter(Boolean).join(' · '),
    spoken: `${PERSONAL_BEST_LABEL}. ${best.exerciseName}, ${formatGymLoad(best.weight, units)} for ${reps}.`,
  };
}

/**
 * One row of the Lifts "Getting stronger" list: the exercise, its best set and
 * the day of the new best. No change figure is invented.
 * @param {object} lift one entry of `improvedLifts`
 * @param {'kg'|'lbs'} units
 */
export function liftRow(lift, units) {
  const day = Number.isFinite(lift?.at) ? `New best ${formatDate(new Date(lift.at), 'short')}` : null;
  return {
    key: String(lift.exerciseId),
    exerciseId: lift.exerciseId,
    name: lift.exerciseName,
    detail: [formatBestSet(lift, units), day].filter(Boolean).join(' · '),
  };
}

/**
 * The Bodyweight section. The figure is shown only where the shared derivation
 * allows it (`pillarFigure !== false`, a trend of at least two weigh-ins and a
 * smoothed figure); otherwise the section carries the derivation's own calm or
 * flag line and no figure (S15: calm mode alone, an open flag or a failed read).
 *
 * @param {object|null} weightTrend  useWeightTrend's result
 * @param {'st'|'kg'|'lbs'} bodyWeightUnits
 * @returns {{ withheld: boolean, figure: string|null, caption: string|null, line: string|null, evidence: string|null, spoken: string }}
 */
export function bodyweightSection(weightTrend, bodyWeightUnits) {
  const copy = bodyPillarCopy(weightTrend, bodyWeightUnits || 'st');
  // The row copy drops the derivation's full stop (it is a fragment beside other
  // rows); this section writes the sentence on its own line, so it keeps the
  // derivation's own words whole.
  const sentence = weightTrend?.render && weightTrend.insight ? String(weightTrend.insight) : copy.state;
  const showFigure = !!weightTrend?.render
    && weightTrend.pillarFigure !== false
    && weightTrend.state >= 2
    && weightTrend.ewmaNow != null;
  if (!showFigure) {
    // A safety withhold is the derivation's own marker: calm mode or an open flag
    // (a failed read is mapped to an open flag by useWeightTrend). `pillarFigure: false`
    // also means only "no figure to show" (a lapsed trend, no calm, no flag), so it
    // is never read as a safety state: that person still gets the plain line and the
    // Log weight action.
    const withheld = !!weightTrend?.render && !!(weightTrend.calm || weightTrend.edFlagOpen);
    return {
      withheld,
      figure: null,
      caption: null,
      line: sentence,
      evidence: null,
      spoken: `Bodyweight. ${sentence}`,
    };
  }
  const figure = formatBodyWeight(weightTrend.ewmaNow, bodyWeightUnits || 'st');
  // ONE line under the figure: the rate and the period the derivation reads it over ("about +0.4 kg a week over the
  // last 2 weeks"). A reading the one steady rule calls steady says "Holding steady" and no signed rate, so this
  // screen never implies a direction Body metrics does not. The derivation's sentence and its "Trend 82.4 kg, ..." evidence both said the same again.
  // Without a two-week reading the derivation's own sentence stands alone.
  const twoWeek = weightTrend.twoWeek;
  // The rate is shown only where the engine says a rate is justified (`showRate`): in the "still taking shape" state
  // (7 to 13 weigh-ins) the derivation's own sentence is the caveat and stands alone.
  // With a verdict (coach or plan) the line is that verdict, in the words Body metrics prints (weightVerdictLines);
  // a bare direction never replaces it.
  const said = weightVerdictLines(weightTrend, twoWeek, bodyWeightUnits || 'st');
  let line = sentence;
  if (said.verdict) line = [said.verdict, said.direction].filter(Boolean).join(' ');
  else if (weightTrend.showRate === true && twoWeek && twoWeek.enough && Number.isFinite(twoWeek.ratePerWeek)) {
    line = trendDirection(twoWeek) === 'steady'
      ? `Holding steady ${twoWeekWindowPhrase(twoWeek)}`
      : `${formatApproxBodyWeightRate(twoWeek.ratePerWeek, bodyWeightUnits || 'st')} ${twoWeekWindowPhrase(twoWeek)}`;
  }
  return {
    withheld: false,
    figure,
    caption: 'Current trend',
    line,
    evidence: null,
    spoken: `Bodyweight. Current trend ${figure}. ${line}`,
  };
}

/**
 * Training this week from the plan-week summary and the volume strip (the two
 * builders Train reads). `workouts` is "2 of 4" with a plan and "2" without;
 * the ring is drawn only with a plan's denominator.
 * @param {{ value: string, label: string, ring: [number, number]|null }} workouts weeklyWorkoutCount's result
 * @param {{ loggedSets: number, musclesWorked: number }|null} strip
 */
// The labels and the count itself live in the one producer, weeklyWorkoutCount.js (LOC-1163).
export { PLAN_WORKOUTS_LABEL, WEEK_WORKOUTS_LABEL };

export function trainingWeekFigures(workouts, strip) {
  const sets = Number(strip?.loggedSets) || 0;
  const muscles = Number(strip?.musclesWorked) || 0;
  return {
    workouts: { value: workouts.value, label: workouts.label, ring: workouts.ring },
    sets: {
      value: formatCount(sets),
      // Design round 2 (2026-12-19, R2): "Sets across 12 muscles" ran to three lines in a half-width stat at 360.
      label: `Sets, ${muscles} muscle${muscles === 1 ? '' : 's'}`,
    },
  };
}
