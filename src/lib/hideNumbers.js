/**
 * hideNumbers.js: "Hide numbers" (founder-approved 24 Dec 2026, D321 item 6), a privacy switch for a busy gym or a shared
 * screen. It covers body weight, body measurements, calories and macros where they are drawn or spoken, and nothing else.
 *
 * DISPLAY ONLY. It is not a safety state and is never read by one: no engine, target, floor, reminder, share, export or
 * safety helper may import this file (hideNumbers.test.js holds that). A screen reads it at the point of drawing, beside its
 * own withheld branch and never inside the variable that also decides banking, goals or suggestions, so it can only hide more.
 *
 * Stored in the profile blob as `hideNumbers`, with the time it was last changed (`hideNumbersAt`), and merged between two
 * copies of one profile by that time (bodyAnswers.js keepBodyAnswers). No column, no migration. Pure, no imports.
 */
const isOn = (profile) => profile?.hideNumbers === true;

/** The profile field as the per-field merge reads it: the later one wins, and on a tie the numbers stay hidden. */
export const HIDE_NUMBERS_FIELD = Object.freeze({
  key: 'hideNumbers', at: 'hideNumbersAt', valueOf: (profile) => (isOn(profile) ? true : null),
});

/** Pure. What the profile in this store state says, or null while it has not been read, or was rebuilt before the saved one came. */
export function hideNumbersSaid(state) {
  const profile = state?.userProfile;
  if (!profile) return null;
  if (isOn(profile)) return true;
  const rebuilt = profile.bodyAnswersUnread || state._profileBlobRebuilt;
  return rebuilt && !Number.isFinite(profile.hideNumbersAt) ? null : false;
}

/** Pure. Whether numbers are hidden: as the profile says and, until it is read, as this phone last knew (hideNumbersKept.js). */
export function numbersHiddenIn(state) {
  return hideNumbersSaid(state) ?? state?.numbersHiddenLastKnown === true;
}

/** Pure. The profile with the switch set at `nowMs`, always later than its own last change. */
export function withHideNumbers(profile, on, nowMs) {
  const last = Number.isFinite(profile?.hideNumbersAt) ? profile.hideNumbersAt : 0;
  const next = { ...(profile || {}), hideNumbersAt: Math.max(nowMs, last + 1) };
  if (on) next.hideNumbers = true; else delete next.hideNumbers;
  return next;
}

/** Pure. The one "figure or hidden" choice: the figure, or `instead` (nothing, by default) while numbers are hidden. */
export function shown(hidden, figure, instead = null) {
  return hidden ? instead : figure;
}

export const HIDE_NUMBERS_COPY = Object.freeze({
  label: 'Hide numbers',
  sub: 'Hides your body weight, measurements, calories and macros on screen. You can still log everything as usual.',
  notSaved: 'That was not changed. Try again in a moment.',
  // Where a single figure stands alone.
  word: 'Hidden',
  // Where a whole panel or chart stands: says why, and where to turn it off.
  line: 'Your numbers are hidden. You can show them again in Settings, under Display.',
});

// ── A coach's sentence without its body and food figures ──

const N = '[+\\-\\u2212~\\u2248]?\\d[\\d,]*(?:\\.\\d+)?';
const TO = '\\s?(?:to|and|-|\\u2013)\\s?';
const range = (unit) => `(?:${N}(?:\\s?(?:${unit}))?${TO})?${N}\\s?(?:${unit})`;
const PER_WEEK = '(?:\\s?/\\s?(?:wk|week)| (?:a|per|each) week)';
const PER_DAY = '(?:\\s?/\\s?day| (?:a|per|each) day)';
// Each kind of figure, by its unit. A gym load is also in kg or lb, so `load` is asked where it stands (isBody below).
const KINDS = [
  ['energy', `${range('(?:kcal|kj|kilocalories|kilojoules|calories)\\b')}(?:${PER_DAY})?`],
  ['energy', `(?<=calorie target (?:goes up|comes down) by )${N}(?![\\d\\s]*%)\\b`],
  ['weight', `${range('st\\b|stone\\b')}(?:\\s?${N}\\s?(?:lb[s]?|pounds)\\b)?${PER_WEEK}?`],
  ['load', `${range('(?:kg|kilograms?|kilos?|lb[s]?|pounds)\\b')}(?! (?:for|of) each| per | of (?:lean|body))(?!\\s?/\\s?(?:kg|lb))${PER_WEEK}?`],
  ['share', `${range('%')} (?:of (?:your )?body ?weight|BW)\\b${PER_WEEK}?`],
  ['percent', `${range('%')}${PER_WEEK}?`],
  ['grams', `${range('(?:grams?|g)\\b')}(?!\\s?/\\s?(?:kg|lb)| (?:for|per) )(?: of(?= protein| carb| fat))?(?:${PER_DAY})?`],
  ['tape', `${range('(?:cm|in|inches)\\b')}(?! (?:the|a|your|one|total|all|each)\\b)`],
  ['bmi', `(?<=\\bBMI(?: is| of|:)? (?:about )?)${N}`],
];
const FIGURE = new RegExp(KINDS.map(([, src]) => `(${src})`).join('|'), 'gi');

