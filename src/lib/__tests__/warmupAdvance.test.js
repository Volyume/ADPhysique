/**
 * warmupAdvance.test.js - LOC-832: generated warm-ups must not vanish.
 *
 * What this suite pins and why: "Add warm-up sets" lines the whole ramp up
 * as queued rows. Logging the first warm-up used to drop the rest, because
 * the logger's generic "a warm-up was logged, switch to the first working
 * set" step ran after the queue had loaded the next warm-up and overwrote
 * it (the entry became a working set, so the pending rows were hidden and
 * the queue was never read again). Pinned here: the queue advances one
 * outstanding warm-up at a time whatever was typed into the row being
 * logged, only the last warm-up hands the working entry back, a queue for
 * another exercise is never touched, the screen's generic switch stands
 * down while the queue owns the entry, and warm-ups stay out of working-set
 * counts, volume and the record check throughout.
 */
import fs from 'fs';
import path from 'path';
import { warmupRamp, advanceWarmupQueue } from '../warmupRamp';
import { countProgressSets } from '../workoutHelpers';
import { creditedMuscles } from '../volumeLogged';

const SCREEN = fs.readFileSync(
  path.join(__dirname, '../../screens/ActiveWorkoutScreen.js'),
  'utf8',
);

// The queue the card builds for a 125 kg barbell lift (handleAddWarmups).
function buildQueue(exerciseId = 'lat-pulldown') {
  const [, ...rest] = warmupRamp(112.5, { isBarbell: false });
  return {
    exerciseId,
    rows: rest.map((r) => ({ weight: r.weight, reps: r.reps })),
    resume: { weight: 112.5, reps: 8, isGhost: true },
  };
}

describe('advanceWarmupQueue', () => {
  test('a logged warm-up loads the next outstanding one and keeps the rest', () => {
    const queue = {
      exerciseId: 'x',
      rows: [{ weight: 85, reps: 3 }, { weight: 112.5, reps: 2 }],
      resume: { weight: 140, reps: 8, isGhost: false },
    };
    const step = advanceWarmupQueue(queue, 'x');
    expect(step.handled).toBe(true);
    expect(step.next).toEqual({ weight: 85, reps: 3 });
    expect(step.queue.rows).toEqual([{ weight: 112.5, reps: 2 }]);
    expect(step.queue.resume).toEqual(queue.resume);
  });

  test('the whole ramp is walked in order and only the last hands the working entry back', () => {
    let queue = {
      exerciseId: 'x',
      rows: [{ weight: 85, reps: 3 }, { weight: 112.5, reps: 2 }],
      resume: { weight: 140, reps: 8, isGhost: false },
    };
    const loaded = [];
    let step;
    for (let i = 0; i < 3; i += 1) {
      step = advanceWarmupQueue(queue, 'x');
      expect(step.handled).toBe(true);
      if (!step.next) break;
      loaded.push(step.next);
      queue = step.queue;
    }
    expect(loaded).toEqual([{ weight: 85, reps: 3 }, { weight: 112.5, reps: 2 }]);
    expect(step.next).toBeNull();
    expect(step.resume).toEqual({ weight: 140, reps: 8, isGhost: false });
    expect(step.queue).toBeNull();
  });

  test('editing the logged row never changes the rows still to come', () => {
    // The row being logged lives in the entry, not the queue: whatever the
    // user typed into it (55 -> 60) cannot reach the pending rows.
    const queue = buildQueue();
    const before = JSON.stringify(queue);
    advanceWarmupQueue(queue, queue.exerciseId);
    expect(JSON.stringify(queue)).toBe(before);
    const step = advanceWarmupQueue(queue, queue.exerciseId);
    expect(step.queue.rows).toHaveLength(queue.rows.length - 1);
  });

  test('a queue for another exercise, or none, is not handled', () => {
    expect(advanceWarmupQueue(null, 'x')).toEqual({ handled: false });
    expect(advanceWarmupQueue(buildQueue('a'), 'b')).toEqual({ handled: false });
  });
});

describe('the logger lets the queue own the entry (source guard)', () => {
  test('the generic warm-up to working-set switch stands down while the queue handles it', () => {
    expect(SCREEN).toMatch(/if \(currentSet\.setType === 'warmup' && !warmupAdvance\.handled\) \{\s*warmupHintSeenRef\.current = true;/);
  });

  test('the queue step runs off the same advance result', () => {
    expect(SCREEN).toMatch(/const warmupAdvance = isWarmupSet\s*\?\s*advanceWarmupQueue\(warmupQueue, exercise\?\.id \?\? null\)/);
    expect(SCREEN).toMatch(/\} else if \(warmupAdvance\.handled\) \{/);
  });

  test('a warm-up never reaches the record check', () => {
    expect(SCREEN).toMatch(/const prs = isWeightReps && !isWarmupSet && prHistory\.length > 0/);
  });
});

describe('warm-ups stay out of working-set counts and volume', () => {
  const session = [
    { setType: 'warmup', weight: 60, actualReps: 5 },
    { setType: 'warmup', weight: 85, actualReps: 3 },
    { setType: 'warmup', weight: 112.5, actualReps: 2 },
    { setType: 'straight', weight: 125, actualReps: 8 },
  ];

  test('progress counting sees only the working set', () => {
    expect(countProgressSets(session)).toBe(1);
    expect(countProgressSets(session.slice(0, 3))).toBe(0);
  });

  test('a warm-up credits no muscle, whatever its weight', () => {
    const exerciseMap = { 'lat-pulldown': { id: 'lat-pulldown', primaryMuscle: 'Back' } };
    for (const s of session.slice(0, 3)) {
      expect(creditedMuscles({ ...s, exerciseId: 'lat-pulldown' }, exerciseMap, new Map())).toHaveLength(0);
    }
  });
});
