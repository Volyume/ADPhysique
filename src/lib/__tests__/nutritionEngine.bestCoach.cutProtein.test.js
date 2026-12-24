/** Best coach 5.1 item 5 (D275): protein leaves room for carbohydrate on a low-calorie cut. */
import { easeCutProtein } from '../bestCoach/cutProtein';

const base = { proteinG: 154, fatG: 44, goal: 'mild_cut', approach: 'optimised', targetKcal: 1200, floorG: 121 };

test('eases until the day holds 130 g of carbohydrate, and never under the floor', () => {
  expect(easeCutProtein({ ...base, targetKcal: 1500 })).toBe(146);
  expect(easeCutProtein(base)).toBe(121);
});
test('a larger target, another goal, or a chosen approach is untouched', () => {
  expect(easeCutProtein({ ...base, targetKcal: 1780 })).toBe(154);
  for (const over of [{ goal: 'recomp' }, { goal: 'maintain' }, { approach: 'advanced' }, { approach: 'custom' }]) {
    expect(easeCutProtein({ ...base, ...over })).toBe(154);
  }
});
