/**
 * render.js: what the person reads (founder 25 Dec 2026). The words come out without their tokens, and the facts they
 * rest on are shown under them exactly as the coach wrote them. Pure.
 */
import { citedIds, sentencesOf, wordsOnly } from './checkAnswer';
import { liftsMeant, liftsNamed } from './facts';
import { plainText } from './screenTopic';

const MAX_FALLBACK_FACTS = 3;

/** @returns {{ words: string, cited: object[] }} the cited facts in the order the words name them, each once */
export function renderAnswer(answer, facts) {
  return {
    words: wordsOnly(answer),
    cited: citedIds(answer).map((id) => facts.find((f) => f.id === id)).filter(Boolean),
  };
}

/**
 * Is the answer about what was asked? When the question names a lift, it must rest on a fact of one it names. A short name
 * that fits two of them ("press") is left to the judge on the server.
 */
export function aboutTheLiftAsked(question, cited, facts) {
  const { named: lifts, unclear } = liftsMeant(question, facts);
  return !lifts.length || unclear.length > 0 || cited.some((f) => lifts.includes(f.lift));
}

const NOT = "(?:not|never|no longer|cannot|without|no|rul(?:e|es|ed|ing) out|\\w+n't)(?: \\w+){0,2}? ";
const UP = "(?:add(?:s|ed|ing)? (?:\\w+ )?(?:weight|load)|more weight|up|upwards?|rais(?:e|es|ed|ing)|increas(?:e|es|ed|ing)|heavier|higher|bigger|climb(?:s|ed|ing)?|ris(?:e|es|en|ing)|rose|jump(?:s|ed|ing)?|mov(?:e|es|ed|ing) on)";
const DOWN = "(?:down|downwards?|lower(?:s|ed|ing)?|dropp?(?:s|ed|ing)?|reduc(?:e|es|ed|ing)|decreas(?:e|es|ed|ing)|lighter|lighten(?:s|ed|ing)?|fewer|less|smaller|remov(?:e|es|ed|ing)|t(?:ake|akes|aking|aken|ook) (?:\\w+ ){0,2}out|cut(?:s|ting)?|eas(?:e|es|ed|ing)|fall(?:s|ing)?|fell|back(?:s|ed|ing)? off)";
const HELD = "(?:keep(?:s|ing)?|kept|hold(?:s|ing)?|held|stay(?:s|ed|ing)?|same|unchanged|current|steady|remain(?:s|ed|ing)?|maintain(?:s|ed|ing)?|paus(?:e|es|ed|ing)|wait(?:s|ed|ing)?)";
// The words that say a direction only of sets, not of a weight ("the weight stays and you add reps").
const MORE_SETS = '(?:add(?:s|ed|ing)?|more|extra)';
// "Up", "lower" and "adding" that say nothing about which way the coach moved it.
const NO_DIRECTION = /\b(catch(es|ing)?|caught|warm(s|ed|ing)?|set(s|ting)?|ma(de|ke|kes)|build(s|ing)?|built|end(s|ed)?) up\b|\b(lower|higher|bottom) (end|rep|reps)\b|\bbefore (adding|raising|going up)\b/g;

/** Which ways one sentence says a weight, or the sets, went. "Not raised" is held; "not kept" is nothing. */
function directionsIn(sentence, facts, weekly) {
  let text = plainText(sentence);
  // A lift's own name can hold one ("Pull-up").
  for (const name of new Set(facts.map((f) => f.lift).filter(Boolean))) text = text.split(plainText(name)).join(' ');
  text = text.replace(/\b\w+-(ups?|downs?)\b/g, ' ').replace(NO_DIRECTION, ' ');
  const moved = weekly ? `(?:${UP}|${MORE_SETS}|${DOWN})` : `(?:${UP}|${DOWN})`;
  const heldBack = new RegExp(`\\b${NOT}${moved}\\b`, 'g');
  const notMoved = heldBack.test(text);
  text = text.replace(heldBack, ' ').replace(new RegExp(`\\b${NOT}${HELD}\\b`, 'g'), ' ');
  const says = (words) => new RegExp(`\\b${words}\\b`).test(text);
  return { up: says(weekly ? `(?:${UP}|${MORE_SETS})` : UP), down: says(DOWN), held: notMoved || says(HELD) };
}

