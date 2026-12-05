/**
 * F-145 and F-146 (LOC-864, piece 7). Source-level, like the rest of the ProOnboardingScreen guards (the wizard
 * pulls the whole database graph). Written to fail on the code they replace:
 *  - F-145: an equipment-shortfall or clash note was a blocking "Plan ready" alert shown while the build screen was
 *    still running, a second success message and an extra tap before the real payoff card. The notes are on the
 *    payoff card now and no alert carries them.
 *  - F-146: the plan-fit review wore the step 8 label ("Step 7 of 7 - Check-in rhythm") and its "This step sets"
 *    chips though it asks a different question.
 */
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'ProOnboardingScreen.js'), 'utf8');

describe('F-145: plan notes fold into the payoff card', () => {
  test('no blocking Plan ready alert carries a shortfall, clash or kit note', () => {
    expect(src).not.toMatch(/appAlert\('Plan ready', planShortfallNote/);
    expect(src).not.toMatch(/appAlert\('Plan ready', capabilityBlockedNote/);
    expect(src).not.toMatch(/appAlert\('Plan ready', libraryKitInstalledLine/);
  });
  test('the notes are collected, handed to state and drawn between the plan lines and the button', () => {
    expect(src).toContain('notes.push(planShortfallNote(planResult.missedCount));');
    expect(src).toContain('notes.push(capabilityBlockedNote(planResult.capabilityBlockedCount));');
    expect(src).toContain('setPayoffNotes(notes);');
    const card = src.slice(src.indexOf('{payoffNotes.map('), src.indexOf('title="See my plan"'));
    expect(card).toContain('payoff-note-');
    expect(card).toContain('Your targets and weekly check-in are ready too.');
  });
  test('the capability note wording is unchanged (it is the same sentence, said in a calmer place)', () => {
    expect(src).toContain('1 movement clashed with an injury or limitation you have set, so your plan works without it.');
  });
});

describe('F-146: the plan-fit review does not wear the check-in step', () => {
  test('the header takes its own label and drops the step chips', () => {
    expect(src).toMatch(/stepLabel: stepLabelOverride = null/);
    expect(src).toContain('const outcomes = stepLabelOverride ? [] : (STEP_OUTCOMES[step] || []).map((o) => o.label);');
    const fit = src.slice(src.indexOf('key="step-8-fit"'), src.indexOf('key="step-8-fit"') + 900);
    expect(fit).toContain('stepLabel="Plan fit"');
  });
});
