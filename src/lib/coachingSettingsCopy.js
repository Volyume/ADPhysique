/**
 * coachingSettingsCopy: the words on the Coaching settings screen that are
 * lists (LOC-866, F-087). Pure strings, nothing computed.
 *
 * The register found the "Calmer coaching" explainer as six bullets pasted into
 * one paragraph beside the switch (with a missing full stop), and the tone and
 * autonomy options named in jargon ("Coached / Collaborative / Manual",
 * "Automatic / Supportive / Precise"). Here every fact about calm mode is its
 * own sentence and the options have short plain names; the stored keys
 * (`coachTone`, `coachAutonomy`) are unchanged, so nothing saved moves.
 *
 * SAFETY COPY: what calm mode withholds is safety copy. Every fact the old
 * paragraph held is still here, word for word apart from the full stops that
 * were missing, and the closing line that the safety limits are always on in
 * both modes is kept as it was. The one line added, that weigh-in reminders
 * are held back, states what the scheduler already does in calm mode
 * (scheduler.js `weighInRemindersWithheld`, LOC-784), so this screen and the
 * Coaching reminders screen say the same thing.
 */

/** The sentence under the calm switch. */
export const CALM_INTRO = 'Quieter progress prompts, and coaching never pushes for more while it is on. Your plan, your numbers and your weight figures do not change.';

/** The lead-in to the list of what calm mode changes. */
export const CALM_LIST_LEAD = 'While it is on:';

/** What calm mode changes, one sentence each. */
export const CALM_FACTS = Object.freeze([
  'Hides your Community counts, presence, group boards and challenge board from other members.',
  'Stops new automatic posts from your workouts. Posts already on the feed stay.',
  'Stops reminders to come back, and keeps the monthly recap neutral.',
  'Switches off photo prompts, comparisons and share cards.',
  'Turns the PR vibration into a plain tap.',
  "Quietens Home's comparison prompts.",
  'Holds back weigh-in reminders until it ends.',
]);

/** The closing line: true in both modes. */
export const CALM_SAFETY_LINE = 'The safety limits on calories and training load are always on, in both modes.';

/** @returns {string[]} the lead, the facts and the closing line, in reading order */
export function calmFactLines() {
  return [CALM_LIST_LEAD, ...CALM_FACTS, CALM_SAFETY_LINE];
}

/** Coaching tone: plain names, and one sentence for the chosen one. */
export const COACH_TONE_OPTIONS = Object.freeze([
  { key: 'automatic', label: 'Match me', sub: 'Your coach matches its wording to your training experience.' },
  { key: 'supportive', label: 'Explain more', sub: 'Plainer wording with a little more explanation.' },
  { key: 'precise', label: 'Keep it short', sub: 'Terser. Numbers first, no padding.' },
]);

/** Autonomy (who confirms a change): plain names, and one sentence for the chosen one. */
export const COACH_AUTONOMY_OPTIONS = Object.freeze([
  {
    key: 'coached',
    label: 'Apply for me',
    // D93 (Campaign 2, Phase 12): the D16 rule, said once.
    sub: "Your coach applies each week's changes when you open this week's Coaching decision. Anything safety-related still waits for your confirmation.",
  },
  { key: 'collaborative', label: 'Ask me first', sub: 'Your coach suggests each change. You tap to apply it.' },
  { key: 'manual', label: 'I apply it', sub: 'Your coach shows each change and the reason. You make the change yourself.' },
]);

/** The sentence for the chosen option, or the default option's when the key is unknown. */
export function optionSub(options, key) {
  return (options.find((o) => o.key === key) || options.find((o) => o.key === 'collaborative') || options[0]).sub;
}
