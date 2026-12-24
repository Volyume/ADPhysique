/**
 * gymBasics.guard.test.js — source guards for B8 (keep-awake, warm-up
 * helper) in ActiveWorkoutScreen.
 *
 * What this suite pins and why:
 *
 * 1. Keep-awake is FOCUS-scoped and tagged. Mount-scoped keep-awake would
 *    pin the display on while the user browses another tab mid-session
 *    (the Train stack keeps this screen mounted); an untagged deactivate
 *    could release a hold some other surface owns. Both are the kind of
 *    regression a refactor makes silently and no unit test of behaviour
 *    can see in the node environment, so the wiring itself is pinned.
 *
 * 2. The warm-up helper is PULL, never push. A recorded product decision
 *    (see the comment at the set-entry card) removed the old auto-suggest
 *    chip because it appeared uninvited on every first set and made no
 *    sense inside supersets. B8 deliberately ships the helper behind an
 *    explicit tap in the exercise overflow sheet. If setShowWarmupRamp(true)
 *    ever appears outside an onPress handler, the decision has been
 *    quietly reversed and this fails.
 *
 * 3. Founder decision 2026-10-19 overturns B8 for compound exercises only:
 *    an "Add warm-up sets" chip on the card lines up the whole ramp as
 *    warm-up rows ahead of the working sets. It is still a tap, never an
 *    automatic suggestion, and still logs nothing: each warm-up is logged by
 *    its own tick, and the working entry comes back after the last one. It
 *    never shows in a superset, a cluster or per-side work (why the old chip
 *    was removed), and it is gone once anything is logged on the exercise.
 */
import fs from 'fs';
import path from 'path';

const SCREEN = fs.readFileSync(
  path.resolve(__dirname, '..', 'screens', 'ActiveWorkoutScreen.js'),
  'utf8'
);

// D228 item 9 (monolith first cut): the warm-up sheet and the overflow row that
// opens it moved to SessionSheets.js; the screen keeps the handlers.
const SHEETS = fs.readFileSync(
  path.resolve(__dirname, '..', 'components', 'workout', 'session', 'SessionSheets.js'),
  'utf8'
);

