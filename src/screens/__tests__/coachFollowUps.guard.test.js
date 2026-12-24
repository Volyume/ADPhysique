/**
 * Source guards for the 2026-12-24 device walk (lead brief): places a mount test would need the whole screen for.
 */
import fs from 'fs';
import path from 'path';

const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');

test('a block summary opened from Training blocks goes Back to that tab, not to Coach', () => {
  const calls = read('screens/MesocycleBuilderScreen.js').match(/navigateCrossTab\(navigation, 'ProfileTab', 'BlockReflection', \{[^}]*\}/g);
  expect(calls).toHaveLength(2);
  for (const c of calls) expect(c).toContain("returnToTab: 'PlansTab'");
});

test('the block decision links keep a gap when they wrap', () => {
  expect(read('components/train/BlockDecisionPanel.js')).toMatch(/links: \{[^}]*flexWrap: 'wrap'[^}]*rowGap: spacing\.sm/);
});

test('closing the entry form puts Body metrics back where the person was', () => {
  const src = read('screens/BodyMetricsScreen.js');
  // Before the form unmounts, so the shorter page is never drawn at the old offset.
  expect(src).toMatch(/closeForm = useCallback\(\(\) => \{\s*if \(openedFromYRef\.current != null\) scrollRef\.current\?\.scrollTo\?\.\(\{ y: openedFromYRef\.current, animated: false \}\);/);
  expect(src).toMatch(/setFormMode\('edit'\);\s*if \(openedFromYRef\.current == null\) openedFromYRef\.current = scrollYRef\.current;/);
});

test('a set count is never written "1 sets"', () => {
  for (const f of ['RoutineDetailScreen', 'BuildWorkoutScreen', 'ManualBuilderScreen', 'YearOfLiftsScreen']) {
    expect(read(`screens/${f}.js`)).not.toMatch(/\$\{[^}]*(sets|totalSets)[^}]*\} sets\b|recommendedSets\} sets/);
  }
});
