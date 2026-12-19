/**
 * LOC-1197 (LOC-855 R116, R117, R250): outstanding warm-up sets stay available
 * until each is logged or the person explicitly skips them. Logging a working
 * set must not drop them: the next one loads as the entry and can be logged at
 * its own weight, the seeded working entry comes back after the last, and Skip
 * removes the queue. The sequence is driven through the same pure helpers the
 * logger calls, in the order it calls them; the wiring is pinned by source guards.
 */
const fs = require('fs');
const path = require('path');
const { advanceWarmupQueue, warmupAfterWorkingSet, lastSessionEntry, restoreWarmupQueue } = require('../warmupRamp');

const SCREEN = fs.readFileSync(path.join(__dirname, '../../screens/ActiveWorkoutScreen.js'), 'utf8');
const rows = [{ weight: 60, reps: 5 }, { weight: 80, reps: 3 }];
const seeded = { weight: 100, reps: 5 };

describe('warm-ups outstanding when a working set is logged', () => {
  test('the next outstanding warm-up loads as the entry, at its own weight and reps', () => {
    const after = warmupAfterWorkingSet({ exerciseId: 'sq', rows, resume: { weight: 1, reps: 1 } }, 'sq', seeded);
    expect(after.next).toEqual({ weight: 60, reps: 5 });
    expect(after.queue.rows).toEqual([rows[1]]);
  });

  test('the queue resume is the entry seeded after the working set, never the stale pre-ramp one', () => {
    const stale = { weight: 40, reps: 8, isGhost: true };
    const after = warmupAfterWorkingSet({ exerciseId: 'sq', rows, resume: stale }, 'sq', seeded);
    expect(after.queue.resume).toEqual({ weight: 100, reps: 5, isGhost: false });
  });

  test('a ghost resolver suggestion comes back as a ghost, not in typed ink', () => {
    const entry = { weight: 102.5, reps: 5, isGhost: true };
    const after = warmupAfterWorkingSet({ exerciseId: 'sq', rows: [rows[0]], resume: null }, 'sq', entry, entry);
    const done = advanceWarmupQueue(after.queue, 'sq');
    expect(done.resume).toMatchObject({ weight: 102.5, reps: 5, isGhost: true });
  });

  test('Use last session: the entry returns at last session numbers, the seed stays the resolver\'s', () => {
    const lc = { set: { weight: 95, actualReps: 6 } };
    const entry = lastSessionEntry(lc, false, 5);
    expect(entry).toEqual({ weight: '95', reps: 6, isGhost: false });
    const after = warmupAfterWorkingSet({ exerciseId: 'sq', rows: [rows[0]], resume: null }, 'sq', entry, seeded);
    const done = advanceWarmupQueue(after.queue, 'sq');
    expect(done.resume).toMatchObject({ weight: '95', reps: 6, isGhost: false, seed: { weight: 100, reps: 5 } });
    // the saved draft keeps the seed so a restore hands back the same entry
    expect(restoreWarmupQueue({ warmupQueue: after.queue }, 'sq').resume.seed).toEqual({ weight: 100, reps: 5 });
  });

  test('lastSessionEntry leaves weight empty for reps-only or timed work', () => {
    expect(lastSessionEntry({ set: { weight: 9, reps: 12 } }, true, 1)).toEqual({ weight: '', reps: 12, isGhost: false });
  });

  test('every outstanding warm-up can be logged in turn, then the seeded working entry returns', () => {
    const after = warmupAfterWorkingSet({ exerciseId: 'sq', rows, resume: null }, 'sq', seeded);
    const second = advanceWarmupQueue(after.queue, 'sq');
    expect(second).toMatchObject({ handled: true, next: rows[1] });
    const done = advanceWarmupQueue(second.queue, 'sq');
    expect(done).toMatchObject({ handled: true, next: null, resume: { weight: 100, reps: 5 } });
  });

  test('nothing is loaded when no warm-up is outstanding or the queue is for another exercise', () => {
    expect(warmupAfterWorkingSet({ exerciseId: 'sq', rows: [], resume: null }, 'sq', seeded)).toBeNull();
    expect(warmupAfterWorkingSet({ exerciseId: 'sq', rows, resume: null }, 'bp', seeded)).toBeNull();
    expect(warmupAfterWorkingSet(null, 'sq', seeded)).toBeNull();
  });

  test('the working-set log branch no longer clears the queue and hands it to the helper', () => {
    const branch = SCREEN.split("if (currentSet.setType !== 'warmup') {")[1].split('} else if (warmupAdvance.handled)')[0];
    expect(branch).not.toMatch(/setWarmupQueue\(null\)/);
    expect(branch).toMatch(/warmupAfterWorkingSet\(warmupQueue, exercise\?\.id \?\? null, nextWorkingEntry && \{ \.\.\.nextWorkingEntry, setType: currentSet\.setType \}, seededEntryRef\.current\)/);
    expect(branch).toMatch(/setWarmupQueue\(afterWorking\.queue\)/);
  });

  test('the queue is saved with the draft whatever the entry type', () => {
    expect(SCREEN).toMatch(/\.\.\.\(warmupQueue && warmupQueue\.exerciseId === exercise\.id/);
    const draft = { setType: 'straight', warmupQueue: { rows, resume: seeded } };
    expect(restoreWarmupQueue(draft, 'sq').rows).toEqual(rows);
  });
});

describe('the working set type comes back with the working entry', () => {
  test('a back-off set stays a back-off set after the late warm-ups', () => {
    const after = warmupAfterWorkingSet({ exerciseId: 'sq', rows: [rows[0]], resume: null }, 'sq', { ...seeded, setType: 'backoff' }, seeded);
    const done = advanceWarmupQueue(restoreWarmupQueue({ warmupQueue: after.queue }, 'sq'), 'sq');
    expect(done.resume.setType).toBe('backoff');
  });
  test('no set type is carried for a warm-up or when none was given (straight applies)', () => {
    const a = warmupAfterWorkingSet({ exerciseId: 'sq', rows: [rows[0]], resume: null }, 'sq', { ...seeded, setType: 'warmup' }, seeded);
    const b = warmupAfterWorkingSet({ exerciseId: 'sq', rows: [rows[0]], resume: null }, 'sq', seeded, seeded);
    expect(a.queue.resume.setType).toBeUndefined();
    expect(b.queue.resume.setType).toBeUndefined();
  });
  test('the hand-backs read the carried type, falling back to straight', () => {
    expect(SCREEN).toMatch(/setType: resume\.setType \|\| 'straight', isGhost: resume\.isGhost/);
    expect(SCREEN).toMatch(/setType: resume\.setType \|\| 'straight', isGhost: !!resume\.isGhost/);
  });
});

describe('a superset partner jump does not drop the outstanding warm-ups', () => {
  const branch = SCREEN.split("if (currentSet.setType !== 'warmup') {")[1].split('} else if (warmupAdvance.handled)')[0];
  test('the partner jump is decided before the hand-back and shared with the jump', () => {
    expect(SCREEN).toMatch(/let supersetPartnerIdx = -1;/);
    expect(SCREEN).toMatch(/pairIdx = supersetPartnerIdx;/);
  });
  test('when jumping, the queue is saved as the exercise draft and the partner entry is untouched', () => {
    const jump = branch.split('if (afterWorking && supersetPartnerIdx >= 0) {')[1].split('} else if (afterWorking) {')[0];
    expect(jump).toMatch(/AsyncStorage\.setItem\(draftKey/);
    expect(jump).toMatch(/warmupQueue: \{ rows: afterWorking\.queue\.rows, resume: afterWorking\.queue\.resume \}/);
    expect(jump).not.toMatch(/setCurrentSet|setWarmupQueue|seededEntryRef/);
  });
  test('the saved draft restores as the warm-up entry with its queue when the exercise is next shown', () => {
    const after = warmupAfterWorkingSet({ exerciseId: 'sq', rows, resume: null }, 'sq', { ...seeded, setType: 'backoff' }, seeded);
    const draft = JSON.parse(JSON.stringify({ workingCount: 1, weight: after.next.weight, reps: after.next.reps, setType: 'warmup', warmupQueue: after.queue }));
    const restored = restoreWarmupQueue(draft, 'sq');
    expect(restored.rows).toEqual([rows[1]]);
    expect(draft.weight).toBe(60);
    expect(restored.resume).toMatchObject({ weight: 100, reps: 5, setType: 'backoff' });
  });
});

describe('explicit skip removes the warm-ups', () => {
  const skip = SCREEN.split('function handleSkipWarmups() {')[1].split('\n  }\n')[0];
  test('Skip drops the queue and hands the working entry back', () => {
    expect(skip).toMatch(/setWarmupQueue\(null\)/);
    expect(skip).toMatch(/setType: 'straight'/);
  });
  test('Skip hands back the same seed as the advance hand-back (Use last session stays chosen, not untouched)', () => {
    // fails when Skip seeds from resume.weight/reps: the seed then equals the entry, which reads as untouched
    expect(skip).toMatch(/seededEntryRef\.current = resume\.seed\s*\?\s*\{ weight: resume\.seed\.weight, reps: resume\.seed\.reps \}/);
    const after = warmupAfterWorkingSet({ exerciseId: 'sq', rows: [rows[0]], resume: null }, 'sq', { weight: '95', reps: 6, isGhost: false }, seeded);
    const done = restoreWarmupQueue({ warmupQueue: after.queue }, 'sq');
    expect(done.resume.seed).toEqual(seeded);
    expect(done.resume.weight).not.toBe(done.resume.seed.weight);
  });
  // RE-PINNED (owner review on the phone, 19 Dec 2026): Skip warm-ups follows the warm-up action in the header's action
  // bar, shown only while warm-ups are lined up, with the same handler, testID and spoken label.
  test('Skip warm-ups is wired to its action bar button', () => {
    expect(SCREEN).toMatch(/warmupQueued\s*\?\s*\{ key: 'skip-warmups', title: 'Skip warm-ups', icon: 'play-skip-forward-outline', onPress: handleSkipWarmups, testID: 'volyume-btn-skip-warmups', accessibilityLabel: 'Skip the remaining warm-up sets' \}/);
  });
});

describe('the outstanding warm-ups are drawn above the working rows, not under a working entry', () => {
  test('pending warm-up rows only show while the entry is a warm-up', () => {
    expect(SCREEN).toMatch(/const warmupQueued = !!warmupQueue && warmupQueue\.exerciseId === \(exercise\?\.id \?\? null\) && isWarmupEntry;/);
  });
});
