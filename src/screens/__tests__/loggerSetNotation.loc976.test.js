/**
 * LOC-976 D6: the logger's Last column and its "Best set" line write a set one way.
 *
 * The render check of LOC-881 (pass 2) found "72.5×8" (no unit, no spaces) in the Last column of the set table while
 * "Best set 72.5 kg × 8" sat on the same screen, and the approved frame reads "32 kg × 9". The Last column called
 * kgByReps with `showUnit: false, compact: textScaled`, a second grammar chosen at the call site. Both now call
 * `loggerSetText`, which fixes the options once. This suite pins the formatter's output and, at source level, that
 * neither call site in the screen picks options of its own.
 */
import fs from 'fs';
import path from 'path';
import { loggerSetText } from '../../lib/workoutHelpers';
import { kgByReps, TIMES } from '../../lib/format';

const NBSP = ' ';
const screenSrc = fs.readFileSync(path.join(__dirname, '..', 'ActiveWorkoutScreen.js'), 'utf8');

describe('loggerSetText: one string for a set on the logger', () => {
  test('writes the unit and the shared times sign, the way the Best set line does', () => {
    expect(loggerSetText(72.5, 8, 'kg')).toBe(`72.5${NBSP}kg${TIMES}8`);
    expect(loggerSetText(72.5, 8, 'kg')).toBe(kgByReps(72.5, 8, { units: 'kg' }));
    expect(loggerSetText(32, 9, 'kg')).toMatch(/^32 kg\s?×\s?9$/);
  });

  test('pounds read the same way', () => {
    expect(loggerSetText(70, 8, 'lb')).toBe(kgByReps(70, 8, { units: 'lb' }));
    expect(loggerSetText(70, 8, 'lb')).toContain('lb');
  });

  test('never the unit-less, space-less form the Last column drew', () => {
    expect(loggerSetText(72.5, 8, 'kg')).not.toBe('72.5×8');
    expect(loggerSetText(137.5, 15, 'kg')).not.toMatch(/\d×\d/);
  });

  test('a bodyweight row reads 0 in the table and nothing in the Best set line', () => {
    expect(loggerSetText(0, 12, 'kg', '0')).toBe(`0${TIMES}12`);
    expect(loggerSetText(0, 12, 'kg')).toBe('');
  });
});

describe('ActiveWorkoutScreen: the Last column and Best set use that one formatter', () => {
  const body = (re) => { const m = re.exec(screenSrc); expect(m).not.toBeNull(); return m[0]; };

  test('the Last column text (shortSetText) is loggerSetText, with no options of its own', () => {
    const fn = body(/function shortSetText\(set\) \{[\s\S]*?\n  \}/);
    expect(fn).toContain('loggerSetText(');
    expect(fn).not.toMatch(/kgByReps|showUnit|compact\s*:/);
  });

  test('the Best set text is loggerSetText', () => {
    const fn = body(/const bestSetText = \(\(\) => \{[\s\S]*?\}\)\(\);/);
    expect(fn).toContain('loggerSetText(');
    expect(fn).not.toMatch(/kgByReps|showUnit|compact\s*:/);
  });

  test('no kgByReps call in the screen turns the unit off or compacts the times sign', () => {
    expect(screenSrc).not.toMatch(/showUnit\s*:\s*false/);
    expect(screenSrc).not.toMatch(/compact\s*:\s*t\.textScaled/);
  });
});
