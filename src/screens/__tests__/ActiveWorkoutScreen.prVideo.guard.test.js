/**
 * The logger's PR moment with a video (D229 addendum 9, items 1 and 2, under the lead's rulings of 2026-10-15),
 * after LOC-1016 (L2). The approved frame draws nothing under the set table, so the row that carried both video
 * actions is gone, and the two actions moved to places the approved layout already has (CEO ruling pending on
 * the move; the reviewer's fallback, built so no founder-ordered feature is dropped unruled):
 *   - item 1, the offer: "This set would be a new PR" is the exercise menu's Film row wording;
 *   - item 2, Share: the personal-best toast's action.
 * Source guards (fs + regex; the screen is impractical to mount whole, so the wiring is pinned where it lives).
 * Written to fail if:
 *   - the threshold line comes back: workoutRecordLine stays banned from the screen (D220 addendum 9, founder
 *     render verdict), the offer names no number of its own, and its ONLY maths is one detectPR call;
 *   - the offer stops judging the box as the log will: the history it reads must be the log's own (all-time sets
 *     plus this session's, working sets only), the numbers the log's own validation, the exercise argument the
 *     log's (load semantics), the dialled set's own type and evidence class;
 *   - it can speak without that history: not loaded, a failed read, or a history read for another exercise;
 *   - it shows on a warm-up, mid-cluster or mid-pair, or on the Film row when the row is withheld, or with no
 *     room for another video;
 *   - either video action (the offer's wording, Share, or the Film row) shows under calm mode or an open ED flag
 *     (only an explicit false from usePhotoSuppression), or the toast speaks under calm mode;
 *   - a PR the logger makes loses its set number (all three writes), or the number stops being the one the rows
 *     show;
 *   - Share stops opening the PR card with its video, or sends sessionData;
 *   - a record line, per-exercise record state or RecordLine component comes back under the table.
 * The behaviour block at the end runs the REAL validation and detectPR on the synthetic set the offer builds, so
 * the explicit eligibility gate and detectPR's own cannot disagree.
 */
import fs from 'fs';
import path from 'path';
import { detectPR, isE1rmEligibleRow } from '../../lib/algorithms';
import { validateSetEntryValue, countProgressSets } from '../../lib/workoutHelpers';

const SRC = fs.readFileSync(path.join(__dirname, '..', 'ActiveWorkoutScreen.js'), 'utf8');
const SHEETS = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'workout', 'session', 'SessionSheets.js'), 'utf8');
// RE-PINNED (LOC-863, piece 6): the exercise menu lives in LoggerSheets.js.
const LOGGER_SHEETS = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'workout', 'session', 'LoggerSheets.js'), 'utf8');

function block(startMarker, endMarker) {
  const start = SRC.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = SRC.indexOf(endMarker, start);
  expect(end).toBeGreaterThan(start);
  return SRC.slice(start, end + endMarker.length);
}

const OFFER = () => block('const nextSetWouldBePR = useMemo(() => {', '\n  }, [exercise, nextRowShown, isWarmupEntry, cluster, perSide, currentSet, currentEvidenceClass, units, recordOfferHistory, recordsFloorMs, activeWorkout?.id]);');