// Words about what is still to come: then only what was decided for next time counts, not the reason for today's weight.
const AHEAD = /\b(next (time|session|workout|week)|will|from here|from now on|going to)\b/;
// "The weight can go up once your best set is there" says how the coach decides, not what it decided. It is let by only
// when it rests on nothing but the coach's rules, or says "can" or "only": else "once" would hide a reversed direction.
const RULE_WORDS = /\b(can|only)\b/;
const HOW_IT_WORKS = /\b(once|when|whenever|until|if|unless|as soon as)\b/;
const NEXT_TIME = /\bnext (time|session|workout)\b/;
// A sentence with no token and no lift's name may be general knowledge ("Holding a weight is normal").
const ABOUT_YOURS = /\b(coach|next|now|will|from here|it|(the|your) (bar|weights?|load|lifts?|sets))\b/;
const IN_GENERAL = /\b(normal|often|usually|generally|common|commonly)\b/;
const WAYS = ['up', 'down', 'held'];

/** The ways this lift may be said to have gone: its reason tells today's weight, its decision tells the next. */
function waysOf(lift, cited, facts, ahead) {
  const own = facts.filter((f) => f.lift === lift);
  const next = own.map((f) => f.move);
  const today = own.filter((f) => f.kind === 'why').map((f) => f.says ?? f.move);
  const rests = cited.filter((f) => f.lift === lift);
  const only = (kind) => rests.length > 0 && rests.every((f) => f.kind === kind);
  const ways = ahead || only('next') ? next : only('why') ? today : [...next, ...today];
  return WAYS.filter((way) => ways.includes(way));
}

/** The weekly decision's way, for a sentence that rests on it, or on another of the week's facts while speaking of sets. */
function weeklyWays(cited, facts, words) {
  const training = facts.find((f) => !f.lift && WAYS.includes(f.says));
  const rests = cited.includes(training) || (/\bsets?\b/.test(words) && !cited.some((f) => f.kind === 'rule'));
  return training && rests ? [training.says] : [];
}

/**
 * Do the words say what the coach decided, and never the reverse? The way a weight goes belongs to the lift, so any fact of
 * it that a sentence rests on carries it, and so does the lift's name. A sentence with neither speaks of the lift before it.
 * One about lifts that went different ways is left to the judge on the server: words alone cannot say which is meant.
 */
export function agreesWithTheCoach(answer, facts) {
  const weekly = !facts.some((f) => f.lift);
  let before = null;
  return sentencesOf(answer).every(({ words, after, ids }) => {
    const text = plainText(words);
    const citing = (list) => facts.filter((f) => list.includes(f.id));
    const cited = citing(ids);
    const { named, unclear } = liftsMeant(words, facts, { inFullOnly: cited.length > 0 });
    if (unclear.length) return true;
    const liftsIn = (list) => [...new Set(list.map((f) => f.lift).filter(Boolean))];
    const own = named.length ? named : liftsIn(cited);
    const lifts = own.length || cited.length ? own : before ?? liftsIn(citing(after));
    if (own.length) before = own;
    if (!cited.length && !named.length && (!ABOUT_YOURS.test(text) || IN_GENERAL.test(text))) return true;
    if (HOW_IT_WORKS.test(text) && !NEXT_TIME.test(text) && (RULE_WORDS.test(text) || cited.every((f) => f.kind === 'rule'))) return true;
    const each = weekly
      ? [weeklyWays(cited.length ? cited : citing(after), facts, text)]
      : lifts.map((lift) => waysOf(lift, cited, facts, AHEAD.test(text)));
    if (!each.length || !each[0].length || each.some((ways) => ways.join() !== each[0].join())) return true;
    const found = directionsIn(words, facts, weekly);
    // A word for the other way from the facts rested on fails, whatever else the sentence says rightly. Today's way and
    // next time's both count here, whichever of them the sentence cites.
    const may = weekly ? each[0] : lifts.flatMap((lift) => waysOf(lift, [], facts, false));
    if ((found.up && !may.includes('up')) || (found.down && !may.includes('down'))) return false;
    return each[0].some((way) => found[way]) || !WAYS.some((way) => found[way]);
  });
}

/** When the words cannot be shown: the coach's own sentences for the lifts the question names, else the first few. */
export function fallbackFacts(question, facts) {
  const lifts = liftsNamed(question, facts);
  const named = facts.filter((f) => lifts.includes(f.lift));
  return (named.length ? named : facts).slice(0, MAX_FALLBACK_FACTS);
}
