/**
 * C18 re-entry amendment (Task 1) — ActiveWorkoutScreen wiring.
 *
 * The session's readiness tweak now composes the intent-sheet reading with
 * an active re-entry-ease decision (resolveSessionEasingTweak), instead of
 * calling getReadinessTweak directly. Volyume is fully free (founder
 * decision 2026-09-03), so neither the intent-sheet reading nor re-entry
 * easing carries a tier gate any more. The bound session's finish (full
 * completion OR ended-early - both land in doFinish) retires the pending
 * decision it consumed.
 *
 * Source guard: a full render test of this ~4000-line screen is
 * prohibitively heavy for this narrow a check (see the HomeScreen sibling
 * guard test for the same convention).
 */
const fs = require('fs');
const path = require('path');

const SCREEN = fs.readFileSync(path.resolve(__dirname, '../ActiveWorkoutScreen.js'), 'utf8');
// The logger's reads of an exercise's past live here since 26 Dec 2026; the screen takes their answer.
const HISTORY = fs.readFileSync(path.resolve(__dirname, '../../lib/loggerHistory.js'), 'utf8').replace(/\r\n/g, '\n');

function fnBody(src, decl) {
  const start = src.indexOf(decl);
  if (start === -1) throw new Error(`not found: ${decl}`);
  const rest = src.slice(start + decl.length);
  const next = rest.search(/\n {2}(async )?function /);
  return next === -1 ? src.slice(start) : src.slice(start, start + decl.length + next);
}

describe('C18 re-entry: the session tweak composes intent + re-entry without stacking', () => {
  test('resolveSessionEasingTweak is imported and used instead of a direct getReadinessTweak call', () => {
    expect(SCREEN).toMatch(/resolveSessionEasingTweak/);
    expect(SCREEN).not.toMatch(/getReadinessTweak\(/);
  });

  test('neither re-entry easing nor the intent-sheet reading carries a tier gate (Volyume is fully free)', () => {
    const idx = SCREEN.indexOf('const reEntryEaseActive = ');
    expect(idx).toBeGreaterThan(-1);
    const chunk = SCREEN.slice(idx, idx + 700);
    // Re-pointed 2026-12-25: still no tier gate, and now also that a dismissed easing is no easing at all
    // ("Use planned targets instead" left the weights eased while the tweak was still passed on).
    expect(chunk).toMatch(/reEntryEaseActive = !isDeloadWeek && !readinessDismissed && !!activeWorkout\?\.reEntryEaseApplied/);
    expect(chunk).toMatch(/const readinessTweak = !isDeloadWeek && !readinessDismissed\n/);
    expect(chunk).toMatch(/intent: activeWorkout\?\.preWorkoutIntent \?\? null/);
    expect(chunk).not.toMatch(/tier === 'pro'/);
    expect(chunk).not.toMatch(/const readinessTweak = \(tier === 'pro' && !isDeloadWeek\)/);
  });

  test('deload remains senior: re-entry easing is gated off on a deload week same as the intent-sheet reading', () => {
    const idx = SCREEN.indexOf('const reEntryEaseActive = ');
    const chunk = SCREEN.slice(idx, idx + 200);
    expect(chunk).toMatch(/!isDeloadWeek/);
  });
});

describe('C18 re-entry: the bound session retires its decision on finish', () => {
  test('doFinish clears the pending decision only when this workout actually consumed one', () => {
    const body = fnBody(SCREEN, 'async function doFinish()');
    expect(body).toMatch(/if \(activeWorkout\?\.reEntryEaseApplied && user\?\.id\)/);
    expect(body).toMatch(/clearPendingReEntryEase\(user\.id\)/);
  });

  test('clearPendingReEntryEase is imported from the shared state module', () => {
    expect(SCREEN).toMatch(/import \{ clearPendingReEntryEase \} from '\.\.\/lib\/reEntryEaseState';/);
  });
});

describe('an eased day, and the way back from it', () => {
  test('the history the engine reads carries the eased marker, straight after the recovery-week one', () => {
    expect(SCREEN).toMatch(/taken = takeLoggerHistory\(\{/);
    const push = HISTORY.slice(HISTORY.indexOf('rawHistory.push({'), HISTORY.indexOf('sets: sessionSets,'));
    expect(push).toMatch(/isDeload: isRecoverySession,\n\s*eased: isEased,/);
    expect(HISTORY).toMatch(/const isEased = \(workout\?\.preWorkoutIntent \?\? workout\?\.pre_workout_intent\) === 'below_par';/);
    // The row it reads is the past session's own, whole.
    expect(HISTORY).toMatch(/workout = await getWorkoutById\(pastId\)/);
  });

  test('an eased day takes none of the three places, so two in a row cannot push the deciding session out of view', () => {
    expect(HISTORY).toMatch(/if \(!isRecoverySession && !isEased\) evidenceSessions \+= 1;/);
    expect(HISTORY).not.toMatch(/if \(!isRecoverySession\) evidenceSessions/);
  });

  test('"Use planned targets instead" reaches the numbers the exercise opens on, as well as the live ones', () => {
    expect(SCREEN).toMatch(/localReEntryEaseActive = !localIsDeloadWeek && !readinessDismissed && /);
    expect(SCREEN).toMatch(/const localReadinessTweak = !localIsDeloadWeek && !readinessDismissed\n/);
  });

  test('choosing the planned targets clears the stored below-par answer, so the workout is not set aside later', () => {
    const body = SCREEN.slice(SCREEN.indexOf('const handleUsePlannedTargets = '), SCREEN.indexOf('detailContextRef.current = {'));
    expect(body).toMatch(/dismissReadinessTweak\(\);/);
    expect(body).toMatch(/preWorkoutIntent === 'below_par'/);
    expect(body).toMatch(/updateWorkout\(activeWorkout\.id, \{ preWorkoutIntent: null \}\)/);
    expect(SCREEN).toMatch(/dismissReadinessTweak: handleUsePlannedTargets/);
  });
});
