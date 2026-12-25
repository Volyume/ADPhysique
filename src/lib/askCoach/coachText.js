/**
 * coachText.js: the short texts the coach words without being asked (founder 25 Dec 2026): the note on a finished
 * workout, the opening of the weekly review, and why the plan changed. The same service, checks, judge and closed states
 * as "Ask your coach" (client.js).
 *
 * Every failure is silence: null. Each text is asked for once. That it was asked is written down before the call leaves,
 * so reopening never asks again; only a call that could not reach the service, or that it answered 404 or 5xx, takes the
 * mark off. The words are kept on
 * the phone with a hash of what the facts say happened (not how the day words it), so an answer that arrives after the
 * screen has gone is there next time, and is shown only while the item's facts still hash the same and each "next time"
 * it was sent is still the coach's. When they differ the kept text is not shown and one more request is allowed. Nothing here records a fact or the words anywhere else.
 *
 * A screen learns, before it draws, whether there is a place for the words (`slot`): from a read of this phone only, or
 * from memory (`peekCoachSlot`), which is loaded at start and sign-in (`preloadCoachWords`).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { decisionAsDrawn } from '../coachHomeCopy';
import { logError } from '../errorLog';
import { getSupabaseClient, hasLiveSession } from '../supabase';
import { isSignOutWiping } from '../sync/signOutGuard';
import { checkCoachText, wordsOnly } from './checkAnswer';
import { checkingLines } from './checkingLines';
import { call, isOffline, openAskCoach, readWithheld, storeNow } from './client';
import {
  askForCoachWords, coachWordsAllowed, forgetCoachWords, peekCoachWords, readCoachWords, subscribeCoachWords,
} from './consent';
import { coachFacts, pickFacts, sendable, withOwnNames } from './facts';
import { TEXT_SHAPES, WIRE_VERSION } from './limits';
import { agreesWithTheCoach } from './render';
import { effectiveVoice, getCoachVoice } from './voice';

/** How long after a screen opens a text may still appear on it. A later one shows the next time. */
export const SHOW_WITHIN_MS = 4000;

export const textKey = (userId, kind, id) => `@volyume_coach_text_${userId}_${kind}_${id}`;

// A text longer than this many characters a word of its kind's limit is not kept: the place held for it is sized from
// that limit (components/CoachWords.js), and nothing may be cut off.
const CHARS_PER_WORD = 7;

// A fact's identity: the engine's figures and codes where facts.js gives them (`key`), else its name and sentence.
const identity = (f) => JSON.stringify(f.key ?? [f.label, f.value]);

/**
 * FNV-1a over what the facts say happened. "Next time" is left out, since rating the workout can add to it: the ones that
 * were sent are held beside the words instead (`nextsOf`).
 */
export function factsHash(facts) {
  const text = JSON.stringify([...new Set(facts.filter((f) => f.kind !== 'next').map(identity))].sort());
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return hash.toString(16);
}

/** Each lift's "next time" that may be sent. */
const nextsOf = (candidates) => [...new Set(candidates.filter((f) => f.kind === 'next' && f.lift && !f.onPhone).map(identity))];

// The latest item of each kind the phone has read, for the next screen to know before its first paint. Only the latest:
// an older workout's "next time" must not be drawn once a newer one has been read. Gone when the app closes.
const lastRead = new Map();
const remember = ({ userId, kind, id }, slot) => lastRead.set(`${userId}|${kind}`, { id, slot });

// What a screen needs to decide a place without reading anything, for one person at a time. It decides what is drawn,
// never what is sent. `kept`: each stored text's key, and whether words are under it. `asked`: the keys sent in this run.
const blank = (userId = null) => ({ userId, loaded: false, withheld: null, latest: null, kept: new Map() });
let cache = blank();
const asked = new Set();

const textPrefix = (userId) => `@volyume_coach_text_${userId}_`;
const hasWords = (raw) => { try { return !!JSON.parse(raw)?.words; } catch (_) { return false; } };
const keep = (userId, key, raw) => {
  if (cache.userId !== userId) return;
  if (raw == null) cache.kept.delete(key);
  else cache.kept.set(key, hasWords(raw));
};

