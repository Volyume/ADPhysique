/**
 * LOC-1210 round 4 (reviewer finding, F-174). A stored load never goes through display rounding (0.1 lb) and back
 * (0.001 kg) without an edit: an untouched 100 kg set must save as exactly 100, not 100.017.
 */
const fs = require('fs');
const path = require('path');
const { kgToEntryText, entryTextToKg, entryTextToStoredKg } = require('../../lib/gymLoad');
const { planSetChanges, draftFromRows } = require('../../lib/sessionCorrection');

const SRC = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

describe('entryTextToStoredKg keeps untouched loads exact', () => {
  test.each([100, 60, 82.5])('%s kg opened and saved untouched stays exact for a pound user', (kg) => {
    const text = kgToEntryText(kg, 'lbs');
    expect(entryTextToStoredKg(text, 'lbs', kg)).toBe(kg);
  });
  test('the old round trip does change the load (the defect)', () => {
    expect(entryTextToKg(kgToEntryText(100, 'lbs'), 'lbs')).not.toBe(100);
  });
  test('an edited box converts from the typed pounds', () => {
    expect(entryTextToStoredKg('135', 'lbs', 100)).toBe(entryTextToKg('135', 'lbs'));
  });
  test('a new box (no stored load) converts; kg users are untouched', () => {
    expect(entryTextToStoredKg('135', 'lbs', undefined)).toBe(entryTextToKg('135', 'lbs'));
    expect(entryTextToStoredKg('100', 'kg', 100)).toBe(100);
  });
});

describe('session edit save plans no weight update for untouched sets', () => {
  test('pound user changes one set reps only: no weight field anywhere', () => {
    const rows = [
      { id: 'a', exerciseId: 'e1', setType: 'normal', weight: 100, actualReps: 5 },
      { id: 'b', exerciseId: 'e1', setType: 'normal', weight: 60, actualReps: 5 },
    ];
    const opened = new Map(draftFromRows(rows).map((s) => [s.key, s.weight]));
    const sets = draftFromRows(rows).map((s) => ({ ...s, weight: kgToEntryText(s.weight, 'lbs') }));
    sets[0] = { ...sets[0], actualReps: 6 };
    const stored = sets.map((s) => ({ ...s, weight: String(entryTextToStoredKg(s.weight, 'lbs', opened.get(s.key))) }));
    const plan = planSetChanges(rows, { sets: stored });
    expect(plan.updates.length).toBe(1);
    for (const u of plan.updates) expect(u.fields).not.toHaveProperty('weight');
  });
});

describe('every stored-load edit box goes through the edit check', () => {
  test('SessionEdit, RoutineDetail and ExerciseDetail use entryTextToStoredKg, not a bare conversion', () => {
    expect(read('screens/SessionEditScreen.js')).toMatch(/entryTextToStoredKg\(s\.weight, unit, openedKg\.get\(s\.key\)\)/);
    expect(read('screens/RoutineDetailScreen.js')).toMatch(/entryTextToStoredKg\(text, unit, stored\)/);
    // RE-POINTED (exercise detail merge): the target box moved to TargetSection with its unchanged conversion.
    expect(read('components/exercise/TargetSection.js')).toMatch(/entryTextToStoredKg\(weightInput, unit, goal\?\.targetWeight\)/);
    expect(read('screens/SessionEditScreen.js')).not.toMatch(/[^a-zA-Z]entryTextToKg\(/);
  });
});
