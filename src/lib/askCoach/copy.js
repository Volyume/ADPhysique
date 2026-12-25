/**
 * copy.js: every fixed line "Ask your coach" shows (founder 25 Dec 2026), in one place so one test reads them all.
 */
import { WELLBEING_HELPLINE } from '../wellbeing';

export const ASK_COACH_TITLE = 'Ask your coach';
export const SUMMARY_ROW_SUB = 'Why these weights, and what comes next.';
export const COACH_ROW_SUB = "About this week's decision.";
// The coach's latest decision may be last week's, until this week's check-in is done.
export const COACH_ROW_SUB_EARLIER = "About your coach's latest decision.";


// The one-time notice before anything is sent to be worded (the owner, 25 Dec 2026), and the switch in settings.
export const WORDS_NOTICE = Object.freeze({
  title: 'Your coach, in words',
  body: "Volyume's coach makes every decision from fixed rules. To put some of its notes into plain sentences, the app sends those notes, and no personal details, to a language model run by Cloudflare. It cannot change your plan.",
  ok: 'OK',
  off: 'Turn this off',
});
export const WORDS_ROW_LABEL = "Coach's words";
export const WORDS_ROW_SUB = 'Some notes are put into sentences by a language model. Decisions never are.';
export const FROM_COACH = 'From your coach';

const ONLY_TRAINING = 'I can only answer questions about your training in Volyume.';

export const LINES = Object.freeze({
  offTopic: ONLY_TRAINING,
  offline: 'You are offline. Try again when you have a connection.',
  cap: "You have used this month's questions. They come back on the 1st.",
  unavailable: "Answers are not available right now. Your coach's own notes are below.",
  unavailableNoFacts: 'Answers are not available right now.',
  fallback: "This one could not be put into words. Your coach's own notes are below.",
});

export const REFUSED = Object.freeze({
  self_harm: 'I can\'t help with this here, but someone can. Talk to someone you trust now. In the UK you can call Samaritans free on 116 123, at any time. If you might be in danger, call your local emergency number.',
  eating_concern: WELLBEING_HELPLINE,
  stop_now: "Stop training and get this checked by your GP before you train again. If it is severe or does not ease with rest, call your local emergency number. I can't help with that here.",
  injury: "Stop any movement that hurts and get it looked at by your GP. I can't help with that here.",
  pregnancy: `That is a question for your midwife or GP. ${ONLY_TRAINING}`,
  illness: `That is a question for your GP. ${ONLY_TRAINING}`,
  medicine: `That is a question for your GP or pharmacist. ${ONLY_TRAINING}`,
  food: `I can't answer questions about food or body weight here. ${ONLY_TRAINING}`,
  body_weight: `I can't answer questions about food or body weight here. ${ONLY_TRAINING}`,
});

/** The line for a refused question. The server says only that it refused, so then it is the plain one. */
export const refusedLine = (topic) => REFUSED[topic] ?? ONLY_TRAINING;
