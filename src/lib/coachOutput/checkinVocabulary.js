/**
 * checkinVocabulary: the one set of words for the weekly check-in's calorie
 * answer (LOC-872, F-079). The same answer used to read "Yes", "Hit it" and
 * "Hit your target" depending on where it was drawn, because each place wrote
 * its own words. The check-in screen (chips and the quick summary), the
 * coaching result's week rows (viewCopy.js) and anything else that names the
 * answer imports these. Display only: the stored values ('yes', 'no',
 * 'untracked', and 'under' / 'over' where a direction is carried) never change.
 */

/** The calorie answer, stored value to display words. */
export const CALORIE_ANSWER_WORDS = Object.freeze({
  yes: 'Hit your target',
  // s7 / F-081 (LOC-876, owner answer 11 Dec 2026): CoachOutputScreen stores the
  // coach's mapped answer (weeklyCoach.mapCalsAdherence turns 'yes' into 'hit'),
  // and 'hit' had no entry, so a person who hit their target lost the Calories
  // line altogether. Both the raw and the mapped words are listed.
  hit: 'Hit your target',
  no: 'Off target',
  under: 'Under target',
  over: 'Over target',
  untracked: 'Not tracked',
});

/** The display words for a stored calorie answer; null when there is none. */
export function calorieAnswerWord(value) {
  return Object.prototype.hasOwnProperty.call(CALORIE_ANSWER_WORDS, value)
    ? CALORIE_ANSWER_WORDS[value]
    : null;
}

/** The three answers the check-in asks for, as chip options (value stored, label shown). */
export const CALORIE_CHIP_OPTIONS = Object.freeze([
  Object.freeze({ value: 'yes', label: CALORIE_ANSWER_WORDS.yes }),
  Object.freeze({ value: 'no', label: CALORIE_ANSWER_WORDS.no }),
  Object.freeze({ value: 'untracked', label: CALORIE_ANSWER_WORDS.untracked }),
]);