const GYM = /\b(?:reps?|sets?|lift(?:s|ed|ing)?|press(?:es|ed)?|squats?|bench|deadlifts?|rows?|curls?|pull-?(?:ups?|downs?)|dips?|raises?|barbell|dumbbells?|bar|plates?|exercises?|workouts?|sessions?|volume|training|strength|heavier|lighter|est\. max|one-rep)\b|\d\s?[×x]\s?\d|×/i;
const BODY = /\b(?:body ?weight|weigh(?:ed|-ins?| in)?|weight trend|weight (?:is|was|has|dropped|fell|rose|went)|your weight|the scales?|trend|losing|lost|gain(?:ed|ing)?|a week|per week|maintenance|waist|hips|chest measurement|body fat|fat loss|average is|loss of|loss rate|limit loss|plan aims)\b|\/\s?(?:wk|week)/i;
const MACRO = /\b(?:protein|carbs?|carbohydrates?|fat|fats|macros?|per-meal|meals)\b/i;
const FAT_SHARE = /\bbody ?fat\b|\bdeficit\b|\bsurplus\b|\bmaintenance\b/i;

/** Whether a figure of this kind is the body's or the food's, from its own clause first and then its sentence. */
function isBody(kind, figure, clause, sentence) {
  if (kind === 'grams') return MACRO.test(clause);
  if (kind === 'percent') {
    if (FAT_SHARE.test(clause)) return true;
    return BODY.test(clause) && !GYM.test(clause);
  }
  if (kind === 'tape') return !GYM.test(clause);
  if (kind !== 'load') return true;
  if (new RegExp(`${PER_WEEK}$`, 'i').test(figure) && !GYM.test(clause)) return true;
  const [gym, body] = [GYM.test(clause), BODY.test(clause)];
  if (gym !== body) return body;
  if (gym) return /\b(?:body ?weight|weigh(?:ed|-in)|your weight|weight trend)\b/i.test(clause);
  // Its clause names neither: the sentence decides, and with no word of training in it the figure is covered.
  return !GYM.test(sentence);
}

