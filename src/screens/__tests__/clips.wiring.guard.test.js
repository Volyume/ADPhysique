/**
 * Where the video rows are wired in (D229 addendum 5 and the founder's additions). Source
 * guards (fs + regex): the three big screens are impractical to mount whole, so
 * the wiring is pinned where it lives, and the behaviour is pinned in the
 * suites for the pieces (rules, store, recorder hook, camera, More sheet,
 * history row). Written to fail if a row moves, loses its gate, or is cut off:
 *   - ClipCamera is a registered route in EVERY stack that registers a screen
 *     that can open it (ActiveWorkout, WorkoutSummary, ShareCard), because
 *     React Navigation drops a navigate() to an unregistered name in silence;
 *   - ActiveWorkoutScreen reads usePhotoSuppression for the Film menu row and only
 *     passes props and a handler (the camera is not imported there);
 *   - the summary row is a NavRow in the scroll body above "Save this workout
 *     to reuse", gated by the fail-closed rule, never in the footer, and its
 *     share hand-off keeps the one pinned ShareCard call;
 *   - the summary row's PR form (D229 addendum 9) reads the SAME PR list the
 *     share hand-off sends (sharePRs, worked out once at component scope), so
 *     the video it names is paired on the share screen with a PR it was given;
 *   - the history row sits in the expanded detail and reads no suppression.
 */
const { expandSharedScreens } = require('../../navigation/expandSharedScreens');
const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

const NAV = expandSharedScreens(read('navigation/RootNavigator.js'));
const ACTIVE = read('screens/ActiveWorkoutScreen.js');
const SUMMARY = read('screens/WorkoutSummaryScreen.js');
const HISTORY = read('screens/WorkoutHistoryScreen.js');