/** Start-up, sign-in and the profile's arrival; null (signed out) empties it. */
export async function preloadCoachWords(userId) {
  if (cache.userId !== (userId ?? null)) {
    forgetCoachSlots();
    forgetCoachWords();
    asked.clear();
    cache = blank(userId ?? null);
  }
  if (!userId) return;
  const mine = cache;
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(textPrefix(userId)) && !k.endsWith('_seen'));
    const stored = keys.length ? await AsyncStorage.multiGet(keys) : [];
    await readCoachWords();
    const { withheld } = await readWithheld(userId);
    // eslint-disable-next-line global-require
    const latest = await require('../database').getLatestCompletedWorkoutId(userId);
    if (cache !== mine) return; // someone else since
    stored.forEach(([k, raw]) => keep(userId, k, raw));
    Object.assign(mine, { loaded: true, withheld, latest });
  } catch (e) {
    failed(e); // not loaded: no place from memory on this visit
  }
}

/** A place known from memory alone, before this item has ever been read in this run. */
function expectedSlot(userId, kind, id, hasSets) {
  if (kind !== 'note' || cache.userId !== userId || !cache.loaded || cache.withheld !== false) return null;
  const { answered, off } = peekCoachWords();
  const { healthConsent, session } = storeNow();
  if (!answered || off || healthConsent !== true || !session || !getSupabaseClient()) return null;
  const words = cache.kept.get(textKey(userId, kind, id));
  if (words === false) return null; // asked before, nothing to show
  // The workout just finished is the latest; an older one has a place only for words kept while it was.
  const may = hasSets || (words === true && cache.latest === id);
  return may ? { words: null, headline: null } : null;
}

/**
 * What the last read of this item found, or null. With `expect` ({ hasSets }: the workout just finished has logged
 * sets), a place may also be known from the preloaded memory.
 */
export function peekCoachSlot(userId, kind, id, expect) {
  const last = lastRead.get(`${userId}|${kind}`);
  const found = last && last.id === id ? last.slot : null;
  return found ?? (expect ? expectedSlot(userId, kind, id, expect.hasSets === true) : null);
}

export function forgetCoachSlots() {
  lastRead.clear();
}

// What a finished workout leads with: a personal best, then every planned set done, then what comes next for a lift.
const NOTE_FIRST = [
  (f) => f.kind === 'record',
  (f) => f.kind === 'result' && /all planned sets done/i.test(f.value),
  (f) => f.kind === 'next' && !!f.lift,
];

/** The engine's own sentence for the item: its most telling fact that fits the place, exactly as the engine wrote it. */
function headlineOf(candidates, kind) {
  const room = TEXT_SHAPES[kind].maxWords * CHARS_PER_WORD;
  const fits = candidates.filter((f) => sendable(f) && f.value.length <= room);
  const first = kind === 'note' ? NOTE_FIRST.map((is) => fits.find(is)).find(Boolean) : null;
  return (first ?? fits.reduce((best, f) => (!best || f.rank < best.rank ? f : best), null))?.value ?? '';
}

const failed = (e) => {
  // The name of the failure only: a message could carry part of what was sent.
  logError('CoachText.run', new Error(`coach text failed: ${e?.name ?? 'unknown'}`));
  return null;
};

/** What this phone holds about one item, and nothing over the network. Null: nothing to show and nothing to ask. */
async function look(key, { kind, userId, load }) {
  // Fresh every time, for a kept text too.
  const { withheld, safety } = await readWithheld(userId);
  if (cache.userId === userId) cache.withheld = withheld;
  if (withheld || isSignOutWiping()) return null;
  // Turned off: nothing is shown, a kept text included.
  if ((await readCoachWords()).off) return null;
  const raw = await AsyncStorage.getItem(key);
  const kept = raw ? JSON.parse(raw) : null;
  const candidates = await load();
  // What rests on the person's own rating or answer is never sent; the engine's sentence on the screen may still say it.
  const facts = candidates ? pickFacts(candidates.filter((f) => !f.onPhone)) : [];
  if (!facts.length) return null;
  const hash = factsHash(candidates);
  const next = nextsOf(candidates);
  const found = { safety, raw, candidates, facts, hash, next, headline: headlineOf(candidates, kind), again: !!kept, words: null };
  if (kept?.words && kept.hash === hash && (kept.next ?? []).every((n) => next.includes(n))) return { ...found, words: kept.words };
  // Asked already with nothing to show for it, or twice over: nothing more is asked. Kept from other facts: not shown,
  // and asked for once more.
  return kept && (!kept.words || kept.again) ? { ...found, spent: true } : found;
}

