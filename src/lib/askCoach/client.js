/**
 * client.js: the one way a question leaves the phone (founder 25 Dec 2026). A small service puts the coach's own decision
 * into words; the decision and every figure stay the coach's.
 *
 * In order: is the question one this feature answers; may this person be answered at all, read fresh; are they signed in,
 * consenting and online; then the call, and the same check of the words as the server made. It never throws, and nothing
 * here records a question, an answer or a fact.
 *
 * Results, by `kind`:
 *   answer        { words, cited }     fallback     { facts }      the words could not be shown
 *   offTopic                           refusedTopic { topic }      topic null when the server refused it
 *   cap           { resetsOn }         unavailable  { facts }      `facts` are the coach's own sentences
 *   offline                            withheld                    the sheet closes
 */
import { coachFiguresWithheld } from '../coachOutput/coachLines';
import { logError } from '../errorLog';
import { FUNCTIONS_REGION } from '../functionsRegion';
import { readSafetyState } from '../safetyState';
import { getSupabaseClient, hasLiveSession } from '../supabase';
import { isSignOutWiping } from '../sync/signOutGuard';
import { checkAnswer } from './checkAnswer';
import { effectiveVoice, getCoachVoice } from './voice';
import { coachWordsAllowed } from './consent';
import { coachFacts, holdsContact, pickFacts, summaryFacts, withOwnNames, withoutOwnNames } from './facts';
import { APP_TIMEOUT_MS, MAX_QUESTION_CHARS, MIN_AGE_YEARS, QUESTIONS, WIRE_VERSION } from './limits';
import { aboutTheLiftAsked, agreesWithTheCoach, fallbackFacts, renderAnswer } from './render';
import { screenTopic } from './screenTopic';

const WITHHELD = { withheld: true, safety: null };

/**
 * May nothing be shown or sent for this person now? Fresh reads, and any that fails says yes. A height or weight that was
 * never entered is no reason by itself, as everywhere in the app (deficitHoldReason); an unknown age is one here.
 */
export async function readWithheld(userId) {
  try {
    return await readPerson(userId, storeNow().userProfile);
  } catch (e) {
    logError('AskCoach.safety', e);
    return WITHHELD;
  }
}

async function readPerson(userId, userProfile) {
  /* eslint-disable global-require */
  const db = require('../database');
  const { readMaintenanceInputs } = require('../maintenanceInputs');
  const { normaliseMaintenanceInputs } = require('../effectiveMaintenanceService');
  /* eslint-enable global-require */
  const [profile, weights] = await Promise.all([
    // Read here, not inside readMaintenanceInputs, which turns a failed read into "nothing there".
    db.getUserBodyProfile(userId),
    db.getMorningWeights(userId, 90),
  ]);
  // The score is held in two places, and either can be missing or behind: the higher one counts.
  const scores = [profile?.scoffScore, userProfile?.scoffScore].filter(Number.isFinite);
  const safety = await readSafetyState(userId, { scoffScore: scores.length ? Math.max(...scores) : undefined });
  const body = normaliseMaintenanceInputs(await readMaintenanceInputs(userId, {
    userProfile, profile, weights, targets: null, composition: null,
  }));
  const withheld = !(body.ageYears >= MIN_AGE_YEARS)
    || coachFiguresWithheld({ safety, ageYears: body.ageYears, heightCm: body.heightCm, weightKg: body.weightKg, pregnancy: body.pregnancy });
  return { withheld, safety };
}

/**
 * Would the sheet open for this person now? The rows that lead to it ask the same question it does. With a workout, only
 * the latest finished one may be asked about: on an older one "next time" has already been and gone.
 */
export async function mayAskCoach(userId, { workoutId = null } = {}) {
  if (!userId || (await readWithheld(userId)).withheld) return false;
  // eslint-disable-next-line global-require
  return !workoutId || (await require('../database').getLatestCompletedWorkoutId(userId)) === workoutId;
}

/** The store's own copy at this moment, so a score raised since the sheet opened counts. */
export function storeNow() {
  // eslint-disable-next-line global-require
  return require('../../store/useAppStore').default.getState();
}

/**
 * What may be asked about, read when the sheet opens.
 * @param {{ surface: 'summary'|'coach', userId: string, request?: object, decision?: object|null }} p
 *   request: loadFeedbackWorkout's argument; decision: the latest weekly decision as its own screen draws it
 * @returns {Promise<{ withheld: true } | { failed: true } | { candidates: object[] }>}
 */
export async function openAskCoach({ surface, userId, request, decision }) {
  try {
    const { withheld, safety } = await readWithheld(userId);
    if (withheld) return { withheld: true };
    if (surface === 'coach') return { candidates: coachFacts(decision) };
    // eslint-disable-next-line global-require
    const { input } = await require('../feedbackWorkout').loadFeedbackWorkout(request);
    return { candidates: summaryFacts(input, safety) };
  } catch (e) {
    logError('AskCoach.open', e);
    return { failed: true };
  }
}

export async function isOffline() {
  try {
    // eslint-disable-next-line global-require
    const state = await require('@react-native-community/netinfo').default.fetch();
    return state?.isConnected === false || state?.isInternetReachable === false;
  } catch (_) {
    return false; // unknown is not offline: the call itself finds out
  }
}

