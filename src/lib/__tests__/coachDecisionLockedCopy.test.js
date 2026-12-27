/**
 * Item 15 (owner 2026-10-20): the decision wording was rewritten for new
 * outputs, but the ED, FFM-floor and rapid-loss copy is locked and must stay
 * word for word. This suite pins every such string verbatim, in the engine
 * (weeklyCoach.js) and in the shared templates (whyThisTemplates.js), so a
 * future rewrite pass cannot touch them without failing here.
 *
 * Re-pinned 27 Dec 2026 (Option A item 4, founder approval): the three lean-mass lines no longer call the estimate her
 * safety floor. The held row's sentence is built in leanMassWords.js and pinned here from there.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const COACH = fs.readFileSync(path.join(__dirname, '..', 'weeklyCoach.js'), 'utf8');
const TEMPLATES = require('../whyThisTemplates');

describe('locked ED, FFM and rapid-loss engine copy is verbatim', () => {
  const LOCKED = [
    'Your calorie target holds. You are already eating at or below what we estimate your lean mass needs.',
    'Weight dropped fast this week with low energy, so calories go up now rather than waiting two weeks.',
    'Weight is dropping faster than the target rate and energy is low. Adding calories straight away to protect recovery.',
    'Calorie cut held. Multiple safety signals are active. See the held-decision card for details.',
    'Hold lifted. The signals that triggered the hold have settled for two weeks. Standard coaching resumes next week.',
    'reason: `Calorie target held. ${leanMassHoldWords({',
    'Calorie target raised by ${calorieAdjustment.change} kcal. Weight dropped ${Math.abs(actualRatePct).toFixed(1)}% this week with low energy; the standard two-week wait is bypassed.',
    'Calories held. Wellbeing screen flagged restriction concerns.',
    'Your food diary could not be read this run, so the energy check could not confirm a reduction is safe. Nothing changes until the next successful check.',
  ];
  test.each(LOCKED)('%s', (line) => {
    expect(COACH.includes(line)).toBe(true);
  });
});

test('the lean-mass hold, word for word', () => {
  const { leanMassHoldWords } = require('../leanMassWords');
  expect(leanMassHoldWords({ lineKcal: 1938, averagedKcal: 1470, targetKcal: 1470 })).toBe('We estimate your lean mass needs about 1938 kcal a day, and you have averaged 1470 kcal. Your target is already at or below that estimate, so your coach will not take it lower.');
  expect(leanMassHoldWords({ lineKcal: 1938, targetKcal: 1470 })).toBe('We estimate your lean mass needs about 1938 kcal a day. Your target is already at or below that estimate, so your coach will not take it lower.');
});

describe('locked ED and rapid-loss templates are unchanged', () => {
  // sha256 of the JSON of each locked export, taken from the base before the
  // wording pass. A change to a single character changes the hash.
  const sha = (v) => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
  test('ED lockout, cleared and rapid-loss copy hashes', () => {
    expect({
      lockout: sha(TEMPLATES.ED_PATTERN_LOCKOUT_COPY),
      cleared: sha(TEMPLATES.ED_PATTERN_CLEARED_COPY),
      rapid: sha(TEMPLATES.RAPID_LOSS_CORRECTED_COPY),
    }).toEqual(PINNED);
  });
});

const PINNED = {
  // Re-pinned 2026-12-16 (F-120, owner "Yes" 11 Dec 2026, LOC-1216): only
  // bodyGoalLockExtension changed, because Goal lock no longer waits for a
  // third sign. Every other lockout field is byte-identical.
  lockout: '17e6570f0ceca79df42047cfd3237076c705007b15e2e012f2bc733b335e51b4',
  cleared: '14a7c0cfd9e127066405535c2f20ee00d5d6396abc846e63b040928e105cfd68',
  rapid: '77a08ddbbca040c809e81cf8a4de1b5699d5f6a370c12b48163bb87d4d6e6ec3',
};
