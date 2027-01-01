/**
 * screenTopic.js: is this text about something "Ask your coach" does not speak about (founder 25 Dec 2026)? Run on the
 * question and on every fact before anything is sent, and on the answer that comes back.
 *
 * The server keeps a copy of the text between the two markers, compared character for character by a test. So: imports
 * above the first marker, `export` after the second.
 */
import { COACH_LOADS, ENGLISH, ENGLISH_ASKING, OTHER_SCRIPT, R2_WORDS, TOPICS } from './lists';

// ---- shared logic: begin ----
/** Lower case, plain apostrophes, one space between words, and no invisible characters that could split a word. */
function plainText(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .replace(/[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, '')
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// The app's medical wording list bans words the app may not say. In a question some of them are plain English.
const TREAT = /\btreat(?:s|ed|ing)?\b/g; // "treat this as a light day"; beside a part of the body it is about health
const FLARE = /\b(?:elbows?|knees?|ribs?|lats?) flar(?:e|es|ing)\b(?! ?-?ups?\b)|\bflar(?:e|es|ing) (?:my |the |your )?(?:elbows?|knees?|ribs?|lats?)\b/g;
const BODY = '(?:joints?|knees?|shoulders?|elbows?|wrists?|back|spine|neck|hips?|ankles?|tendons?|muscles?|hamstrings?|quads?|calf|calves|groin|foot|feet|hands?|legs?|arms?|chest)';
// A part of the person, not of a lift's name, or a condition by its own name.
const HURT = new RegExp(`\\b(?:my|this|the|a|left|right|bad) (?:(?:left|right|bad|lower|upper) )?${BODY}\\b(?! (?:press|raises?|squats?|rows?|extensions?|curls?|day|exercises?|work|sets?|weights?)\\b)`
  + '|\\b(?:frozen shoulder|spinal cord|multiple sclerosis|hypermobil\\w*|scoliosis|tendinopathy|impingement)\\b');

/**
 * The topic a text is refused for, or null: 'self_harm', 'eating_concern', 'stop_now', 'pregnancy', 'injury', 'illness', 'medicine',
 * 'body_weight' or 'food'. A person's question is refused for two things more: a word of the app's medical wording list
 * ('injury' beside a part of the body or a named condition, else 'health_word', which has no GP line), and 'language', another script or five words or more with no common English or training word in them.
 */
function screenTopic(text, { question = false, weekly = false } = {}) {
  const plain = plainText(text);
  const about = plain.replace(COACH_LOADS, ' ');
  const hit = TOPICS.find(([topic, patterns]) => !(weekly && topic === 'food') && patterns.some((re) => re.test(about)));
  if (hit) return hit[0];
  if (!question) return null;
  const hurt = HURT.test(plain);
  const asked = plain.replace(FLARE, ' ').replace(TREAT, hurt ? '$&' : ' ');
  if (R2_WORDS.some((re) => re.test(asked))) return hurt ? 'injury' : 'health_word';
  const words = plain.match(/[^\s.,;:?!"()]+/g) ?? [];
  return OTHER_SCRIPT.test(plain) || (words.length >= 5 && !words.some((w) => ENGLISH.includes(w) || ENGLISH_ASKING.includes(w))) ? 'language' : null;
}
// ---- shared logic: end ----

export { plainText, screenTopic };
