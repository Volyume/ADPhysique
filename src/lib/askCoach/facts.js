/**
 * facts.js: what "Ask your coach" may be asked about, as whole sentences the coach has already decided (founder
 * 25 Dec 2026). A figure is only ever shown inside one of these, so each names its lift, or says it is about the whole
 * workout or week, and stands on its own.
 *
 * The workout's facts are read from the same builder as "Send to AI" (askForFeedback/buildFeedbackPrompt.js), so the two
 * can never explain one lift in two ways. That text is the lifter speaking to somebody else ("my best set"); here the
 * coach is speaking to the lifter, so the person is turned round and nothing else.
 *
 * Never a fact: body weight, food, wellbeing, notes, and the joint and readiness answers. The weekly decision is read
 * through COACH_FIELDS and nothing else, because its saved sentences carry all of those.
 *
 * Pure: no I/O, no clock, no store.
 */
import { buildFeedbackPrompt, plain } from '../askForFeedback/buildFeedbackPrompt';
import { ANOTHER_DAY, TODAY } from '../askForFeedback/reasons';
import { isApplied, isDeclined } from '../coachApply';
import { trainingVerdict } from '../coachHomeCopy';
import { isRecoveryWeekRow, addedSetsLine } from '../coachOutput/trainingAsDrawn';
import { CORPUS, RETIRED_ENTRIES } from '../exerciseCorpus';
import { recordDetailText } from '../pastSessionSummary';
import { recoveryWeekWhy } from '../weeklyCoach';
import { MAX_FACTS, MAX_FACT_CHARS_TOTAL, MAX_LABEL_CHARS, MAX_VALUE_CHARS } from './limits';
import { R2_WORDS } from './lists';
import { plainText, screenTopic } from './screenTopic';

const WORKOUT = 'This workout';
const PLAN = 'Your plan';
const EVERY_LIFT = 'Every lift';
const WEEK = 'Your latest review';

// Lower is kept first when there is more to say than may be sent.
const RANK = { decision: 0, about: 1, done: 2, rule: 3, record: 4, detail: 5, past: 6 };

const lowerFirst = (s) => s.slice(0, 1).toLowerCase() + s.slice(1);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const oneLine = (text) => String(text ?? '').replace(/\s*\u00d7\s*/g, ' x ').replace(/\s+/g, ' ').trim();

/** The lifter's words to somebody else, as the coach's words to the lifter. */
export function toYou(text) {
  return text
    .replace(/(^|[.!?] )I\b/g, '$1You')
    .replace(/\bI\b/g, 'you')
    .replace(/\bMy\b/g, 'Your')
    .replace(/\bmy\b/g, 'your')
    .replace(/\bme\b/g, 'you')
    .replace(/\bThe coach\b/g, 'Your coach')
    .replace(/\bthe coach\b/g, 'your coach')
    .replace(/\bso it\b/g, 'so your coach')
    .replace(/(^|[.!?] )It (lowers|will)\b/g, '$1Your coach $2');
}

/** The easing is said; the answer it came from, and a hold's private reason, never are. */
function withoutPrivateAnswers(text, day) {
  return text
    .replace('My answer about how I felt before the session lowered the weight a little, on purpose.', `The weight was made a little lighter ${day.during} on purpose.`)
    .replace(', after my answer about how I felt before starting', '')
    .replace('Weight held on purpose, for a reason I have kept private.', 'Weight held on purpose.');
}
const PRIVATE = /\bhow (i|you) felt\b|\bkept private\b|\breadiness\b|\bjoint/i;
// Sentences that exist because of an answer the person gave: how they felt, a joint, or their effort rating. They are
// shown on the screen as the engine wrote them and never sent (`onPhone`). The coach's general rule is not one of them.
const FROM_ANSWER = /\bhow I felt\b|\bkept private\b/;
const FROM_RATING = /\byou (rated|rate|did not rate)\b|\beffort rating\b/i;
// The engine's figures in a line, for a fact's identity (coachText.factsHash). No day word holds a digit.
const figures = (text) => String(text ?? '').match(/\d+(\.\d+)?/g) ?? [];

