/**
 * The record count says what it actually counts.
 *
 * Founder device report 2026-08-23: "it's oddly saying I only had 1 PR
 * when I absolutely did not even close to have only one, I had about 10."
 *
 * detectedPRs is bestPRPerExercise's output, so it has always held ONE
 * entry per lift, not one per record. Working up through three new bests
 * on the same lift is one entry. Both surfaces that render that number
 * called it a count of PRs, so a session that had just handed out ten
 * celebrations closed by reporting one - the app contradicting itself.
 *
 * Founder's ruling: keep the list at one per lift, and reword the number
 * so it says what it counts. This suite pins that wording on the workout
 * summary and on the share card, which draws the identical number.
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('the workout summary', () => {
  const SRC = stripComments(read('screens/WorkoutSummaryScreen.js'));

  // RE-POINTED (LOC-868, piece 11): the summary draws one ROW per lift (the lift's name and "New best:
  // 34 kg × 8") under a "Personal bests" heading, for the live finish and a past session alike, so
  // the count line says lifts when there is more than one and a single lift is named by its own row.
  test('counts lifts, not records', () => {
    expect(SRC).toMatch(/New bests on \$\{sharePRs\.length\} lifts/);
    // The abbreviation is gone from the count itself.
    expect(SRC).not.toMatch(/\{detectedPRs\.length\} new PR/);
  });

  test('a single lift names it by its row instead of counting to one', () => {
    // "New best on 1 lift" would say nothing the row does not: the count is stated only past one lift.
    expect(SRC).toMatch(/const prCountLine = sharePRs\.length > 1 \?/);
    expect(SRC).not.toMatch(/New best on 1 lift/);
  });

  test('the heading is what the gloss is attached to', () => {
    expect(SRC).toMatch(/Personal bests<\/SectionLabel>[\s\S]{0,900}GLOSSARY\.pr/);
  });
});

describe('the share card', () => {
  const SRC = stripComments(read('lib/shareCard/drawShareCard.js'));

  test('the hero stat counts lifts too, so the card cannot disagree with the summary', () => {
    // prCount is handed straight from the summary's detectedPRs.length.
    // RE-ANCHORED 2026-09-26: the share-card restyle sets labels in sentence
    // case, the app's caption style; the words still count lifts.
    expect(SRC).toMatch(/'Lift with a new best' : 'Lifts with a new best'/);
    expect(SRC).not.toMatch(/new personal records?'/i);
  });

  // 2026-09-27: a workout shared from history works its records out again
  // (pastWorkoutPRs, the same one-per-lift collapse), so the share takes the
  // summary's list on the live path and that list on a history open.
  test('the summary is the source of that number, so the two move together', () => {
    const summary = stripComments(read('screens/WorkoutSummaryScreen.js'));
    expect(summary).toMatch(/prCount: sharePRs\.length/);
    expect(summary).toMatch(/const sharePRs = readOnly \? historyPRs : detectedPRs;/);
    expect(stripComments(read('lib/pastWorkoutPRs.js'))).toMatch(/return bestPRPerExercise\(found\);/);
  });
});

describe('the collapse itself is unchanged', () => {
  const { bestPRPerExercise } = require('../lib/algorithms');

  test('three new bests on one lift are still one entry', () => {
    const prs = [
      { exerciseId: 'e1', type: 'heaviest_weight', value: 100 },
      { exerciseId: 'e1', type: 'heaviest_weight', value: 105 },
      { exerciseId: 'e1', type: 'heaviest_weight', value: 110 },
    ];
    expect(bestPRPerExercise(prs)).toHaveLength(1);
    expect(bestPRPerExercise(prs)[0].value).toBe(110);
  });

  test('four lifts are four entries, which is the number the copy now names', () => {
    const prs = ['e1', 'e2', 'e3', 'e4'].map(exerciseId => ({
      exerciseId, type: 'heaviest_weight', value: 100,
    }));
    expect(bestPRPerExercise(prs)).toHaveLength(4);
  });
});
