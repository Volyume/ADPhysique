// F-168: pins the first-paint measurement (non-negative ms, named) and that
// each of the five screens the register names is measured.
import fs from 'fs';
import path from 'path';
import { firstPaintReport } from '../useFirstPaintTiming';

test('reports the elapsed time with the screen name', () => {
  expect(firstPaintReport('Diary', 100, 340)).toEqual({ screen: 'Diary', firstPaintMs: 240 });
  expect(firstPaintReport('Diary', 100, 90).firstPaintMs).toBe(0);
});

test.each(['Diary', 'Home', 'Plans', 'ExerciseDetail', 'ActiveWorkout'])('%sScreen measures its first paint', (name) => {
  const src = fs.readFileSync(path.join(__dirname, `../../screens/${name}Screen.js`), 'utf8');
  expect(src).toContain(`useFirstPaintTiming('${name}')`);
});