/** One fact, or several when the sentences do not fit in one: a sentence is never cut, and each part names its subject. */
function factsOf(label, text, extra) {
  const parts = [];
  for (const sentence of oneLine(text).split(/(?<=[.!?]) (?=[A-Z])/)) {
    const last = parts[parts.length - 1];
    if (last && `${label}: ${last} ${sentence}`.length <= MAX_VALUE_CHARS) parts[parts.length - 1] = `${last} ${sentence}`;
    else parts.push(sentence);
  }
  return parts.map((part) => ({ label, value: `${label}: ${lowerFirst(part)}`, ...extra }));
}

function moveOf(next, why) {
  if (/ of help\b/.test(`${next ?? ''} ${why ?? ''}`)) return null; // more help is less weight: up and down would mislead
  const ask = next?.match(/^(?:.*, so )?(move|keep|ease) /)?.[1];
  if (ask) return { move: 'up', keep: 'held', ease: 'down' }[ask];
  if (!why) return null;
  if (/^First time logging/.test(why)) return 'first';
  if (/raised the weight|^Stepping back up/.test(why)) return 'up';
  if (/eased the weight|lowered the weight|a little lighter/.test(why)) return 'down';
  return /kept the weight|held|building reps/i.test(why) ? 'held' : null;
}

function liftFacts({ title, text }, day) {
  const line = {};
  const rest = [];
  for (const row of text.split('\n').slice(1)) {
    const [, key, value] = row.match(/^(Plan|Why|Did|Before|Next normal session): (.*)$/) ?? [];
    if (key) line[key] = value;
    else rest.push(row);
  }
  const why = line.Why ?? null;
  const next = line['Next normal session'] ?? null;
  const about = { lift: title, move: moveOf(next, why) };
  // `says`: the way this very sentence says the weight went or will go, which an answer resting on it may not reverse.
  const add = (text_, kind, rank, says = null, key = null) => factsOf(title, toYou(text_), { ...about, kind, rank, says, ...(key ? { key: [kind, title, ...key] } : null) });
  const out = [];
  if (why) out.push(...add(why.replace(/^Recovery week: /, 'This is a recovery week: '), 'why', RANK.decision, moveOf(null, why), [moveOf(null, why), figures(why)]));
  if (next) {
    out.push(...add(/^the coach works from /.test(next)
      ? `Next time, ${next.replace(/, so (?=(move|keep|ease|ask) )/, ', so it will ')}`
      : `Next time, the coach will ${next}`, 'next', RANK.decision, about.move, [about.move, figures(next)]));
  }
  if (line.Did) out.push(...add(`${line.Plan ? `The plan was ${line.Plan} ` : ''}I did ${line.Did}`, 'did', RANK.done, null, [line.Did]));
  for (const row of rest) {
    out.push(...add(row === 'Not in the plan: I added it.' ? 'This was not in the plan. I added it.' : row, 'detail', RANK.detail));
  }
  if (line.Before) {
    // Whole sessions, latest first: the oldest go when they do not all fit.
    const sessions = line.Before.split(' | ');
    const said = (n) => `Before ${day.it} I did ${sessions.slice(0, n).join('; ')}.`;
    let n = sessions.length;
    while (n > 1 && `${title}: ${said(n)}`.length > MAX_VALUE_CHARS) n -= 1;
    out.push(...add(said(n), 'past', RANK.past));
  }
  return out;
}

