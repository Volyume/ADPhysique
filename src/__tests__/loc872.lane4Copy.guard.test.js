// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * loc872.lane4Copy.guard.test.js (LOC-872, LOC-855 piece 15, lane 4).
 *
 * What this suite pins, and why: the workout summary's wording (F-223, with
 * the F-207 number-format site), the photo retake copy (F-113), the Community
 * error copy (F-348) and the one name and one voice of the Injuries &
 * limitations feature (F-429). Every assertion fails on the wording that was on
 * main at ad4a66da3 and passes on the new wording. WORDS ONLY: no consent
 * behaviour, stored value, withholding rule (calm mode, ED flag) or number
 * changes here; the screens' own suites still pin those.
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
// Source with comment lines removed, so a quoted old string in a comment never counts.
const code = (rel) => read(rel).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

describe('F-113: photo retake copy speaks as Volyume, never as "I"', () => {
  const { retakeCopyForVisionResult } = require('../lib/progressScanVision');
  const reasons = [
    ['no_person_detected', 'Volyume could not find one clear person in the photo. Step into the frame on your own and retake this pose.'],
    ['native_preprocess_unavailable', 'Volyume could not read this image clearly enough for scan analysis. Try a new photo for this pose.'],
    ['mask_shape_unusable', 'Volyume could not read this image clearly enough for scan analysis. Try a new photo for this pose.'],
  ];
  test.each(reasons)('%s', (reason, expected) => {
    expect(retakeCopyForVisionResult({ abstentionReasons: [reason] })).toBe(expected);
  });
  test('no retake sentence uses the first person', () => {
    for (const r of ['no_person_detected', 'too_dark', 'too_blurry', 'whole_body_not_visible', 'multiple_people',
      'segmentation_low_confidence', 'clothing_or_background_uncertain', 'pose_not_clear', 'camera_tilted', 'silhouette_implausible',
      'native_preprocess_unavailable']) {
      const copy = retakeCopyForVisionResult({ abstentionReasons: [r] });
      expect(copy).toBeTruthy();
      expect(copy).not.toMatch(/\bI\b/);
    }
  });
});

describe('F-348: Community error copy says each thing once', () => {
  test('the offline post line says it once, with no "now", "just now" or "moment"', () => {
    const src = code('src/screens/CommunityPostScreen.js');
    expect(src).toContain("export const POST_OPEN_OFFLINE_LINE = 'Community needs a connection. Your training is unaffected.';");
    expect(src).toContain("return 'Volyume could not open this post. Try again.';");
    expect(src).not.toMatch(/could not open this post just now/);
    expect(src).not.toMatch(/Try again in a moment/);
    expect(src).toContain('title={postErrorTitle(errorCode)}');
    expect(src).toContain("return code === 'offline' ? 'You are offline' : 'Could not load this post';");
  });
  test('the messages line does not double "just now" with "in a moment"', () => {
    const src = code('src/screens/CommunityConversationsScreen.js');
    expect(src).toContain("return 'Volyume could not open your messages. Try again.';");
    expect(src).not.toMatch(/just now\. Try again in a moment/);
  });
  test('the moderators-only block says it is a permission, not a passing fault', () => {
    const src = code('src/screens/CommunityModerationScreen.js');
    expect(src).toContain('Only moderators can open this.');
    expect(src).not.toContain('This is not available right now');
  });
  test('no Community empty state titles itself "not available right now"', () => {
    for (const f of ['CommunityPostScreen', 'CommunityGroupChatScreen', 'CommunityConversationScreen', 'CommunityModerationScreen']) {
      expect(code(`src/screens/${f}.js`)).not.toContain('This is not available right now');
    }
  });
  test('the thread, group chat, search and gym picker do not double "just now" with "in a moment"', () => {
    expect(code('src/screens/CommunityConversationScreen.js')).not.toMatch(/just now\. Try again in a moment/);
    expect(code('src/screens/CommunityGroupChatScreen.js')).not.toMatch(/just now\. Try again in a moment/);
    expect(code('src/components/community/GymPicker.js')).not.toMatch(/just now\. Try again in a moment/);
    expect(code('src/screens/CommunitySearchScreen.js')).not.toContain("'Could not search just now'");
  });
});