/** The server's reply as { status, body }. status 0: nothing came back in time, or it could not be reached. */
export async function call(client, body, current = () => true) {
  // The last gate, for every caller: nothing leaves before the notice is answered, or after it is turned off.
  if (!(await coachWordsAllowed()) || !current()) return { status: 0 };
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve({ timedOut: true }), APP_TIMEOUT_MS); });
  try {
    const result = await Promise.race([client.functions.invoke('coach-question', { body, region: FUNCTIONS_REGION }), timeout]);
    if (result.timedOut) return { status: 0 };
    if (!result.error) return { status: 200, body: result.data };
    const reply = result.error.context;
    if (typeof reply?.status !== 'number') return { status: 0, unreachable: result.error.name === 'FunctionsFetchError' };
    return { status: reply.status, body: await Promise.resolve(reply.json?.()).catch(() => null) };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The one way the app asks: a question of the closed list, by its id, in exactly its own words. Anything else is not sent.
 * @param {{ surface: 'summary'|'coach', userId: string, questionId: string, units?: string, candidates: object[] }} p
 */
export async function askListed({ questionId, ...p }) {
  if (!Object.prototype.hasOwnProperty.call(QUESTIONS, questionId)) return { kind: 'offTopic' };
  return askCoach({ ...p, question: QUESTIONS[questionId], suggestedId: questionId });
}

/**
 * Ask one question. Only its id leaves the phone: the service holds the same list and takes the words from there, so
 * `question` is what is screened and shown here, and with no listed id nothing is sent.
 * @param {{ surface: 'summary'|'coach', userId: string, question: string, suggestedId?: string|null, units?: string,
 *   candidates: object[] }} p candidates: what openAskCoach gave
 * @returns {Promise<object>} one of the results above
 */
export async function askCoach({ surface, userId, question, suggestedId = null, units = 'kg', candidates }) {
  let facts = [];
  const names = candidates[0]?.names ?? [];
  const unavailable = () => ({ kind: 'unavailable', facts: fallbackFacts(question, facts) });
  try {
    const asked = String(question ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_QUESTION_CHARS);
    const leaves = withoutOwnNames(asked, names).slice(0, MAX_QUESTION_CHARS);
    const topic = screenTopic(leaves, { question: true });
    if (topic) return { kind: 'refusedTopic', topic };
    if (holdsContact(leaves)) return { kind: 'offTopic' };

    const { withheld, safety } = await readWithheld(userId);
    if (withheld || isSignOutWiping()) return { kind: 'withheld' };
    if (asked && await isOffline()) return { kind: 'offline' }; // before anything that waits on the network
    facts = pickFacts(candidates, asked);
    // `facts` may be shown; what rests on the person's own rating or answer is not sent.
    const sending = pickFacts(candidates.filter((f) => !f.onPhone), asked);
    if (!asked || !sending.length || !Object.prototype.hasOwnProperty.call(QUESTIONS, suggestedId)) return unavailable();
    if (storeNow().healthConsent !== true) return unavailable(); // null, not settled yet, is not consent
    if ((await hasLiveSession().catch(() => null)) === false) return unavailable();
    const client = getSupabaseClient();
    if (!client) return unavailable();

    const voice = effectiveVoice(await getCoachVoice(), !safety?.suppressed && !safety?.scoffPositive);
    const { status, body, unreachable } = await call(client, {
      v: WIRE_VERSION,
      surface,
      ...(voice === 'straight' ? null : { voice }),
      questionId: suggestedId,
      units: units === 'lbs' || units === 'lb' ? 'lb' : 'kg',
      facts: sending.map(({ id, sent }) => ({ id, label: sent.label, value: sent.value })),
    });
    if (unreachable) return { kind: 'offline' };
    if (status === 403 && body?.error === 'withheld') return { kind: 'withheld' };
    if (status === 429 && body?.error === 'cap') return { kind: 'cap', resetsOn: /^\d{4}-\d{2}-01$/.test(body.resetsOn) ? body.resetsOn : null };
    if (status === 400 && body?.error === 'refused_topic') return { kind: 'refusedTopic', topic: null };
    if (status !== 200 || body?.v !== WIRE_VERSION) return unavailable();
    if (body.offTopic === true) return { kind: 'offTopic' };

    const check = checkAnswer(body.answer, sending.map((f) => f.id), sending.filter((f) => f.lift).map((f) => f.sent.label), sending.map((f) => f.sent.value));
    if (check.offTopic) return { kind: 'offTopic' };
    if (body.fallback === true || !check.ok) return { kind: 'fallback', facts: fallbackFacts(asked, facts) };
    // From here on, the person's own names for their lifts.
    const shown = renderAnswer(body.answer, sending);
    if (!aboutTheLiftAsked(asked, shown.cited, sending) || !agreesWithTheCoach(withOwnNames(body.answer, names), sending)) return { kind: 'fallback', facts: fallbackFacts(asked, facts) };
    return { kind: 'answer', ...shown, words: withOwnNames(shown.words, names) };
  } catch (e) {
    // The name of the failure only: a message could carry part of what was sent.
    logError('AskCoach.ask', new Error(`ask failed: ${e?.name ?? 'unknown'}`));
    return unavailable();
  }
}