const HOLE = '\u0001';
const H = `${HOLE}`;
// What a sentence reads as once its figures are out, most particular first; whatever is left stands as "a hidden amount".
const SAID = [
  [new RegExp(`^\\s*${H}\\s*$`), 'Hidden'],
  [new RegExp(`(is) under ${H}, (too small)`, 'g'), '$1 $2'],
  [new RegExp(`(target stays) at ${H}`, 'g'), '$1 the same'],
  [new RegExp(`(the recommended|the) ${H} threshold`, 'g'), '$1 threshold'],
  [new RegExp(`averaged (?:about )?${H} and (your other days) (?:about )?${H}, against a target of ${H}`, 'g'), 'averaged more than $1'],
  [new RegExp(`\\s?\\((?:[^()]*)${H}[^()]*\\)`, 'g'), ''],
  [new RegExp(`(^|[.!?] )[→]?\\s?${H},? (stays|until)`, 'g'), (_, at, word) => `${at}It stays${word === 'until' ? ' until' : ''}`],
  [new RegExp(`(^|[.!?] )${H} is (over|below) the per-meal`, 'g'), '$1Each meal is $2 the per-meal'],
  [new RegExp(`(\\b[Yy]our last) (increase|reduction) was by ${H}`, 'g'), (_, last, kind) => `${last} change was ${kind === 'increase' ? 'an increase' : 'a reduction'}`],
  [new RegExp(`(\\bfalling|\\bdropped|\\bfell|\\brising|\\blosing weight|\\bLosing) (?:by )?(?:more|faster) than ${H}`, 'g'), '$1 quickly'],
  [new RegExp(`(?:about )?${H} (above|below) maintenance`, 'g'), '$1 maintenance'],
  [new RegExp(`within ${H} (?:either side )?of`, 'g'), 'close to'],
  [new RegExp(`\\bis ${H} (below|above) your last weigh-in(?: of ${H})?`, 'g'), 'is a long way $1 your last weigh-in'],
  [new RegExp(`(aims? for) (?:about )?${H}`, 'g'), '$1 a steady rate'],
  [new RegExp(`((?:[Pp]rotein|[Cc]arbs|[Ff]at) )${H}, ((?:fat|carbs|protein) )${H}(?:,| and) ((?:fat|carbs|protein) )${H}\\.?`, 'g'), 'Your protein, fat and carbs move with it.'],
  [new RegExp(`(\\b[Tt]rimming|\\b[Aa]dding|\\b[Cc]utting|\\b[Tt]aken|\\b[Aa]dded|\\b[Tt]ook) ${H}(?! (?:protein|carbs|fat))`, 'g'), '$1 calories'],
  [new RegExp(`(\\blosing|\\blost|\\bgaining|\\bgained|\\blose|\\bgain) (?:about )?${H}`, 'g'), '$1 weight'],
  [new RegExp(`(\\blogged) (?:about )?${H} against a(?: ${H})? target`, 'g'), '$1 your food against your target'],
  [new RegExp(`(\\bdropped|\\bfell|\\bfalling|\\bdown|\\bup|\\brose|\\brising|\\bmoved|\\bwent up|\\bwent down) (?:by )?(?:about )?${H}`, 'g'), '$1'],
  [new RegExp(`((?:\\bis|\\bare|\\bwas|\\bwere) )(?:about |now )?${H}`, 'g'), '$1hidden'],
  [new RegExp(`(^|[.!?] )${H} (is|are|was)\\b`, 'g'), '$1Your amount $2'],
  [new RegExp(`((?:\\bis|\\bare|\\bwas|\\bwere) (?:under|over|above|below) )${H}`, 'g'), '$1a hidden amount'],
  [new RegExp(`(\\ba|\\ban|\\bthe|\\byour|\\bof|\\band|,) ${H} (target|deficit|surplus|floor|minimum|cut|increase|reduction|change|loss|gain|threshold|hard gate|protein|carbs?|fat|body fat)\\b`, 'g'), '$1 $2'],
  [new RegExp(`${H} (protein|carbs?|fat|body fat)\\b`, 'g'), '$1'],
  [new RegExp(`,? (?:from|to|by|of|at) (?:about |around |roughly )?${H},?(?= (?:to|by|at)\\b)`, 'g'), ''],
  [new RegExp(`,? (?:from|to|by|of|at) (?:about |around |roughly )?${H}`, 'g'), ''],
  [new RegExp(`(\\b(?:minimum|target|average|trend|weight|maintenance|floor)),? ${H}`, 'gi'), '$1'],
  [new RegExp(`(?:about |around |roughly )?${H}`, 'g'), 'a hidden amount'],
];

/** One sentence's figures, each marked where it is the body's or the food's. A clause ends at a comma, a semicolon, a colon or "and". */
function marked(sentence) {
  return sentence.replace(FIGURE, (figure, ...rest) => {
    const at = rest[KINDS.length];
    const kind = KINDS[rest.slice(0, KINDS.length).findIndex((g) => g !== undefined)][0];
    const before = sentence.slice(0, at).split(/[,;:]\s| and | but | while /).pop();
    const after = sentence.slice(at + figure.length).split(/[,;:]\s| and | but | while |[.!?](?:\s|$)/)[0];
    return isBody(kind, figure, `${before}${figure}${after}`, sentence) ? HOLE : figure;
  });
}

/**
 * Pure. A coach's sentence at the point of drawing while numbers are hidden: it says what it said, without its body-weight,
 * measurement, calorie and macro figures. Gym loads, sets, reps and counts of days stay, and so does the saved text.
 */
export function coverFigures(hidden, text) {
  if (!hidden || typeof text !== 'string' || !/\d/.test(text)) return text;
  // "Calorie target -125 kcal": which way it moved is said in words, so it outlives the figure.
  const worded = text.replace(/(calorie target) ([-\u2212+])(?=\d)/gi, (_, target, sign) => `${target} ${sign === '+' ? 'goes up' : 'comes down'} by `);
  const out = worded.split(/(?<=[.!?])(?=\s+\S)/).map(marked).join('');
  if (!out.includes(HOLE)) return text;
  const said = SAID.reduce((words, [from, to]) => words.replace(from, to), out);
  return said.replace(/ {2,}/g, ' ').replace(/\s+([.,;:!?])/g, '$1').replace(/,([.;:!?])/g, '$1').trim()
    .replace(/^[a-z]/, (c) => (/^[a-z]/.test(text) ? c : c.toUpperCase()));
}
