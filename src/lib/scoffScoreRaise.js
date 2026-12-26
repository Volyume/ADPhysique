/**
 * scoffScoreRaise: a concerning Wellbeing check score is not lost between the places it is saved.
 *
 * The score lives in the profile the store holds (what nearly every safety decision reads) and on the
 * user_body_profile row, each with the time the check was answered (scoffScoreAt, scoff_score_at), which only the
 * check's own save sets. The two sync separately.
 *
 * THE RULE, wherever two copies of one person's score meet (laterAnswer):
 *  - both have a time: the later answer wins, and the same time goes to the higher score;
 *  - only one has a time (the other was saved before the time was kept, or by a phone on an older version): the timed
 *    answer wins when it is later than the last edit of the copy without one, which was answered by then at the latest;
 *  - otherwise the higher score wins;
 *  - a missing score never beats a real one.
 * The cloud row applies the same rule (supabase/migrate_213). The wipes (sign-out, account switch, deletion) clear it.
 *
 * On top of it, a 0 or 1 without a time is not put where there was no score, or it would travel under a newer edit and
 * pass for an answer on a phone or a cloud that does not know the rule.
 *
 * A score put back keeps the saved profile's own edit time. This runs at launch and in the middle of a pull, when the
 * rest of this phone's profile may be older than the cloud's; a fresh time would send it over the newer one.
 *
 * The store and the database are required lazily: the store imports this file.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { currentEpoch, isEpochCurrent } from './accountEpoch';
import { keepBodyAnswers } from './bodyAnswers';
import { isSignOutWiping } from './sync/signOutGuard';

/* eslint-disable global-require */
const store = () => require('../store/useAppStore').default.getState();
const readRow = (userId) => require('./database').getUserBodyProfile(userId);
/* eslint-enable global-require */
function logFailure(e, userId) {
  // eslint-disable-next-line global-require
  try { require('./errorLog').logError('scoffScoreRaise', e, { uid: userId }); } catch (_) { /* tolerate */ }
}

// A time further ahead of this phone's clock than this comes from a phone with a wrong one, and proves nothing. The cloud
// allows the same (supabase/migrate_213).
export const AHEAD_ALLOWED_MINUTES = 10;
const timeOf = (at) => (Number.isFinite(at) && at <= Date.now() + AHEAD_ALLOWED_MINUTES * 60000 ? at : null);
/** Pure. The answer a profile or a row (camelCase) holds, and when that copy was last edited; null for none. */
export function answerOf(copy, edited) {
  return Number.isFinite(copy?.scoffScore) ? { score: copy.scoffScore, at: timeOf(copy.scoffScoreAt), edited } : null;
}
/** Pure. The answer on a body profile row. */
export const answerOfRow = (row) => answerOf(row, row?.updatedAt);

// The latest an answer can have been given. A copy whose edit time is not known could have been answered just now.
const latest = (a) => a.at ?? a.edited ?? Infinity;
const isLater = (a, b) => a.at !== null && a.at > latest(b);

/** Pure. The answer that stands of two, by the rule above. */
export function laterAnswer(a, b) {
  if (!a || !b) return a || b || null;
  if (a.score === b.score) {
    if ((a.at === null) !== (b.at === null)) return a.at === null ? b : a;
    return latest(a) >= latest(b) ? a : b;
  }
  if (isLater(a, b)) return a;
  if (isLater(b, a)) return b;
  const higher = a.score > b.score ? a : b;
  // Two scores under one time: an older version changed the score and left the time beside it, so it is not its time.
  return a.at === b.at ? { ...higher, at: null } : higher;
}

/** Pure. `profile` holding `answer`; the same object when it already does. */
export function withAnswer(profile, answer) {
  if (!profile || !answer) return profile;
  if (profile.scoffScore === answer.score && (profile.scoffScoreAt ?? null) === answer.at) return profile;
  const next = { ...profile, scoffScore: answer.score };
  if (answer.at !== null) next.scoffScoreAt = answer.at; else delete next.scoffScoreAt;
  return next;
}

/** Pure. `incoming` (replacing `current`, of the same person) with the answer that stands; `edited` is when each was. */
export function mergeScoffScore(current, incoming, edited) {
  return withAnswer(incoming, laterAnswer(answerOf(current, edited?.current), answerOf(incoming, edited?.incoming)));
}
/** The same for a save built on a profile read here earlier: it brings no answer of its own, so a timed one stands. */
export function keepScoffScore(current, incoming) {
  return mergeScoffScore(current, incoming, { incoming: 0 });
}

/** When the profile saved on this phone was last edited; undefined when that is not known. */
export async function profileEditedAt(userId) {
  try {
    // eslint-disable-next-line global-require
    const { PREF_WRITE_STAMP_PREFIX } = require('./sync');
    return Number(await AsyncStorage.getItem(`${PREF_WRITE_STAMP_PREFIX}@volyume_user_profile_${userId}`)) || undefined;
  } catch (_) { return undefined; }
}

