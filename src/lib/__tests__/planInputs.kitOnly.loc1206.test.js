/**
 * LOC-1206 ruling 1 (F-061): the equipment the planner is given comes from the ticked kit.
 * A kettlebell-only or band-only person is stored as home_gym / bodyweight (the profiles the other
 * engines understand), but the planner must see the kit itself, so the structure engine refuses
 * the week in plain words instead of building a barbell plan from a profile they do not have.
 */
import { buildPlanInputs } from '../planAutoGen';

const BASE = { trainingGoal: 'mens_physique', trainingPhase: 'build', experience: 'intermediate', daysPerWeek: 4 };

describe('buildPlanInputs equipment (F-061)', () => {
  test.each([
    [{ equipment: 'home_gym', equipmentItems: ['kettlebells'] }, 'kettlebells'],
    [{ equipment: 'bodyweight', equipmentItems: ['bands'] }, 'bands'],
    [{ equipment: 'home_gym', equipmentItems: ['kettlebells', 'bands'] }, 'kettlebells'],
  ])('%j gives the planner %s', (stored, expected) => {
    expect(buildPlanInputs({ ...BASE, ...stored }).equipment).toBe(expected);
  });

  test.each([
    [{ equipment: 'home_gym', equipmentItems: ['barbell', 'dumbbells'] }, 'home_gym'],
    [{ equipment: 'dumbbells_only', equipmentItems: ['dumbbells', 'kettlebells'] }, 'dumbbells_only'],
    [{ equipment: 'full_gym' }, 'full_gym'],
    [{ equipment: 'bodyweight', equipmentItems: [] }, 'bodyweight'],
    [{}, 'full_gym'],
  ])('%j is unchanged: %s', (stored, expected) => {
    expect(buildPlanInputs({ ...BASE, ...stored }).equipment).toBe(expected);
  });
});