function stackBodies() {
  const out = [];
  const re = /\nfunction (\w+Stack)\(/g;
  let m;
  while ((m = re.exec(NAV)) !== null) {
    const start = m.index;
    const next = NAV.indexOf('\nfunction ', start + 1);
    out.push([m[1], NAV.slice(start, next === -1 ? NAV.length : next)]);
  }
  return out;
}

describe('RootNavigator: the ClipCamera route', () => {
  const stacks = stackBodies();

  test('the stack scan finds the stacks (a broken scan must not pass as clean)', () => {
    expect(stacks.length).toBeGreaterThanOrEqual(6);
  });

  test('it is a lazy screen like every other', () => {
    expect(NAV).toContain("const ClipCameraScreen = lazyScreen(() => require('../screens/ClipCameraScreen').default);");
  });

  test('every stack that registers a screen that opens it registers it too', () => {
    const openers = ['ActiveWorkout', 'WorkoutSummary', 'ShareCard'];
    const needing = stacks.filter(([, body]) => openers.some((o) => body.includes(`name="${o}"`)));
    // RE-POINTED (D231, app layout rework batch 2): Train opens WorkoutSummary
    // (Recent sessions), so PlansStack registers it and ShareCard, and therefore
    // ClipCamera, like ProgressStack does.
    // RE-POINTED (D231, batch 4): the Progress stack is retired; the Coach stack
    // (ProfileStack) carries WorkoutSummary and ShareCard, so three stacks need it.
    // D232 (LOC-742 Step 3): the redesign shell's Progress stack registers
    // WorkoutSummary and ShareCard again, so a fourth stack needs it.
    expect(needing.map(([n]) => n).sort()).toEqual(['HomeStack', 'PlansStack', 'ProfileStack', 'ProgressStack']);
    for (const [name, body] of needing) {
      expect({ name, registered: body.includes('name="ClipCamera"') }).toEqual({ name, registered: true });
    }
  });

  test('full screen, and no swipe-back that could end a recording by accident', () => {
    const registrations = NAV.match(/<Stack\.Screen name="ClipCamera"[^>]*\/>/g) || [];
    expect(registrations).toHaveLength(4); // D231 (batch 4): 3 without the Progress stack; D232 (redesign shell): 4 again
    for (const r of registrations) {
      expect(r).toContain('headerShown: false');
      expect(r).toContain('gestureEnabled: false');
    }
  });
});

// RE-PINNED (LOC-863, piece 6): the exercise card and its footer actions are
// gone (the logger is one focused exercise). "Film a set" is now a row of the
// exercise menu (exerciseMenuRows in ActiveWorkoutScreen), built only when
// clipsSuppressed === false, and the PR offer's wording rides that same row
// (LOC-1016: the record line that carried the offer is gone). The fail-closed rule is unchanged.
describe('ActiveWorkoutScreen: "Film" is a row of the exercise menu, for every set (addendum 11)', () => {
  const SHEETS = read('components/workout/session/SessionSheets.js');
  // RE-PINNED (owner review on the phone, 19 Dec 2026): Film is a button of the header's ONE action bar, built in the
  // screen's exerciseActions (the overflow sheet no longer takes rows from the screen). Same gate, same words, same id.
  // RE-PINNED (owner review on the phone, 19 Dec 2026): the rows the More sheet opens with are built in moreExerciseRows.
  const MENU_ROWS = ACTIVE.slice(ACTIVE.indexOf('const moreExerciseRows = ['), ACTIVE.indexOf('].filter(Boolean);', ACTIVE.indexOf('const moreExerciseRows = [')));
  const HEADER = read('components/workout/session/ExerciseHeader.js');

  test('the screen reads usePhotoSuppression for the signed-in user and builds the Film row only on an explicit false (fail closed)', () => {
    expect(ACTIVE).toContain("import usePhotoSuppression from '../hooks/usePhotoSuppression';");
    expect(ACTIVE).toContain('const clipsSuppressed = usePhotoSuppression(user?.id);');
    expect(MENU_ROWS.length).toBeGreaterThan(0);
    expect(MENU_ROWS).toMatch(/clipsSuppressed === false\s*\?\s*\{ key: 'film'[^}]*onPress: handleRecordClip[^}]*\}\s*:\s*null/);
    // Only the explicit false shows it: never a truthiness test on the hook.
    expect(ACTIVE).not.toMatch(/!clipsSuppressed\b/);
    expect(ACTIVE).not.toMatch(/clipsSuppressed \? /);
  });

  test('the Film row wears the one rule\'s accessibility words and the film testID; the exercise menu draws whatever rows it is given, so nothing shows when the row is withheld', () => {
    expect(MENU_ROWS).toContain("testID: 'volyume-btn-film-set'");
    expect(MENU_ROWS).toContain('a11y: CLIP_STRINGS.rowA11y');
    expect(ACTIVE).toContain("import { CLIP_STRINGS, isFull, prVideoFor } from '../lib/clips/rules';");
    // RE-PINNED (LOC-1100): the rows are the overflow sheet's (one level), which draws whatever rows it is given and
    // has no clip logic of its own, so it cannot show Film by itself.
    // RE-PINNED (owner review on the phone, 19 Dec 2026): the overflow sheet draws whatever exerciseRows it is given and
    // has no clip logic of its own, so it cannot show Film by itself; the header's toolbar has no Film at all.
    expect(SHEETS).toContain('{(exerciseRows || []).map((row) => (');
    expect(HEADER).not.toMatch(/clips\/rules|handleRecordClip|clipsSuppressed|filmLabel/);
    expect(SHEETS).not.toMatch(/clips\/rules|handleRecordClip|clipsSuppressed|filmLabel/);
  });

  test('the PR offer is the Film row\'s wording (LOC-1016, L2): the one explicit-false gate, room for another video, nothing under the table', () => {
    expect(MENU_ROWS).toContain("detail: nextSetWouldBePR && !isFull(clipFlow.count) ? CLIP_STRINGS.prOfferText : null");
    expect(ACTIVE).not.toMatch(/recordOffer\b|<RecordLine\b/);
  });

  // RE-PINNED (LOC-863, piece 6): the one quiet place to film is now the exercise menu, not a footer.
  test('the More sheet carries no record row: one quiet place to film, the exercise menu', () => {
    expect(SHEETS).not.toMatch(/clips\/rules|handleRecordClip|clipsSuppressed|filmLabel/);
  });

  test('addendum 14: the exercise options sheet has a "Your videos · N" door, only once there is one to find, that opens the videos sheet', () => {
    // RE-PINNED (LOC-1120, D2): the door is a kit OptionRow with the same condition, name and handler.
    expect(SHEETS).toMatch(/\{clipCount > 0 && onOpenClips \? \(\s*<OptionRow[\s\S]*?icon="videocam-outline"[\s\S]*?label=\{`Your videos · \$\{clipCount\}`\}[\s\S]*?a11y=\{`Your videos, \$\{clipCount\}`\}[\s\S]*?testID="volyume-row-your-videos"[\s\S]*?onPress=\{\(\) => \{ setShowOverflow\(false\); onOpenClips\(\); \}\}/);
    // RE-PINNED (slice 4, 2026-12-18; was: above Remove exercise): the door is in the This workout group, after Remove exercise
    // (the last row of This exercise) and before the Help group.
    expect(SHEETS.indexOf('testID="volyume-row-your-videos"')).toBeGreaterThan(SHEETS.indexOf('a11y="Remove exercise from workout"'));
    expect(SHEETS.indexOf('testID="volyume-row-your-videos"')).toBeLessThan(SHEETS.indexOf('>Help</Type>'));
    // The logger hands it the count and the opener ALWAYS: viewing, keeping
    // and deleting your own videos is never withheld (calm mode and an open
    // ED flag included). Only Film keeps the explicit-false gate.
    expect(ACTIVE).toContain('clipCount={clipFlow.count}');
    expect(ACTIVE).toContain('onOpenClips={() => clipFlow.openClips()}');
    expect(ACTIVE).not.toContain('clipCount={clipsSuppressed');
    expect(ACTIVE).not.toContain('onOpenClips={clipsSuppressed');
    // RE-PINNED (LOC-863, piece 6): the Film gate now lives in exerciseMenuRows.
    expect(ACTIVE).toMatch(/clipsSuppressed === false\s*\?\s*\{ key: 'film'/);
    expect(SHEETS).toMatch(/NEVER withheld by calm mode or an open ED flag/);
  });

  test('the handler films the next pending set, the number the Now card shows', () => {
    expect(ACTIVE).toMatch(/function handleRecordClip\(\) \{\s*clipFlow\.openRecorder\(\{\s*source: 'workout',\s*exerciseId: exercise\?\.id \?\? null,\s*exerciseName: exercise\?\.name \?\? null,\s*setNumber: workingLogged \+ 1,/);
  });
});
describe('WorkoutSummaryScreen: the video row, in its two forms', () => {
  const rowAt = SUMMARY.indexOf('label={clipRowCopy.label}');
  const saveAt = SUMMARY.indexOf('label="Save this workout to reuse"');
  const footerAt = SUMMARY.indexOf('<View style={[styles.stickyFooter');
  const rowSource = () => SUMMARY.slice(SUMMARY.lastIndexOf('<NavRow', rowAt), SUMMARY.indexOf('/>', rowAt) + 2);

  test('a NavRow in the scroll body, above "Save this workout to reuse" (2026-12-19 re-pin: now a NavRow label) and well before the sticky footer', () => {
    expect(rowAt).toBeGreaterThan(-1);
    expect(saveAt).toBeGreaterThan(rowAt);
    expect(footerAt).toBeGreaterThan(saveAt);
    expect(SUMMARY).toContain("import { NavRow, NavGroup } from '../components/NavRow';");
    expect(rowSource()).toContain('icon="videocam-outline"');
    expect(rowSource()).toContain('sub={clipRowCopy.sub}');
  });

  // RE-POINTED (LOC-868): the footer Share is always the outlined secondary "Share workout" (the approved
  // frame); it no longer steps up when a video is ready, so `videoReadyForShare` is gone. It still always
  // opens the normal share screen (founder 2026-10-17), never pre-selecting a video. The video row keeps
  // its calm and flag gate (pinned below).
  test('the footer Share is the secondary "Share workout" and always opens the normal share screen', () => {
    expect(SUMMARY).not.toContain('videoReadyForShare');
    expect(SUMMARY).toMatch(/title="Share workout"\s+icon="share-social-outline"\s+variant="secondary"/);
    expect(SUMMARY).not.toContain('Share with your video');
    const footer = SUMMARY.slice(SUMMARY.indexOf('testID="summary-share-footer"') - 600, SUMMARY.indexOf('testID="summary-share-footer"'));
    // RE-POINTED (C7, 2026-12-19): the footer is the summary's one share entry; handleShareFooter opens the normal
    // share screen directly, or asks first what to share when a milestone or finished block also exists.
    expect(footer).toMatch(/onPress=\{handleShareFooter\}/);
    expect(footer).not.toContain('handleUseClip');
  });

  test("its words come from the one rule, and change with the workout's videos and its PRs", () => {
    expect(SUMMARY).toContain('const clipRowCopy = summaryClipRowCopy(clipFlow.clips, sharePRs);');
    expect(SUMMARY).toMatch(/import \{\s*CLIP_STRINGS, KEEP_DAYS_KEY, savedLine, summaryClipRowCopy, summaryClipRowVisible,\s*\} from '\.\.\/lib\/clips\/rules';/);
  });

  test('the PR list it reads is the one the share hand-off sends, worked out once', () => {
    // Exactly one sharePRs, at component scope (two-space indent), above both
    // readers; handleShareCard no longer works out its own.
    const decl = 'const sharePRs = readOnly ? historyPRs : detectedPRs;';
    expect(SUMMARY.split(decl).length - 1).toBe(1);
    expect(SUMMARY).toContain(`\n  ${decl}\n`);
    const declAt = SUMMARY.indexOf(decl);
    const shareAt = SUMMARY.indexOf('function handleShareCard() {');
    const shareEnd = SUMMARY.indexOf('\n  }\n', shareAt);
    expect(declAt).toBeLessThan(shareAt);
    expect(SUMMARY.slice(shareAt, shareEnd)).not.toMatch(/const sharePRs\b/);
    expect(SUMMARY.slice(shareAt, shareEnd)).toContain('prList: sharePRs');
    expect(declAt).toBeLessThan(SUMMARY.indexOf('const clipRowCopy = summaryClipRowCopy(clipFlow.clips, sharePRs);'));
    // A tap on the PR form hands over the video it names, through the same
    // pinned hand-off (the share screen pairs it with its PR).
    expect(SUMMARY).toContain('handleUseClip(clipRowCopy.newest.id)');
  });

  test('with no video a tap records on the summary; with one it hands the newest to the share screen', () => {
    expect(rowSource()).toContain('clipRowCopy.newest');
    expect(rowSource()).toContain('handleUseClip(clipRowCopy.newest.id)');
    expect(rowSource()).toContain("clipFlow.openRecorder({ source: 'summary' })");
  });

  test('the footer is Done, Share workout and Send to AI only, and no recorder from here', () => {
    const footer = SUMMARY.slice(SUMMARY.indexOf('<View style={[styles.stickyFooter'), SUMMARY.indexOf('<SaveWorkoutSheet'));
    // The third is "Send to AI" (founder 24 Dec 2026, renamed 25 Dec): text only, and nothing to do with the videos.
    expect(footer.match(/<Button/g)).toHaveLength(3);
    for (const own of ['accessibilityLabel="Done"', 'testID="summary-share-footer"', 'testID="summary-ask-feedback"']) expect(footer).toContain(own);
    expect(footer).not.toMatch(/openRecorder|handleRecordClip|clipFlow\./);
  });

  test("gated by the fail-closed rule over the screen's own settled calm and flag read, the read-only flag and a Share to use", () => {
    expect(SUMMARY).toMatch(/summaryClipRowVisible\(\{\s*readOnly, workoutId, settled: calmKnown, suppressed: calmSuppressed, shareable: displayWorkingSets > 0,\s*\}\)/);
    // calmKnown / calmSuppressed are set only from the raw wellbeing + open-flag reads.
    expect(SUMMARY).toMatch(/calm = isCalm\(mode\) \|\| mode === 'read_failed';/);
    expect(SUMMARY).toMatch(/const suppressed = calm \|\| !!edFlag;/);
  });

  test('the share hand-off keeps its one pinned call and adds the video id only when one was chosen', () => {
    expect(SUMMARY).toMatch(/navigation\.navigate\('ShareCard', \{ sessionData, workoutId, prData, prList: sharePRs \}\);/);
    expect(SUMMARY).toContain("navigation.navigate('ShareCard', { sessionData, workoutId, prData, prList: sharePRs, clipId });");
    expect(SUMMARY).toContain('function handleShareCard() {');
    expect(SUMMARY).toContain('const returnedClipId = route.params?.clipId ?? null;');
    expect(SUMMARY).toContain('navigation.setParams({ clipId: undefined });');
    // A history reopen never opens the share screen from a returned video;
    // with no Share to open, the summary says "saved" itself (the camera
    // shows no toast for this source: the video is about to be on screen).
    expect(SUMMARY).toContain('if (!readOnly && displayWorkingSets > 0) { handleUseClip(returnedClipId); return; }');
    // The summary's own saved toast reads the person's keep setting first and
    // says where the video is from HERE (under the workout in History).
    expect(SUMMARY).toMatch(/AsyncStorage\.getItem\(KEEP_DAYS_KEY\)[\s\S]*?toast\.show\(savedLine\(raw, \{ place: 'summary' \}\), \{\s*variant: 'undo',/);
    expect(SUMMARY).not.toContain('toast.show(CLIP_STRINGS.saved,');
  });

  test('the sheets render once', () => {
    expect(SUMMARY.split('{clipFlow.sheets}').length - 1).toBe(1);
  });
});

// RE-POINTED (LOC-868, D3): the expanded History card is gone; the videos recorded for a workout are
// on the past session's summary (where the card's per-exercise rows, notes and tonnage went), as the
// same HistoryClipsRow, and it is still never read through calm mode or an open ED flag.
describe('WorkoutSummaryScreen: the Videos row on a past session', () => {
  test('a past session mounts HistoryClipsRow, keyed to the workout, once', () => {
    expect(SUMMARY).toContain("import HistoryClipsRow from '../components/clips/HistoryClipsRow';");
    expect(SUMMARY).toContain('{readOnly ? <HistoryClipsRow userId={user?.id} workoutId={workoutId} /> : null}');
    expect(SUMMARY.split('<HistoryClipsRow').length - 1).toBe(1);
  });

  test('the row is not gated by calm mode, an open ED flag or any suppression read: viewing and deleting your own clips is never withheld', () => {
    const at = SUMMARY.indexOf('<HistoryClipsRow');
    const line = SUMMARY.slice(SUMMARY.lastIndexOf('\n', at), SUMMARY.indexOf('\n', at));
    expect(line).not.toMatch(/calm|suppress|Suppress|safety|getOpenEdPatternFlag/);
    // The gate the LIVE video row uses is for recording and sharing, and requires a live finish.
    expect(SUMMARY).not.toMatch(/usePhotoSuppression/);
    // The row shows on the read-only flag alone.
    expect(SUMMARY).toContain('{readOnly ? <HistoryClipsRow userId={user?.id} workoutId={workoutId} /> : null}');
    // The one safety read on this screen (founder 24 Dec 2026) decides "Send to AI" and the coach's note, never a clip:
    // it is made once, asked once whether they may show, handed to the sheet, and (25 Dec 2026) asked whether it has
    // settled, so that a place remembered for the note is taken away only by a settled no.
    expect(SUMMARY.match(/useSafetyState\(/g)).toHaveLength(1);
    expect(SUMMARY).toContain('const feedbackSafety = useSafetyState(user?.id);');
    expect(SUMMARY.match(/\bfeedbackSafety\b/g)).toHaveLength(4);
    expect(SUMMARY).toContain('feedbackAvailable(feedbackSafety, ');
    expect(SUMMARY).toContain('safety={feedbackSafety}');
    const gated = SUMMARY.slice(SUMMARY.indexOf('summaryClipRowVisible({\n          readOnly'), SUMMARY.indexOf('label="Save this workout to reuse"'));
    expect(gated).not.toContain('HistoryClipsRow');
  });
});

describe('WorkoutHistoryScreen: the History list reads no suppression for clips', () => {
  test('the screen reads no suppression for them: viewing and deleting your own clips is never withheld', () => {
    expect(HISTORY).not.toMatch(/usePhotoSuppression|useSafetyState|safetyState|getOpenEdPatternFlag/);
  });
});

describe('addendum 15: the keep window is wired in', () => {
  const HOME = read('screens/HomeScreen.js');
  const SETTINGS = read('screens/SettingsDataScreen.js');
  const POLICY = read('components/PrivacyPolicyBody.js');

  test('Home sweeps the expired videos once per session, off the critical path, best effort', () => {
    expect(HOME).toMatch(/require\('\.\.\/lib\/clips\/store'\)\.sweepExpiredClips\(user\.id\)\.catch\(/);
  });

  test('the summary keeps a PR set\'s video through the store once its PRs and videos are known, never in read-only', () => {
    expect(SUMMARY).toMatch(/if \(!user\?\.id \|\| !workoutId \|\| readOnly \|\| !clipFlow\.clips\?\.length \|\| !sharePRs\?\.length\) return;[\s\S]*?keepClipsForPRs\(user\.id, workoutId, sharePRs\)/);
  });

  test('Settings > Your data has the Workout videos section: the size, the keep choices as a radio group, Delete all videos with one confirm', () => {
    expect(SETTINGS).toContain('<SectionHeader title="Workout videos" />');
    expect(SETTINGS).toContain('label={CLIP_STRINGS.settingsVideosLabel}');
    // RE-PINNED 2026-12-20 (design round 8, V8-005): the keep choices are the kit ChipRow (outlined chips, two to a line) as a radio group,
    // under the shared SettingsChoice block (a title, a muted line, the control); the old filled segment is gone.
    expect(SETTINGS).toMatch(/<SettingsChoice label=\{CLIP_STRINGS\.settingsKeepLabel\} sub=\{settingsKeepSub\(keepDays \?\? DEFAULT_KEEP_DAYS\)\}>\s*<ChipRow\s+columns=\{2\}\s+accessibilityLabel=\{CLIP_STRINGS\.settingsKeepLabel\}/);
    expect(SETTINGS).toContain("import SettingsChoice from '../components/SettingsChoice';");
    expect(SETTINGS).toContain("import ChipRow from '../components/ChipRow';");
    // The keep label is never an inert SettingRow with loose chips beneath it: only SettingsChoice carries it.
    expect(SETTINGS).not.toMatch(/<SettingRow\b(?:(?!\/>)[\s\S])*?label=\{CLIP_STRINGS\.settingsKeepLabel\}/);
    expect(SETTINGS.match(/label=\{CLIP_STRINGS\.settingsKeepLabel\}/g)).toHaveLength(1);
    expect(SETTINGS).toMatch(/KEEP_OPTIONS\.map\(\(days\) => \(\{[\s\S]*?testID: `settings-keep-\$\{days\}`[\s\S]*?onChange=\{chooseKeepDays\}/);
    expect(SETTINGS).toMatch(/await setKeepDays\(days\);\s*setKeepDaysState\(days\);\s*await sweepExpiredClips\(user\?\.id, \{ force: true \}\);/);
    // A shorter window counts what it would remove NOW and asks first; the
    // chips show the new choice only once it is saved (no optimistic write).
    expect(SETTINGS).toMatch(/const shorter = days !== 0 && \(keepDays == null \|\| keepDays === 0 \|\| days < keepDays\);/);
    expect(SETTINGS).toMatch(/countExpiredClips\(user\?\.id, \{ keepDays: days \}\)[\s\S]*?appAlert\(removeNowTitle\(count\), removeNowBody\(count, days\)[\s\S]*?CLIP_STRINGS\.removeNowCancel[\s\S]*?CLIP_STRINGS\.removeNowConfirm, style: 'destructive'[\s\S]*?saveKeepDays\(days\)/);
    expect(SETTINGS).not.toMatch(/haptics\.selection\(\);\s*setKeepDaysState/);
    // Delete all at zero is inert: no arrow, no press, and it says why.
    expect(SETTINGS).toMatch(/showArrow=\{!deletingVideos && !!videos\?\.count\}/);
    expect(SETTINGS).toContain('onPress={deletingVideos || !videos?.count ? null : handleDeleteAllVideos}');
    // RE-POINTED 2026-12-20 (design round 3, X-033): with no videos the row is not drawn at all (the "none" line stays in CLIP_STRINGS).
    expect(SETTINGS).toContain('videos?.count === 0 && !deletingVideos ? null');
    expect(SETTINGS).toMatch(/appAlert\(CLIP_STRINGS\.deleteAllConfirmTitle, CLIP_STRINGS\.deleteAllConfirmBody/);
    expect(SETTINGS).toContain('await deleteAllClipsForUser(user.id);');
  });

  test('the privacy policy says the window and where to change it', () => {
    expect(POLICY.replace(/\s+/g, ' ')).toContain('a video is removed from this device after 7 days unless you tap Keep on it in Your videos');
    expect(POLICY).toContain('in Settings under Your data');
  });
});