describe('F-429: one name, one voice, a call to action that says what it adds', () => {
  test('the call to action says what it adds', () => {
    const hyt = code('src/screens/HowYouTrainScreen.js');
    expect(hyt).toContain('title="Add an injury or limitation"');
    expect(hyt).not.toContain('title="Add something"');
    expect(code('src/screens/HowYouTrainAddScreen.js')).toContain("'Add an injury or limitation'");
    expect(code('src/screens/HowYouTrainAddScreen.js')).not.toContain("'Add something'");
  });
  test('the directory screen is not a second name for the feature', () => {
    const src = code('src/screens/TrainingConsiderationsScreen.js');
    expect(src).not.toContain('title="Training considerations"');
    expect(src).toContain('title="Find a condition or injury"');
  });
  test('the kind tags are both nouns', () => {
    const src = code('src/screens/TrainingConsiderationsScreen.js');
    expect(src).toContain("'Long-term condition'");
    expect(src).not.toMatch(/\? 'Injury' : 'Long-term'\)/);
  });
  test('the two movement choices read as one consistent pair', () => {
    const { KIND_OPTIONS } = require('../lib/capability/addFlow');
    const labels = KIND_OPTIONS.map((k) => k.label);
    expect(labels).not.toContain('A movement or position');
    expect(labels).toContain('A movement pattern');
    expect(labels).toContain('A position or action');
  });
  test('no first-person "I" or "my" in the add flow, the directory or the screens', () => {
    const { INJURY_PROFILES } = require('../lib/capability/directory/injuries');
    for (const p of INJURY_PROFILES) {
      for (const q of p.questions ?? []) {
        expect(q.wording).not.toMatch(/\b(I|my|me|mine)\b/);
      }
    }
    const flow = code('src/lib/capability/addFlow.js');
    expect(flow).not.toMatch(/'An exercise that is always fine for me'|'Until I end it'/);
    const hyt = code('src/screens/HowYouTrainScreen.js');
    expect(hyt).not.toMatch(/My energy varies, or I keep workouts short/);
    expect(hyt).not.toMatch(/My energy varies, or I keep sessions short/);
    expect(hyt).not.toMatch(/label="Keep my plan as it is"|text: 'Update my plan'|label="Save my choices"/);
    const add = code('src/screens/HowYouTrainAddScreen.js');
    expect(add).not.toMatch(/title="Update my plan"|'Save my choices'/);
  });
  test('condition names share one plain form, "<area> trouble"', () => {
    const { INJURY_PROFILES } = require('../lib/capability/directory/injuries');
    const names = INJURY_PROFILES.map((p) => p.canonicalName);
    expect(names).not.toContain('AC joint trouble');
    expect(names).not.toContain('Hip-related trouble');
    expect(names).not.toContain('Kneecap-area trouble');
    expect(names).not.toContain('Rotator-cuff-related shoulder trouble');
    expect(names).not.toContain('Achilles and calf loading trouble');
    expect(names).not.toContain('Wrist and hand loading trouble');
    expect(names).toEqual(expect.arrayContaining(['AC joint shoulder trouble', 'Hip trouble', 'Kneecap trouble']));
    for (const n of names) expect(n).not.toMatch(/-related|\bloading trouble\b/);
  });
});

describe('F-223: the workout summary copy', () => {
  test('the comparison line says what the figure is, with no jargon', () => {
    const { comparisonCopy } = require('../lib/pastSessionSummary');
    const c = comparisonCopy({ verdict: 'best', priorCount: 3, total: 4 });
    expect(c.sub).toBe('The most weight you lifted across your 4 workouts on this routine.');
    expect(c.sub).not.toMatch(/Top of/);
  });
  test('the photo prompt does not repeat the milestone card, and its words are plain', () => {
    const src = code('src/components/ProgressPhotoPrompt.js');
    expect(src).not.toMatch(/You have just hit a milestone/);
    expect(src).not.toMatch(/The scale cannot tell/);
    expect(src).toContain('The scale can&apos;t tell muscle from water. Photos can.');
    expect(src).toContain("Don't ask again");
    expect(src).not.toContain('Do not ask again');
  });
  test('the share consent line is a full sentence with the same promise', () => {
    const src = code('src/screens/WorkoutSummaryScreen.js');
    expect(src).toContain('text="Would you like people who follow you to see which days you trained? Your weight, food and photos are never shared."');
    expect(src).not.toContain('Show people who follow you which days you trained? Never your weight');
  });
  test('"Next up" has no full stop, and the optional tag is sentence case', () => {
    const src = code('src/screens/WorkoutSummaryScreen.js');
    expect(src).toMatch(/Next up: \{nextSessionName\}\s*$/m);
    expect(src).not.toMatch(/Next up: \{nextSessionName\}\./);
    expect(src).toContain('>Optional</Type>');
    expect(src).not.toContain('>optional</Type>');
  });
  test('"sets so far this week" is said once, not on every muscle row', () => {
    const src = code('src/screens/WorkoutSummaryScreen.js');
    expect(src).not.toMatch(/'so far this week'/);
    expect(src).toContain('Set counts are for the week so far.');
  });
  test('the week line is sentence case', () => {
    const src = code('src/components/BlockShapeCard.js');
    expect(src).not.toMatch(/· recovery week/);
    expect(src).toMatch(/· Recovery week in /);
    expect(src).toMatch(/· Recovery week next/);
  });
  test('the two maintenance-band words read as one wording', () => {
    const { VOLUME_BAND_LABELS } = require('../lib/volumeBandLabels');
    expect(VOLUME_BAND_LABELS.maintenance).toBe('Holds your size');
    expect(VOLUME_BAND_LABELS.between).toBe('Holds your size, some growth');
  });
  test('F-207: no hand-built weight or sign in the summary screen', () => {
    const src = code('src/screens/WorkoutSummaryScreen.js');
    expect(src).not.toContain("'185lbs'");
    expect(src).not.toContain("'85kg'");
    expect(src).not.toContain('Sets x reps x weight');
    expect(src).toContain('Sets × reps × weight');
    expect(src).toMatch(/formatLoad\(/);
  });
});