describe('B8 keep-awake wiring', () => {
  test('activation lives inside useFocusEffect, not a mount effect', () => {
    const focusIdx = SCREEN.indexOf('useFocusEffect(');
    expect(focusIdx).toBeGreaterThanOrEqual(0);
    const activateIdx = SCREEN.indexOf('activateKeepAwakeAsync(');
    expect(activateIdx).toBeGreaterThan(focusIdx);
    // The activate call sits within the focus effect's callback, before
    // the next top-level hook after it.
    const nextHook = SCREEN.indexOf('useEffect(', focusIdx);
    expect(activateIdx).toBeLessThan(nextHook === -1 ? SCREEN.length : nextHook);
  });

  test('activate and deactivate both carry the per-instance tag', () => {
    // The screen is registered in three stacks; expo-keep-awake tags are a
    // set, not ref-counted, so each mounted instance needs its OWN tag or
    // one instance's blur can release another's hold.
    expect(SCREEN).toMatch(/keepAwakeTagRef\.current = `\$\{KEEP_AWAKE_TAG\}-\$\{keepAwakeSeq\}`/);
    expect(SCREEN).toMatch(/activateKeepAwakeAsync\(tag\)/);
    expect(SCREEN).toMatch(/deactivateKeepAwake\(tag\)/);
    expect(SCREEN).not.toMatch(/activateKeepAwakeAsync\(\s*\)/);
    expect(SCREEN).not.toMatch(/deactivateKeepAwake\(\s*\)/);
  });

  test('activation is best-effort (a refusing device must not crash the logger)', () => {
    expect(SCREEN).toMatch(/activateKeepAwakeAsync\(tag\)\.catch\(\(\) => \{\}\)/);
  });

  test('the always-on useKeepAwake hook form is not used', () => {
    // useKeepAwake() is mount-scoped with no tag — exactly the two
    // properties this guard exists to keep out.
    expect(SCREEN).not.toMatch(/\buseKeepAwake\s*\(/);
  });
});

describe('B8 warm-up helper stays pull-only', () => {
  test('the recorded no-auto-suggest decision comment is still present', () => {
    expect(SCREEN).toMatch(/Warm-ups are no longer auto-suggested/);
  });

  // RE-POINTED (slice W, 2026-12-18): the ramp sheet (setShowWarmupRamp) is gone; warm-ups are lined up only by handleAddWarmups,
  // which only the card action (and a queued warm-up row's swipe or sheet "Add") calls: never an effect or a render path.
  test('the warm-up helper is started only by explicit handlers, never by an effect or a render path', () => {
    expect(SCREEN).not.toContain('setShowWarmupRamp');
    expect(SHEETS).not.toContain('setShowWarmupRamp');
    const calls = [...SCREEN.matchAll(/handleAddWarmups/g)].map((m) => m.index);
    expect(calls.length).toBeGreaterThanOrEqual(1);
    const fnStart = SCREEN.indexOf('function handleAddWarmups()');
    expect(fnStart).toBeGreaterThan(-1);
    // handleAddWarmups is only ever bound as a handler (onPress / onAdd), never called bare from an effect.
    expect(SCREEN).not.toMatch(/useEffect\([^)]*handleAddWarmups\(\)/);
    expect(SCREEN.match(/handleAddWarmups\(\)/g)).toHaveLength(1);
  });

  test('warm-up choices only prefill the entry as a warm-up; nothing is logged for the user', () => {
    // The row handler loads the picked row (and queues the rows after it)
    // through the screen's loader, which marks the entry setType 'warmup'
    // (LOC-860: it used to set one lone warm-up and drop the rest of the ramp)…
    expect(SHEETS).not.toMatch(/loadWarmupRows/);
    expect(SCREEN).toMatch(/setCurrentSet\(\(cs\) => \(\{ \.\.\.cs, weight: loaded\.entry\.weight, reps: loaded\.entry\.reps, setType: 'warmup', isGhost: false \}\)\)/);
    // …and the warm-up helper never calls the set-logging pipeline itself.
    const handlerFn = SCREEN.slice(SCREEN.indexOf('function handleAddWarmups()'), SCREEN.indexOf('function removeQueuedWarmup('));
    expect(handlerFn.length).toBeGreaterThan(0);
    expect(handlerFn).not.toMatch(/handleCompleteSetPress|createWorkoutSet|addSetToCurrentExercise/);
  });

  test('the active logger does not surface a plate calculator utility', () => {
    expect(SCREEN).not.toContain('Plate calculator');
    expect(SCREEN).not.toContain('showPlates');
    expect(SCREEN).not.toContain('calculatePlates');
  });
});

describe('Add warm-up sets chip (founder decision 2026-10-19)', () => {
  const at = SCREEN.indexOf('const canAddWarmups =');
  const gate = SCREEN.slice(at, SCREEN.indexOf(';', at));
  const handler = SCREEN.slice(SCREEN.indexOf('function warmupResumeEntry()'), SCREEN.indexOf('// The bar\'s last action on the next row'));
  const advance = SCREEN.slice(SCREEN.indexOf('} else if (warmupAdvance.handled) {'), SCREEN.indexOf('} catch (postSaveError)'));

  // RE-PINNED (slice W, 2026-12-18; was "compound weighted work only, before anything is logged"): every weight and reps
  // exercise, until the last working set is logged. The ramp itself is still only suggested before the first working set
  // (handleAddWarmups), else one empty warm-up is lined up.
  test('every weight and reps exercise, until the last working set is logged', () => {
    expect(gate).not.toMatch(/compoundIsolation/);
    expect(gate).toMatch(/setTableKind === 'weight_reps'/);
    expect(gate).not.toMatch(/loggedSets\.length === 0/);
    expect(gate).toMatch(/\(!targetComplete \|\| extraSetArmed\)/);
    expect(handler).toMatch(/loggedSets\.length === 0/);
  });

  // RE-PINNED (owner's ruling, 24 Dec 2026: per side by default, no question): a per-side lift keeps
  // its warm-ups, one tick for both sides, and none can be added between the two sides of a set.
  test('never in a superset, a cluster or between two sides', () => {
    expect(gate).toMatch(/currentSGI == null && !cluster && !perSide/);
    expect(gate).toMatch(/!isClusterType\(currentSet\.setType\)/);
  });

  test('it opens only from a tap', () => {
    // RE-POINTED (LOC-863, piece 6): the chip is the shared TextAction.
    // RE-POINTED (slice W): the label reads "Add another warm-up" once warm-ups are lined up.
    // RE-POINTED (owner review on the phone, 19 Dec 2026): the action is the first row of the More sheet (the toolbar is
    // six fixed cells), shown only while canAddWarmups holds, with the same words and the same handler.
    expect(SCREEN).toMatch(/canAddWarmups\s*\?\s*\{\s*key: 'warmup',\s*label: warmupQueued \? 'Add another warm-up' : warmupRowName,\s*icon: 'flame-outline',\s*onPress: handleAddWarmups,/);
    expect(SCREEN.match(/handleAddWarmups\(\)/g)).toHaveLength(1); // its definition; no other caller
  });

  test('the chip and each step only fill the entry as a warm-up; nothing is logged for the user', () => {
    expect(handler).toMatch(/setType: 'warmup'/);
    expect(handler).not.toMatch(/handleCompleteSetPress|createWorkoutSet|addSetToCurrentExercise/);
    expect(advance).toMatch(/setType: 'warmup'/);
    expect(advance).not.toMatch(/handleCompleteSetPress|createWorkoutSet|addSetToCurrentExercise/);
  });

  test('after the last warm-up the working entry returns as it was seeded', () => {
    expect(advance).toMatch(/setType: resume\.setType \|\| 'straight', isGhost: resume\.isGhost/);
  });

  test('a new exercise clears the lined-up warm-ups; a working set does not (LOC-1197)', () => {
    expect(SCREEN).not.toMatch(/if \(currentSet\.setType !== 'warmup'\) \{\s*\/\/[^\n]*\n\s*(?:\/\/[^\n]*\n\s*)*if \(warmupQueue\) setWarmupQueue\(null\);/);
    expect(SCREEN).toMatch(/rampAnchorRef\.current = null;\s*setWarmupQueue\(null\);\s*\}, \[currentExerciseIndex\]\);/);
  });
});
