/**
 * loggingFaults.loc860.test.js - LOC-860 (LOC-855 piece 3): the warm-up and
 * logged-value faults in the workout logger.
 *
 * What this suite pins and why. Each block fails on main 541118a9e and passes
 * on the candidate:
 *  - warm-ups: the overflow "Warm-up sets" sheet loaded the picked row alone,
 *    so logging it dropped the rest of the ramp and went straight to working
 *    sets. Both entry points now load through loadWarmupRamp, which queues the
 *    rows after the picked one. Three warm-ups, first completed: two remain
 *    and the active one is the second. Warm-ups stay out of working-set
 *    counts, volume, progression and personal-best inputs.
 *  - F-180: an untouched suggestion cannot be logged without the lifter
 *    confirming or changing it; a range such as "6-10" is never read as a
 *    logged number.
 *  - F-169: a deload or reduction target RIR is never stored as the lifter's.
 *  - F-171: a per-side set stores its one rep count as left and right reps.
 *  - F-177: a heavier weight at fewer reps is not a heaviest-weight record.
 *  - F-179: a swap keeps the sets already logged, with their weights.
 */
import fs from 'fs';
import path from 'path';
import {
  warmupRamp, advanceWarmupQueue, loadWarmupRamp, restoreWarmupQueue, rampResume,
} from '../warmupRamp';
import {
  validateSetEntryValue, suggestionNeedsConfirmation, entryIsLifterInput, slotAllSets, swapExerciseInSlot,
  shouldConfirmBeforeFinish, missedExercises, countProgressSets, swapCarryWeight,
} from '../workoutHelpers';
import { loggedSetFields, editedSetFields } from '../loggedSetFields';
import { detectPR } from '../algorithms';
import { creditedMuscles } from '../volumeLogged';

const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');
const SCREEN = read('screens', 'ActiveWorkoutScreen.js');
const SHEETS = read('components', 'workout', 'session', 'SessionSheets.js');

