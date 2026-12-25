/**
 * weightJumpFacts.js: the reads behind the weight jump line (weightJump.js decides and words it).
 *
 * SAFETY, fail closed. Everything the line depends on for safety is read here directly, after the save, because a
 * weigh-in can itself raise a flag. None of it goes through a reader that turns a failure into null
 * (maintenanceInputs.readMaintenanceInputs does): a read that throws, or a value that is not there, is no line. It is
 * all read twice, before and after the training log, so a state that comes on in between counts.
 *
 * Two things that are not there are answers and not gaps, as everywhere else in the app: no open flag, and calmer
 * coaching never chosen. An unanswered Wellbeing check does not withhold, as before.
 *
 * A training log that cannot be read costs its own reason and nothing else.
 */
import {
  getAllWorkouts, getExerciseLookup, getLatestCoachOutput, getMorningWeights, getNutritionTargets, getUserBodyProfile,
  getWorkoutSetsForWorkoutIds,
} from './database';
import { readSafetyState, withholdsFiguresWiderChain } from './safetyState';
import { storeProfileFor } from './deficitHold';
import { pregnancyOf } from './bodyAnswers';
import { buildMaintenanceInputs, latestWeighIn } from './maintenanceInputs';
import { normaliseMaintenanceInputs } from './effectiveMaintenanceService';
import { liveSafetyHolds } from './coachOutput/liveSafetyHolds';
import { computeEWMA, nutritionPhaseLabel } from './nutritionEngine';
import { localDayKey, parseLocalDay, addLocalCalendarDays } from './dayKey';
import { logError } from './errorLog';
import { findWeightJump, weightJumpLine, legDayFacts, NORM_DAYS } from './weightJump';

/** How long the saved-weight message stays when it carries the line: the house Undo time. */
export const JUMP_TOAST_MS = 8000;
/** The message's key, so a screen can take it away again (Toast's `hide`). */
export const JUMP_TOAST_KEY = 'weight-jump';

const said = new Set();
/** True the first time it is asked about a person's day while the app is open: a weigh-in saved again is not told twice. */
export function firstJumpSaid(userId, dayKey) {
  const key = `${userId}|${dayKey}`;
  if (said.has(key)) return false;
  said.add(key);
  return true;
}
/** For tests: a fresh app start. */
export function forgetJumpsSaid() { said.clear(); }

/**
 * Whether the latest saved weekly review leaves the line free to speak. A review that carries a safety hold
 * (liveSafetyHolds: the eating-pattern lockout, the energy floor, the rapid-loss correction, a failed diary read) or
 * the rapid-loss flag is silence; so is no saved review, and one whose stored text could not be read
 * (getLatestCoachOutput then returns the raw row, with `outputJson` still on it).
 */
function reviewIsClear(output) {
  return !!output && !('outputJson' in output) && !output.rapidWeightLossFlag && liveSafetyHolds(output).length === 0;
}

/**
 * The saved targets hold their phase as the name shown for it ("Lose weight (steady)"), not as a key. Its key when it is
 * the name of a goal the line may speak under; anything else (a goal to gain weight, an unknown name) goes on as it is
 * stored, which is silence.
 */
const NAMED_PHASES = ['maintain', 'recomp', 'mild_cut', 'aggressive_cut'];
const targetPhaseKey = (phase) => NAMED_PHASES.find((key) => nutritionPhaseLabel(key) === phase) ?? phase;

/** @returns {Promise<?{ body: object, goals: Array }>} what the line needs of the person, or null: say nothing */
async function readClearance(userId, userProfile) {
  const held = storeProfileFor(userId);
  if (!held || pregnancyOf(held) || pregnancyOf(userProfile)) return null;
  // Age and height come from the saved row alone: the copy in memory never stands in for one that is not there.
  const [profile, targets, output, weights] = await Promise.all([
    getUserBodyProfile(userId), getNutritionTargets(userId), getLatestCoachOutput(userId), getMorningWeights(userId, 90),
  ]);
  const scores = [profile?.scoffScore, held.scoffScore, userProfile?.scoffScore].filter((s) => s != null).map(Number);
  if (!profile || scores.some((s) => !Number.isFinite(s))) return null;
  // Last, so a flag or calmer coaching that came on during the reads above is seen.
  const safety = await readSafetyState(userId, { scoffScore: scores.length ? Math.max(...scores) : undefined });
  if (withholdsFiguresWiderChain(safety) || !reviewIsClear(output)) return null;
  const { ageYears, heightCm } = normaliseMaintenanceInputs(buildMaintenanceInputs({ profile }));
  return {
    body: { ageYears, heightCm, latestWeightsKg: [Number(latestWeighIn(weights)?.weightKg), computeEWMA(weights).pop()?.ewma] },
    goals: [targets?.goal, targetPhaseKey(targets?.phase), held.trainingPhase, held.goalPhase, held.goal],
  };
}

async function readLegDays(userId, dayKeys) {
  try {
    const windows = dayKeys.map((key) => {
      const day = parseLocalDay(key);
      return {
        from: localDayKey(addLocalCalendarDays(day, -1 - NORM_DAYS).getTime()),
        before: localDayKey(addLocalCalendarDays(day, -1).getTime()),
      };
    });
    const trained = (await getAllWorkouts(userId)).filter((w) => w.isCompleted && Number(w.startedAt) > 0)
      .map((w) => [w.id, localDayKey(Number(w.startedAt))]);
    const days = new Set(trained.map(([, key]) => key));
    const wanted = windows.filter((w) => days.has(w.before));
    const dayOf = new Map(trained.filter(([, key]) => wanted.some((w) => key >= w.from && key <= w.before)));
    if (!dayOf.size) return [];
    const [sets, exercises] = await Promise.all([getWorkoutSetsForWorkoutIds([...dayOf.keys()]), getExerciseLookup()]);
    return legDayFacts(sets, dayOf, exercises);
  } catch (e) {
    logError('weightJumpFacts.legs', e, { userId });
    return [];
  }
}

/**
 * The lines for several weigh-ins, by day. Days with no line are not in the map.
 * @param {object} p
 * @param {string} p.userId
 * @param {Array} p.weighIns  the weigh-ins with the ones asked about in them ({ weightKg, loggedAt, notes })
 * @param {string[]} p.dayKeys the weigh-ins' local days
 * @param {string} [p.bwu]
 * @param {?object} [p.userProfile] the caller's copy: a higher Wellbeing check score on it counts
 * @returns {Promise<Map<string, { line: string, reason: ?string }>>}
 */
export async function readWeightJumpLines({ userId, weighIns, dayKeys, bwu, userProfile = null }) {
  const lines = new Map();
  try {
    const jumps = userId ? dayKeys.filter((dayKey) => findWeightJump({ weighIns, dayKey })) : [];
    if (!jumps.length || !(await readClearance(userId, userProfile))) return lines;
    const legDays = await readLegDays(userId, jumps);
    const clearance = await readClearance(userId, userProfile);
    if (!clearance) return lines;
    for (const dayKey of jumps) {
      const jump = weightJumpLine({ withheld: false, ...clearance, weighIns, dayKey, todayKey: localDayKey(), bwu, legDays });
      if (jump) lines.set(dayKey, jump);
    }
    return lines;
  } catch (e) {
    logError('weightJumpFacts.read', e, { userId });
    return new Map();
  }
}

/** The line for one weigh-in, or null. */
export async function readWeightJumpLine({ dayKey, ...rest }) {
  return (await readWeightJumpLines({ ...rest, dayKeys: [dayKey] })).get(dayKey) ?? null;
}
