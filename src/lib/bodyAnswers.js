/**
 * bodyAnswers.js: two answers a person may give about their body in Settings, Coaching (founder ruling, 24 Dec 2026).
 *
 *   pregnancyAnswer     'pregnant' or 'postnatal', else absent. The engine then never sets or lowers calories below
 *                       maintenance (nutritionEngine.deficitHoldReason, the same hold as under 18 and a low BMI), and the
 *                       weight read is off: no trend verdict, no rate, no request to weigh in.
 *   weightLossMedicine  true for a prescribed weight-loss medicine. Words only: one line that puts protein and
 *                       strength training first. No engine module reads it, and no floor, gate or safety line changes.
 *
 * Both ride the profile blob (no column, no migration), each with the time it was last answered. An answer taken back is
 * removed and its time stays, so an older copy on another phone cannot bring it back.
 *
 * FAIL CLOSED: a profile whose read failed or has not finished (store `profileReadPending`, bodyAnswersRead.js), or that was
 * rebuilt on this phone before the saved one came down (`bodyAnswersUnread`), reads as UNKNOWN, and unknown holds exactly as
 * an answer does. A profile that reads and has no answer, or code that was simply given none, holds nothing. Nothing is written because of unknown (energyChoiceEnforce.js): it only withholds.
 *
 * They are health answers: they never go to telemetry, a share, Send to AI, Community or the coach's words.
 * Pure. Its one import is the "Hide numbers" field, which is no health answer: it only rides the same per-field merge.
 */
import { HIDE_NUMBERS_FIELD } from './hideNumbers';

export const PREGNANCY_ANSWERS = Object.freeze(['pregnant', 'postnatal']);
export const PREGNANCY_UNKNOWN = 'unknown';

const readable = (profile) => !!profile && typeof profile === 'object' && !Array.isArray(profile);

/** Pure. The saved answer itself, for what a screen says about it; null for none. Never decides a hold. */
export function pregnancyAnswerOf(profile) {
  const v = profile?.pregnancyAnswer;
  return typeof v === 'string' && v !== '' ? v : null;
}

/**
 * Pure. What the hold reads of a profile: the answer, 'unknown' while the saved one has not come down, or null for none. A
 * word this version does not know still counts.
 */
export function pregnancyOf(profile) {
  return pregnancyAnswerOf(profile) ?? (profile?.bodyAnswersUnread ? PREGNANCY_UNKNOWN : null);
}

/**
 * Pure. pregnancyOf for the person signed in, from the store's own state: what a live screen reads. With no profile yet it is
 * unknown while the read of it is pending or has failed. In first set-up too, as a
 * returning account can be sent there: a new sign-up, or a cloud read that found no saved profile, is never marked pending.
 */
export function pregnancyIn(state) {
  const answer = pregnancyAnswerOf(state?.userProfile);
  if (answer) return answer;
  return !state?.userProfile && state?.profileReadPending ? PREGNANCY_UNKNOWN : pregnancyOf(state?.userProfile);
}

/** Pure. */
export function onWeightLossMedicine(profile) {
  return profile?.weightLossMedicine === true;
}

const FIELDS = [
  { key: 'pregnancyAnswer', at: 'pregnancyAnswerAt', valueOf: pregnancyAnswerOf },
  { key: 'weightLossMedicine', at: 'weightLossMedicineAt', valueOf: (p) => (onWeightLossMedicine(p) ? true : null) },
];
// What keepBodyAnswers settles between two copies: the answers, and the "Hide numbers" switch beside them.
const MERGED = [...FIELDS, HIDE_NUMBERS_FIELD];
const timeOf = (p, f) => (Number.isFinite(p?.[f.at]) && p[f.at] > 0 ? p[f.at] : null);

function put(profile, f, value, at) {
  const next = { ...profile };
  if (value === null) delete next[f.key]; else next[f.key] = value;
  if (at === null) delete next[f.at]; else next[f.at] = at;
  return next;
}

/**
 * Pure. A goal chosen before the answer was taken back never comes back with it: it becomes maintenance, and the person
 * chooses again. Decided from the profile's own times, so every phone and every merge reaches the same result.
 */
function withoutOldGoal(profile) {
  const lifted = pregnancyAnswerOf(profile) ? null : timeOf(profile, FIELDS[0]);
  if (lifted === null || !profile.trainingPhase || profile.trainingPhase === 'maintain' || profile.phaseStartedAt > lifted) return profile;
  return { ...profile, trainingPhase: 'maintain', goalPhase: 'maint', goal: 'maintain', phaseStartedAt: lifted, goalStartDate: null };
}

/** Pure. The profile with one or both answers changed at `nowMs`, always later than that answer's own last time. */
export function withBodyAnswers(profile, answers, nowMs) {
  let next = { ...(profile || {}) };
  for (const f of FIELDS) {
    if (f.key in answers) next = put(next, f, f.valueOf(answers), Math.max(nowMs, (timeOf(profile, f) ?? 0) + 1));
  }
  if ('pregnancyAnswer' in answers) delete next.bodyAnswersUnread;
  return withoutOldGoal(next);
}

