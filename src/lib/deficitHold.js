/**
 * deficitHold.js: whether the engine's "no deficit for this person" rule (deficitHoldReason: under 18, a BMI under
 * 18.5, or pregnant or postnatal) holds for the signed-in person now, from the saved records, and what that takes off a goal list (founder
 * ruling, 24 Dec 2026). No threshold here: the rule and its figures stay in nutritionEngine.js, and the records are
 * read through the one mapping every maintenance figure uses (maintenanceInputs.js).
 */
import { deficitHoldReason } from './nutritionEngine';
import { pregnancyOf, PREGNANCY_UNKNOWN } from './bodyAnswers';
import { readPregnancy } from './bodyAnswersRead';
import { ENGINE_PHASE_LABELS } from './coachGoalLabel';

// Every goal the engine sets below maintenance (phaseAdj -5 %, -13 % and -22 % in nutritionEngine.js), under each key it
// is saved by: a nutrition goal, a training phase (`cut`) or the coach's phase. `recomp` is "Hold muscle, lose fat".
const DEFICIT_GOALS = Object.freeze(['cut', 'recomp', 'mild_cut', 'aggressive_cut']);

/** Pure. Whether a saved goal or phase key is one that eats below maintenance. */
export function isDeficitGoal(key) {
  return DEFICIT_GOALS.includes(key);
}

/** Pure. The goals to offer (`key`, or a training phase's `nutritionKey`): all, or, while a reason holds, no deficit. */
export function goalsOffered(options, reason) {
  return reason ? options.filter((o) => !isDeficitGoal(o?.nutritionKey ?? o?.key)) : options;
}

/** Pure. The saved goal or phase as it may be named: null while a reason holds and it is a deficit goal. */
export function goalNamed(key, reason) {
  return reason && isDeficitGoal(key) ? null : (key ?? null);
}

// The review sentences and calorie holds that measure the weight trend against the goal's rate (weeklyCoach.js).
const RATE_REASONS = ['on_target_holding', 'holding_off_target', 'off_target_cal_up', 'off_target_cal_down'];
const RATE_HOLD_CODES = ['step_too_small', 'three_weeks_close', 'waiting_for_weeks'];
export const RATE_HOLD_LINES = Object.freeze([
  'Calorie target stays the same. Your weight trend is on target.',
  'Calorie target stays the same. The first weeks of a cut lose water as well as fat, so your coach waits for your weight trend to settle before reading its rate.',
]);
const measuresTheRate = (d) => d?.type === 'calories' && (RATE_HOLD_CODES.includes(d.code) || RATE_HOLD_LINES.includes(d.reason));

// The goal a week line names ("Week 3 \u00b7 Mild cut", or the goal alone when the week is not known), and the ones that may
// stay: a word the engine no longer uses ("Moderate cut", on an old saved week) is not known to be safe, so it goes too.
const goalInWeekLine = (line) => (typeof line === 'string' ? line.split(' \u00b7 ').filter((p) => !/^Week \d+$/.test(p)).join(' \u00b7 ') : '');
const MAY_STAY = Object.keys(ENGINE_PHASE_LABELS).filter((k) => !isDeficitGoal(k)).map((k) => ENGINE_PHASE_LABELS[k]);

const asksToWeigh = (text) => typeof text === 'string' && /weigh-ins?\b|morning weight|weight trend/i.test(text);
const withoutWeighAsks = (text) => (text.match(/[^.!?]+[.!?]+(?:\s|$)/g) ?? []).filter((s) => !asksToWeigh(s)).join('').trim() || null;

/** Pure. A week the engine did not judge is saved as 'maint' whatever the goal, with the real goal in its week line. */
function namesADeficit({ goalPhase, weekLabel }) {
  const said = goalInWeekLine(weekLabel);
  return isDeficitGoal(goalPhase) || (said !== '' && !MAY_STAY.includes(said));
}

