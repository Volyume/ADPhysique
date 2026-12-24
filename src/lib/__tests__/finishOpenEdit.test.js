/**
 * Finish with a logged set still open for editing (emulator walk, 24 Dec 2026): one run in three said "You also have an
 * unlogged set" although nothing new was typed. Saving the edit re-seeds the next row: the seed is written at once and
 * the row's own numbers a render later, so in between they differ without the lifter touching anything.
 */
import fs from 'fs';
import path from 'path';
import { entryDiffersFromSeeds } from '../workoutHelpers';

const SRC = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'ActiveWorkoutScreen.js'), 'utf8');
const between = (a, b) => SRC.slice(SRC.indexOf(a), SRC.indexOf(b, SRC.indexOf(a)));

describe('entryDiffersFromSeeds', () => {
  const drawn = { weight: 60, reps: 8 };
  const reseeded = { weight: 62.5, reps: 8 };
  test('the row as drawn, with a newer seed already written, is untouched', () => {
    expect(entryDiffersFromSeeds({ weight: 60, reps: 8 }, [drawn, reseeded])).toBe(false);
  });
  test('the row after the new seed is drawn is untouched', () => {
    expect(entryDiffersFromSeeds({ weight: 62.5, reps: 8 }, [reseeded, reseeded])).toBe(false);
  });
  test('a typed weight or typed reps still counts', () => {
    expect(entryDiffersFromSeeds({ weight: '65', reps: 8 }, [drawn, reseeded])).toBe(true);
    expect(entryDiffersFromSeeds({ weight: 60, reps: 9 }, [drawn, reseeded])).toBe(true);
  });
  test('text and number are the same weight', () => {
    expect(entryDiffersFromSeeds({ weight: '60', reps: 8 }, [drawn])).toBe(false);
  });
});

describe('the open edit at Finish', () => {
  test('the save and the changed check read the latest typed value, not the last render', () => {
    expect(between('async function handleSaveEditedSet()', 'setSaving(true)')).toContain('value: latestEdit,');
    expect(between('function editIsDirty()', '// Leaving an edit saves it')).toContain('const latestEdit = editValueRef.current;');
  });
  test('a Finish while the edit is being saved waits for it and then runs, instead of being dropped', () => {
    const finish = between('async function handleFinishWorkout()', 'const unloggedEntry');
    const wait = finish.indexOf('finishAfterEditRef.current = true; return;');
    expect(wait).toBeGreaterThan(-1);
    expect(wait).toBeLessThan(finish.indexOf('if (saving) return;'));
    expect(SRC).toMatch(/if \(!finishAfterEditRef\.current \|\| saving \|\| savingEditRef\.current\) return;\s*finishAfterEditRef\.current = false;\s*finishRef\.current\?\.\(\);/);
  });
});