/** The place on the screen for it: only with the notice answered, health consent, and words kept or able to be asked for. */
async function slotOf(found) {
  if (!found || !(await coachWordsAllowed()) || storeNow().healthConsent !== true) return null;
  // Spent: nothing can be asked for now, so no new place; one already drawn holds the engine's sentence.
  const spent = !found.words && (!!found.spent || await isOffline() || !getSupabaseClient());
  return { words: found.words, headline: found.headline, ...(spent ? { spent } : null) };
}

async function send(key, { kind, userId, units, onChecking, ask = true, once = false }, found) {
  if (once && asked.has(key)) return null;
  if (await isOffline()) return null;
  if (storeNow().healthConsent !== true) return null;
  if ((await hasLiveSession().catch(() => null)) === false) return null;
  const client = getSupabaseClient();
  if (!client) return null;
  const { candidates, facts, hash, next, safety, again, raw } = found;
  const names = candidates[0]?.names ?? [];
  const voice = effectiveVoice(await getCoachVoice(), !safety?.suppressed && !safety?.scoffPositive);
  // The first time, the notice; nothing is marked or sent until it is answered. The answer may be long in coming, so
  // the person's state is read again after it.
  if (!(await coachWordsAllowed())) {
    if (!ask || !(await askForCoachWords())) return null;
    if ((await readWithheld(userId)).withheld || isSignOutWiping()) return null;
  }

  const mark = { v: 2, hash, ...(next.length ? { next } : null), ...(again ? { again: true } : null) };
  await AsyncStorage.setItem(key, JSON.stringify(mark));
  asked.add(key);
  keep(userId, key, JSON.stringify(mark));
  // The lines are shown once for this workout or check-in, even if the call has to be made again.
  if (kind !== 'change' && !(await AsyncStorage.getItem(`${key}_seen`))) {
    await AsyncStorage.setItem(`${key}_seen`, '1');
    onChecking?.(checkingLines(facts, { history: candidates.history === true }));
  }
  const { status, body, unreachable } = await call(client, {
    v: WIRE_VERSION,
    kind,
    voice,
    surface: kind === 'note' ? 'summary' : 'coach',
    units: units === 'lbs' || units === 'lb' ? 'lb' : 'kg',
    facts: facts.map(({ id, sent }) => ({ id, label: sent.label, value: sent.value })),
  });
  // Not reached, or a service that is not there (not deployed, not set up, or failing): the next opening may ask again.
  if (unreachable || status === 404 || status >= 500) {
    asked.delete(key);
    if (raw) await AsyncStorage.setItem(key, raw);
    else await AsyncStorage.removeItem(key);
    keep(userId, key, raw);
    return null;
  }
  if (status !== 200 || body?.v !== WIRE_VERSION || body.fallback === true || body.offTopic === true) return null;

  const check = checkCoachText(kind, body.answer, facts.map((f) => f.id), facts.filter((f) => f.lift).map((f) => f.sent.label), facts.map((f) => f.sent.value));
  if (!check.ok || !agreesWithTheCoach(withOwnNames(body.answer, names), facts)) return null;
  const words = withOwnNames(wordsOnly(body.answer), names);
  if (words.length > TEXT_SHAPES[kind].maxWords * CHARS_PER_WORD) return null;
  await AsyncStorage.setItem(key, JSON.stringify({ ...mark, words }));
  keep(userId, key, JSON.stringify({ ...mark, words }));
  return { words, stored: false };
}

const inFlight = new Map();

