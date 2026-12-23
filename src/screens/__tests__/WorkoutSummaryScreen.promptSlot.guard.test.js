/**
 * F-453 and F-454 (LOC-1027): the summary's one prompt slot, wired to the real
 * screen source. The order itself and the arithmetic are driven in
 * src/lib/__tests__/summaryPromptSlot.test.js; this pins the wiring so the
 * screen cannot draw the Community offer beside the photo invitation again.
 * Source-level (the summary is a very large screen; mounting it adds no proof
 * the wiring needs).
 */
import fs from 'fs';
import path from 'path';

const SRC = fs.readFileSync(path.join(__dirname, '..', 'WorkoutSummaryScreen.js'), 'utf8');

describe('the summary has one prompt slot', () => {
  test('the slot is resolved by the pure module from the two qualifying prompts', () => {
    expect(SRC).toMatch(/import \{ resolveSummaryPromptSlot \} from '\.\.\/lib\/summaryPromptSlot';/);
    expect(SRC).toMatch(/const promptSlot = resolveSummaryPromptSlot\(\{\s*photoMilestone: photoInviteWaiting,\s*shareDaysOffer: !readOnly && showShareOffer,\s*\}\);/);
  });

  test('the Community offer draws only when the slot is its own', () => {
    expect(SRC).toMatch(/\{!readOnly && promptSlot === 'shareDaysOffer' \? \(\s*<RevealSection delay=\{1130\}>\s*<ShareOfferRow/);
    // No second, ungated render of the offer.
    expect(SRC.match(/<ShareOfferRow/g)).toHaveLength(1);
  });

  test('a suppressed summary (calm mode, an open flag, or the read failed) does not let the photo invitation hold the slot', () => {
    // The invitation draws nothing and never answers under suppression, so without this the milestone would hold
    // the slot for the whole visit and the offer would be withheld for no visible reason.
    expect(SRC).toMatch(/const photoInviteWaiting = !!photoPromptMilestoneId && !\(calmKnown && calmSuppressed\) && photoPromptShown !== false;/);
  });

  test('the photo invitation answers into the screen, and is not gated by the offer', () => {
    expect(SRC).toMatch(/onDecided=\{setPhotoPromptShown\}/);
    expect(SRC).toMatch(/const \[photoPromptShown, setPhotoPromptShown\] = useState\(null\);/);
  });

  test('waiting is not dismissal: the offer is recorded as seen only by an answer, never by being held back', () => {
    const effect = SRC.slice(SRC.indexOf('Communities revamp phase 3 (Q2)'), SRC.indexOf('async function acceptShareOffer'));
    // The effect that decides eligibility records "seen" only for a person already sharing.
    expect(effect.match(/recordSessionShareOfferSeen/g)).toHaveLength(1);
    expect(effect).toMatch(/if \(share\.consistency\) \{[\s\S]*?recordSessionShareOfferSeen\(user\.id\);\s*return;/);
    expect(SRC.slice(SRC.indexOf('async function acceptShareOffer'), SRC.indexOf('async function declineNow') + 400)
      .match(/recordSessionShareOfferSeen/g)).toHaveLength(2);
  });

  test('F-454: the safety surfaces are not routed through the slot', () => {
    const block = SRC.slice(SRC.indexOf('const promptSlot = resolveSummaryPromptSlot'), SRC.indexOf('const promptSlot = resolveSummaryPromptSlot') + 400);
    expect(block).not.toMatch(/goalLock|wellbeing|beat|calm|edFlag/i);
  });

  test('F-454: the share offer row lets its actions wrap, so a decision is never cut off at large text', () => {
    const row = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'workout', 'summary', 'ShareOfferRow.js'), 'utf8');
    // RE-PINNED (design pass round 3, 2026-12-19): the two answers are the kit ButtonPair, which stacks them full
    // width at large text (useStackAtLargeText), so neither is cut off.
    expect(row).toMatch(/<ButtonPair\s+equal/);
    const photo = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'ProgressPhotoPrompt.js'), 'utf8');
    // Re-pinned 2026-12-20 (design round 6, V6-007): the photo card's two quiet answers are a ButtonPair too, which stacks at large text.
    expect(photo).toMatch(/<ButtonPair\s+equal/);
  });
});

// Lead ruling 2026-12-23: the app feedback sheet never covers the summary; it opens once the person has left it.
test('the feedback sheet opens from the unmount cleanup only, never over a running workout', () => {
  const fs = require('fs');
  const path = require('path');
  const src = fs.readFileSync(path.join(__dirname, '..', 'WorkoutSummaryScreen.js'), 'utf8').replace(/\r\n/g, '\n');
  expect(src.match(/feedbackSheetRef\.current\?\.open\(/g)).toHaveLength(1);
  expect(src).not.toContain('feedbackSheet.open(');
  expect(src).toMatch(/useEffect\(\(\) => \(\) => \{\n {4}const triggerKey = feedbackPromptKeyRef\.current;/);
  expect(src).toContain('if (useAppStore.getState().activeWorkout) return;');
});
