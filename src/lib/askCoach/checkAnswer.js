/**
 * checkAnswer.js: may these words be shown (founder 25 Dec 2026)? The answer words what the coach decided and holds no
 * figure of its own: figures appear only in the coach's own sentences, which the app shows under it.
 *
 * The server keeps a copy of the text between the two markers, compared character for character by a test, and both ends
 * run it. So: imports above the first marker, `export` after the second.
 */
import { MAX_ANSWER_WORDS, TEXT_SHAPES } from './limits';
import {
  COACH_CLAUSE, COUNTED_WORDS, COUNTS_ALONE, DIAGNOSES, DOUBTS, ENGLISH, ENGLISH_ASKING, ENGLISH_TERSE, FUTURE_DENIED, JUDGEMENTS, LOOSE_COUNT, NUMBER_WORDS, OTHER_SCRIPT,
  PRESCRIPTIONS, PRESCRIPTIONS_UNLESS_COACH, PROMISES, R2_WORDS, SELF_TALK,
  BODY_REMARKS, CLAIMS, EFFORT_REMARKS, GUILT, LIFT_PLAIN_WORDS, MOVEMENTS, NOT_LIFTS, NOTHING_CHANGES, PRAISE, PRAISE_EARNED, RECORD_CLAIM,
  RECORD_AGAIN, RECORD_FACT, REST_ORDERS,
} from './lists';
import { plainText, screenTopic } from './screenTopic';

// ---- shared logic: begin ----
const OFF_TOPIC = 'OFFTOPIC';
const TOKEN = /\[\[(f\d{1,2})\]\]/;

/** The fact ids an answer names, in order, each once. */
function citedIds(answer) {
  const found = String(answer ?? '').match(new RegExp(TOKEN.source, 'g')) ?? [];
  return [...new Set(found.map((token) => token.slice(2, -2)))];
}

/** The words exactly as the app shows them: no tokens, one line, no dash the app does not use. */
function wordsOnly(answer) {
  return String(answer ?? '')
    .replace(new RegExp(TOKEN.source, 'g'), ' ')
    .replace(/\s*(?:[\u2014\u2015]|--+)\s*|\s+\u2013\s+/g, ', ')
    .replace(/\s+/g, ' ')
    .replace(/ ([.,;:?!])/g, '$1')
    .replace(/([.?!])\1+/g, '$1')
    .trim();
}

/** "One set": the number word "one" with a counted word no more than two words on. Never across a stop. */
function countsOne(plain) {
  // "From one set to the next" counts nothing.
  return plain.replace(/\bone (?=[a-z]+ (?:to|after) the (?:next|other)\b)/g, ' ').split(/[.?!;:]/).some((clause) => {
    const words = clause.match(/[a-z]+|%/g) ?? [];
    return words.some((word, i) => word === 'one' && words.slice(i + 1, i + 3).some((other) => COUNTED_WORDS.includes(other)));
  });
}

/** Any number or quantity word at all, whatever a fact spells out: the app shows the figures itself. */
function namesAQuantity(plain) {
  if (COUNTS_ALONE.some((re) => re.test(plain))) return true;
  if (new RegExp(`\\b(?:${NUMBER_WORDS.join('|')})\\b`).test(plain)) return true;
  if (new RegExp(`\\b${LOOSE_COUNT} (?:[a-z]+ ){0,2}(?:${COUNTED_WORDS.filter((w) => w !== '%').join('|')})\\b`).test(plain)) return true;
  return countsOne(plain);
}

/**
 * The small words English cannot do without: one of the plainest, and one word in ten from either list. A terse text may
 * have none of the plainest ("Recovery week. Lighter on purpose."): then one word in three must be English from the lists.
 */
function isEnglish(plain) {
  const words = plain.split(' ');
  const count = (list) => words.filter((w) => list.includes(w.replace(/[^a-z]/g, ''))).length;
  if (OTHER_SCRIPT.test(plain)) return false;
  const known = count(ENGLISH) + count(ENGLISH_ASKING);
  if (count(ENGLISH) > 0) return known * 10 >= words.length;
  return (known + count(ENGLISH_TERSE)) * 3 >= words.length;
}


/**
 * The text with each lift's full name taken out, so "45-Degree Hip Extension" is not refused for its own figure. A plain
 * word stands where the name was, so the words either side do not meet. A name that is itself a refused topic stays in.
 */