/**
 * Pure. `incoming` with the answers that stand between two copies of one person's profile, each answer by itself: the
 * later one wins, and when the times are equal or either is missing the protective one does (an answer over none).
 * The same object when it already holds them.
 */
export function keepBodyAnswers(current, incoming) {
  if (!readable(incoming) || !readable(current)) return incoming;
  let next = incoming;
  for (const f of MERGED) {
    const [mine, theirs] = [timeOf(current, f), timeOf(incoming, f)];
    const [mineSays, theirsSays] = [f.valueOf(current), f.valueOf(incoming)];
    const later = mine !== null && theirs !== null && mine !== theirs;
    const takeMine = later ? mine > theirs : (mineSays !== null && theirsSays === null);
    const said = takeMine ? mineSays : theirsSays;
    const at = later || mineSays !== theirsSays ? (takeMine ? mine : theirs) ?? Math.max(mine ?? 0, theirs ?? 0) : mine ?? theirs;
    if (said !== theirsSays || (at || null) !== theirs) next = put(next, f, said, at || null);
  }
  if (next.bodyAnswersUnread && !current.bodyAnswersUnread) { next = { ...next }; delete next.bodyAnswersUnread; }
  return withoutOldGoal(next);
}

function parsed(json) {
  try { const v = JSON.parse(json); return readable(v) ? v : null; } catch (_) { return null; }
}

/** Pure. A saved profile (JSON) as it goes to the cloud: with the answers that stand between it and the cloud's own copy. */
export function profileForCloud(mine, theirs) {
  const held = parsed(mine);
  if (!held) return mine;
  const next = { ...keepBodyAnswers(parsed(theirs), held) };
  delete next.bodyAnswersUnread; // this phone's own mark
  return JSON.stringify(next) === JSON.stringify(held) ? mine : JSON.stringify(next);
}

/** Pure. The cloud's saved profile (JSON) with a later answer from this phone's older copy in it; null when it has them. */
export function cloudWithAnswers(mine, theirs) {
  const [held, cloud] = [parsed(mine), parsed(theirs)];
  if (!held || !cloud) return null;
  const next = keepBodyAnswers(held, cloud);
  return next === cloud ? null : JSON.stringify(next);
}

/** Pure. Whether a saved profile (JSON) carries either answer, or the time one was taken back. */
export function speaksOfBody(json) {
  const p = parsed(json);
  return !!p && FIELDS.some((f) => f.valueOf(p) !== null || timeOf(p, f) !== null);
}

/** Pure. When the pregnancy answer last changed: weeks judged before it are not chained onto (CoachOutputScreen). */
export function trendReadFrom(profile) {
  return timeOf(profile, FIELDS[0]);
}

/** Pure. A saved review, or null when its week began before the weight read was last switched on or off. */
export function reviewSince(output, from) {
  return output && (from === null || Number(output.weekStart) >= from) ? output : null;
}

export const BODY_ANSWER_COPY = Object.freeze({
  pregnancyLabel: 'Pregnancy and after birth',
  pregnancySub: 'Your answer keeps calories at maintenance or above. Your coach stops judging your weight or asking you to weigh in. A fast drop in weight can still raise your calories.',
  pregnancyOptions: Object.freeze([
    { value: 'none', label: 'Neither' },
    { value: 'pregnant', label: 'Pregnant' },
    { value: 'postnatal', label: 'After birth' },
  ]),
  // NHS: do not try to lose weight while pregnant; the midwife or GP is the person to ask (nhs.uk/pregnancy/keeping-well/overweight).
  pregnancySignpost: 'Your midwife or GP is the right person to ask about weight, food and exercise in pregnancy and after birth.',
  medicineLabel: 'Prescribed weight-loss medicine',
  medicineSub: 'Puts protein and strength training first in your nutrition targets and weekly review. Your safety checks stay exactly the same.',
  medicineLine: 'Protein and strength training come first. For anything about your medicine, ask your GP, your pharmacist or whoever prescribed it.',
  // MHRA: these medicines are not for use in pregnancy or while breastfeeding, so both answers together point to a person.
  bothSignpost: 'If you take a weight-loss medicine and are pregnant or have recently given birth, speak to your GP, midwife or pharmacist now.',
  // Shown before anything is stored; nothing is kept until Save.
  saveTitle: 'Save this answer?',
  saveBody: 'This answer is stored with your health data and synced to your account. It is used only to keep your targets safe.',
  clearTitle: 'Remove this answer?',
  clearBody: 'Your answer is removed from your health data.',
  // Said under it when a pregnancy answer is taken back.
  liftBody: 'Your goal is set to maintenance. You can choose a goal again when you are ready.',
  save: 'Save',
  cancel: 'Cancel',
  notSaved: 'Your answer was not changed. Try again in a moment.',
});

/** Pure. The medicine line, or null: never where figures are withheld or while a deficit is held (`withheld`). */
export function medicineLineFor(profile, { withheld = true } = {}) {
  return !withheld && onWeightLossMedicine(profile) && !pregnancyOf(profile) ? BODY_ANSWER_COPY.medicineLine : null;
}