function workoutFacts(sections, records, units, day) {
  const textOf = (key) => sections.find((s) => s.key === key)?.text ?? '';
  const out = [];
  for (const line of textOf('purpose').split('\n').filter(Boolean)) {
    const purpose = line.match(/^Purpose of (?:today|this workout): (.*)$/)?.[1];
    if (purpose) {
      const recovery = /^planned recovery week/.test(purpose);
      const kind = recovery ? 'recovery' : 'purpose';
      out.push(...factsOf(WORKOUT, toYou(purpose), { kind, rank: RANK.about, key: [kind, figures(purpose)] }));
    } else if (/^Length: /.test(line)) {
      out.push(...factsOf(WORKOUT, `It took ${line.slice(8)}`, { kind: 'detail', rank: RANK.detail }));
    } else if (/^Effort: /.test(line)) {
      out.push(...factsOf(WORKOUT, toYou(line.slice(8)), { kind: 'detail', rank: RANK.detail }));
    } else if (/ the weight /.test(line)) {
      // How the coach decides, one sentence at a time, each naming what it is about.
      for (const sentence of line.split(/(?<=\.) (?=[A-Z])/)) {
        out.push(...factsOf(EVERY_LIFT, toYou(sentence.replace(/^It will not if/, 'The coach will not raise the weight if')), { kind: 'rule', rank: RANK.rule }));
      }
    }
  }
  const result = textOf('result').split('\n').find((l) => l.startsWith('Result: '));
  if (result) out.push(...factsOf(WORKOUT, toYou(result.slice(8).replace(/^a poor session against the plan\. /, '')), { kind: 'result', rank: RANK.done, key: ['result', result] }));
  const next = textOf('next').replace(/^What comes next: /, '').replace(/^my planned recovery week/, 'next comes my planned recovery week');
  if (next) out.push(...factsOf(PLAN, toYou(next), { kind: 'next', rank: RANK.about }));
  for (const pr of (Array.isArray(records) ? records : []).filter(Boolean)) {
    const name = oneLine(pr.exerciseName || pr.exercise).slice(0, MAX_LABEL_CHARS).trim();
    const detail = recordDetailText(pr, units);
    if (name && detail) out.push(...factsOf(name, `You set a personal best ${day.during}. ${detail}.`, { kind: 'record', rank: RANK.record, lift: name, move: null, key: ['record', name, detail] }));
  }
  return out;
}

// The names the app itself gave a lift, today's, retired ones and the library's other names for them. Any other name was
// typed by somebody, and may say anything.
let library = null;
function inLibrary(name) {
  library ??= new Set([...CORPUS, ...RETIRED_ENTRIES].flatMap((e) => [e.name, ...(e.aliases ?? [])]).map(plainText));
  return library.has(plainText(name));
}

const LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ'; // no I: "Lift I" would read as the person
const letterFor = (n) => (n < LETTERS.length ? LETTERS[n] : `${LETTERS[(Math.floor(n / LETTERS.length) - 1) % LETTERS.length]}${LETTERS[n % LETTERS.length]}`);

/**
 * The workout with every typed lift name swapped for "Lift A", "Lift B", before a word is built from it, so there is no
 * sentence a typed name can be in. `names` holds every lift as [its own name, the name that may be sent].
 */
function withNeutralNames(input) {
  const names = new Map();
  let typed = 0;
  const neutral = (raw) => {
    const name = plain(raw, MAX_LABEL_CHARS) || 'Exercise';
    const key = plainText(name);
    if (!names.has(key)) {
      names.set(key, [name, inLibrary(name) ? name : `Lift ${letterFor(typed)}`]);
      if (!inLibrary(name)) typed += 1;
    }
    const [, sent] = names.get(key);
    return sent === names.get(key)[0] ? raw : sent;
  };
  return {
    input: {
      ...input,
      lifts: (Array.isArray(input.lifts) ? input.lifts : []).map((lift) => ({ ...lift, name: neutral(lift?.name) })),
      plan: input.plan && { ...input.plan, skipped: (Array.isArray(input.plan.skipped) ? input.plan.skipped : []).map(neutral) },
      records: (Array.isArray(input.records) ? input.records : []).filter(Boolean)
        .map(({ exercise, ...pr }) => ({ ...pr, exerciseName: neutral(pr.exerciseName || exercise) })),
    },
    names: [...names.values()],
  };
}

/** The words with each "Lift A" turned back into the person's own name for it. */
export function withOwnNames(text, names = []) {
  return text.replace(/\b[Ll]ift ([A-Z]{1,2})\b/g, (found, letter) => names.find(([, sent]) => sent === `Lift ${letter}`)?.[0] ?? found);
}

/** The person's question with each typed name they wrote in full swapped for its neutral one. */
export function withoutOwnNames(question, names = []) {
  if (names.every(([own, sent]) => own === sent)) return question;
  const said = question.normalize('NFKC').replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u2010-\u2015]/g, '-');
  // Longest first and all in one pass, the library's own too, so a lift called "Press" does not rename "Leg Press".
  const known = names.filter(([own]) => own.length > 2).sort((a, b) => b[0].length - a[0].length);
  const any = known.map(([own]) => plainText(own).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  if (!any) return question;
  return said.replace(new RegExp(`(^|[^a-z0-9])(${any})(?![a-z0-9])`, 'gi'), (_found, before, name) => (
    `${before}${known.find(([own]) => plainText(own) === plainText(name))?.[1] ?? name}`
  ));
}

