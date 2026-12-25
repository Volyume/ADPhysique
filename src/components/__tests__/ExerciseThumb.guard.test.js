/**
 * The exercise stills and the picker's information control, at the source. Pinned: the tile is one fixed size whatever
 * the picture does, has no spinner and is silent to a screen reader; "About" sits beside a picker row's press, opens the
 * Guide over the picker without choosing or closing, and the picker's list stays mounted under it.
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '../..', rel), 'utf8').replace(/\r\n/g, '\n');
const THUMB = read('components/ExerciseThumb.js');
const PICKER = read('components/ExercisePickerModal.js');
const GUIDE = read('components/exercise/ExerciseGuideModal.js');

test('the tile keeps its size, falls back to the glyph and is hidden from screen readers', () => {
  expect(THUMB).toContain('width: side, height: side');
  expect(THUMB).toContain('style={StyleSheet.absoluteFill}');
  expect(THUMB).toContain('url && failed !== url ?');
  expect(THUMB).toContain('onError={() => setFailed(url)}');
  expect(THUMB).toContain('recyclingKey={url}');
  expect(THUMB).toContain('importantForAccessibility="no-hide-descendants"');
  expect(THUMB).not.toMatch(/ActivityIndicator|<Skeleton/);
});

test('the "Edit plan" rows carry the same small still as a workout\'s rows, and never a library picture on a custom exercise', () => {
  const builder = read('screens/ManualBuilderScreen.js');
  expect(builder).toContain('<ExerciseThumb exercise={ex} size="small" />');
  expect(read('screens/RoutineDetailScreen.js')).toContain('<ExerciseThumb exercise={exercise} size="small" />');
  expect(builder.match(/isCustom: exercise\.isCustom \?\? exercise\.is_custom \?\? null,/g)).toHaveLength(2);
});

test('the plan, session, record and lift lists carry the still, from the library row and never a bare name', () => {
  expect(read('screens/PlanDetailScreen.js')).toContain('<ExerciseThumb exercise={line.exercise} size="small" />');
  expect(read('components/workout/summary/SummaryExerciseRows.js')).toContain('<ExerciseThumb exercise={lookup?.get?.(ex.exerciseId) ?? null} />');
  expect(read('screens/AllRecordsScreen.js')).toContain('<ExerciseThumb exercise={exercise} />');
  expect(read('screens/ManageRecordsScreen.js')).toContain('<ExerciseThumb exercise={e.exercise} size="small" />');
  expect(read('screens/LiftProgressScreen.js')).toContain('<ExerciseThumb exercise={item.exercise} />');
});

test('"About" is a 48 dp sibling of the row press and only opens the Guide', () => {
  const rowEnd = PICKER.indexOf('</TouchableOpacity>', PICKER.indexOf('style={styles.pickerRow}'));
  const about = PICKER.indexOf('label={`About ${item.name}`}');
  expect(about).toBeGreaterThan(rowEnd);
  const control = PICKER.slice(about, PICKER.indexOf('</Press>', about));
  expect(control).toContain('setGuideFor(item)');
  expect(control).not.toMatch(/onSelect|togglePick|handleSelect|onClose/);
  expect(PICKER).toMatch(/pickerInfo: \{ width: spacing\.xxxl, minHeight: spacing\.xxxl/);
});

test('closing the Guide touches nothing but the Guide, and it is drawn inside the picker\'s own modal', () => {
  const at = PICKER.indexOf('<ExerciseGuideModal exercise={guideFor} onClose={() => setGuideFor(null)} />');
  expect(at).toBeGreaterThan(PICKER.indexOf('<FlashList'));
  expect(at).toBeLessThan(PICKER.lastIndexOf('</Modal>'));
  expect(PICKER.match(/guideFor/g)).toHaveLength(2);
});

test('the Guide over the picker never reaches the navigator of the screen beneath, nor deletes', () => {
  expect(GUIDE).not.toMatch(/useNavigation|useRoute|onSelect/);
  expect(GUIDE).toContain('canDelete={false}');
  expect(GUIDE).toContain('onRequestClose={back}');
});
