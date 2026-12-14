/**
 * blockWeekFacts.test.js (LOC-1117, defect 10)
 *
 * Pins that "Week N of M" has ONE source. Train (block adviser), the active Plan and Training blocks each
 * worked out their own total; a block row whose durationWeeks and plannedWeeks differ read "of 4" on one
 * screen and "of 6" on another. plannedWeeks is the schedule length, durationWeeks only its fallback.
 */
import fs from 'fs';
import path from 'path';
import { getBlockStatus, BLOCK_PLANNED_WEEKS } from '../mesocycle';
import { blockWeekFacts } from '../blockWeek';

const NOW = new Date(2026, 8, 17, 12).getTime();
const DAY = 24 * 3600 * 1000;
const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

describe('blockWeekFacts', () => {
  test('a row whose two length fields differ reads its planned length, with the week from the start date', () => {
    const f = blockWeekFacts({ startDate: NOW - 8 * DAY, plannedWeeks: 6, durationWeeks: 4 }, NOW);
    expect(f.totalWeeks).toBe(6);
    expect(f.currentWeek).toBe(2);
    expect(f.currentWeek).toBe(getBlockStatus(NOW - 8 * DAY, 6, NOW).currentWeek);
  });
  test('durationWeeks is only the fallback, then the one default', () => {
    expect(blockWeekFacts({ startDate: NOW, durationWeeks: 5 }, NOW).totalWeeks).toBe(5);
    expect(blockWeekFacts({ startDate: NOW }, NOW).totalWeeks).toBe(BLOCK_PLANNED_WEEKS);
    expect(blockWeekFacts(null)).toBeNull();
  });
  test('every screen that prints the week reads it through this function and none re-derives the total', () => {
    for (const rel of ['lib/blockAdvisor.js', 'screens/PlanDetailScreen.js', 'screens/MesocycleBuilderScreen.js']) {
      const src = read(rel);
      expect(src).toContain('blockWeekFacts(');
      expect(src).not.toMatch(/durationWeeks \|\| 4|plannedWeeks \|\| durationWeeks|plannedWeeks \?\? [a-zA-Z.?]*durationWeeks \?\? 5/);
    }
  });
});