/**
 * Everything that could be said about one finished workout. `sent` is the form that may leave the phone, where it differs.
 * @param {object} own loadFeedbackWorkout's `input`; its `session.when` decides "today" or "this workout" for every sentence
 * @param {object|null} safety the settled safety state: with none, or a raised one, there are no facts
 * @returns {Array<{ label: string, value: string, kind: string, rank: number, lift?: string, move?: string|null,
 *   key?: Array<*>, onPhone?: boolean, sent?: { label: string, value: string }, names: Array<[string, string]> }>} `key`:
 *   the fact's identity, apart from its wording; `onPhone`: never sent
 */
export function summaryFacts(own, safety) {
  const { input, names } = withNeutralNames(own);
  const day = (own.session?.when ?? 'today') === 'today' ? TODAY : ANOTHER_DAY;
  const built = buildFeedbackPrompt({
    ...input, safety, profile: null, includeBodyWeight: false, maxChars: Infinity,
  });
  if (built.blocked) return [];
  // Read before the answers are taken out of the words: which lifts, and whether the workout's purpose, rest on one.
  const answered = built.preview.sections.filter((s) => FROM_ANSWER.test(s.text));
  const heldLifts = new Set(answered.filter((s) => /^lift_\d+$/.test(s.key)).map((s) => s.title));
  const easedPurpose = answered.some((s) => s.key === 'purpose' && /after my answer about how I felt/.test(s.text));
  const fromAnswer = (f) => FROM_RATING.test(f.value) && f.kind !== 'rule'
    || ['why', 'next'].includes(f.kind) && heldLifts.has(f.lift)
    || easedPurpose && f.kind === 'purpose';
  const sections = built.preview.sections.map((s) => ({ ...s, text: withoutPrivateAnswers(s.text, day) }));
  return [
    ...workoutFacts(sections, input.records, input.units, day),
    ...sections.filter((s) => /^lift_\d+$/.test(s.key)).flatMap((s) => liftFacts(s, day)),
  ].filter((f) => !PRIVATE.test(f.value)).map((f) => (fromAnswer(f) ? { ...f, onPhone: true } : f)).map((f) => {
    const fact = { ...f, label: withOwnNames(f.label, names), value: withOwnNames(f.value, names), names };
    if (f.lift) fact.lift = withOwnNames(f.lift, names);
    return fact.value === f.value ? fact : { ...fact, sent: { label: f.label, value: f.value } };
  });
}

/** The only fields of a weekly decision that are read here. Everything else in it may speak of weight, food or wellbeing. */
export const COACH_FIELDS = Object.freeze([
  'deloadSuggested', 'trainingLine', 'volumeSignal', 'sessionsCompleted', 'sessionsPlanned', 'prsThisWeek', 'volumeMemoryHeld',
  'coordination.volumeHeld', 'appliedAdjustments.training', 'appliedAdjustments.deload',
  'declinedAdjustments.training', 'declinedAdjustments.deload', 'adjustments.training.applied', 'adjustments.deload.applied',
]);

const whole = (v) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null);

/** The decision through the allow-list: numbers as numbers, codes as codes, and the rest as yes or no. */
function readDecision(d) {
  return {
    deload: d.deloadSuggested === true,
    line: typeof d.trainingLine === 'string' ? d.trainingLine : null,
    signal: Number.isInteger(d.volumeSignal) ? d.volumeSignal : 0,
    done: whole(d.sessionsCompleted),
    planned: whole(d.sessionsPlanned),
    records: whole(d.prsThisWeek),
    memory: d.volumeMemoryHeld ?? null,
    held: d.coordination?.volumeHeld ?? null,
    applied: isApplied(d, d.deloadSuggested === true ? 'deload' : 'training'),
    declined: isDeclined(d, d.deloadSuggested === true ? 'deload' : 'training'),
  };
}

