/**
 * summaryPromptSlot - F-453 and F-454 (ruled L17): the workout summary has one
 * prompt slot, filled by the prompt tied to what the lifter just did, then
 * set-up that changes coaching, then community and sharing.
 *
 * Written to fail if the order changes, if two prompts can show together, if a
 * waiting prompt is treated as dismissed, or if a safety surface (Goal lock,
 * Wellbeing check, Beat UK) is funnelled into the slot. The mounted proof of
 * the photo milestone against the share-days offer is in
 * src/screens/__tests__/WorkoutSummaryScreen.promptSlot.guard.test.js.
 */
import fs from 'fs';
import path from 'path';
import { resolveSummaryPromptSlot, SUMMARY_PROMPT_ORDER } from '../summaryPromptSlot';

const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');

describe('the fixed priority order (L17)', () => {
  it('puts the photo milestone before the Community share-days offer', () => {
    expect([...SUMMARY_PROMPT_ORDER]).toEqual(['photoMilestone', 'shareDaysOffer']);
    expect(Object.isFrozen(SUMMARY_PROMPT_ORDER)).toBe(true);
  });
});

describe('at most one prompt shows', () => {
  it('nothing qualifies, or nothing is given: no prompt', () => {
    expect(resolveSummaryPromptSlot({})).toBeNull();
    expect(resolveSummaryPromptSlot()).toBeNull();
    expect(resolveSummaryPromptSlot({ photoMilestone: false, shareDaysOffer: false })).toBeNull();
  });

  it('criterion 5: the photo milestone against the share-days offer, the milestone wins', () => {
    expect(resolveSummaryPromptSlot({ photoMilestone: true, shareDaysOffer: true })).toBe('photoMilestone');
  });

  it('either one alone shows', () => {
    expect(resolveSummaryPromptSlot({ photoMilestone: true })).toBe('photoMilestone');
    expect(resolveSummaryPromptSlot({ shareDaysOffer: true })).toBe('shareDaysOffer');
  });

  it('the one that waited shows once the one above is gone, so waiting is not dismissal', () => {
    const q = { photoMilestone: true, shareDaysOffer: true };
    expect(resolveSummaryPromptSlot(q)).toBe('photoMilestone');
    q.photoMilestone = false;
    expect(resolveSummaryPromptSlot(q)).toBe('shareDaysOffer');
  });

  it('only a real true qualifies, and an unknown key never wins', () => {
    expect(resolveSummaryPromptSlot({ photoMilestone: 'yes', shareDaysOffer: 1 })).toBeNull();
    expect(resolveSummaryPromptSlot({ goalLock: true, wellbeingCheck: true, beatUk: true })).toBeNull();
  });
});

describe('F-454: safety surfaces are not prompts', () => {
  it('the slot module names no safety surface and reads nothing', () => {
    const src = read('lib', 'summaryPromptSlot.js').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    expect(src).not.toMatch(/goalLock|wellbeing|calm|beat|edFlag|require\(|import /i);
  });

  it('the photo invitation keeps every one of its own gates; the slot only reads its answer', () => {
    const src = read('components', 'ProgressPhotoPrompt.js');
    expect(src).toMatch(/const eligible = !!milestoneId && !suppressed;/);
    expect(src).toMatch(/if \(optedOut \|\| alreadyToday \|\| seenThisMilestone\) \{\s*setVisible\(false\);\s*onDecidedRef\.current\?\.\(false\);/);
    // The answer is given only after the gates (suppression returns before the async read).
    expect(src.indexOf('onDecidedRef.current?.(true)')).toBeGreaterThan(src.indexOf('if (!eligible)'));
  });
});
