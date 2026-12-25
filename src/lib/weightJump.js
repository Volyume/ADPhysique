/**
 * weightJump.js: the one calm line for a weigh-in that jumps up against the person's trend (register D317). Said as the
 * weigh-in is saved, on tapping its dot on the weight chart, and to a screen reader on its row in History.
 *
 * WHEN: a rise of at least 0.6 kg on the previous weigh-in (one no more than 14 days back) that is also above the
 * trend weight, with at least three earlier weigh-ins of the person's own. Never a fall: nothing here may explain a
 * loss away.
 *
 * WHAT: at most two sentences. The size of the rise, then ONE more: a reason the weigh-ins or the training log hold, or
 * a sentence on single readings and the trend. No advice, no other figure, and nothing about food or the body.
 *
 * SAFETY: silence is the default. `withheld` defaults to true; a missing goal, age or height is silence; so is a goal to
 * gain weight; and the engine's own under-18 and low-BMI rule is asked about every weight given, never the risen one
 * alone. It reads and changes no target, floor, gate or coaching decision.
 * Pure: the reads are in weightJumpFacts.js.
 */
import { computeEWMA, deficitHoldReason } from './nutritionEngine';
import { localDayKey, civilDayDifference } from './dayKey';
import { formatWeightAmount, roundToDisplay, shortDate } from './bodyMetricsDisplay';
import { isEnrolmentSeedWeight } from './checkinDerive';
import { allocateExerciseVolume, exerciseForSet } from './algorithms';

export const JUMP_MIN_RISE_KG = 0.6;
export const JUMP_MIN_EARLIER_WEIGH_INS = 3;
export const JUMP_MAX_GAP_DAYS = 14;
/** "Usual" is the person's own days in the 14 before the one being compared, and needs at least four of them. */
export const NORM_DAYS = 14;
export const NORM_MIN_DAYS = 4;
/** Above this share of body weight no reason is offered: none of them accounts for a rise that size. */
const BIG_RISE_PCT = 2.5;
/** "Moves the trend weight only a little" is said only while that is so: half the smallest rise this line speaks of. */
const LITTLE_TREND_MOVE_KG = JUMP_MIN_RISE_KG / 2;
const TREND_DAYS = 90;
const GAP_DAYS = 3;
const LATER_WEIGH_IN_MIN = 180;
const LEG_SETS_MIN = 8;
const LOWER_BODY = new Set(['quads', 'hamstrings', 'glutes', 'calves', 'adductors']);

/**
 * The saved goals the line may speak under, by every key a goal is stored under (nutrition goal, training phase, coach's
 * phase). A list of what may, so a goal to gain weight, or a word nobody knows, is silence.
 */
const GOALS_SPOKEN_TO = new Set(['maintain', 'maint', 'recomp', 'cut', 'mild_cut', 'aggressive_cut']);

/** TREND_WEIGHT_INFO's own words (bodyMetricsDisplay.js), as a sentence. */
export const JUMP_TREND_LINE = 'One heavy or light morning moves the trend weight only a little.';
/** For a rise that did move the trend: the nutrition guide's own idea (NutritionEducationScreen.js). */
export const JUMP_BIG_LINE = 'The trend is what counts.';

const kgOf = (r) => Number(r?.weightKg);
const median = (values) => {
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
};
const mean = (values) => values.reduce((s, v) => s + v, 0) / values.length;
const minutesOf = (ms) => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };

/**
 * The clock time a weigh-in was first logged at. Exactly midnight or noon is a date with no time (a past day's entry),
 * and a weigh-in saved again carries the time of the correction, not of the reading: neither is a time.
 */
function clockOf(row) {
  if (Number(row.updatedAt) > Number(row.createdAt)) return null;
  const ms = Number(row.loggedAt);
  const d = new Date(ms);
  const exact = d.getMinutes() === 0 && d.getSeconds() === 0 && d.getMilliseconds() === 0;
  return exact && (d.getHours() === 0 || d.getHours() === 12) ? null : minutesOf(ms);
}

/**
 * Is the weigh-in on `dayKey` a jump?
 * @param {{ weighIns: Array<{weightKg: number, loggedAt: number, notes?: string}>, dayKey: string }} p
 * @returns {?{ kg: number, previousKg: number, trendKg: number, trendMoveKg: number, previousDayKey: string,
 *   gapDays: number, risePct: number, days: Array }}
 */
export function findWeightJump({ weighIns, dayKey } = {}) {
  const rows = (Array.isArray(weighIns) ? weighIns : [])
    .filter((r) => r && kgOf(r) > 0 && Number.isFinite(Number(r.loggedAt)) && r.deletedAt == null)
    .map((r) => ({ ...r, dayKey: localDayKey(Number(r.loggedAt)) }))
    .filter((r) => r.dayKey <= dayKey && civilDayDifference(dayKey, r.dayKey) <= TREND_DAYS);
  // The app's own smoother: one reading a day, oldest first, each with the trend weight as it stood that day.
  const days = computeEWMA(rows);
  const own = days.filter((r) => !isEnrolmentSeedWeight(r));
  const now = own[own.length - 1];
  if (!now || now.dayKey !== dayKey || own.length <= JUMP_MIN_EARLIER_WEIGH_INS) return null;
  const previous = own[own.length - 2];
  const gapDays = civilDayDifference(dayKey, previous.dayKey);
  const rise = kgOf(now) - kgOf(previous);
  if (!(Math.round(rise * 100) / 100 >= JUMP_MIN_RISE_KG) || gapDays > JUMP_MAX_GAP_DAYS || !(kgOf(now) > now.ewma)) return null;
  return {
    kg: kgOf(now),
    previousKg: kgOf(previous),
    trendKg: now.ewma,
    trendMoveKg: now.ewma - previous.ewma,
    previousDayKey: previous.dayKey,
    gapDays,
    risePct: (rise / kgOf(previous)) * 100,
    days: own,
  };
}

