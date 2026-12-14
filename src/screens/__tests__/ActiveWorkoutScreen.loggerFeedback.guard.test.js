/**
 * Logger enhancements stage 1, source guards (the logger screen is too heavy to mount in a unit test):
 *  - keep-awake is focus-scoped AND gated by the Workout Settings switch, and re-runs when the switch changes;
 *  - one interaction, one haptic: the set-logged tick waits for the record check and is skipped when a record's own
 *    feedback fired; edits follow the same rule;
 *  - the set-logged sound is requested at the log and gated inside restSound (off by default);
 *  - the rest timer's vibration (end and countdown) is gated by its own switch, not by the rest sounds switch.
 */
const fs = require('fs');
const path = require('path');

const SCREEN = fs.readFileSync(path.resolve(__dirname, '..', 'ActiveWorkoutScreen.js'), 'utf8').replace(/\r\n/g, '\n');
const REST = fs.readFileSync(path.resolve(__dirname, '..', '..', 'components', 'RestTimer.js'), 'utf8').replace(/\r\n/g, '\n');

describe('keep screen awake setting', () => {
  test('activation returns early when the switch is off or prefs have not loaded', () => {
    expect(SCREEN).toMatch(/const keepScreenAwake = useAppStore\(s => s\.keepScreenAwake !== false\);/);
    expect(SCREEN).toMatch(/if \(!keepScreenAwake \|\| !workoutPrefsLoaded\) return undefined;\n\s+const tag = keepAwakeTagRef\.current;\n\s+activateKeepAwakeAsync\(tag\)/);
  });
  test('the focus effect depends on the switch so changing it applies without a restart', () => {
    expect(SCREEN).toMatch(/\}, \[keepScreenAwake, workoutPrefsLoaded\]\)\n\s*\);/);
  });
  test('release on blur is unchanged', () => {
    expect(SCREEN).toMatch(/deactivateKeepAwake\(tag\)/);
  });
});

describe('one interaction, one haptic', () => {
  test('the log defers the tick and a record cancels it', () => {
    expect(SCREEN).toMatch(/recordNotedRef\.current = true;/);
    expect(SCREEN).toMatch(/if \(!setPersisted \|\| recordNotedRef\.current\) return;\n\s+playSetLoggedSound\(\);[^\n]*\n\s+if \(\(currentSet\.setType \?\? 'straight'\) === 'warmup'\) hapticsVocab\.warmupLogged\(\);/);
    // No unconditional tick at the tap any more.
    expect(SCREEN).not.toMatch(/setSaving\(true\);[\s\S]{0,400}\n\s+else hapticsVocab\.setLogged\(\);\n\n\s+try \{/);
  });
  test('the tick fires after the record check and in the finally', () => {
    const after = SCREEN.indexOf('      fireSetHaptic();\n\n      // The first-warm-up hint');
    const noteIdx = SCREEN.indexOf("noteRecord({ ...prs[0], units, setId: setData.id");
    expect(noteIdx).toBeGreaterThan(0);
    expect(after).toBeGreaterThan(noteIdx);
    expect(SCREEN).toMatch(/fireSetHaptic\(\); \/\/ a stored set whose record check ended early/);
  });
  test('edits and type changes skip the tick when a record fired', () => {
    expect(SCREEN.match(/if \(!recordNotedRef\.current\) hapticsVocab\.setLogged\(\);/g)).toHaveLength(2);
  });
  test('the tick and the sound need a stored set and no record feedback, once', () => {
    expect(SCREEN.match(/playSetLoggedSound\(\);/g)).toHaveLength(1);
    expect(SCREEN).toMatch(/if \(!setPersisted \|\| recordNotedRef\.current\) return;\n\s+playSetLoggedSound\(\);/);
  });
  test('restVibrates sits below the imports in RestTimer', () => {
    const lastImport = [...REST.matchAll(/^import [^\n]*;$/gm)].pop().index;
    expect(REST.indexOf('const restVibrates')).toBeGreaterThan(lastImport);
  });
});

describe('rest timer vibration has its own switch', () => {
  test('restDone and the countdown haptics are gated by restVibrationEnabled only', () => {
    expect(REST).toMatch(/useAppStore\.getState\(\)\.restVibrationEnabled !== false/);
    expect(REST.match(/if \(restVibrates\(\)\) restDone\(\);/g)).toHaveLength(2);
    for (const n of [3, 2, 1]) expect(REST).toContain(`if (restVibrates()) restCountdown(${n});`);
    expect(REST).not.toMatch(/restVibrates[^\n]*restSoundsEnabled/);
  });
});