/** The decision screen's own row as a sentence: "Next week: 2 more sets" is "Next week, 2 more sets". */
const rowSentence = (row) => `${row.trim().replace(/^Next week: /, 'Next week, ').replace(/\.$/, '')}.`;

// Every sentence below is what the Coach tab and the decision screen say of the same decision, or a claim about what the
// engine did, and then it names the rule that makes it true.
function trainingText(d) {
  // The coach's own line for it, from weeklyCoach.js WHY_LIBRARY.deload_suggested.
  if (d.deload) return recoveryWeekWhy();
  // decisionAsDrawn has put the screen's own row on it: a recovery week that wins over added sets, or the check-in card.
  if (d.line && (d.signal !== 0 || isRecoveryWeekRow(d.line))) return rowSentence(d.line);
  if (d.signal > 0) return rowSentence(addedSetsLine(d.signal));
  // CoachOutputScreen.js TrainingRow and coachHomeCopy.js decisionNumbersLine: "Pull back N sets per muscle group".
  if (d.signal < 0) return `The coach suggests pulling back ${plural(-d.signal, 'set')} per muscle group.`;
  const reason = {
    // coachIntervention.js:545 "outcome === OUTCOME.WORSENED && last.direction > 0": at least one of the readings the
    // increase is judged on moved the wrong way (classifyOutcome, :339).
    last_volume_increase_made_things_worse: ' The last time sets were added it did not go well, so the coach is not adding more this week.',
    // The only other value that holds an increase, coachIntervention.js:535-540: "!windowMet" and "last.direction < 0".
    recent_volume_change_still_being_observed: ' Your sets were taken down recently and that has not had long enough to show yet.',
  }[d.memory]
    // coachPrecedence.js:455 "limiter === LIMITER.EXECUTION", under 60% of the planned workouts done
    // (coachContext.js TRAINING_EXECUTION_POOR); the reason is weeklyCoach.js:2473's own.
    ?? (d.held === 'sessions_missed' ? ' There is room in the plan as it stands before adding to it.' : null)
    // The other coordination codes speak of recovery answers, a limitation or the calorie target: those give no reason.
    ?? '';
  // Zero is a hold, or a step the decision's own screen does not draw, the plan's own climb (coachHomeCopy.js
  // decisionAsDrawn). In each the coach itself adds none and takes none out.
  if (d.line) return `${rowSentence(d.line)}${reason}`;
  return `The coach is not adding sets or taking any out.${reason}`;
}

/**
 * Everything that could be said about the latest weekly decision, from its training fields only.
 * @param {object|null} decision as its own screen draws it (coachHomeCopy.decisionAsDrawn)
 */
export function coachFacts(decision) {
  if (!decision || trainingVerdict(decision) === null) return []; // null: the safety system has spoken on this one
  const d = readDecision(decision);
  const stopped = isRecoveryWeekRow(d.line);
  const move = d.deload ? 'recovery' : stopped ? 'held' : d.signal > 0 ? 'up' : d.signal < 0 ? 'down' : 'held';
  const out = factsOf(WEEK, toYou(trainingText(d)), { kind: 'training', move, says: move, rank: RANK.decision });
  // Set only by markApplied, saved in one step with the plan's own rows (CoachOutputScreen.js, handleApplyTraining and
  // handleApplyDeload), and by markDeclined, from the button of that name (handleDecline). Before either, the line above
  // already says "suggests".
  const state = d.applied ? 'That change has been applied.' : d.declined ? 'You chose Keep as is for that change.' : null;
  if (move !== 'held' && state) out.push(...factsOf(WEEK, state, { kind: 'state', rank: RANK.about }));
  if (d.done != null && d.planned > 0) {
    out.push(...factsOf(WEEK, `You did ${d.done} of your ${plural(d.planned, 'planned workout')}.`, { kind: 'sessions', rank: RANK.done }));
  }
  if (d.records > 0) out.push(...factsOf(WEEK, `You set ${plural(d.records, 'personal best')}.`, { kind: 'record', rank: RANK.record }));
  // weeklyCoach.js:487 "recoveryForPush === 3 || performanceScore === 3" gives no added sets, :482 takes sets out, and
  // only what is left (:491-498) is above zero. Nothing later raises a signal that was not (:2617 needs 'push').
  // Beside a recovery week the rule is not the reason, so it is not said there.
  if (!stopped) out.push(...factsOf(WEEK, 'Your coach suggests more sets only when neither your training nor your recovery that week points to holding back.', { kind: 'rule', rank: RANK.rule }));
  return out;
}

