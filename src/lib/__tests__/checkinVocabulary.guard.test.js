/**
 * checkinVocabulary guard (LOC-872, F-079). The check-in's calorie answer was
 * worded three ways ("Yes" / "Hit it" / "Hit your target") because each place
 * wrote its own words. The words now live in one module,
 * lib/coachOutput/checkinVocabulary.js, and the check-in screen, the coaching
 * result rows (viewCopy.js) and the readiness cards import them. This suite
 * pins the words and fails if any of the three files writes one as a literal
 * again, so the same answer can never be worded two ways.
 */
const fs = require('fs');
const path = require('path');
const {
  CALORIE_ANSWER_WORDS,
  calorieAnswerWord,
  CALORIE_CHIP_OPTIONS,
} = require('../coachOutput/checkinVocabulary');

const ROOT = path.join(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const OLD_AND_NEW_WORDS = [
  'Hit your target', 'Off target', 'Under target', 'Over target', 'Not tracked',
  'Hit it', 'Off your target', 'Did not track', "Didn't track",
];

describe('the check-in answer words', () => {
  test('one set of words for the one answer', () => {
    expect(CALORIE_ANSWER_WORDS).toEqual({
      yes: 'Hit your target',
      // LOC-1095 combine: LOC-876 (s7, F-081) lists the coach's mapped 'hit' with the same words as 'yes'.
      hit: 'Hit your target',
      no: 'Off target',
      under: 'Under target',
      over: 'Over target',
      untracked: 'Not tracked',
    });
    expect(calorieAnswerWord('yes')).toBe('Hit your target');
    expect(calorieAnswerWord('hit')).toBe('Hit your target');
    expect(calorieAnswerWord('nonsense')).toBeNull();
  });

  test('the chips carry the same words, with the stored values unchanged', () => {
    expect(CALORIE_CHIP_OPTIONS).toEqual([
      { value: 'yes', label: 'Hit your target' },
      { value: 'no', label: 'Off target' },
      { value: 'untracked', label: 'Not tracked' },
    ]);
  });
});

describe('no copy of the words remains in the three files', () => {
  const FILES = [
    'screens/WeeklyCheckInScreen.js',
    'lib/coachOutput/viewCopy.js',
    'components/ReadinessCards.js',
  ];
  test.each(FILES)('%s writes none of the words as a literal', (file) => {
    const src = read(file);
    for (const word of OLD_AND_NEW_WORDS) {
      const quoted = new RegExp(`(['"\`])${word.replace(/'/g, "\\'?")}\\1`);
      expect(`${file}: ${quoted.test(src) ? word : 'none'}`).toBe(`${file}: none`);
    }
  });

  test.each(['screens/WeeklyCheckInScreen.js', 'lib/coachOutput/viewCopy.js'])('%s imports the vocabulary', (file) => {
    expect(read(file)).toMatch(/checkinVocabulary/);
  });
});
