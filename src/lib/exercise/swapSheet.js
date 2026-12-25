/**
 * swapSheet.js: what the logger's swap sheet says and in what order. Presentation only: which exercises are valid swaps
 * is decided by swapEngine, the person's own limits and the plan's checks, and nothing here changes any of them.
 * Pure: no I/O, no clock.
 */
import { muscleDisplayName } from '../algorithms';
import { joinSep } from '../displayFormat';
import { equipmentDisplayLabel } from '../exerciseDisplay';
import { parseProfiles } from '../poolGenerator';

const muscleOf = (ex) => {
  const m = String(ex?.primaryMuscle ?? '').toLowerCase();
  return m === 'shoulders' ? 'side_delts' : m;
};
const lowerFirst = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/** Whether the person's equipment setting covers an exercise: the swap engine's own rule (untagged rows always fit). */
export function fitsEquipment(exercise, equipment) {
  if (!equipment || Array.isArray(equipment)) return true;
  const profiles = parseProfiles(exercise);
  return profiles.length === 0 || profiles.includes(equipment);
}

/** Close enough to suggest: the same main muscle, or the same movement. Anything else is under All exercises. */
export function isCloseSwap(original, candidate) {
  if (muscleOf(original) && muscleOf(original) === muscleOf(candidate)) return true;
  return !!original?.movementPattern && original.movementPattern === candidate?.movementPattern;
}

/**
 * Why this exercise is a swap for that one, in the words a lifter uses.
 * @param {object} original
 * @param {object} candidate
 * @param {{ avoids?: ?string, lead?: ?string }} [opts] avoids: what the person flagged that the original involves and this
 *   one does not ("reaching overhead"); lead: why the first row is first ("Closest match").
 */
export function swapReasonLine(original, candidate, { avoids = null, lead = null } = {}) {
  const a = muscleOf(original);
  const b = muscleOf(candidate);
  const sameMuscle = !!a && a === b;
  const samePattern = !!original?.movementPattern && original.movementPattern === candidate?.movementPattern;
  const works = b ? `more for your ${lowerFirst(muscleDisplayName(b))}` : null;
  let why;
  if (sameMuscle && samePattern) why = 'Same muscle, same movement';
  else if (sameMuscle) why = 'Same muscle, different movement';
  else if (samePattern) why = works ? `Same movement, ${works}` : 'Same movement';
  else why = works ? `Different movement, ${works}` : 'Different movement';
  if (lead) why = `${lead}: ${lowerFirst(why)}`;
  const kit = equipmentDisplayLabel(candidate);
  return joinSep(why, kit && kit !== equipmentDisplayLabel(original) ? kit : null, avoids ? `no ${avoids}` : null);
}

/**
 * The suggestions, best match first. `offered` is the ordered list the sheet already offers (it stays on top); `wide` is
 * the same ranking over the whole library, used to fill the list after the plan's own check has removed some, so one
 * blocked match never costs a place. `allowed` is asked only until the list is full.
 */
export function fillSuggestions({ original, offered = [], wide = [], allowed = null, limit = 8 }) {
  const out = [];
  const seen = new Set();
  for (const c of [...offered, ...wide]) {
    if (out.length >= limit) break;
    const id = c?.exercise?.id;
    if (id == null || seen.has(id)) continue;
    seen.add(id);
    // The person's own past choice for this slot stays, however far it is.
    if (!c.personal?.tag && !isCloseSwap(original, c.exercise)) continue;
    if (allowed && !allowed(c.exercise)) continue;
    out.push(c);
  }
  return out;
}

/** Every other exercise: the same main muscle first, closest first, then the rest by name. */
export function orderLibrary(ranked = []) {
  const name = (c) => c.exercise?.name ?? '';
  const same = ranked.filter((c) => c.sameMuscle);
  const rest = ranked.filter((c) => !c.sameMuscle).sort((a, b) => name(a).localeCompare(name(b)));
  return [...same, ...rest].map((c) => c.exercise);
}

/** The line under an exercise the plan's checks keep out, from the checks' own sentence. */
export function ruledOutLine(why) {
  if (!why) return null;
  if (/has no checks for this exercise/.test(why)) return 'Your plan cannot check this one';
  // The first reason is enough beside a name.
  return `Your plan rules this out: ${why.replace(/^With this change /, '').split(', and ')[0].replace(/\.$/, '')}`;
}

/** The heaviest working set of a past workout, most reps on a tie; null when there is none with reps. */
export function topSetOf(sets = []) {
  let top = null;
  for (const s of sets) {
    if ((s?.setType ?? 'straight') === 'warmup') continue;
    const weight = Number(s.weight) || 0;
    const reps = Number(s.actualReps ?? s.reps) || 0;
    if (reps <= 0) continue;
    if (!top || weight > top.weight || (weight === top.weight && reps > top.reps)) top = { weight, reps };
  }
  return top;
}

/**
 * More suggestions from the same ranking, after a plan's own check has removed some of the first ones: what is already
 * offered stays as it is, and `wide` (the whole library, ranked) fills the places left, close swaps first come.
 */
export function topUpSuggestions({ original, offered = [], wide = [], allowed = null, limit = 8 }) {
  const shown = new Set(offered.map((c) => c?.exercise?.id));
  const more = fillSuggestions({
    original, wide: wide.filter((c) => !shown.has(c?.exercise?.id)), allowed, limit: Math.max(0, limit - offered.length),
  });
  return [...offered, ...more];
}

/**
 * The person's recently used lifts that are valid swaps here, most recent first. `exercises` is what the sheet would let
 * them pick at all (their limits and set-asides already applied); this keeps the close ones that fit their equipment and
 * are not suggested above. `allowed` (a plan's check, which costs more) is asked last, and only until the list is full.
 */
export function recentSwaps({ original, exercises = [], recentIds = [], excludeIds = [], equipment = null, allowed = null, limit = 5 }) {
  const byId = new Map(exercises.map((e) => [String(e.id), e]));
  const skip = new Set([original?.id, ...excludeIds].map(String));
  const out = [];
  for (const id of recentIds) {
    if (out.length >= limit) break;
    const e = skip.has(String(id)) ? null : byId.get(String(id));
    if (e && isCloseSwap(original, e) && fitsEquipment(e, equipment) && (!allowed || allowed(e))) out.push(e);
  }
  return out;
}
