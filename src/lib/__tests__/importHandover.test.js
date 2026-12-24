/** "What your history says" after an import: only what is true, at most three lines each, nothing when nothing is. */
import fs from 'fs';
import path from 'path';
import { buildExerciseLookup } from '../exercise/lookup';
import { buildImportHandover, handoverGroups } from '../importHandover';

const NOW = new Date(2026, 11, 24, 18, 0).getTime();
const DAY = 24 * 60 * 60 * 1000;
const barbell = (id, name) => ({ id, name, equipment: 'barbell', exerciseType: 'weight_reps' });
const lookup = buildExerciseLookup([
  barbell('bench', 'Barbell Bench Press'), barbell('squat', 'Barbell Back Squat'), barbell('low', 'Low-Bar Back Squat'),
  barbell('dead', 'Conventional Deadlift'), barbell('press', 'Barbell Overhead Press'), barbell('row', 'Barbell Row (Bent Over)'),
  { id: 'curl', name: 'Dumbbell Curl', equipment: 'dumbbell', exerciseType: 'weight_reps' },
]);
// One workout per [days ago, kilos].
const lift = (exerciseId, sessions, over = {}) => sessions.map(([ago, weight]) => ({
  exerciseId, workoutId: `w${ago}`, weight, actualReps: 5, setType: 'straight', createdAt: NOW - ago * DAY, ...over,
}));
const build = (sets, over = {}) => buildImportHandover({ sets, lookup, bodyWeightKg: 80, sex: 'male', now: NOW, ...over });
const titles = (h, withholdStrength = false) => handoverGroups(h, { withholdStrength }).map((g) => g.title);
const names = (lines) => lines.map((l) => l.title);

const RISING = [[22, 60], [15, 62.5], [8, 65], [1, 70]];
const FLAT = [[29, 60], [22, 60], [15, 60], [8, 60], [1, 60]];

test('no history, or none with a weight, says nothing', () => {
  expect(build([])).toBeNull();
  expect(build(lift('bench', [[1, 0]]))).toBeNull();
  expect(handoverGroups(null, { withholdStrength: false })).toEqual([]);
});

test('a history with nothing true in it draws no group', () => {
  expect(titles(build(lift('curl', [[1, 10]])))).toEqual([]);
});

describe('where you are strong', () => {
  test('needs Intermediate or above: a beginner level is not called a strength', () => {
    expect(build(lift('bench', [[1, 70]])).strong).toEqual([]);
    expect(names(build(lift('bench', [[1, 100]])).strong)).toEqual(['Barbell Bench Press']);
  });

  test('needs a body weight and a sex, and a lift with a standard', () => {
    const sets = lift('bench', [[1, 100]]);
    expect(build(sets, { bodyWeightKg: null }).strong).toEqual([]);
    expect(build(sets, { sex: null }).strong).toEqual([]);
    expect(build(lift('curl', [[1, 100]])).strong).toEqual([]);
  });

  test('two squats are one line, and there are at most three', () => {
    const all = ['squat', 'low', 'bench', 'dead', 'press', 'row'].flatMap((id, i) => lift(id, [[1, 250 - i]]));
    const { strong } = build(all);
    expect(strong).toHaveLength(3);
    expect(names(strong)).not.toContain('Low-Bar Back Squat');
  });

  test('is left out while body-weight figures are withheld, and by default', () => {
    const h = build(lift('bench', [[1, 100]]));
    expect(titles(h)).toEqual(['Where you are strong']);
    expect(titles(h, true)).toEqual([]);
    expect(handoverGroups(h)).toEqual([]);
  });

  test('never prints body weight or a ratio to it', () => {
    expect(JSON.stringify(build(lift('bench', [[1, 100]])))).not.toMatch(/80 ?kg|body weight|\dx/i);
  });
});

describe('what has been moving, and what has stalled', () => {
  test('a rising lift and a flat one, each in one group only', () => {
    const h = build([...lift('bench', RISING), ...lift('curl', FLAT)]);
    expect(names(h.moving)).toEqual(['Barbell Bench Press']);
    expect(names(h.stalled)).toEqual(['Dumbbell Curl']);
  });

  test('a lift that rose and then stalled is stalled, not moving', () => {
    const h = build(lift('bench', [[36, 50], ...FLAT.slice(1)]));
    expect(h.moving).toEqual([]);
    expect(names(h.stalled)).toEqual(['Barbell Bench Press']);
  });

  test('two workouts, a fall, or a rise long ago are not moving', () => {
    expect(build(lift('bench', RISING.slice(2))).moving).toEqual([]);
    expect(build(lift('bench', [[15, 70], [8, 65], [1, 60]])).moving).toEqual([]);
    expect(build(lift('bench', RISING.map(([ago, w]) => [ago + 200, w]))).moving).toEqual([]);
  });

  test('a workout with no countable set is a gap, not a fall to zero', () => {
    const sets = [...lift('bench', RISING), ...lift('bench', [[0, 40]], { setType: 'myo_reps' })];
    expect(build(sets).moving[0].sub).toMatch(/up \d+% across 4 workouts/);
  });

  test('at most three stalls', () => {
    const { stalled } = build(['bench', 'squat', 'dead', 'press'].flatMap((id) => lift(id, FLAT)));
    expect(stalled).toHaveLength(3);
    expect(new Set(names(stalled)).size).toBe(3);
  });
});

describe('the line about the next workouts', () => {
  const plan = (...sessions) => build(sessions.flatMap(([id, ago]) => lift(id, [[ago, 60]]))).plan;
  test('claims only the sides that have a lift, at the logger\'s own two weeks', () => {
    expect(plan(['bench', 14])).toBe('Lifts you trained in the last two weeks start at about your last weights.');
    expect(plan(['bench', 14], ['squat', 15])).toMatch(/last weights\. Older ones start a little lighter\.$/);
    expect(plan(['bench', 15], ['squat', 90])).toBe('Your workouts will start these lifts lighter than you last did them, as you have had more than two weeks away from them.');
  });
});

describe('ImportScreen draws it', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'ImportScreen.js'), 'utf8');
  test('between "Import complete" and Done, read-only, and only with a group to show', () => {
    // Done is docked under the page (2026-12-24), so the history section ends at the first button after it.
    const [from, to, done] = [src.indexOf('Import complete</Text>'), src.indexOf('title="Import another file"'), src.indexOf('title="Done"')];
    expect(from).toBeGreaterThan(-1);
    expect(to).toBeGreaterThan(from);
    expect(done).toBeGreaterThan(to);
    const section = src.slice(from, to);
    expect(section).toContain('{handover.plan}');
    expect(section).toMatch(/\{groups\.length > 0 \? \(/);
    expect(section).toContain('title="What your history says"');
    expect(section).not.toMatch(/onPress/);
  });
  test('the strength group follows the Lifts screen\'s withhold rule', () => {
    expect(src).toContain('withholdStrength: withholdsWeightFigures(safety) || safety.scoffPositive === true');
  });
});