/**
 * The facts of the one-time "your plan has been updated" note (planRebuildNote.js). Its lines that name exercises or
 * sessions are not sent, since a person may have typed those names: that there were changes is said in their place.
 * @param {Array<{ id: string, text: string }>} lines
 */
export function planChangeFacts(lines) {
  return (Array.isArray(lines) ? lines : []).flatMap(({ id, text }) => {
    const said = id === 'changes' ? 'Some exercises were swapped, added or taken out.' : id === 'order' ? 'The order of your workouts changed.' : toYou(oneLine(text));
    return said ? factsOf(PLAN, said, { kind: 'change', rank: id === 'changes' ? RANK.decision : RANK.about, names: [] }) : [];
  });
}

const LINK = /https?:|\w:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|co|uk|io|app|ai|gov|edu|info|de|fr|eu|nl|ie|ly|tv|gg|xyz|dev)\b|\b[a-z0-9-]+\.[a-z]{2,}\/\S/i;
const CONTACT = new RegExp(`@|${LINK.source}`, 'i');
// "3x8 @ 60" and "60kg @8" are sets. An address has a name before the sign and a word after it.
const EMAIL = /[\w.+-]\s?@\s?[a-z0-9-]+\s?\.\s?[a-z]{2,}|[a-z][\w.+-]*@[a-z]{4,}/i;
const DIGIT_RUN = /[+(]?\d(?:[\s().-]*\d){6,}/g;
const DECIMAL = /(?<![\d.])\d{1,3}\.\d{1,2}(?![\d.])/g;

/** Seven digits or more in one run. Sets and weights in a row ("100 100 100", "12 12 10 10") are not one: each is short. */
function phoneLike(text) {
  return (text.replace(DECIMAL, ' , ').match(DIGIT_RUN) ?? []).some((run) => {
    const groups = run.match(/\d+/g);
    return /^\+|^\(\d{2,5}\)/.test(run) || groups.some((g) => g.length > 3 || (g.length > 1 && g.startsWith('0')))
      || (groups.every((g) => g.length === 3) && groups.some((g) => !/[05]$/.test(g)));
  });
}

/** Does a typed question hold an email address, a link or a phone number? Then it never leaves the phone. */
export function holdsContact(question) {
  const text = String(question ?? '').normalize('NFKC').replace(/[\u2010-\u2015]/g, '-');
  return LINK.test(text) || EMAIL.test(text) || phoneLike(text);
}

/** May this one be sent? A name a person typed can hold a word this feature does not speak about. */
export function sendable(fact) {
  const { label, value } = fact.sent ?? fact;
  return label.length <= MAX_LABEL_CHARS && value.length <= MAX_VALUE_CHARS
    && [label, value].every((text) => !screenTopic(text) && !CONTACT.test(text) && !R2_WORDS.some((re) => re.test(text)));
}

const COMMON_WORDS = new Set([
  'the', 'and', 'with', 'barbell', 'dumbbell', 'cable', 'machine', 'smith', 'press', 'curl', 'raise', 'row', 'extension', 'seated', 'standing',
  'back', 'front', 'high', 'low', 'one', 'single', 'arm', 'body', 'weight', 'grip', 'down', 'over',
]);
const wordsOf = (text) => (plainText(text).match(/[a-z]{3,}/g) ?? []).map((w) => w.replace(/([^s])s$/, '$1'));

const inFull = (lift) => new RegExp(`(^|[^a-z0-9])${plainText(lift).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=e?s?($|[^a-z0-9]))`, 'g');

/** 2 when the question names this lift in full, 1 when it uses one of the words that tell it apart, else 0. */
export function namedIn(question, lift) {
  if (!lift) return 0;
  if (plainText(question).search(inFull(lift)) !== -1) return 2;
  const asked = new Set(wordsOf(question));
  const words = wordsOf(lift);
  const own = words.filter((w) => !COMMON_WORDS.has(w));
  if (own.length) return own.some((w) => asked.has(w)) ? 1 : 0;
  return words.length && words.every((w) => asked.has(w)) ? 1 : 0;
}

// Words of a lift's name that are plain English by themselves: they name a lift only beside another word of it.
const NOT_ALONE = new Set(['the', 'and', 'with', 'for', 'one', 'single', 'high', 'low', 'back', 'front', 'body', 'weight', 'grip', 'down', 'over', 'raise', 'arm']);
const singular = (word) => word.replace(/([^s])s$/, '$1');

/** A lift's own words, without what is in brackets. "Pull-Down" is also "pulldown". */
function nameWords(lift) {
  const name = plainText(lift).replace(/\([^)]*\)/g, ' ');
  return new Set([...(name.match(/[a-z]+/g) ?? []), ...(name.match(/[a-z]+(?:-[a-z]+)+/g) ?? []).map((w) => w.replace(/-/g, ''))].filter((w) => w.length > 2).map(singular));
}

