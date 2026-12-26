/**
 * The tick path (2026-12-24): one touch logs one set, the rows never slide, and nothing owed after a tick is dropped.
 */
const fs = require('fs');
const path = require('path');

const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8').replace(/\r\n/g, '\n');
const SCREEN = read('screens', 'ActiveWorkoutScreen.js');
const SESSION = ['components', 'workout', 'session'];
const fn = (name) => SCREEN.slice(SCREEN.indexOf(`function ${name}(`)).split('\n  }\n')[0];

describe('one touch, one set', () => {
  test('every way to log by hand asks the guard first', () => {
    expect(SCREEN).toContain('refuseCheck={refuseCheck}');
    expect(read(...SESSION, 'SetRow.js')).toMatch(/if \(!refuseCheck\?\.\(touchOf\(e\)\)\) onCheck\(\);/);
    expect(fn('handleInputLog')).toMatch(/\{\s*if \(refuseCheck\(touchOf\(e\)\)\) return;/);
    expect(fn('handleNextExercise')).toContain('if (touchRepeats(touchOf(e))) return;');
  });
  test('the touch counts as used only once its set is stored (or its first side taken), so a failed save can be tried again at once', () => {
    expect(SCREEN).toMatch(/setPersisted = true;\s*loggedTouchRef\.current = tickTouchRef\.current;/);
    expect(fn('startPerSide')).toMatch(/setPerSide\(\{[\s\S]*loggedTouchRef\.current = tickTouchRef\.current;/);
    expect((SCREEN.match(/loggedTouchRef\.current = /g) || []).length).toBe(2);
  });
  test('a press still holding the list from before the last set landed logs nothing', () => {
    expect(SCREEN).toContain('if (loggedFromRef.current === loggedSets) return;');
    expect(SCREEN).toContain('loggedFromRef.current = loggedSets;');
  });
  test('a "Log remaining" run waits for the save before it to let go, and does not stop after one set', () => {
    expect(SCREEN).toMatch(/if \(completeSetInFlightRef\.current\) \{\s*const again = setTimeout\(\(\) => setTickAllLook\(/);
    expect(SCREEN).toContain('}, [loggedSets.length, saving, tickAllLook]);');
  });
  test('a "Log remaining" run saves the numbers its dialog stated: the re-seed of a suggestion stays out of it', () => {
    const at = SCREEN.indexOf('if (!currentSet.isGhost) return;');
    expect(at).toBeGreaterThan(-1);
    const reseed = SCREEN.slice(at, SCREEN.indexOf('}, [prescriptions, workingLogged]);', at));
    expect(reseed).toContain('if (tickAllRemainingRef.current > 0) return;');
    expect(reseed.indexOf('tickAllRemainingRef')).toBeLessThan(reseed.indexOf('setCurrentSet('));
  });
  test('a "Log remaining" run ends at a refused set and at any tick by hand', () => {
    expect(SCREEN).toContain('if (!_confirmed) clearTickAll();');
    expect(SCREEN).toMatch(/clearTickAll\(\); \/\/ a refused set ends a "Log remaining" run/);
  });
});

describe('the rows hold still', () => {
  test('a set row is placed by layout alone: no layout or entering animation can be left part-way', () => {
    const row = read(...SESSION, 'SwipeableSetRow.js').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(row).not.toMatch(/LinearTransition|FadeIn|entering=|layout=/);
  });
});

describe('what a tick owes is deferred, never dropped', () => {
  test('it runs a frame later, at once when the app is not on screen, and a fault in it is logged', () => {
    const f = fn('afterTickDrawn');
    expect(f).toContain("if (AppState.currentState === 'active') requestAnimationFrame(run); else run();");
    expect(f).toMatch(/try \{ work\(\); \} catch \(e\) \{ logError\(/);
  });
  test('Today stands still under the logger and catches up when it is back', () => {
    expect(read('screens', 'HomeScreen.js')).toContain('useHeldWhileCovered(navigation, (s) => s.workoutExercises)');
    const hook = read('hooks', 'useHeldWhileCovered.js');
    expect(hook).toMatch(/useFocusEffect\([\s\S]*refresh\(\)/);
    expect(hook).toContain('navigation?.isFocused?.() !== false');
  });
});

describe('a count of one', () => {
  test('is written "1 set", never "1 sets"', () => {
    const { readFileSync } = require('fs');
    const { join } = require('path');
    const read = (file) => readFileSync(join(__dirname, '..', '..', file), 'utf8');
    ['components/workout/exerciseDetail/GuideBody.js', 'components/workout/exerciseDetail/HistoryBody.js', 'components/workout/session/LoggerSheets.js']
      .forEach((file) => expect(read(file)).not.toMatch(/\} sets\b/));
    expect(read('screens/ActiveWorkoutScreen.js')).toContain("Number(targetSets) === 1 ? '1 set done'");
  });
});

describe('what the screen hands on', () => {
  test('the summary gets the opening decisions, which start afresh with each workout', () => {
    const calls = SCREEN.split("('WorkoutSummary', {").slice(1);
    expect(calls.length).toBeGreaterThan(0);
    calls.forEach((c) => expect(c.slice(0, c.indexOf('\n      });'))).toContain('openingDecisions: openingDecisionsRef.current,'));
    expect(SCREEN).toContain('afterTickDrawn(() => { openingDecisionsRef.current = rememberOpeningDecision(openingDecisionsRef.current, exercise.id, openedWith); });');
    expect(SCREEN).toContain('if (activeWorkout?.id) openingDecisionsRef.current = {}; }, [activeWorkout?.id]);');
  });
  test('"Keep these changes?" scrolls and keeps its button in reach, however many changes there are', () => {
    const sheet = read('components', 'RoutineStructureSheet.js');
    expect(sheet).toMatch(/<BottomSheet [^\n]*accessibilityLabel="Keep these changes" scroll footer=\{footer\}>/);
    expect(sheet.match(/<Button\b/g)).toHaveLength(1);
    expect(sheet.indexOf('<Button')).toBeLessThan(sheet.indexOf('<BottomSheet'));
  });
  test('the prescription packet says which unit this lift is loaded in', () => {
    const at = SCREEN.indexOf('const base = {\n        exercise: {');
    expect(at).toBeGreaterThan(-1);
    expect(SCREEN.slice(at, SCREEN.indexOf('prescription: {', at))).toMatch(/units,\s*loadUnits: entryUnit,\s*barKg: barKgFor\(barWeight, 'kg'\),\s*\},/);
    expect(SCREEN).toContain('const entryUnit = gymUnitFor(gymUnits);');
  });
  test('a timed set is seeded from openingReps, never the resolver\'s rep target', () => {
    expect(SCREEN).toContain('(carriedReps ?? timedSeconds ?? seedPrescription.repsTarget ?? DEFAULT_SET.reps)');
    expect(SCREEN).toContain('(isTimedExercise(exercise) ? null : firstPrescription?.repsTarget)');
    expect(SCREEN).not.toMatch(/recommendedRepsMin \|\| DEFAULT_SET\.reps/);
  });
});
