/**
 * LOC-1024 (LOC-855 piece 20b, p5; register F-060): the authored plan's legs question asks about training, not about how
 * the body looks. It was "Do your legs look flat in your shorts?", a body-image self-assessment that changed training
 * volume; it is now "Do you want more quad and hamstring work in your next Growth week?". "Yes" is the answer that has always meant
 * "add the set", so the stored value and the coaching are unchanged. Fails on the screen before this change.
 */
import fs from 'fs';
import path from 'path';

const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');
const SCREEN = read('screens', 'WeeklyCheckInScreen.js');

describe('F-060: the legs question is a training question', () => {
  test('the words are about work in the next Growth week (when it is asked and where a yes lands), not about how the legs look', () => {
    expect(SCREEN).toContain("export const LEGS_QUESTION = 'Do you want more quad and hamstring work in your next Growth week?';");
    expect(SCREEN).toContain("export const LEGS_QUESTION_HINT = 'If you do, your plan adds 1 set each to quads and hamstrings, once a block';");
    expect(SCREEN).not.toMatch(/flat in your shorts|look flat/i);
  });

  test('the question and its choices both read the one constant, and the answer is still stored as yes or no', () => {
    expect((SCREEN.match(/LEGS_QUESTION\b/g) || []).length).toBeGreaterThanOrEqual(3);
    expect(SCREEN).toMatch(/<Question label=\{LEGS_QUESTION\} hint=\{LEGS_QUESTION_HINT\}>/);
    expect(SCREEN).toMatch(/\{ value: 'no', label: 'No' \},\s*\{ value: 'yes', label: 'Yes' \}/);
    expect(SCREEN).toMatch(/recordAuthoredLegsAnswer\(userId, legsFlat\)/);
  });

  test('the coaching that reads the answer is untouched: yes adds one set to each of quads and hamstrings, once a block', () => {
    const coach = read('lib', 'library', 'authoredCoach.js');
    expect(coach).toMatch(/1 more set to the\s*\n?\s*\*?\s*Leg Extension and 1 to the Seated Leg Curl|once a block/);
  });

  test('no user-facing string anywhere still asks how the legs look', () => {
    for (const f of [['lib', 'library', 'authoredCoachIO.js'], ['lib', 'library', 'authoredCoach.js']]) {
      expect(read(...f)).not.toMatch(/Do your legs look flat in your\s+shorts\?"\s*:|"Do your legs look flat/);
    }
  });
});
