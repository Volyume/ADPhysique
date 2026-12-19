/**
 * manualWarmup.test.js - brief section 5: an individual, empty warm-up set.
 *
 * Pins: "Add warm-up set" starts ONE empty row (no weight or reps suggested),
 * keeps the working entry to hand back, can be repeated and removed, never
 * takes a working-set position or number, and the optional ramp is not
 * compulsory (nothing generates warm-ups unless asked for).
 */
import fs from 'fs';
import path from 'path';
import { startManualWarmup, advanceWarmupQueue } from '../warmupRamp';
import { renumberSetsByKind, setNumberForKind, countProgressSets } from '../workoutHelpers';

const SCREEN = fs.readFileSync(path.join(__dirname, '../../screens/ActiveWorkoutScreen.js'), 'utf8');

describe('startManualWarmup', () => {
  test('starts one empty warm-up and keeps the working entry to hand back', () => {
    const started = startManualWarmup({ weight: 100, reps: 8, setType: 'straight', isGhost: true }, 'bench');
    expect(started.entry).toEqual({ weight: '', reps: '' });
    expect(started.queue).toEqual({
      exerciseId: 'bench',
      rows: [],
      resume: { weight: 100, reps: 8, isGhost: true },
    });
  });

  test('logging it returns the working entry; skipping has the same queue to restore from', () => {
    const { queue } = startManualWarmup({ weight: 100, reps: 8 }, 'bench');
    const step = advanceWarmupQueue(queue, 'bench');
    expect(step.handled).toBe(true);
    expect(step.next).toBeNull();
    expect(step.resume).toEqual({ weight: 100, reps: 8, isGhost: false });
  });

  test('an entry that is already a warm-up has nothing to add', () => {
    expect(startManualWarmup({ weight: '', reps: '', setType: 'warmup' }, 'bench')).toBeNull();
    expect(startManualWarmup(null, 'bench')).toBeNull();
  });

  test('any number can be added, one at a time', () => {
    let entry = { weight: 100, reps: 8, setType: 'straight' };
    for (let i = 0; i < 4; i += 1) {
      const started = startManualWarmup(entry, 'bench');
      expect(started).not.toBeNull();
      entry = { ...started.entry, setType: 'straight' }; // logged, working entry handed back
    }
  });
});

describe('warm-up numbering', () => {
  const sets = [
    { id: 'a', setType: 'warmup' }, { id: 'b', setType: 'warmup' }, { id: 'c', setType: 'warmup' },
    { id: 'd', setType: 'straight' }, { id: 'e', setType: 'straight' }, { id: 'f', setType: 'straight' },
  ];
  test('warm-ups number among themselves and never move the working sets', () => {
    expect(renumberSetsByKind(sets).map((s) => s.setNumber)).toEqual([1, 2, 3, 1, 2, 3]);
    expect(countProgressSets(sets)).toBe(3);
    expect(setNumberForKind(sets, false)).toBe(4);
  });
  test('removing a warm-up renumbers the remaining warm-ups only', () => {
    const left = sets.filter((s) => s.id !== 'b');
    expect(renumberSetsByKind(left).map((s) => s.setNumber)).toEqual([1, 2, 1, 2, 3]);
    expect(countProgressSets(left)).toBe(3);
  });
  test('working out with none leaves the working numbering alone', () => {
    const none = sets.filter((s) => s.setType !== 'warmup');
    expect(renumberSetsByKind(none).map((s) => s.setNumber)).toEqual([1, 2, 3]);
  });
});

describe('the logger wiring', () => {
  // RE-POINTED (slice W, 2026-12-18): was "the exercise menu offers Add warm-up set". The menu row is gone; the one action above
  // the table does both jobs (the ramp when there is one, else one empty warm-up).
  test('the exercise menu no longer has a warm-up row; the one card action lines up the ramp or one empty warm-up', () => {
    expect(SCREEN).not.toMatch(/key: 'add-warmup-set'/);
    expect(SCREEN).toMatch(/startManualWarmup\(currentSet, exercise\.id\)/);
    // RE-PINNED (owner review on the phone, 19 Dec 2026): the one action is a button of the header's action bar.
    expect(SCREEN).toMatch(/canAddWarmups\s*\?\s*\{\s*key: 'warmup',/);
    expect(SCREEN).toMatch(/handleAddManualWarmup\(\);\s*toast\.show/);
  });
});
