/**
 * D338: the legacy set multiplier is held to a real baseline, a bounded climb and a ceiling. Before this a muscle whose
 * week-1 target was 1 (front delts after a good block) and whose week-5 target was 8 had every set multiplied by eight:
 * 32 sets of overhead press in one workout.
 */
import {
  computeWeeklySessionAllocation, LEGACY_MAX_FACTOR, LEGACY_MAX_SERVED_SETS,
} from '../coachApply';

const press = { exerciseId: 'ohp', primaryMuscle: 'front_delts', recommendedSets: 4 };
const bench = { exerciseId: 'bench', primaryMuscle: 'chest', recommendedSets: 3 };

describe('computeWeeklySessionAllocation, plans the old way', () => {
  it('serves the plan own sets when week 1 planned next to nothing for the muscle', () => {
    expect(computeWeeklySessionAllocation([press], { front_delts: 8 }, { front_delts: 1 })).toEqual({ ohp: 4 });
    expect(computeWeeklySessionAllocation([press], { front_delts: 8 }, { front_delts: 0 })).toEqual({ ohp: 4 });
  });

  it('leaves an ordinary climb exactly as it was', () => {
    expect(computeWeeklySessionAllocation([bench], { chest: 12 }, { chest: 8 })).toEqual({ bench: 5 });
    expect(computeWeeklySessionAllocation([bench], { chest: 20 }, { chest: 8 })).toEqual({ bench: 8 });
    expect(computeWeeklySessionAllocation([bench], { chest: 4 }, { chest: 8 })).toEqual({ bench: 2 });
  });

  it('never climbs past the largest factor, nor past the ceiling for one exercise', () => {
    const served = computeWeeklySessionAllocation([press, bench], { front_delts: 16, chest: 40 }, { front_delts: 2, chest: 8 });
    expect(served.ohp).toBeLessThanOrEqual(Math.min(4 * LEGACY_MAX_FACTOR, LEGACY_MAX_SERVED_SETS));
    expect(served.bench).toBeLessThanOrEqual(3 * LEGACY_MAX_FACTOR);
    expect(served.ohp).toBe(10);
  });

  it('never lowers a plan that itself asks for more than the ceiling', () => {
    const big = { exerciseId: 'gvt', primaryMuscle: 'chest', recommendedSets: 12 };
    expect(computeWeeklySessionAllocation([big], { chest: 8 }, { chest: 8 })).toEqual({ gvt: 12 });
  });
});