/**
 * Which of these lifts a text is about: `named`, by the full name or by words that fit only that one ("row", "the
 * bench"), and `unclear`, those that words fitting two or more could mean. A full name is taken out once it is found,
 * longest first, so "Incline Bench Press" does not also name Bench Press.
 */
export function liftsMeant(text, facts, { inFullOnly = false } = {}) {
  let rest = plainText(text).replace(/\bin a row\b/g, ' , ');
  const named = new Set();
  const unclear = new Set();
  const lifts = [...new Set(facts.map((f) => f.lift).filter(Boolean))].sort((x, y) => y.length - x.length);
  for (const lift of lifts) {
    if (namedIn(rest, lift) === 2) { named.add(lift); rest = rest.replace(inFull(lift), ' , '); }
  }
  if (inFullOnly) return { named: [...named], unclear: [] };
  const words = new Map(lifts.map((lift) => [lift, nameWords(lift)]));
  const having = (run) => lifts.filter((lift) => run.every((w) => words.get(lift).has(w)));
  const settle = (run) => {
    if (run.every((w) => NOT_ALONE.has(w))) return;
    const fits = having(run);
    if (!fits.length) run.forEach((w) => settle([w])); // "bench row": two lifts, one word each
    else if (fits.length === 1) named.add(fits[0]);
    else if (!fits.some((lift) => named.has(lift))) fits.forEach((lift) => unclear.add(lift));
  };
  let run = [];
  for (const word of [...(rest.match(/[a-z]+|[^a-z\s-]/g) ?? []).map(singular), '.']) {
    if (having([word]).length) run.push(word);
    else { if (run.length) settle(run); run = []; }
  }
  return { named: [...named], unclear: [...unclear].filter((lift) => !named.has(lift)) };
}

/** Every lift the text names or may mean. */
export function liftsNamed(text, facts, opts) {
  const { named, unclear } = liftsMeant(text, facts, opts);
  return [...named, ...unclear];
}

/**
 * The facts that go with one question: what may be sent, inside the size limits, with ids. The least relevant go first,
 * and what the question names is the most relevant.
 * @returns {Array<{ id: string, label: string, value: string, kind: string, lift: string|null, move: string|null,
 *   says: string|null, sent: { label: string, value: string } }>} `sent` is what leaves the phone; the rest is what is shown
 */
export function pickFacts(candidates, question = '') {
  const ranked = candidates
    .map((fact, at) => ({ fact, at }))
    .filter(({ fact }) => sendable(fact))
    .map((c) => ({ ...c, rank: c.fact.rank - 10 * namedIn(question, c.fact.lift) }))
    .sort((a, b) => a.rank - b.rank || a.at - b.at);
  const kept = [];
  let chars = 0;
  for (const c of ranked) {
    const { label, value } = c.fact.sent ?? c.fact;
    const size = label.length + value.length;
    if (kept.length === MAX_FACTS) break;
    if (chars + size <= MAX_FACT_CHARS_TOTAL) { kept.push(c); chars += size; }
  }
  return kept.sort((a, b) => a.at - b.at)
    .map(({ fact }, i) => ({
      id: `f${i + 1}`, label: fact.label, value: fact.value, kind: fact.kind, lift: fact.lift ?? null, move: fact.move ?? null, says: fact.says ?? null,
      sent: fact.sent ?? { label: fact.label, value: fact.value },
    }));
}
