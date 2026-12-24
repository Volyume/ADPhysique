/**
 * Bug hunt 2026-12-24 (logger). Source guards for what cannot be reached as
 * pure logic; the list work itself is in loggerSlots.workout.test.js.
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8').replace(/\r\n/g, '\n');
const SRC = read('screens/ActiveWorkoutScreen.js');
const fn = (name) => SRC.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n`))?.[0] ?? '';

test('the table is filled from the live store at once, never emptied while history loads', () => {
  const load = SRC.slice(SRC.indexOf('// Load previous performance and set defaults'), SRC.indexOf('async function loadHistoryReads()'));
  expect(load).not.toContain('setLoggedSets([]);');
  expect(SRC).toContain('setLoggedSets(liveSlotSets());');
  expect(SRC).toContain('const allLoggedForExercise = liveSlotSets();');
});

test('a set whose exercise is no longer on screen is filed by slot and stops there', () => {
  const log = fn('handleCompleteSet');
  expect(log).toContain('appendSetToSlot(list, slot, setData)');
  expect(log.indexOf('if (!stillOnSlot()) {')).toBeGreaterThan(log.indexOf('setPersisted = true;'));
  expect(log.indexOf('if (!stillOnSlot()) {')).toBeLessThan(log.indexOf('setCurrentExerciseIndex(pairIdx)'));
});

test.each(['finishCluster', 'finishPerSide'])('%s saves once per tap run and clears only what was stored', (name) => {
  const src = fn(name);
  expect(src).toMatch(/completeSetInFlightRef\.current\) return;/);
  expect(src).toContain('finally { completeSetInFlightRef.current = false; }');
  expect(src).toContain('onStored: () => { stored = true; }');
  expect(src).toMatch(/if \((!stored\) return|stored\) setPerSide\(null\))/);
});

test('Finish saves an open edit before it totals, and waits when the edit is refused', () => {
  const head = SRC.slice(SRC.indexOf('async function handleFinishWorkout()'), SRC.indexOf('const snapshotExercises'));
  expect(head).toContain('const saved = await handleSaveEditedSet();');
  expect(head).toContain('if (!saved) { setFinishingFlag(false); return; }');
  expect(SRC).toContain('const { sessionPRs: detectedPRs } = useAppStore.getState();');
});

test('Undo of a deleted set never files it under an exercise swapped in since', () => {
  expect(fn('restoreRemovedSet')).toContain('if (!isSameSlot(list[at], p)) return appendSetToSlot(list, p, p.set);');
});

test('the log-the-rest dialog converts the kilograms it holds', () => {
  expect(SRC).toContain('return `${showLoad(parseDecimalInput(e.weight), entryUnit)} for ${repsWord}`;');
});

test('a set that was really deleted is never put back when only the renumber failed', () => {
  const commit = fn('commitPendingDelete');
  expect(commit.indexOf('if (removed) return;')).toBeGreaterThan(-1);
  expect(commit.indexOf('if (removed) return;')).toBeLessThan(commit.indexOf('restoreRemovedSet(p);'));
});

test('planned exercise and set counts leave out exercises removed from the routine', () => {
  const db = read('lib/database.js');
  for (const name of ['getAllRoutineExerciseCounts', 'getAllRoutineSetCounts']) {
    const at = db.indexOf(`export async function ${name}(`);
    expect(db.slice(at, db.indexOf('\n}', at))).toContain('WHERE deleted_at IS NULL GROUP BY routine_id');
  }
});

test('the past-workout editor reads a decimal comma and saves once', () => {
  const edit = read('screens/SessionEditScreen.js');
  const stored = edit.slice(edit.indexOf('export function draftSetsToStored'), edit.indexOf('export function withTimeOfDay'));
  expect(stored.indexOf('parseDecimalInput(typed.weight)')).toBeLessThan(stored.indexOf("unit !== 'lbs'"));
  expect(edit).toContain('if (saving || savingRef.current) return;');
});
