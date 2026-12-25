/**
 * safetyState: the ONE place the app composes its three safety reads
 * (D228 item 2, founder 2026-10-15; survey area 1).
 *
 * Before this module three compositions lived side by side: calm OR flag OR
 * failed read (the photo hook and nine inline chains), the same plus a SCOFF
 * score of 2 or more (Today, the You tab, the coach PDF), and flag only (the
 * Diary bank, the goal-change summary). They agreed today by luck, not by
 * construction. Every surface now derives its verdict from this one shape,
 * so the OR can never drift between screens again.
 *
 * FAIL CLOSED, always: a failed read of either input counts as suppressed,
 * and the unknown state (before any read resolves) is suppressed. Nothing
 * here lowers a floor, moves a gate or reads tier (proGate.js mandate): it
 * only composes the reads the ED-safety system already makes.
 *
 * Pure derivation + one async reader; no React (the hook lives in
 * src/hooks/useSafetyState.js).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isCalm, WELLBEING_KEY } from './wellbeing';
import { getOpenEdPatternFlag } from './database';
import { edFlagRaisedFor } from './safetyRaised';
import { readPregnancy } from './bodyAnswersRead';

/** The verdict before any read resolves: suppressed, nothing known. */
export const SAFETY_STATE_UNKNOWN = Object.freeze({
  calm: false,
  edFlagOpen: false,
  readFailed: true,
  scoffPositive: false,
  suppressed: true,
  known: false,
});

/**
 * Pure. `mode` is the raw wellbeing value ('calm' | 'normal' |
 * 'unspecified' | 'read_failed'); `edFlag` is the open row, null, or the
 * 'read_failed' sentinel; `scoffScore` is the profile's screening score or
 * undefined.
 *
 * `suppressed` is calm OR an open flag OR a failed read: exactly the photo
 * hook's law (usePhotoSuppression.derivePhotoSuppression), so every surface
 * that read that hook keeps its verdict. `scoffPositive` is carried
 * separately for the two surfaces that add it (Today, the You tab); it never
 * widens `suppressed` on its own.
 *
 * `pregnancy` (bodyAnswers.pregnancyOf) adds `weightReadOff` when there is an
 * answer or the profile is not read yet: weight figures and weight reminders are withheld, food figures are
 * not, and it never widens `suppressed`.
 */
export function deriveSafetyState({ mode, edFlag, scoffScore, pregnancy } = {}) {
  const readFailed = mode === 'read_failed' || edFlag === 'read_failed';
  const calm = isCalm(mode);
  const edFlagOpen = !!edFlag && edFlag !== 'read_failed';
  const scoffPositive = Number.isFinite(scoffScore) && scoffScore >= 2;
  return Object.freeze({
    calm,
    edFlagOpen,
    readFailed,
    scoffPositive,
    suppressed: calm || edFlagOpen || readFailed,
    known: true,
    ...(pregnancy ? { weightReadOff: true } : {}),
  });
}

/**
 * The raw reads, fail closed. The wellbeing key is read RAW (never through
 * the failure-swallowing getWellbeingMode, which would fail OPEN); the flag
 * read is the SQLite row. A null userId binds nothing and reads as "no
 * flag", as the photo hook always has; callers that can lack a user pass
 * nothing and get the unknown, suppressed state.
 *
 * @param {string|null|undefined} userId
 * @param {{ scoffScore?: number }} [opts]
 * @returns {Promise<object>} a deriveSafetyState() result
 */
export async function readSafetyState(userId, opts = {}) {
  if (!userId) return SAFETY_STATE_UNKNOWN;
  const [mode, edFlag, pregnancy] = await Promise.all([
    AsyncStorage.getItem(WELLBEING_KEY).then((v) => v || 'unspecified').catch(() => 'read_failed'),
    getOpenEdPatternFlag(userId).catch(() => 'read_failed'),
    readPregnancy(userId),
  ]);
  // Item 42: what was raised while the reads ran, or since the caller's render, counts too. Only ever added, and a
  // caller that passes no score at all (its rule does not include the screening) still gets none.
  const scoffScore = 'scoffScore' in opts ? higherScoffScore(userId, opts.scoffScore) : undefined;
  return raiseSafetyState(
    deriveSafetyState({ mode, edFlag, scoffScore, pregnancy }),
    { edFlag: edFlagRaisedFor(userId) },
  );
}

/**
 * The higher of the score a caller holds (which may be from an older render) and the signed-in person's saved score
 * now (ux-review item 42, founder 24 Dec 2026). A raise therefore counts at once; a lowered score never loosens a
 * caller still holding the positive one.
 *
 * @param {string|null|undefined} userId
 * @param {number|undefined} held
 * @returns {number|undefined}
 */
export function higherScoffScore(userId, held) {
  try {
    // Lazy, as weightRemindersAllowedNow below.
    // eslint-disable-next-line global-require
    const st = require('../store/useAppStore').default.getState();
    const live = st?.userProfile?.scoffScore;
    if (userId && st?.user?.id === userId && Number.isFinite(live) && !(held >= live)) return live;
  } catch (_) { /* no store: the caller's own score stands */ }
  return held;
}

/**
 * Pure. A loaded verdict with whatever has been raised since (src/hooks/useRaisedSafety.js) added. It only ever adds;
 * with nothing raised, or the unknown state (already withheld everywhere), the same object comes back.
 */