describe('warm-ups: the ramp stays lined up whichever way it is started', () => {
  // 24 Dec 2026, on the emulator: "Smart warm-up" tapped before the boxes were filled handed back an empty set 1.
  test('a ramp started before the boxes were filled hands back the suggestion it was built towards, never a blank set', () => {
    const coach = { weight: 30, repsTarget: 11 };
    expect(rampResume({ weight: '', reps: 10 }, coach)).toEqual({ weight: 30, reps: 11, isGhost: true });
    expect(rampResume({ weight: 27.5, reps: 9, isGhost: false }, coach)).toEqual({ weight: 27.5, reps: 9, isGhost: false });
    expect(rampResume({ weight: 0, reps: 9 }, coach)).toEqual({ weight: 0, reps: 9, isGhost: false });
    expect(rampResume({ weight: '', reps: 10 }, null)).toEqual({ weight: '', reps: 10, isGhost: false });
    expect(SCREEN).toMatch(/return rampResume\(currentSet, setTableKind === 'weight_reps' \? prescriptions\[0\] : null\)/);
  });

  const resume = { weight: 112.5, reps: 8, isGhost: true };
  const ramp = warmupRamp(112.5, { isBarbell: false });

  test('a three-row ramp: row one loads and two stay outstanding; logging it loads the second', () => {
    expect(ramp).toHaveLength(3);
    const loaded = loadWarmupRamp({ exerciseId: 'sq', rows: ramp, index: 0, resume });
    expect(loaded.entry).toEqual({ weight: ramp[0].weight, reps: ramp[0].reps });
    expect(loaded.queue.rows).toHaveLength(2);
    const step = advanceWarmupQueue(loaded.queue, 'sq');
    expect(step.handled).toBe(true);
    expect(step.next).toEqual({ weight: ramp[1].weight, reps: ramp[1].reps });
    expect(step.queue.rows).toEqual([{ weight: ramp[2].weight, reps: ramp[2].reps }]);
  });

  test('a row picked from the sheet queues the rows after it and skips the ones before it', () => {
    const second = loadWarmupRamp({ exerciseId: 'sq', rows: ramp, index: 1, resume });
    expect(second.entry.weight).toBe(ramp[1].weight);
    expect(second.skipped).toBe(1);
    expect(second.queue.rows).toEqual([{ weight: ramp[2].weight, reps: ramp[2].reps }]);
    const last = loadWarmupRamp({ exerciseId: 'sq', rows: ramp, index: 2, resume });
    expect(last.queue.rows).toEqual([]);
    expect(advanceWarmupQueue(last.queue, 'sq')).toMatchObject({ handled: true, next: null, resume });
  });

  test('the whole ramp is walked in order and the working entry comes back at the end', () => {
    let { queue } = loadWarmupRamp({ exerciseId: 'sq', rows: ramp, index: 0, resume });
    const seen = [];
    for (;;) {
      const step = advanceWarmupQueue(queue, 'sq');
      if (!step.next) { expect(step.resume).toEqual(resume); break; }
      seen.push(step.next.weight);
      queue = step.queue;
    }
    expect(seen).toEqual([ramp[1].weight, ramp[2].weight]);
  });

  test('without a working entry to hand back the later rows are still queued, and after the last the logger switches itself', () => {
    // The entry was set to Warm-up by the lifter, so there is no working entry
    // to hand back. Picking row one must still keep rows two and three.
    const loaded = loadWarmupRamp({ exerciseId: 'sq', rows: ramp, index: 0, resume: null });
    expect(loaded.queue.rows).toHaveLength(2);
    expect(loaded.queue.resume).toBeNull();
    const second = advanceWarmupQueue(loaded.queue, 'sq');
    expect(second).toMatchObject({ handled: true, next: { weight: ramp[1].weight } });
    const third = advanceWarmupQueue(second.queue, 'sq');
    expect(third).toMatchObject({ handled: true, next: { weight: ramp[2].weight } });
    // spent, nothing to hand back: unhandled, so the logger's own switch runs
    expect(advanceWarmupQueue(third.queue, 'sq')).toEqual({ handled: false, queueSpent: true });
    expect(loadWarmupRamp({ exerciseId: 'sq', rows: ramp, index: 9, resume })).toBeNull();
    expect(loadWarmupRamp({ exerciseId: 'sq', rows: [], resume })).toBeNull();
  });

  test('a saved draft with no working entry to hand back restores its ramp', () => {
    const draft = { setType: 'warmup', warmupQueue: { rows: [{ weight: 60, reps: 5 }], resume: null } };
    expect(restoreWarmupQueue(draft, 'sq')).toEqual({ exerciseId: 'sq', rows: [{ weight: 60, reps: 5 }], resume: null });
    expect(restoreWarmupQueue({ setType: 'warmup', warmupQueue: { rows: [], resume: 'x' } }, 'sq')).toBeNull();
  });

  // RE-POINTED (slice W, 2026-12-18): the ramp sheet is gone, so the card action is the only route and no sheet can set a lone
  // warm-up either.
  test('source: the card action loads through loadWarmupRows, and no sheet sets a lone warm-up', () => {
    expect(SCREEN).toMatch(/function loadWarmupRows\(/);
    expect(SCREEN).toMatch(/loadWarmupRows\(rows, 0\)/);
    expect(SHEETS).not.toMatch(/loadWarmupRows/);
    expect(/setType: 'warmup'/.test(SHEETS)).toBe(false);
  });
  test('a restored ramp keeps an empty warm-up the lifter lined up, and still refuses a malformed one', () => {
    const ok = restoreWarmupQueue({ setType: 'warmup', warmupQueue: { rows: [{ weight: 40, reps: 5 }, { weight: '', reps: '' }], resume: null } }, 'sq');
    expect(ok.rows).toEqual([{ weight: 40, reps: 5 }, { weight: '', reps: '' }]);
    expect(restoreWarmupQueue({ setType: 'warmup', warmupQueue: { rows: [{ weight: '', reps: 5 }], resume: null } }, 'sq')).toBeNull();
  });
});

describe('warm-ups stay out of volume, progression and personal-best inputs', () => {
  const session = [
    { setType: 'warmup', weight: 45, actualReps: 5 },
    { setType: 'warmup', weight: 67.5, actualReps: 3 },
    { setType: 'straight', weight: 112.5, actualReps: 8 },
  ];

  test('working-set count and volume credit ignore them', () => {
    expect(countProgressSets(session)).toBe(1);
    const exerciseMap = { sq: { id: 'sq', primaryMuscle: 'Quads' } };
    for (const s of session.slice(0, 2)) {
      expect(creditedMuscles({ ...s, exerciseId: 'sq' }, exerciseMap, new Map())).toHaveLength(0);
    }
  });

  test('progression never picks a warm-up (livePrescription eligibility)', () => {
    const src = read('lib', 'livePrescription.js');
    expect(src).toMatch(/NEVER_ELIGIBLE_TYPES = new Set\(\['warmup'/);
  });

  test('the screen compares a new set only with working sets and never runs the check for a warm-up', () => {
    expect(SCREEN).toMatch(/\.\.\.priorSets\.filter\(isWorkingSetRow\)/);
    expect(SCREEN).toMatch(/\.\.\.loggedSets\.filter\(isWorkingSetRow\)/);
    expect(SCREEN).toMatch(/isWeightReps && !isWarmupSet && prHistory\.length > 0/);
  });
});

describe('F-180: a suggestion is never logged without the lifter', () => {
  const lastWorking = { weight: 100, actualReps: 8, setType: 'straight' };

  test('an untouched suggestion that is not the lifter\'s own last set needs confirming', () => {
    expect(suggestionNeedsConfirmation({ entry: { weight: 100, reps: 8, isGhost: true }, lastWorking: null })).toBe(true);
    expect(suggestionNeedsConfirmation({ entry: { weight: 102.5, reps: 8, isGhost: true }, lastWorking })).toBe(true);
    expect(suggestionNeedsConfirmation({ entry: { weight: 100, reps: 9, isGhost: true }, lastWorking })).toBe(true);
  });

  test('typed or confirmed numbers log at once, and so does a repeat of the lifter\'s own last set', () => {
    expect(suggestionNeedsConfirmation({ entry: { weight: 102.5, reps: 8, isGhost: false }, lastWorking })).toBe(false);
    expect(suggestionNeedsConfirmation({ entry: { weight: '100', reps: '8', isGhost: true }, lastWorking })).toBe(false);
    expect(suggestionNeedsConfirmation({ entry: null, lastWorking })).toBe(false);
  });

  test('an entry still equal to the seed needs confirming however its producer flagged it (seed-based, not isGhost)', () => {
    const seed = { weight: 40, reps: 8 };
    // the generic warm-up to working-set switch: isGhost false, warm-up weight, prescribed reps
    expect(suggestionNeedsConfirmation({ entry: { weight: 40, reps: 8, setType: 'straight', isGhost: false }, seed, lastWorking: null })).toBe(true);
    // a carried weight with prescribed reps (circuit station, ballistic, first exposure): flag unset
    expect(suggestionNeedsConfirmation({ entry: { weight: 40, reps: 8 }, seed, lastWorking: { weight: 30, actualReps: 8 } })).toBe(true);
    // changed by the lifter: no longer the seed
    expect(suggestionNeedsConfirmation({ entry: { weight: 42.5, reps: 8 }, seed, lastWorking: null })).toBe(false);
    expect(suggestionNeedsConfirmation({ entry: { weight: 40, reps: 7 }, seed, lastWorking: null })).toBe(false);
  });

  test('the ruled one-tap cases stay one tap: an exact repeat, a warm-up row, numbers already confirmed', () => {
    const seed = { weight: 100, reps: 8 };
    expect(suggestionNeedsConfirmation({ entry: { weight: 100, reps: 8 }, seed, lastWorking })).toBe(false);
    expect(suggestionNeedsConfirmation({ entry: { weight: 40, reps: 5, setType: 'warmup' }, seed: { weight: 40, reps: 5 }, lastWorking: null })).toBe(false);
    expect(suggestionNeedsConfirmation({ entry: { weight: 40, reps: 8 }, seed: { weight: 40, reps: 8 }, lastWorking: null, confirmed: { weight: 40, reps: 8 } })).toBe(false);
    // a confirmation for other numbers does not carry over
    expect(suggestionNeedsConfirmation({ entry: { weight: 40, reps: 8 }, seed: { weight: 40, reps: 8 }, lastWorking: null, confirmed: { weight: 40, reps: 9 } })).toBe(true);
  });

  test('a prescribed range is refused as reps or weight, never read as its first number', () => {
    const exercise = { exerciseType: 'weight_reps', equipment: 'Barbell' };
    expect(validateSetEntryValue({ value: { reps: '6-10', weight: '60' }, exercise })).toMatchObject({ ok: false, title: 'Reps needed' });
    expect(validateSetEntryValue({ value: { reps: '6 – 10', weight: '60' }, exercise }).ok).toBe(false);
    expect(validateSetEntryValue({ value: { reps: 8, weight: '60-80' }, exercise })).toMatchObject({ ok: false, title: 'Weight needed' });
    expect(validateSetEntryValue({ value: { reps: '8', weight: '60' }, exercise })).toMatchObject({ ok: true, actualReps: 8, weight: 60 });
  });

  test('one answer to "is this the lifter\'s input": differs from the seed, or confirmed; the ghost flag alone never makes it theirs', () => {
    const seed = { weight: 40, reps: 8 };
    // An untouched seed is not input whatever the flag says (flag false, unset, true).
    expect(entryIsLifterInput({ entry: { weight: 40, reps: 8, isGhost: false }, seed })).toBe(false);
    expect(entryIsLifterInput({ entry: { weight: '40', reps: 8 }, seed })).toBe(false);
    expect(entryIsLifterInput({ entry: { weight: 40, reps: 8, isGhost: true }, seed })).toBe(false);
    // Changed from the seed is input, unless it is still flagged as the app's ghost.
    expect(entryIsLifterInput({ entry: { weight: 42.5, reps: 8, isGhost: false }, seed })).toBe(true);
    expect(entryIsLifterInput({ entry: { weight: 40, reps: 9 }, seed })).toBe(true);
    expect(entryIsLifterInput({ entry: { weight: 42.5, reps: 8, isGhost: true }, seed })).toBe(false);
    // Confirmed or typed exactly these numbers is input, for other numbers it is not.
    expect(entryIsLifterInput({ entry: { weight: 40, reps: 8 }, seed, confirmed: { weight: 40, reps: 8 } })).toBe(true);
    expect(entryIsLifterInput({ entry: { weight: 40, reps: 8 }, seed, confirmed: { weight: 40, reps: 9 } })).toBe(false);
    // No seed to compare with is unknown, which counts as theirs (as entry_typed's null does).
    expect(entryIsLifterInput({ entry: { weight: 40, reps: 8 } })).toBe(true);
    expect(entryIsLifterInput({ entry: null, seed })).toBe(false);
  });

  test('source: the set draft asks the same question as the confirming tap, and a warm-up row keeps its ramp draft', () => {
    expect(SCREEN).toMatch(/const lifterInput = currentSet\?\.setType === 'warmup' \|\| entryIsLifterInput\(\{/);
    expect(SCREEN).toMatch(/const hasValue = lifterInput && \(noWeight/);
    expect(SCREEN).not.toMatch(/const hasValue = !currentSet\?\.isGhost/);
  });

  // Owner order 19 Dec 2026 (one-tap logging): the on-screen tick no longer asks first, so Done logs the suggested numbers
  // (stored as not typed). The lock-screen "Log set" action keeps refusing a ghost: it still reads entryNeedsConfirmation.
  test('source: the tick logs a suggestion in one tap, and the notification still refuses a ghost', () => {
    expect(SCREEN).toMatch(/function completeSetPress\(_confirmed\) \{\s*if \(saving\) return;\s*\/\/ R4/);
    expect(SCREEN).not.toMatch(/function completeSetPress[\s\S]{0,200}entryNeedsConfirmation\(\)/);
    expect(SCREEN).toMatch(/seed: seededEntryRef\.current,\s*lastWorking:/);
    expect(SCREEN).toMatch(/currentSetGhostRef\.current = !!currentSet\?\.isGhost \|\| entryNeedsConfirmation\(\);/);
    expect(SCREEN).toMatch(/return completeSetPress\(true\);/);
    expect(SCREEN).toMatch(/if \(currentSetGhostRef\.current\) return;/);
  });
});

describe('F-169: a prescribed RIR is never stored as the lifter\'s', () => {
  test('a seeded target is not a logged rir; only a lifter-given one is', () => {
    expect(loggedSetFields({ entry: { rir: 3, targetRir: 3 } }).rir).toBeNull();
    expect(loggedSetFields({ entry: { rir: 3 } }).rir).toBeNull();
    expect(loggedSetFields({ entry: { rir: 2, rirSource: 'lifter' } }).rir).toBe(2);
    expect(loggedSetFields({}).rir).toBeNull();
  });

  test('source: the deload and reduction seeds go to targetRir and the save reads loggedSetFields', () => {
    expect(/seeded\.rir\s*=/.test(SCREEN)).toBe(false);
    expect(SCREEN).toMatch(/seeded\.targetRir = deloadRirSeed/);
    expect(SCREEN).toMatch(/seeded\.targetRir = localAuthored\.rirTarget/);
    expect(/rir: currentSet\.rir (!= null|\?\? null)/.test(SCREEN)).toBe(false);
    expect(SCREEN.match(/rir: performed\.rir/g)).toHaveLength(2);
  });
});

describe('F-171: a per-side set stores both sides', () => {
  test('one prescribed count becomes both columns; a normal set stores neither', () => {
    expect(loggedSetFields({ sideReps: 9 })).toMatchObject({ leftReps: 9, rightReps: 9 });
    expect(loggedSetFields({ sideReps: null })).toMatchObject({ leftReps: null, rightReps: null });
    expect(loggedSetFields({ sideReps: 0 })).toMatchObject({ leftReps: null, rightReps: null });
  });

  test('editing a per-side set moves both sides with the edited count; a normal set gains none', () => {
    expect(editedSetFields({ set: { leftReps: 10, rightReps: 10 }, weight: 40, actualReps: 8 }))
      .toEqual({ weight: 40, actualReps: 8, leftReps: 8, rightReps: 8 });
    expect(editedSetFields({ set: { left_reps: 10, right_reps: 10 }, weight: 40, actualReps: '7' }))
      .toMatchObject({ leftReps: 7, rightReps: 7 });
    expect(editedSetFields({ set: { leftReps: null, rightReps: null }, weight: 40, actualReps: 8 }))
      .toEqual({ weight: 40, actualReps: 8 });
    expect(editedSetFields({ set: { id: 's' }, weight: 40, actualReps: 8 })).toEqual({ weight: 40, actualReps: 8 });
  });

  test('source: the edit save writes the helper\'s fields to the database, the store and the screen', () => {
    expect(SCREEN).toMatch(/const editedFields = editedSetFields\(\{ set: editingSet, weight, actualReps \}\);/);
    expect(SCREEN).toMatch(/updateWorkoutSet\(editingSet\.id, editedFields\)/);
    expect(SCREEN).toMatch(/updateSetInCurrentExercise\(editingSet\.id, editedFields\)/);
  });

  test('source: finishing the pair passes its count and both writes use it', () => {
    expect(SCREEN).toMatch(/sideReps: perSide\.reps,/);
    // tick-all logs a per-side row the same way, so it writes both sides too
    expect(SCREEN).toMatch(/actualReps: reps,\s*sideReps: reps,/);
    expect(SCREEN.match(/leftReps: performed\.leftReps/g)).toHaveLength(2);
    expect(/leftReps: null/.test(SCREEN)).toBe(false);
  });
});

describe('F-177: heaviest weight needs the reps to match the previous heaviest set', () => {
  const history = [{ weight: 90, actualReps: 12 }, { weight: 80, actualReps: 12 }];
  const types = (set) => detectPR(set, history, { id: 'e' }, 'kg').map((p) => p.type);

  test('a heavier single or low-rep set is not a heaviest-weight record', () => {
    expect(types({ weight: 100, actualReps: 1 })).not.toContain('heaviest_weight');
    expect(types({ weight: 92.5, actualReps: 10 })).not.toContain('heaviest_weight');
  });

  test('a heavier weight at the same or more reps still is', () => {
    expect(types({ weight: 92.5, actualReps: 12 })).toContain('heaviest_weight');
    expect(types({ weight: 95, actualReps: 13 })).toContain('heaviest_weight');
  });

  test('the other two records are unchanged', () => {
    expect(types({ weight: 90, actualReps: 13 })).toContain('most_reps_at_weight');
    expect(types({ weight: 100, actualReps: 12 })).toContain('1rm_estimate');
  });

  test('with no history the engine still reports the baseline (the screen routes it to first lift)', () => {
    expect(detectPR({ weight: 60, actualReps: 1 }, [], { id: 'e' }, 'kg').map((p) => p.type)).toContain('heaviest_weight');
  });
});

describe('F-179: a swap keeps what was already logged', () => {
  const bench = { id: 'bench', name: 'Bench press', exerciseType: 'weight_reps' };
  const incline = { id: 'incline', name: 'Incline press', exerciseType: 'weight_reps' };
  const logged = [
    { id: 's1', weight: 60, actualReps: 8, setType: 'straight' },
    { id: 's2', weight: 60, actualReps: 7, setType: 'straight' },
  ];
  const slot = { exercise: bench, routineExercise: { id: 'r1' }, sets: logged };

  test('the new exercise starts empty and the old sets stay on the slot with their weights', () => {
    const next = swapExerciseInSlot(slot, { exercise: incline, routineExercise: { id: 'r1' } });
    expect(next.exercise).toBe(incline);
    expect(next.sets).toEqual([]);
    expect(next.swappedOutSets).toEqual([{ exercise: bench, sets: logged }]);
    expect(slotAllSets(next).map((s) => s.weight)).toEqual([60, 60]);
  });

  test('a second swap keeps both earlier groups; a swap with nothing logged adds nothing', () => {
    const once = swapExerciseInSlot(slot, { exercise: incline, routineExercise: {} });
    const twice = swapExerciseInSlot({ ...once, sets: [{ id: 's3', weight: 50, actualReps: 10 }] }, { exercise: bench, routineExercise: {} });
    expect(twice.swappedOutSets.map((g) => g.exercise.id)).toEqual(['bench', 'incline']);
    expect(slotAllSets(twice)).toHaveLength(3);
    expect(swapExerciseInSlot({ exercise: bench, sets: [] }, { exercise: incline }).swappedOutSets).toEqual([]);
  });

  test('a slot with only swapped-out sets is not empty: finish and discard counts see it', () => {
    const next = swapExerciseInSlot(slot, { exercise: incline, routineExercise: {} });
    expect(missedExercises([next])).toEqual([]);
    expect(shouldConfirmBeforeFinish([next])).toBe(false);
    expect(shouldConfirmBeforeFinish([{ exercise: incline, sets: [] }])).toBe(true);
  });

  test('the weight carries over: the last working set, else the entry, never a warm-up', () => {
    expect(swapCarryWeight({ loggedSets: [...logged, { weight: 20, setType: 'warmup' }], entry: { weight: 70 } })).toBe(60);
    expect(swapCarryWeight({ loggedSets: [{ weight: 20, setType: 'warmup' }], entry: { weight: '72.5' } })).toBe(72.5);
    expect(swapCarryWeight({ loggedSets: [], entry: { weight: '' } })).toBeNull();
    expect(swapCarryWeight({})).toBeNull();
  });

  test('source: the carried weight is dropped once a set is logged, and when another exercise loads', () => {
    expect(SCREEN).toMatch(/setPersisted = true;\s*loggedTouchRef\.current = tickTouchRef\.current;\s*tickTouchRef\.current = null;\s*\/\/ The swap's carried weight has done its job once a set is logged, and\s*\/\/ so has the confirmation of the numbers that were just logged\.\s*swapCarryRef\.current = null;\s*confirmedSuggestionRef\.current = null;/);
    expect(SCREEN).toMatch(/swapCarryRef\.current\.exerciseId !== exercise\.id\) swapCarryRef\.current = null;/);
  });

  test('source: the swap goes through swapExerciseInSlot and the kept sets show as a read-only line', () => {
    // RE-PINNED (lead's ruling, 24 Dec 2026): through swapInList, which uses swapExerciseInSlot in place and splits once sets are logged.
    expect(SCREEN).toMatch(/swapInList\(workoutExercises, currentExerciseIndex, \{[\s\S]{0,300}swapInSlot: swapExerciseInSlot,/);
    expect(SCREEN).toMatch(/volyume-swapped-out-line/);
    expect(/routineExercise: carriedRoutineEx,\s*sets: \[\],/.test(SCREEN)).toBe(false);
    // sibling in-memory readers of a slot's sets (finish, discard, time-crunch skip, ended-early; removal of a swapped slot is already excluded by _userAdded)
    expect(SCREEN).toMatch(/slotAllSets\(updated\[i\]\)\.length === 0/);
    // RE-POINTED (LOC-1349): LOC-1118 moved the performed/unperformed split into classifyFinish, which counts slotAllSets.
    expect(SCREEN).toMatch(/classifyFinish\(snapshotExercises\)/);
    expect(fs.readFileSync(path.resolve(__dirname, '../workoutHelpers.js'), 'utf8')).toMatch(/slots\.filter\(\(e\) => slotAllSets\(e\)\.length > 0\)/);
    expect(SCREEN).toMatch(/const memorySets = snapshotExercises\.flatMap\(e => slotAllSets\(e\)\)/);
    expect(SCREEN).toMatch(/\(st\.workoutExercises \|\| \[\]\)\.reduce\(\(sum, e\) => sum \+ slotAllSets\(e\)\.length/);
  });
});
