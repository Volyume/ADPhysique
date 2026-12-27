/**
 * Source guards for fixes inside screens too large to mount here. Each pins the
 * cause, not the wording:
 *  - finishing early used the block's current week when the workout had none;
 *  - an empty workout left its row behind, and was thrown away without asking
 *    when its only sets were on a removed exercise;
 *  - archiving or restoring a plan failed silently;
 *  - a suggested food logged with no message and no Undo;
 *  - only Home re-read after a cloud pull;
 *  - a held weigh-in delete took a newer weigh-in with it;
 *  - Finish with an edit open called an untouched row an unlogged set;
 *  - "Log the remaining sets?" counted from set 1 whatever was logged;
 *  - Today dropped the person's chosen workout on its next re-read.
 */
import fs from 'fs';
import path from 'path';

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');
const between = (src, a, b) => {
  const i = src.indexOf(a);
  expect(i).toBeGreaterThan(-1);
  const j = src.indexOf(b, i + a.length);
  expect(j).toBeGreaterThan(i);
  return src.slice(i, j);
};

const WORKOUT = read('ActiveWorkoutScreen.js');

test('ended early resolves the workout\'s own stored week or none', () => {
  expect(WORKOUT).toMatch(/const endedEarlyWeekId = activeWorkout\?\.mesocycleWeekId \?\? null;/);
  expect(WORKOUT).not.toContain('progressionWeekId');
});

test('the silent discard checks the stored sets and removes the row', () => {
  const cancel = between(WORKOUT, 'async function handleCancelWorkout()', 'function confirmDiscard');
  expect(cancel).toMatch(/hasStoredSets\(activeWorkout\?\.id\)/);
  expect(cancel).toMatch(/!hasInProgressSetEntry\(\) && !stored/);
  expect(cancel).toMatch(/store\.endWorkout\(\);\s*removeEmptyWorkoutRow\(activeWorkout\?\.id\);/);
});

test('a record set that is deleted, edited down or retyped gives the earlier record back', () => {
  expect(WORKOUT.match(/reinstateEarlierRecord\(loggedSets\./g)).toHaveLength(3);
});

test('a failed archive, Undo or restore is said, and the list is read again', () => {
  const PLANS = read('PlansScreen.js');
  for (const scope of ['archivePlan', 'undoArchivePlan', 'restorePlan']) {
    const after = PLANS.slice(PLANS.indexOf(`logError('PlansScreen.${scope}'`)).slice(0, 400);
    expect(after).toMatch(/toast\.show\('Could not (archive|restore) that plan\. Please try again\.', \{ variant: 'error' \}\)/);
    expect(after).toMatch(/await loadData\(\);/);
  }
});

test('a suggested food gets the same message and Undo as any other', () => {
  // CHANGED BEHAVIOUR (founder ruling 26 Dec 2026): a suggested food is logged by the one "+" write, and the list stays open.
  const fn = between(read('FoodSearchScreen.js'), 'async function quickLogFood', 'async function writeItems');
  expect(between(read('FoodSearchScreen.js'), 'const food = suggestedFoodRow(item);', 'name="plus"')).toMatch(/onPress=\{\(\) => quickLogFood\(food\)\}/);
  expect(fn).toMatch(/const entryId = await logFoodEntry\(/);
  expect(fn).toMatch(/undoForAdd\(userId, \[entryId\]\)[\s\S]*variant: 'undo'[\s\S]*undoAdd\(undo\)/);
  expect(fn).not.toMatch(/goBack/);
  expect(read('FoodSearchScreen.js')).toMatch(/async function undoAdd\(undo\) \{\s*try \{\s*sayKept\(await undo\(\)\)/);
});

test('Nutrition and Coach read again when a cloud pull finishes', () => {
  expect(read('DiaryScreen.js')).toMatch(/useReloadOnPull\(\(\) => \{[\s\S]{0,300}load\(\)/);
  expect(read('YouScreen.js')).toMatch(/useReloadOnPull\(\(\) => setReloadKey/);
});

test('a held weigh-in delete skips a row saved again since', () => {
  const del = between(read('BodyMetricsScreen.js'), 'async function deleteEntry(entry)', 'commitDeleteRef.current = deleteEntry');
  expect(del.match(/if \(!isWeighInDeleteHeld\(id\)\)/g)).toHaveLength(2);
  expect(del).toMatch(/releaseWeighInDelete\(/);
});

test('Finish reads the unlogged entry once, before it saves an open edit', () => {
  const fn = between(WORKOUT, 'async function handleFinishWorkout()', '\n  }\n');
  expect(fn.match(/hasInProgressSetEntry\(\)/g)).toHaveLength(1);
  expect(fn.indexOf('const unloggedEntry = hasInProgressSetEntry();')).toBeLessThan(fn.indexOf('await handleSaveEditedSet()'));
});

test('the remaining sets are named by their own row numbers', () => {
  expect(WORKOUT).toContain('`set ${workingLogged + i + 1} at ${x}`');
});

test('a re-read of Today keeps the chosen workout', () => {
  const HOME = read('HomeScreen.js');
  expect(HOME).toMatch(/setSelectedWorkoutOverride\(\(pick\) => keepPickedWorkout\(pick,/);
  expect(HOME).toMatch(/setSelectedWorkoutOverride\(pickWorkout\(pick\)\)/);
});
