/**
 * planSchedule: the library's "why this plan does not fit" line and the weeks
 * a plan's block runs. Pins: more days than chosen or unticked kit is named in
 * one line; a plan that fits, a full gym, or a person with no answers gets
 * nothing; the week list follows the block the app writes.
 */
import { planUnfitReason, blockWeekLines, routineMinutes } from '../planSchedule';

const plan = (days) => ({ tags: `gender:all days:${days}` });

describe('planUnfitReason', () => {
  test('more training days than chosen', () => {
    expect(planUnfitReason(plan(4), [], { daysPerWeek: 3, equipment: 'full_gym' })).toBe('Needs 4 or more training days');
    expect(planUnfitReason(plan(3), [], { daysPerWeek: 3, equipment: 'full_gym' })).toBeNull();
    expect(planUnfitReason(plan(2), [], { daysPerWeek: 5, equipment: 'full_gym' })).toBeNull();
  });

  test('kit the person did not tick is named; a full gym covers everything', () => {
    const kit = ['barbell', 'cable', 'machine', 'bodyweight'];
    expect(planUnfitReason(plan(3), kit, { daysPerWeek: 3, equipment: 'dumbbells_only', equipmentItems: ['dumbbells'] }))
      .toBe('Needs a barbell, a cable machine and weight machines');
    expect(planUnfitReason(plan(3), ['kettlebell', ...kit], { daysPerWeek: 3, equipment: 'full_gym' })).toBeNull();
    expect(planUnfitReason(plan(3), ['dumbbell', 'bodyweight'], { equipment: 'dumbbells_only' })).toBeNull();
    expect(planUnfitReason(plan(3), ['kettlebell'], { equipment: 'home_gym', equipmentItems: ['kettlebells'] })).toBeNull();
  });

  test('nothing to judge by, nothing said', () => {
    expect(planUnfitReason(plan(6), ['cable'], null)).toBeNull();
    expect(planUnfitReason(plan(6), ['cable'], {})).toBeNull();
  });
});

describe('blockWeekLines and routineMinutes', () => {
  test('an ordinary plan runs the six-week block, the last week lighter', () => {
    const weeks = blockWeekLines(null, (i) => `w${i}`);
    expect(weeks.map((w) => w.detail)).toEqual([
      '3 reps to spare on each set', '2 reps to spare on each set', '2 reps to spare on each set',
      '1 rep to spare on each set', '1 rep to spare on each set', 'Lighter week: fewer sets, 4 reps to spare on each set',
    ]);
  });

  test('an authored plan shows its own phases and set counts', () => {
    const facts = {
      kind: 'authored',
      authored: {
        phases: { ramp1: { weekRir: 2 }, growth: { weekRir: 1 }, reduction: { weekRir: 3 } },
        blocks: { first: ['ramp1', 'growth', 'reduction'] },
        sessions: [{ exercises: [{ key: 'a', muscle: 'chest', sets: { ramp1: 3, growth: 4, reduction: 2 } }] }],
      },
    };
    expect(blockWeekLines(facts, () => '')).toEqual([
      { week: 1, word: 'Ramp 1', detail: '3 sets, 2 reps to spare on each set' },
      { week: 2, word: 'Growth', detail: '4 sets, 1 rep to spare on each set' },
      { week: 3, word: 'Recovery', detail: '2 sets, 3 reps to spare on each set' },
    ]);
  });

  test('no rows, no time', () => {
    expect(routineMinutes([])).toBeNull();
  });
});
