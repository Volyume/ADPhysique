/**
 * limits.js: every size, cap and threshold of "Ask your coach" (founder 25 Dec 2026), in one place.
 *
 * The server keeps a copy of the text between the two markers, compared character for character by a test. So: no
 * imports, plain constants, and `export` only after the end marker.
 */
// ---- shared logic: begin ----
const WIRE_VERSION = 1;
const SURFACES = ['summary', 'coach'];
const UNITS = ['kg', 'lb'];

const MAX_BODY_BYTES = 12 * 1024;
const MAX_QUESTION_CHARS = 300;
const MAX_FACTS = 24;
const MAX_LABEL_CHARS = 60;
const MAX_VALUE_CHARS = 220;
const MAX_FACT_CHARS_TOTAL = 3200; // labels and values together
const ASKED_ANSWER_WORDS = 60; // what the service is told
const MAX_ANSWER_WORDS = 90; // what is let through: a good answer that runs over is still shown

const USES_PER_MONTH = 20; // one person
const USES_PER_MONTH_ALL = 22000; // the whole app, questions and the coach's own short texts together
const NOTES_PER_MONTH = 35; // one person: the texts nobody asks for, on their own count

// Those texts: the note on a finished workout, the opening of the weekly review, and why the plan changed.
const TEXT_KINDS = ['note', 'review', 'change'];
const TEXT_SHAPES = {
  note: { maxWords: 54, minSentences: 2, maxSentences: 4 },
  review: { maxWords: 59, minSentences: 1, maxSentences: 4 },
  change: { maxWords: 39, minSentences: 1, maxSentences: 2 },
};
// How the coach words things. 'straight' is the app's own voice.
const VOICES = ['straight', 'encouraging', 'strict'];

const APP_TIMEOUT_MS = 20000;
const SERVICE_TIMEOUT_MS = 6000; // the whole request: sign-in to the judge's answer

// The only questions there are. The app sends a question's id, and the service builds its words from this list itself.
const QUESTIONS = Object.freeze({
  recovery: 'Why a recovery week?',
  sets_changed: 'Why did my sets change?',
  sets_same: 'Why are my sets staying the same?',
  next_weight: 'Why this weight next time?',
  today_weight: 'Why these weights?',
  workout: 'How did this workout go?',
  watching: 'What is my coach watching?',
  records: 'What did I set a personal best on?',
  week: 'How did my training week go?',
});

// No question leaves for a person below any of these, or whose age is not known.
const MIN_AGE_YEARS = 18;
const MIN_BMI = 18.5;
const SCREENER_POSITIVE_FROM = 2;
// ---- shared logic: end ----

export {
  WIRE_VERSION, SURFACES, UNITS,
  MAX_BODY_BYTES, MAX_QUESTION_CHARS, MAX_FACTS, MAX_LABEL_CHARS, MAX_VALUE_CHARS, MAX_FACT_CHARS_TOTAL,
  ASKED_ANSWER_WORDS, MAX_ANSWER_WORDS,
  USES_PER_MONTH, USES_PER_MONTH_ALL, NOTES_PER_MONTH, TEXT_KINDS, TEXT_SHAPES, VOICES, APP_TIMEOUT_MS, SERVICE_TIMEOUT_MS,
  MIN_AGE_YEARS, MIN_BMI, SCREENER_POSITIVE_FROM, QUESTIONS,
};