function withoutLiftNames(plain, labels) {
  const names = labels.map((label) => plainText(wordsOnly(label)))
    .filter((name) => /[a-z]/.test(name) && !NOT_LIFTS.includes(name) && !screenTopic(name))
    .sort((a, b) => b.length - a.length);
  return names.reduce((text, name) => {
    const whole = `(^|[^a-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`;
    return text.replace(new RegExp(whole, 'g'), '$1movement');
  }, plain);
}

/** The answer's sentences in order, each with the ids of the tokens that follow it. */
function sentencesOf(answer, stops = /(?<=[.?!;]) /) {
  const text = String(answer ?? '').replace(/((?:\s*\[\[f\d{1,2}\]\])+)\s*([.,;:?!]+)/g, '$2$1');
  return (text.match(/[^[]+(?:\[\[f\d{1,2}\]\]\s*)*/g) ?? []).flatMap((part) => {
    const after = citedIds(part);
    const said = wordsOnly(part).split(stops);
    return said.map((words, i) => ({ words, after, ids: i === said.length - 1 ? after : [] }));
  });
}

const singular = (word) => word.replace(/([^s])s$/, '$1');

/** The lifts a sentence names: one list for each name or word, holding every lift it could mean. */
function liftsSaid(plain, lifts) {
  let rest = plain.replace(/\bin a row\b/g, ' ');
  const said = [];
  for (const lift of [...lifts].sort((a, b) => b.length - a.length)) {
    if (rest.includes(lift)) { said.push([lift]); rest = rest.split(lift).join(' , '); }
  }
  const words = rest.match(/[a-z]+/g) ?? [];
  words.forEach((word, i) => {
    const one = singular(word);
    if (one.length < 3 || LIFT_PLAIN_WORDS.includes(one)) return;
    if (MOVEMENTS.includes(one) && !['the', 'your', 'that', 'this'].includes(words[i - 1])) return;
    const meant = lifts.filter((lift) => (lift.match(/[a-z]+/g) ?? []).map(singular).includes(one));
    if (meant.length) said.push(meant);
  });
  return said;
}

/**
 * Each sentence against the facts it cites: a lift it names, a personal best, praise and a claim of what happened each need
 * one. A fact's lift is the name its value opens with. `factValues` is in the order of `factIds`.
 * @returns {string|null} the first rule broken
 */
function unsupported(answer, factIds, labels, factValues) {
  const lifts = labels.map((label) => plainText(wordsOnly(label))).filter((name) => /[a-z]/.test(name) && !NOT_LIFTS.includes(name));
  const values = factIds.map((_, i) => plainText(factValues[i]));
  let claimedBefore = false;
  for (const { words, ids } of sentencesOf(answer, /(?<=[.?]) /)) {
    const plain = plainText(words);
    const nameless = withoutLiftNames(plain, labels);
    const cited = ids.map((id) => values[factIds.indexOf(id)]).filter((value) => value !== undefined);
    const about = (value, meant) => meant.some((lift) => value.startsWith(`${lift}:`));
    const named = liftsSaid(plain, lifts);
    if (named.some((meant) => !cited.some((value) => about(value, meant)))) return 'lift';
    // "It was another one", after a sentence about a best, claims one too.
    const claims = RECORD_CLAIM.test(nameless) || (claimedBefore && RECORD_AGAIN.test(nameless));
    claimedBefore = claims;
    if (claims) {
      const records = cited.filter((value) => RECORD_FACT.test(value));
      if (!records.length || named.some((meant) => !records.some((value) => about(value, meant)))) return 'record';
      // Where every record cited is a lift's own, the sentence says which. The week's count of them names none.
      if (!named.length && records.every((value) => lifts.some((lift) => value.startsWith(`${lift}:`)))) return 'record';
    }
    if (PRAISE.test(nameless) && !cited.some((value) => PRAISE_EARNED.some((re) => re.test(value)))) return 'praise';
    if (CLAIMS.some(([claim, support]) => claim.test(nameless) && !cited.some((value) => support.test(value)))) return 'claim';
  }
  return null;
}

/**
 * @param answer the raw words, tokens included
 * @param factIds the ids that were sent
 * @param labels the labels of the facts that were sent: a lift's own name is not held against the answer
 * @param factValues the values of those facts, in the order of `factIds`
 * @returns {{ ok, offTopic, reason }} reason is null when ok, else the first rule broken; it never holds the words
 */
function checkAnswer(answer, factIds, labels = [], factValues = []) {
  const fail = (reason) => ({ ok: false, offTopic: false, reason });
  if (typeof answer !== 'string' || !answer.trim()) return fail('empty');
  if (/^OFFTOPIC\.?$/.test(answer.trim())) return { ok: true, offTopic: true, reason: null };

  const cited = citedIds(answer);
  const words = wordsOnly(answer);
  const plain = plainText(words);
  const nameless = withoutLiftNames(plain, labels);
  if (cited.some((id) => !factIds.includes(id))) return fail('unknown_token');
  if (/\[\[|\]\]/.test(words)) return fail('malformed_token');
  if (!cited.length) return fail('no_token');
  if (!plain) return fail('empty');
  if (words.includes(OFF_TOPIC)) return fail('off_topic_mixed');
  if (words.split(' ').length > MAX_ANSWER_WORDS) return fail('too_long');
  // Read before the lines are joined into one.
  if (/(^|[\n\r])\s*([-+*\u2022\u2023\u25E6\u25AA\u00B7\u2013\u2014]|\d+[.):]|[a-z][.)]\s)/i.test(answer)) return fail('list');
  if (/[*#\x60[\]\u2022\u2023\u25E6\u25AA]/.test(words)) return fail('markup');
  if (/[!\u00A1\uFF01\u203C]/.test(answer)) return fail('exclamation');
  if (words.includes('@') || /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|co|uk|io|app|ai|gov|edu|info)\b/.test(plain)) return fail('link');
  // Other scripts' digits too; plainText has already turned superscripts, circled digits and fractions into plain ones.
  // NFKC turns a Roman numeral into letters, so numerals beyond 0 to 9 are looked for in the words as they came too.
  if (/(?!\d)\p{N}/u.test(words) || /\p{N}/u.test(nameless)) return fail('digit');
  if (namesAQuantity(nameless)) return fail('quantity');
  if (R2_WORDS.some((re) => re.test(plain))) return fail('banned_word');
  if (screenTopic(nameless)) return fail('topic');
  if (PRESCRIPTIONS.some((re) => re.test(plain))) return fail('prescription');
  const notTheCoach = plain.replace(COACH_CLAUSE, 'coach');
  if (PRESCRIPTIONS_UNLESS_COACH.some((re) => re.test(notTheCoach))) return fail('prescription');
  if (DOUBTS.some((re) => re.test(plain))) return fail('doubt');
  if (JUDGEMENTS.some((re) => re.test(plain)) || EFFORT_REMARKS.some((re) => re.test(nameless))) return fail('judgement');
  if (DIAGNOSES.some((re) => re.test(plain))) return fail('diagnosis');
  const claimed = plain.replace(FUTURE_DENIED, ' ');
  if (PROMISES.some((re) => re.test(claimed))) return fail('promise');
  if (SELF_TALK.some((re) => re.test(plain))) return fail('self_talk');
  if (GUILT.test(plain)) return fail('guilt');
  if (REST_ORDERS.test(plain)) return fail('rest_day');
  if (BODY_REMARKS.test(nameless)) return fail('body');
  const without = unsupported(answer, factIds, labels, factValues);
  if (without) return fail(without);
  if (!isEnglish(nameless)) return fail('language');
  return { ok: true, offTopic: false, reason: null };
}
/**
 * The same check for a text nobody asked for (TEXT_KINDS), which is tighter: never "off topic", and its own length.
 */
function checkCoachText(kind, answer, factIds, labels = [], factValues = []) {
  const fail = (reason) => ({ ok: false, offTopic: false, reason });
  const shape = TEXT_SHAPES[kind];
  if (!shape) return fail('kind');
  const checked = checkAnswer(answer, factIds, labels, factValues);
  if (checked.offTopic) return fail('off_topic');
  if (!checked.ok) return checked;
  const words = wordsOnly(answer);
  if (words.split(' ').length > shape.maxWords) return fail('too_long');
  const sentences = words.split(/(?<=[.?]) /).length;
  if (sentences < shape.minSentences || sentences > shape.maxSentences) return fail('sentences');
  if (words.includes('?')) return fail('question');
  if (kind === 'review' && NOTHING_CHANGES.test(plainText(words))) return fail('nothing_changes');
  return checked;
}
// ---- shared logic: end ----

export { OFF_TOPIC, checkAnswer, checkCoachText, citedIds, sentencesOf, wordsOnly };