/**
 * The time for a check finished now: after the last one known here, in the profile or on this phone's `row` (which can
 * hold a later one), and after the last edit of that row, even if a clock has gone back.
 */
export function answeredNow(profile, row) {
  const last = Math.max(timeOf(profile?.scoffScoreAt) ?? 0, timeOf(row?.scoffScoreAt) ?? 0);
  return Math.max(Date.now(), last + 1, (Number(row?.updatedAt) || 0) + 1);
}

/**
 * Pure. The saved profile in the cloud (`theirs`, JSON) with this phone's concerning score put in it, when `mine` (JSON)
 * holds one that stands over it by the rule; null when the cloud's is as high already. `edited` is when each was.
 */
export function raiseCloudProfile(mine, theirs, edited) {
  const parse = (json) => {
    try { const v = JSON.parse(json); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch (_) { return null; }
  };
  const held = answerOf(parse(mine), edited.mine);
  if (!(held?.score >= 2)) return null;
  const cloud = parse(theirs);
  if (!cloud) return mine; // no saved profile there to keep
  const there = answerOf(cloud, edited.theirs);
  const stands = laterAnswer(held, there);
  return stands.score > (there?.score ?? -1) ? JSON.stringify(withAnswer(cloud, stands)) : null;
}

/** Pure. Whether this phone's `row` holds a concerning score that stands over a lower one, or none, on the cloud's. */
export function cloudRowIsBehind(row, cloudRow) {
  const held = answerOfRow(row);
  const there = answerOfRow(cloudRow);
  return held?.score >= 2 && laterAnswer(held, there).score > (there?.score ?? -1);
}

// Moves whenever the whole saved profile is about to be written, so a repair that read the older copy stands down
// instead of landing on top of the new one.
let profileWrites = 0;
export function noteProfileWriteStarting() { profileWrites += 1; }
export function profileWriteCount() { return profileWrites; }

// Moves when a check is finished on this phone, so a pull that began before it leaves the profile alone.
let checks = 0;
export function noteCheckAnswered() { checks += 1; }
export function checksAnswered() { return checks; }
/** Whether an answer may be put where there was no score. */
export function mayFillEmpty(answer) { return !!answer && (answer.at !== null || answer.score >= 2); }
// What this phone's row may tell the profile of the same person.
function answerForProfile(row) {
  const found = answerOfRow(row);
  return mayFillEmpty(found) ? found : null;
}

/**
 * Bring the signed-in person's profile to the answer that stands between it and their row. Safe to call at any time,
 * repeatedly and concurrently, and never rejects. A row that cannot be read changes nothing.
 */
export async function restoreMissingScoffScore(userId) {
  if (!userId) return;
  const epoch = currentEpoch();
  const gone = () => !isEpochCurrent(epoch) || isSignOutWiping() || store().user?.id !== userId;
  try {
    const [row, edited] = await Promise.all([readRow(userId), profileEditedAt(userId)]);
    if (gone()) return;
    const raised = await store().takeRowScore(userId, answerForProfile(row), edited);
    if (raised && !gone()) followUps(userId);
  } catch (e) { logFailure(e, userId); }
}

/**
 * A saved profile (JSON) about to replace this person's on disk, from a pull or a backup, with the answer that stands
 * between it and what this phone holds. `edited`: when the incoming one was, if known. Never rejects.
 */
export async function protectIncomingProfile(userId, json, edited) {
  try {
    const incoming = JSON.parse(json);
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return json;
    const [row, disk, editedHere] = await Promise.all([
      Promise.resolve().then(() => readRow(userId)).catch((e) => { logFailure(e, userId); return null; }),
      AsyncStorage.getItem(`@volyume_user_profile_${userId}`).then(JSON.parse).catch(() => null),
      profileEditedAt(userId),
    ]);
    const s = store();
    const mine = s.userProfileOwnerId === userId ? s.userProfile : null;
    const copies = [answerForProfile(row), answerOf(disk, editedHere), answerOf(mine, editedHere), answerOf(incoming, edited)];
    const kept = keepBodyAnswers(mine, keepBodyAnswers(disk, withAnswer(incoming, copies.reduce((a, b) => laterAnswer(a, b)))));
    return kept === incoming ? json : JSON.stringify(kept);
  } catch (_) { return json; }
}

/** What the Wellbeing check does after it saves a concerning score. Both only ever protect; best effort. */
function followUps(userId) {
  /* eslint-disable global-require */
  try { require('./notifications/scheduler').relayWeighInFromPrefs().catch(() => {}); } catch (_) { /* tolerate */ }
  try { require('./energyChoiceEnforce').enforceEnergyChoice(userId).catch(() => {}); } catch (_) { /* tolerate */ }
  /* eslint-enable global-require */
}
