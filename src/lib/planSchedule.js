/**
 * planSchedule.js: what a library plan asks of the person before they add it.
 * Time per workout (the app's own estimator), the weeks of the block it
 * starts, and, where the plan does not fit the person's chosen days or kit,
 * one line saying why. Pure: no I/O, no clock. Nothing here changes a plan.
 */
import { estimateWorkoutMinutes } from './planEngine';
import { BLOCK } from './plan/science';
import { getPlanDays } from './onboarding/freeStarter';
import { seedEquipment } from './equipmentItems';
import { authoredBlockPhases, authoredRirLadder, authoredWeeklyByMuscle, isAuthoredFacts } from './library/authored';
import { plural } from './displayFormat';

/** One workout's estimated minutes from its routine_exercises rows, as the library list estimates it; null for none. */
export function routineMinutes(rows) {
  const list = (rows ?? []).map((row) => row?.routineExercise).filter(Boolean)
    .map((re) => ({ sets: re.recommendedSets ?? 3, restSec: re.restSeconds ?? 90 }));
  return list.length ? estimateWorkoutMinutes(list) : null;
}

const AUTHORED_WORDS = { health: 'Health', ramp1: 'Ramp 1', ramp2: 'Ramp 2', growth: 'Growth', reduction: 'Recovery' };
const spare = (rir) => `${rir} ${plural(rir, 'rep')} to spare on each set`;

/**
 * The weeks of the block that adding and starting this plan begins. An
 * authored plan has its own phases and set counts; every other plan takes the
 * block activatePlanWithBlock writes (its reps-in-reserve ladder, the last
 * week lighter).
 * @param {object|null} facts  the plan's stored facts
 * @param {(i: number, n: number) => string} wordFor  the block card's own word for week i of n
 * @returns {Array<{ week: number, word: string, detail: string }>}
 */
export function blockWeekLines(facts, wordFor) {
  if (isAuthoredFacts(facts)) {
    const phases = authoredBlockPhases(facts, 1);
    const ladder = authoredRirLadder(facts, 1);
    const byMuscle = Object.values(authoredWeeklyByMuscle(facts, 1));
    return phases.map((phase, i) => {
      const sets = byMuscle.reduce((sum, weeks) => sum + (weeks[i] || 0), 0);
      return {
        week: i + 1,
        word: AUTHORED_WORDS[phase] ?? 'Growth',
        detail: [sets > 0 ? `${sets} sets` : null, spare(ladder[i])].filter(Boolean).join(', '),
      };
    });
  }
  const n = BLOCK.rirLadder.length;
  return BLOCK.rirLadder.map((rir, i) => ({
    week: i + 1,
    word: wordFor(i, n),
    detail: i === n - 1 ? `Lighter week: fewer sets, ${spare(rir)}` : spare(rir),
  }));
}

// A library exercise's equipment, as the checklist item that provides it. Anything else is not judged.
const ITEM_FOR_EQUIPMENT = {
  barbell: 'barbell', landmine: 'barbell', dumbbell: 'dumbbells', cable: 'cables', machine: 'machines',
  smith: 'machines', kettlebell: 'kettlebells', band: 'bands',
};
const ITEM_WORDS = {
  barbell: 'a barbell', dumbbells: 'dumbbells', cables: 'a cable machine', machines: 'weight machines',
  kettlebells: 'kettlebells', bands: 'resistance bands',
};

const andList = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

/**
 * Why a library plan does not fit what the person chose, or null when it fits
 * or there is nothing to judge it by. More days than they train comes first,
 * then kit they did not tick. A full gym covers every plan.
 * @param {object} plan
 * @param {string[]} equipment  the equipment values of the plan's exercises
 * @param {object|null} profile  the person's profile (daysPerWeek, equipment, equipmentItems)
 * @returns {string|null}
 */
export function planUnfitReason(plan, equipment, profile) {
  if (!profile) return null;
  const chosen = Number(profile.daysPerWeek);
  const days = getPlanDays(plan);
  if (chosen > 0 && days != null && days > chosen) return `Needs ${days} or more training days`;
  if (!profile.equipment && !profile.equipmentItems?.length) return null;
  const { items, answer } = seedEquipment(profile);
  if (answer === 'full_gym') return null;
  const have = new Set(items);
  const missing = [...new Set((equipment ?? []).map((e) => ITEM_FOR_EQUIPMENT[e]).filter((k) => k && !have.has(k)))];
  return missing.length ? `Needs ${andList(missing.map((k) => ITEM_WORDS[k]))}` : null;
}