/** Working sets for the lower body, one row a day (warm-ups never count). */
export function legDayFacts(sets, dayOfWorkout, exercises) {
  const byDay = new Map();
  for (const s of sets || []) {
    const dayKey = dayOfWorkout.get(s.workoutId ?? s.workout_id);
    if (!dayKey || (s.setType ?? s.set_type) === 'warmup') continue;
    const main = allocateExerciseVolume(exerciseForSet(exercises, s)).find((m) => m.role === 'primary');
    if (main && LOWER_BODY.has(main.muscle)) byDay.set(dayKey, (byDay.get(dayKey) || 0) + 1);
  }
  return [...byDay].map(([dayKey, legSets]) => ({ dayKey, legSets }));
}

/** The day's figure and the person's own earlier ones, from rows of { dayKey, [field] }. */
function against(rows, field, dayKey) {
  const known = (rows || []).filter((r) => Number.isFinite(r?.[field]));
  const day = known.find((r) => r.dayKey === dayKey)?.[field];
  const usual = known.filter((r) => { const d = civilDayDifference(dayKey, r.dayKey); return d >= 1 && d <= NORM_DAYS; }).map((r) => r[field]);
  return { day, usual };
}

/** Pure. True unless there is at least one saved goal and every one of them is known not to be a goal to gain weight. */
export function goalKeepsSilent(goals) {
  const known = (Array.isArray(goals) ? goals : []).filter((g) => g != null && g !== '');
  return known.length === 0 || known.some((g) => !GOALS_SPOKEN_TO.has(g));
}

/**
 * Pure. True when the age or height is not known, or when the engine's under-18 or low-BMI rule holds at ANY of the
 * weights: a rise must not lift the hold the weigh-in before it was under.
 */
export function bodyKeepsSilent({ ageYears, heightCm } = {}, weightsKg = []) {
  if (![ageYears, heightCm, ...weightsKg].every((v) => Number.isFinite(v) && v > 0)) return true;
  return weightsKg.length === 0 || weightsKg.some((weightKg) => deficitHoldReason({ ageYears, heightCm, weightKg }) !== null);
}

/** The one reason said, in order: a gap of days, a weigh-in later in the day than usual, a hard leg session before it. */
function reasonFor(jump, legDays, dayKey, isToday) {
  if (jump.risePct > BIG_RISE_PCT) return null;
  if (jump.gapDays >= GAP_DAYS) return { reason: 'gap', sentence: 'The two weigh-ins are days apart.' };
  const clock = against(jump.days.map((r) => ({ dayKey: r.dayKey, min: clockOf(r) })), 'min', dayKey);
  if (clock.usual.length >= NORM_MIN_DAYS && clock.day >= median(clock.usual) + LATER_WEIGH_IN_MIN) {
    return { reason: 'later_weigh_in', sentence: 'This one was logged later in the day than your usual.' };
  }
  const [y, m, d] = dayKey.split('-').map(Number);
  const legs = against(legDays, 'legSets', localDayKey(new Date(y, m - 1, d - 1, 12).getTime()));
  if (legs.day >= LEG_SETS_MIN && (!legs.usual.length || legs.day >= mean(legs.usual))) {
    return { reason: 'legs', sentence: `Your log for ${isToday ? 'yesterday' : 'the day before'} shows a hard leg session.` };
  }
  return null;
}

/**
 * @param {object} p
 * @param {boolean} [p.withheld] true, and by default: no line
 * @param {{ ageYears: number, heightCm: number, latestWeightsKg?: number[] }} p.body  the person now
 * @param {Array<?string>} p.goals  every saved goal key
 * @param {Array} p.weighIns  the person's weigh-ins, { weightKg, loggedAt, notes, createdAt, updatedAt }
 * @param {string} p.dayKey   the weigh-in's own local day
 * @param {string} p.todayKey
 * @param {string} [p.bwu]
 * @param {Array<{ dayKey: string, legSets: number }>} [p.legDays]
 * @returns {?{ line: string, reason: ?string }}
 */
export function weightJumpLine({ withheld = true, body, goals, weighIns, dayKey, todayKey, bwu = 'st', legDays = [] } = {}) {
  if (withheld !== false || goalKeepsSilent(goals)) return null;
  const jump = findWeightJump({ weighIns, dayKey });
  if (!jump) return null;
  if (bodyKeepsSilent(body, [jump.previousKg, jump.trendKg, jump.kg, ...(body?.latestWeightsKg ?? [])])) return null;
  const isToday = dayKey === todayKey;
  const amount = formatWeightAmount(roundToDisplay(jump.kg, bwu) - roundToDisplay(jump.previousKg, bwu), bwu);
  let since = `the weigh-in before, ${shortDate(jump.previousDayKey)}`;
  if (jump.gapDays === 1) since = isToday ? 'yesterday' : 'the day before';
  const said = reasonFor(jump, legDays, dayKey, isToday);
  const little = jump.risePct <= BIG_RISE_PCT && jump.trendMoveKg <= LITTLE_TREND_MOVE_KG;
  return {
    line: `Up ${amount} on ${since}. ${said?.sentence ?? (little ? JUMP_TREND_LINE : JUMP_BIG_LINE)}`,
    reason: said?.reason ?? null,
  };
}