/**
 * Pure. A weekly review as it may be shown. While a reason holds, a review of a deficit goal, judged or not, leaves out the goal's name,
 * every sentence that measures the trend against that goal's rate, and the verdict on that rate: the target no longer
 * asks for a loss. Every other sentence, the safety ones included, and the measured trend itself, stay as they came.
 * In pregnancy and after birth no trend is judged against any goal's rate, so the same goes for every review; a goal that is
 * not a deficit keeps its name.
 * For showing only: decisions, applies and saved records read the review itself. Anybody else gets the same object back.
 */
export function reviewShown(output, reason) {
  if (!output || !reason) return output;
  const deficit = namesADeficit(output);
  if (!deficit && reason !== 'pregnancy') return output;
  const { weekLabel, whyThisWeek, primary, trend, weight, heldDecisions, dataNote, adjustments } = output;
  // A review saved before the weight read went off asks for no weigh-in now either (weeklyCoach.js words, whole sentences).
  const off = reason === 'pregnancy';
  const training = adjustments?.training;
  return {
    ...output,
    ...(off ? {
      weightReadOff: true,
      ...(asksToWeigh(dataNote) ? { dataNote: null } : {}),
      ...(asksToWeigh(training?.note) ? { adjustments: { ...adjustments, training: { ...training, note: withoutWeighAsks(training.note) } } } : {}),
    } : {}),
    ...(deficit ? { goalPhase: null, weekLabel: String(weekLabel ?? '').match(/^Week \d+(?= \u00b7 |$)/)?.[0] ?? null } : {}),
    whyThisWeek: RATE_REASONS.includes(primary?.reasonKey) || (off && primary?.reasonKey !== 'rapid_loss_corrected' && asksToWeigh(whyThisWeek)) ? null : whyThisWeek,
    trend: trend ? { ...trend, onTarget: null, inBand: null, goalRatePct: null } : trend,
    weight: weight ? { ...weight, onTarget: null, ...(deficit ? { goalPhase: null } : {}) } : weight,
    heldDecisions: Array.isArray(heldDecisions) ? heldDecisions.filter((d) => !measuresTheRate(d) && !(off && d?.type === 'calories' && asksToWeigh(d.reason))) : heldDecisions,
  };
}

/** The store's copy of this person's profile, or null when the store holds somebody else. */
export function storeProfileFor(userId) {
  try {
    // eslint-disable-next-line global-require
    const st = require('../store/useAppStore').default.getState();
    return !st.user || st.user.id === userId ? (st.userProfile ?? null) : null;
  } catch (_) { return null; }
}

/** The reason from the profile in memory alone, for a first render before the records are read. */
export function profileHoldReason(profile) {
  return deficitHoldReason({
    ageYears: profile?.ageYears ?? profile?.age, heightCm: profile?.heightCm, weightKg: profile?.weightKg,
    pregnancy: pregnancyOf(profile),
  });
}

/**
 * The saved records and the reason they give.
 * `unread`: the pregnancy answer is not known yet, which holds (`reason`). `known` is the reason the records that were read
 * give by themselves: a write that cannot be taken back (energyChoiceEnforce.js) waits for that one.
 * @returns {Promise<{ reason: ?string, known: ?string, unread: boolean, inputs: object }>}
 */
export async function readDeficitHold(userId, { userProfile = storeProfileFor(userId), targets, composition } = {}) {
  /* eslint-disable global-require */
  const { readMaintenanceInputs } = require('./maintenanceInputs');
  const { normaliseMaintenanceInputs } = require('./effectiveMaintenanceService');
  /* eslint-enable global-require */
  const inputs = await readMaintenanceInputs(userId, { userProfile, targets, composition });
  // Given no profile: the answer is read for itself, so one that cannot be read holds and one that is not there does not.
  const pregnancy = userProfile ? null : await readPregnancy(userId);
  if (pregnancy) inputs.pregnancy = pregnancy;
  const body = normaliseMaintenanceInputs(inputs);
  const unread = body.pregnancy === PREGNANCY_UNKNOWN;
  return { reason: deficitHoldReason(body), known: deficitHoldReason(unread ? { ...body, pregnancy: null } : body), unread, inputs };
}