/**
 * One read, two answers: `slot`, from this phone alone, then `result`, once any request it leads to is over.
 *
 * @param {{ kind: 'note'|'review'|'change', userId: string, id: string, units?: string,
 *   load: () => Promise<object[]|null>, onChecking?: (lines: string[]) => void, send?: boolean, ask?: boolean,
 *   once?: boolean }} p load: the candidate
 *   facts, or null when this one may not be asked for now; onChecking: called once, just before a fresh call leaves;
 *   send false: only read, ask for nothing; ask false: never put up the notice; once: not again for this item in this run
 * @returns {{ slot: Promise<{ words: string|null, headline: string }|null>,
 *   result: Promise<{ words: string, stored: boolean }|null> }}
 */
export function openCoachText(p) {
  const key = textKey(p.userId, p.kind, p.id);
  const running = inFlight.get(key);
  if (running) return running;
  const found = look(key, p).catch(failed);
  const slot = found.then(slotOf).catch(failed).then((s) => { remember(p, s?.spent ? null : s); return s; });
  if (p.send === false) return { slot, result: slot.then((s) => (s?.words ? { words: s.words, stored: true } : null)) };
  const result = slot.then(async (s) => {
    const f = await found;
    if (!f || f.spent) return null;
    if (f.words) return { words: f.words, stored: true };
    const out = await send(key, p, f);
    remember(p, out ? { words: out.words, headline: s?.headline ?? f.headline } : null);
    return out;
  }).catch(failed).finally(() => inFlight.delete(key));
  inFlight.set(key, { slot, result });
  return { slot, result };
}

/** The words alone: see openCoachText. */
export function coachText(p) {
  return openCoachText(p).result;
}

// Turned off: nothing read before may be drawn from memory.
subscribeCoachWords(({ off }) => { if (off) forgetCoachSlots(); });

// What a workout's note is worded from: what was done, the records, the reasons and what comes next.
const NOT_IN_A_NOTE = ['past', 'detail', 'rule'];

/**
 * The note's facts, or null when this workout may not ask for one: only the latest finished workout may. While the
 * workout is unrated, a "next time" that raises a weight is left out, because the rating can still hold it.
 */
export async function noteFacts({ request }) {
  const { userId, workoutId } = request;
  // eslint-disable-next-line global-require
  const db = require('../database');
  const latest = await db.getLatestCompletedWorkoutId(userId);
  if (cache.userId === userId) cache.latest = latest;
  if (latest !== workoutId) return null;
  const { candidates } = await openAskCoach({ surface: 'summary', userId, request });
  if (!candidates) return null;
  // The saved rating counts when the screen has not read it back yet, so the same workout always gives the same facts.
  const unrated = (request.ratings?.difficulty ?? (await db.getWorkoutById?.(workoutId))?.sessionDifficulty) == null;
  const facts = candidates.filter((f) => !NOT_IN_A_NOTE.includes(f.kind) && !(unrated && f.kind === 'next' && f.move === 'up'));
  // Earlier workouts were read to decide, though they are not sent.
  facts.history = candidates.some((f) => f.kind === 'past');
  return facts;
}

async function isLatestDecision(userId, output) {
  // eslint-disable-next-line global-require
  const latest = await require('../database').getLatestCoachOutput(userId);
  return Number(latest?.weekStart) === Number(output.weekStart);
}

/** The weekly opening's facts: the training decision as its screen draws it, the workouts done and any records. */
export async function reviewFacts({ userId, output, profile }) {
  if (!(await isLatestDecision(userId, output))) return null;
  const autonomy = profile?.coachAutonomy ?? 'collaborative';
  // eslint-disable-next-line global-require
  const live = await require('../coachOutput/readTrainingAsDrawn').readTrainingAsDrawn(output, { userId, profile, autonomy });
  const drawn = decisionAsDrawn(output, { autonomy, live });
  return coachFacts(drawn).filter((f) => !['state', 'rule'].includes(f.kind));
}

/** A change that has been applied: the decision's own line and reason, and that it was applied. */
export async function changeFacts({ userId, output }) {
  if (!(await isLatestDecision(userId, output))) return null;
  const facts = coachFacts(output).filter((f) => ['training', 'state'].includes(f.kind));
  // No "applied" fact means the training verdict is a hold: nothing was changed.
  return facts.some((f) => f.kind === 'state') ? facts : null;
}