describe('the threshold line stays gone (D220 addendum 9)', () => {
  test('workoutRecordLine is never imported, buildRecordLine never called', () => {
    expect(SRC).not.toContain("from '../lib/workoutRecordLine'");
    expect(SRC).not.toMatch(/buildRecordLine\s*\(/);
    expect(SRC).not.toContain('prTarget');
  });

  test("the offer's only maths is ONE detectPR call over the mirrored history", () => {
    const offer = OFFER();
    expect(offer.split('detectPR(').length - 1).toBe(1);
    expect(offer).toContain('return detectPR({ ...offerSet, weight: entry.weight, actualReps: entry.actualReps }, recordOfferHistory, exercise, units, { floorMs: recordsFloorMs }).length > 0;');
    expect(offer).not.toMatch(/calculate1RM|Math\.|previousValue|\.value\b/);
    // The screen as a whole: the log, the edit, the offer and the re-check after a logged set's type changes.
    expect(SRC.split('detectPR(').length - 1).toBe(1);
    expect(SRC.split('detectSetRecords(').length - 1).toBe(3);
  });
});

describe('nothing is drawn under the set table for a record (LOC-1016, L2)', () => {
  test('no record line: the component, its props and its per-exercise state are gone', () => {
    expect(SRC).not.toMatch(/<RecordLine\b|RecordLine'/);
    expect(SRC).not.toMatch(/exerciseRecords?\b|animateRecord|celebrateRef|recordOffer\b|recordShareClip|recordShareAction|handleShareRecord/);
    expect(SRC).not.toContain('volyume-record-line');
  });

  test('the feedback is still raised where a record is earned: noteRecord announces, buzzes and toasts', () => {
    expect(SRC).toContain("import { celebrateRecord, recordBeatsText, toastRecord, withSetRecords } from '../components/workout/session/recordFeedback';");
    expect(SRC).toMatch(/const noteRecord = useCallback\(\(record\) => \{\s*if \(!record\) return;\s*celebrateRecord\(record, \{ reduceMotion: !!reduceMotion \}\);/);
    expect(SRC).toContain('if (share) toastRecord(record, (message, options) => toast.show(message, options), { label: CLIP_STRINGS.prShareAction, a11y: CLIP_STRINGS.prShareA11y, onPress: share });');
  });
});

describe('item 1: "This set would be a new PR" is the Film row\'s wording, judged as the log will judge it', () => {
  test('the words are the rule\'s, nothing computed, and only when there is room for another video', () => {
    // RE-PINNED (owner review on the phone, 19 Dec 2026): Film a set is a row of the More sheet again, labelled with the
    // rule's filmLabel; the offer is that row's detail line in the rule's own words (prOfferText), never computed, and
    // only with room left.
    expect(SRC).toContain("label: CLIP_STRINGS.filmLabel, detail: nextSetWouldBePR && !isFull(clipFlow.count) ? CLIP_STRINGS.prOfferText : null,");
    expect(SRC).toContain("import { CLIP_STRINGS, isFull, prVideoFor } from '../lib/clips/rules';");
  });

  test('the history is the log\'s own: all-time sets plus this session\'s, working sets only', () => {
    // RE-POINTED (LOC-970): the same history, minus anything before the person's reset floor (setsSince), so the
    // offer and the log judge the same bar.
    expect(SRC).toMatch(/const recordOfferHistory = useMemo\(\(\) => setsSince\(\[\s*\.\.\.allTimeSets\.filter\(isWorkingSetRow\),\s*\.\.\.loggedSets\.filter\(isWorkingSetRow\),\s*\], recordsFloorMs\), \[allTimeSets, loggedSets, recordsFloorMs\]\);/);
    // The log path it mirrors.
    expect(SRC).toMatch(/const prHistory = \[\s*\.\.\.priorSets\.filter\(isWorkingSetRow\),\s*\.\.\.loggedSets\.filter\(isWorkingSetRow\),\s*\]\.filter\(\(row\) => setsSince\(\[row\], recordsFloorRef\.current\)\.length > 0\);/);
    expect(SRC).toContain('? detectSetRecords(setData, prHistory, exercise, units, { floorMs: recordsFloorRef.current, celebratedOnly: true }) : [];');
  });

  test('the numbers through the log\'s own validation, the dialled set\'s type and evidence class, the same exercise argument', () => {
    const offer = OFFER();
    // RE-POINTED (24 Dec 2026): it also names the running workout, as the logged set does, so the offer and the log
    // agree that a most-reps record needs an earlier workout at that weight.
    expect(offer).toContain('const offerSet = { setType: currentSet.setType, evidenceClass: currentEvidenceClass, workoutId: activeWorkout?.id };');
    expect(offer).toContain('if (!isE1rmEligibleRow(offerSet)) return false;');
    expect(offer).toContain('const entry = validateSetEntryValue({ value: currentSet, exercise, units });');
    expect(offer).toContain('if (!entry.ok || !entry.isWeightReps || recordOfferHistory.length === 0) return false;');
    expect(SRC).toMatch(/import \{\s*detectPR,\s*detectSetRecords,\s*bestPRPerExercise,\s*generateDeloadPrescription,\s*isE1rmEligibleRow,\s*\} from '\.\.\/lib\/algorithms';/);
  });

  test('no history, a failed read, or another exercise\'s history means no wording', () => {
    const offer = OFFER();
    expect(offer).toContain('if (!historyLoadedRef.current || historyExerciseRef.current !== exercise.id) return false;');
    expect(SRC).toContain('const historyExerciseRef = useRef(null);');
    expect(SRC).toMatch(/setAllTimeSets\(\[\]\);\s*\n\s*historyLoadedRef\.current = false;\s*\n\s*historyExerciseRef\.current = null;/);
    expect(SRC).toMatch(/setAllTimeSets\(allTime\);\s*\n\s*historyLoadedRef\.current = true;\s*\n\s*historyExerciseRef\.current = exercise\.id;/);
    expect(SRC.split('historyExerciseRef.current = ').length - 1).toBe(2);
  });

  test('never on a warm-up, a cluster or a per-side pair in progress, or a hidden next row', () => {
    expect(OFFER()).toContain('if (!nextRowShown || isWarmupEntry || cluster || perSide) return false;');
  });
});

describe('item 2: Share is the personal-best toast\'s action, and opens the PR card with its video, and nothing else', () => {
  const NOTE = () => block('const noteRecord = useCallback((record) => {', '\n  }, [reduceMotion, toast]);');

  test('only on an explicit false, for a real record (never the first lift), with a video of that set by the one rule', () => {
    const note = NOTE();
    expect(note).toContain("const clip = ctx && ctx.suppressed === false && record.type !== 'first_lift' && ex?.id");
    expect(note).toContain('? (prVideoFor(ctx.clips, [{ ...record, exerciseId: ex.id, exerciseName: ex.name }])?.clip ?? null)');
    expect(SRC).toContain('shareCtxRef.current = { exercise, clips: clipFlow.clips, suppressed: clipsSuppressed,');
  });

  test('the hand-off: this record with its exercise and set, the session list led by it, the video, no sessionData', () => {
    const note = NOTE();
    expect(note).toContain('const { displayUnits: _wording, records: _all, ...plainRecord } = record;');
    expect(note).toMatch(/const prData = \{ \.\.\.plainRecord, exerciseId: ex\.id, exerciseName: ex\.name, units: live\.units, setId: record\.setId, setNumber: record\.setNumber \};/);
    expect(note).toContain('const prList = [prData, ...(live.detectedPRs || []).filter((p) => p?.exerciseId !== ex.id)];');
    expect(note).toContain("live.navigation.navigate('ShareCard', { workoutId: live.workoutId, prData, prList, clipId: clip.id, units: live.units });");
    const code = note.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
    expect(code).not.toContain('sessionData');
    expect(code).not.toMatch(/post|community|upload/i);
  });
});

describe('the Film row (which carries the offer\'s wording) is hidden under calm mode or an open ED flag, fail closed', () => {
  test('the menu\'s Film hears the verdict: the row exists only on an explicit false, and neither sheet file carries a clip prop', () => {
    // RE-PINNED (LOC-863, piece 6): the set card and its footer (onFilm) are
    // gone. Film is now a row of the exercise menu, built in the screen's
    // exerciseMenuRows, and the row is present only when clipsSuppressed is an
    // explicit false (calm mode and an open ED flag, or an unknown verdict,
    // draw no Film row: fail closed). The sheets receive finished rows, so
    // they must carry no clip logic of their own.
    // RE-PINNED (owner review on the phone, 19 Dec 2026): Film a set is a More sheet row again, built in the screen's
    // moreExerciseRows with the SAME explicit-false gate; the sheet draws whatever rows it is given and carries no clip
    // logic of its own, and the header has no Film at all.
    expect(SRC).toContain("clipsSuppressed === false\n      ? { key: 'film', label: CLIP_STRINGS.filmLabel, detail: nextSetWouldBePR && !isFull(clipFlow.count) ? CLIP_STRINGS.prOfferText : null,");
    expect(SRC).toContain("onPress: handleRecordClip, testID: 'volyume-btn-film-set', a11y: CLIP_STRINGS.rowA11y }\n      : null,");
    expect(fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'workout', 'session', 'ExerciseHeader.js'), 'utf8')).not.toMatch(/clipsSuppressed|handleRecordClip|clips\/rules/);
    expect(SRC).not.toContain('onFilm=');
    expect(SHEETS).not.toMatch(/clipsSuppressed|handleRecordClip/);
    expect(LOGGER_SHEETS).not.toMatch(/clipsSuppressed|handleRecordClip/);
  });
});

describe('every PR the logger makes carries the set number the rows show', () => {
  test('the log path: the number before the set joins loggedSets, in the record and in the session list', () => {
    const complete = block('async function handleCompleteSet(', '\n  }\n');
    expect(complete).toContain('const shownSetNumber = countProgressSets(loggedSets) + 1;');
    expect(complete.indexOf('const shownSetNumber')).toBeLessThan(complete.indexOf('setLoggedSets(newLoggedSets);'));
    // LOC-1090 (F-174): the record also carries `displayUnits` (the logger's wording in pounds, null for kg). The share
    // payload strips it, so the card and Community still get the plain kilogram record.
    expect(complete).toContain("const earned = withSetRecords(prs, { units, displayUnits: loadLb ? 'lbs' : null, setId: setData.id, setNumber: shownSetNumber });");
    expect(complete).toContain('noteRecord(earned);');
    expect(complete).toContain('...prs.map(p => ({ ...p, exerciseId: exercise.id, exerciseName: exercise.name, units, setId: setData.id, setNumber: shownSetNumber, records: earned.records, earnedAt: Date.now() })),');
  });

  test('the edit path: the edited set\'s own number, in the record and in the session list', () => {
    const edit = block('async function handleSaveEditedSet()', '\n  }\n');
    expect(edit).toContain('const editedIndex = loggedSets.findIndex((s) => s.id === editingSet.id);');
    expect(edit).toContain('const editedSetNumber = editedIndex >= 0 ? countProgressSets(loggedSets.slice(0, editedIndex)) + 1 : undefined;');
    // LOC-1090 (F-174): the record also carries `displayUnits` (the logger's wording in pounds, null for kg). The share
    // payload strips it, so the card and Community still get the plain kilogram record.
    expect(edit).toContain("withSetRecords(editedPrs, { units, displayUnits: loadLb ? 'lbs' : null, setId: editingSet.id, setNumber: editedSetNumber })");
    expect(edit).toContain('if (editedEarned) noteRecord(editedEarned);');
    expect(edit).toContain('...editedPrs.map(p => ({ ...p, exerciseId: exercise.id, exerciseName: exercise.name, units, setId: editingSet.id, setNumber: editedSetNumber, records: editedEarned.records })),');
  });

  test('the same count the rows, the Now card and the video use', () => {
    expect(SRC).toContain('const workingLogged = countProgressSets(loggedSets);');
    expect(SRC).toContain('const progressNum = countProgressSets(loggedSets.slice(0, i + 1));');
    expect(SRC).toContain('`Set ${workingLogged + 1} of ${targetSets}`');
    expect(SRC).toMatch(/setNumber: workingLogged \+ 1,/);
    // Warm-ups and drop sets never move it; the stored kind-number is not it.
    const sets = [{ setType: 'warmup' }, { setType: 'straight' }, { setType: 'dropset' }, { setType: 'straight' }];
    expect(countProgressSets(sets.slice(0, 1)) + 1).toBe(1);
    expect(countProgressSets(sets) + 1).toBe(3);
  });
});

describe('behaviour: the synthetic set the offer builds, through the REAL validation and detectPR', () => {
  const bench = { id: 'bench', name: 'Bench press', exerciseType: 'weight_reps' };
  const history = [{ weight: 80, actualReps: 8, setType: 'straight' }];
  function offerSays(currentSet, exercise = bench, hist = history, evidenceClass = null) {
    const offerSet = { setType: currentSet.setType, evidenceClass };
    if (!isE1rmEligibleRow(offerSet)) return false;
    const entry = validateSetEntryValue({ value: currentSet, exercise, units: 'kg' });
    if (!entry.ok || !entry.isWeightReps || hist.length === 0) return false;
    return detectPR({ ...offerSet, weight: entry.weight, actualReps: entry.actualReps }, hist, exercise, 'kg').length > 0;
  }
  function logSays(currentSet, exercise = bench, hist = history, evidenceClass = null) {
    const v = validateSetEntryValue({ value: currentSet, exercise, units: 'kg' });
    if (!v.ok || !v.isWeightReps || hist.length === 0) return false;
    const setData = { weight: v.weight, actualReps: v.actualReps, setType: currentSet.setType, evidenceClass };
    return detectPR(setData, hist, exercise, 'kg').length > 0;
  }

  test.each([
    ['a heavier straight set, typed as text', { weight: '82.5', reps: 8, setType: 'straight' }],
    ['a lighter straight set', { weight: '70', reps: 8, setType: 'straight' }],
    ['more reps at the same weight', { weight: '80', reps: '9', setType: 'straight' }],
    ['a heavier myo-reps set (a cluster is never a record)', { weight: '90', reps: 8, setType: 'myo_reps' }],
    ['a heavier rest-pause set', { weight: '90', reps: 8, setType: 'rest_pause' }],
    ['a heavier drop set', { weight: '90', reps: 8, setType: 'dropset' }],
    ['an empty box', { weight: '', reps: 8, setType: 'straight' }],
  ])('%s: the offer and the log agree', (_name, currentSet) => {
    expect(offerSays(currentSet)).toBe(logSays(currentSet));
  });

  test('a ballistic set is never offered, as the log never awards it', () => {
    const set = { weight: '90', reps: 8, setType: 'straight' };
    expect(offerSays(set, bench, history, 'ballistic')).toBe(false);
    expect(logSays(set, bench, history, 'ballistic')).toBe(false);
  });

  test('an assistance machine inverts both alike (the exercise argument carries the load semantics)', () => {
    const assisted = { ...bench, loadSemantics: 'assisted' };
    const hist = [{ weight: 30, actualReps: 8, setType: 'straight' }];
    const lessHelp = { weight: '25', reps: 8, setType: 'straight' };
    const moreHelp = { weight: '35', reps: 8, setType: 'straight' };
    expect(offerSays(lessHelp, assisted, hist)).toBe(true);
    expect(logSays(lessHelp, assisted, hist)).toBe(true);
    expect(offerSays(moreHelp, assisted, hist)).toBe(false);
    expect(logSays(moreHelp, assisted, hist)).toBe(false);
  });

  test('no history, no offer (the first lift is never a record)', () => {
    expect(offerSays({ weight: '100', reps: 5, setType: 'straight' }, bench, [])).toBe(false);
  });

  test('a duration or distance exercise is never offered', () => {
    expect(offerSays({ weight: '500', reps: 60, setType: 'straight' }, { ...bench, exerciseType: 'distance' })).toBe(false);
  });
});
