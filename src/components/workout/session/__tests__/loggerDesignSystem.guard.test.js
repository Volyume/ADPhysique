/**
 * Guard for LOC-863 (piece 6 of LOC-855): the logger is held to the design system
 * and the register rows it closed stay closed.
 *
 *  - the design-system sweep (scripts/redesign-sweep) reports ZERO violations on
 *    every file of the rebuilt logger (padding, type roles, spacing, buttons,
 *    icons, containers, colours), so a later edit that brings back a local
 *    button style, a literal icon size, a hard colour or a pill fails here;
 *  - F-204, F-422: no gold, silver, bronze, celebration or warning colour on the
 *    logger (a record is an amber dot and words, which read in greyscale);
 *  - F-191: no numeral cap of 1.15 on the logger (figures use the roles' 2.0 cap);
 *  - F-193: no bare "ALL" control: the tick-all is a labelled row;
 *  - F-205: the rest strip carries no warm end state.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..', '..', '..', '..');
const FILES = [
  'src/screens/ActiveWorkoutScreen.js',
  'src/components/RestTimer.js',
  'src/components/workout/StatusStrip.js',
  'src/components/WorkoutMarks.js',
  'src/components/HintCaption.js',
  'src/components/workout/session/KeyboardBar.js',
  'src/components/workout/session/SetRow.js',
  'src/components/workout/session/SetTable.js',
  'src/components/workout/session/SessionClock.js',
  'src/components/workout/session/LoggerTopBar.js',
  'src/components/workout/session/ExerciseHeader.js',
  'src/components/workout/session/LoggerSheets.js',
];
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

describe('the rebuilt logger holds the design system', () => {
  test('the design-system sweep reports zero violations on every logger file', () => {
    let out = '';
    let code = 0;
    try {
      out = execFileSync(process.execPath, ['scripts/redesign-sweep/design-system-sweep.js', '--strict', ...FILES], { cwd: ROOT, encoding: 'utf8' });
    } catch (e) { code = e.status; out = String(e.stdout || ''); }
    expect({ code, total: (out.match(/^Total: .*$/m) || [''])[0] }).toEqual({ code: 0, total: expect.stringMatching(/^Total: 0 violations/) });
  });
});

describe('colour and text-size rules the register rows closed', () => {
  test.each(FILES)('%s has no gold, silver, bronze, celebration or warning colour (F-204, F-422, F-205)', (f) => {
    const code = read(f).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    expect(code).not.toMatch(/\b(colors?\.)?(gold|silver|bronze|celebrationEmber|celebrationViolet)\b/);
    // RE-PINNED (competitor list row 13, 24 Dec 2026): the one exception is the outline of a box holding an unlikely number.
    expect(code.replace('unlikely ? { borderColor: t.colors.warning } : null', '')).not.toMatch(/\.warning\b/);
  });

  test.each(FILES)('%s does not cap figures at the 1.15 numeral cap (F-191)', (f) => {
    expect(read(f)).not.toMatch(/fontScaleCaps\.numeral|cap\.numeral/);
  });

  test('there is no bare ALL control: the tick-all is a labelled row (F-193)', () => {
    const table = read('src/components/workout/session/SetTable.js');
    expect(table).not.toMatch(/>\s*ALL\s*</);
    expect(table).toMatch(/Log remaining/);
  });

  test('the rest strip is ink with white controls and no warm end state (F-205)', () => {
    const rest = read('src/components/RestTimer.js');
    expect(rest).toMatch(/backgroundColor: pv\.color\.ink/);
    expect(rest).not.toMatch(/isAlmostDone|drainFillWarm|almostDone|countdownNum/);
  });
});