export function raiseSafetyState(state, { scoff = false, edFlag = false } = {}) {
  if (!state?.known) return state;
  const addFlag = edFlag && !state.edFlagOpen;
  const addScoff = scoff && !state.scoffPositive;
  if (!addFlag && !addScoff) return state;
  return Object.freeze({
    ...state,
    edFlagOpen: state.edFlagOpen || addFlag,
    scoffPositive: state.scoffPositive || addScoff,
    suppressed: state.suppressed || addFlag,
  });
}

/**
 * Tier c, the figure arm (D228 item 2, D228 addendum Q2-A; survey P2 option
 * c). The weight-change figures (the coach's weekly chip and rate, the
 * check-in's trend weight, the athlete profile's body-weight tile and
 * ratios, the lift ratios) are withheld under an OPEN FLAG, a failed read, or
 * the unknown state. They are NOT withheld under calm alone: calm quiets the
 * judgement words (`state.suppressed`), an open flag additionally keeps the
 * figures back. (Two surfaces take the verdict from elsewhere by design: the
 * Today prefill follows Home's own, broader withhold, which also covers calm
 * and a SCOFF score; the Analytics body pillar derives it inside
 * useWeightTrend, where it already did.)
 *
 * Fail closed: no state at all, the unknown state and a failed read all
 * withhold. Pure; it reads the shape deriveSafetyState returns and composes
 * nothing the ED-safety system does not already read.
 *
 * @param {object|null|undefined} state a deriveSafetyState() result
 * @returns {boolean}
 */
export function withholdsWeightFigures(state) {
  if (!state) return true;
  return !!state.edFlagOpen || !!state.readFailed || !state.known;
}

/**
 * The wider chain (owner answer 11 Dec 2026, s2 rows F-257 and F-104; register
 * fix: "hidden under the wider chain (calm, positive SCOFF, open flag, failed
 * read)"). The Diary's calorie and macro figures and the Progress Bodyweight
 * figure are withheld under calm mode, a positive SCOFF score, an open flag, a
 * failed read, or the unknown state. Wider than withholdsWeightFigures (which
 * calm alone does not trip) on purpose: these two surfaces print the day's
 * food numbers and the body's number, the figures the register names.
 * This supersedes D75's "the ring is visible from day one" for these states
 * only (decisions register, D75 owner supersession); with none of them, the
 * ring and figures draw as before.
 *
 * Fail closed: no state, the unknown state and a failed read all withhold.
 *
 * @param {object|null|undefined} state a deriveSafetyState() result
 * @returns {boolean}
 */
export function withholdsFiguresWiderChain(state) {
  if (!state || !state.known) return true;
  return !!state.suppressed || !!state.scoffPositive;
}

/**
 * May the app ask the person to switch on daily weight reminders?
 * (Founder 2026-11-29, LOC-784 question be108931: hide the prompt in calm
 * mode, under an open eating-concern flag and on a positive screening score.)
 *
 * Pure, over a deriveSafetyState() result. Same verdict the Today and You
 * surfaces already use for their weigh-in prompts (`suppressed ||
 * scoffPositive`), so the OR is not copied: it is read from the one shape.
 * Fail closed: no state, the unknown state, a failed read, calm, an open
 * flag and a positive SCOFF score all say no.
 *
 * @param {object|null|undefined} state a deriveSafetyState() result
 * @returns {boolean}
 */
export function weightReminderPromptAllowed(state) {
  if (!state || !state.known) return false;
  if (state.weightReadOff) return false; // pregnant or postnatal: nobody is asked to weigh
  return !state.suppressed && !state.scoffPositive;
}

/**
 * Async form for a decision taken at the moment the prompt would show (the
 * weekly check-in's post-submit step), from a fresh read rather than a
 * screen-level hook value that may be a render behind. Any throw (a read
 * that fails outright) is a no: the prompt is withheld, never shown.
 *
 * @param {string|null|undefined} userId
 * @param {{ scoffScore?: number }} [opts]
 * @returns {Promise<boolean>}
 */
export async function mayPromptWeightReminders(userId, opts = {}) {
  try {
    return weightReminderPromptAllowed(await readSafetyState(userId, opts));
  } catch (_) {
    return false;
  }
}

/**
 * The same verdict for the surfaces that have no screen to hold a user or a
 * score: both weigh-in schedulers and the foreground delivery handler
 * (founder 2026-11-29, LOC-784 card 2b4c96cd: the daily weight reminders are
 * held back in calm mode, under an open eating-concern flag and on a positive
 * screening score; the person's own reminder setting is kept and they resume
 * when the state ends). It reads the signed-in user and the profile's
 * screening score from the store (what Today and the You tab read through
 * useSafetyState; the profile is hydrated before the launch re-lay) and asks
 * mayPromptWeightReminders, so the composition lives in this one file.
 *
 * FAIL CLOSED: a throw anywhere is a no. With NO signed-in user there is no
 * person to hold anything back from and no flag or score to read; both gates
 * this replaces already let that case through (campaign14 inactivity suite,
 * handler "signed out"), so it is unchanged.
 *
 * @returns {Promise<boolean>}
 */
export async function weightRemindersAllowedNow() {
  try {
    // Lazy: the store imports the lib layer, and this module must stay
    // importable without it.
    // eslint-disable-next-line global-require
    const st = require('../store/useAppStore').default.getState();
    const uid = st?.user?.id;
    if (!uid) return true;
    return await mayPromptWeightReminders(uid, { scoffScore: st?.userProfile?.scoffScore });
  } catch (_) {
    return false;
  }
}
