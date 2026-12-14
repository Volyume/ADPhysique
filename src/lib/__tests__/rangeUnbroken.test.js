/**
 * LOC-1085 (render finding M8): a rep or protein range must never wrap at its
 * dash ("3 × 6–" / "10 reps" at 360dp and 2.0x text). formatRange puts a
 * U+2060 word joiner either side of the en dash: no break opportunity, same
 * visible glyph. The source guard keeps the swept files off raw inline dash
 * ranges so the next screen cannot reintroduce it.
 */
import fs from 'fs';
import path from 'path';
import { formatRange, keepRangeUnbroken, DASH, WORD_JOINER } from '../displayFormat';

const root = path.join(__dirname, '..', '..', '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

describe('formatRange keeps the range whole', () => {
  test('a word joiner sits on both sides of the en dash', () => {
    expect(formatRange(6, 10)).toBe(`6${WORD_JOINER}${DASH}${WORD_JOINER}10`);
  });
  test('the visible glyphs are unchanged', () => {
    expect(formatRange(6, 10).replace(/⁠/g, '')).toBe('6–10');
    expect(formatRange('2.2', '3.0').replace(/⁠/g, '')).toBe('2.2–3.0');
  });
  test('keepRangeUnbroken fixes finished range copy and leaves other dashes', () => {
    expect(keepRangeUnbroken('2.2–3.0 g/kg').replace(/⁠/g, '')).toBe('2.2–3.0 g/kg');
    expect(keepRangeUnbroken('2.2–3.0 g/kg')).toBe(`2.2${WORD_JOINER}${DASH}${WORD_JOINER}3.0 g/kg`);
    expect(keepRangeUnbroken('A – B')).toBe('A – B');
  });
});

describe('swept files build ranges only through formatRange', () => {
  const files = [
    'src/screens/ActiveWorkoutScreen.js',
    'src/lib/exerciseDetailModel.js',
    'src/lib/planRationale.js',
    'src/components/workout/exerciseDetail/GuideBody.js',
    'src/components/workout/summary/SummaryExerciseRows.js',
    'src/screens/RoutineDetailScreen.js',
  ];
  test.each(files)('%s has no raw inline ${a}-${b} or ${a}–${b} range', (f) => {
    const src = read(f);
    expect(src).toMatch(/formatRange/);
    // JSX text form: {...Min}-{...Max}
    expect(src).not.toMatch(/\{[^{}]*(min|Min)\}\s?[–-]\s?\{[^{}]*(max|Max)\}/);
    expect(src).not.toMatch(/\$\{[^}]*(min|Min|repMin)[^}]*\}\s?[–-]\s?\$\{[^}]*(max|Max|repMax)/);
  });
  test.each([
    'src/screens/ProOnboardingScreen.js',
    'src/screens/ProGoalSetupScreen.js',
    'src/screens/NutritionTargetsScreen.js',
  ])('%s draws the protein range through keepRangeUnbroken', (f) => {
    expect(read(f)).toMatch(/keepRangeUnbroken\(/);
  });
});
