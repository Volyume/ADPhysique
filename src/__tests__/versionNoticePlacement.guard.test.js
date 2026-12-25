/**
 * Where "updated last time" lives (the owner, 25 Dec 2026): not on Today; a row line on Train; the restore action on
 * the workout's own screen; and a one-off notice in the logger, under the pinned header so nothing above it moves.
 */
import fs from 'fs';
import path from 'path';

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

describe('previous-version placement', () => {
  test('Today has no version line, restore button or wrapper for one', () => {
    for (const file of ['components/home/TodayRedesign.js', 'screens/HomeScreen.js']) {
      expect(read(file)).not.toMatch(/RoutineVersionNotice|routineVersionSnapshot|version you updated|Restore previous/);
    }
  });

  test('the workout\'s own screen, which a Train row opens, holds the restore action', () => {
    expect(read('screens/RoutineDetailScreen.js')).toMatch(/<RoutineVersionNotice\s/);
    expect(read('components/RoutineVersionNotice.js')).toMatch(/label="Restore previous version"/);
  });

  test('the logger draws its notice inside the scroll, not in or above the pinned header', () => {
    const src = read('screens/ActiveWorkoutScreen.js');
    const at = src.indexOf('testID="logger-version-notice"');
    expect(at).toBeGreaterThan(src.indexOf('testID="volyume-pinned-header"'));
    expect(at).toBeGreaterThan(src.indexOf('stickyHeaderIndices={STICKY_COLUMNS}'));
    expect(at).toBeLessThan(src.indexOf('<StatusStrip '));
  });

  test('a session whose workout was restored is never offered back over it at finish', () => {
    const src = read('screens/ActiveWorkoutScreen.js');
    const offer = src.slice(src.indexOf('async function offerRoutineStructureSave'), src.indexOf('setStructureOffer({'));
    expect(offer).toMatch(/if \(useAppStore\.getState\(\)\.activeWorkout\?\.restoredPreviousVersion\) return;/);
    // The flag is on the persisted session, so it survives leaving the logger.
    expect(read('store/useAppStore.js')).toMatch(/restoredPreviousVersion: true \} \}\);\s*_persistActiveWorkout/);
  });

  test('the logger counts a set on any exercise, and re-reads the live session before restoring', () => {
    const src = read('screens/ActiveWorkoutScreen.js');
    expect(src).toMatch(/hasLoggedSet: loggedSets\.length > 0 \|\| workoutExercises\.some\(/);
    expect(src).toMatch(/canRestore: \(\) => \{\s*const live = useAppStore\.getState\(\);/);
  });
});
