/**
 * Best coach 5.1 item 5 (D275): on a cut, protein does not crowd out carbohydrate for the smallest
 * people on the lowest calories. When the day would hold under 130 g of carbohydrate (the usual
 * daily reference amount), protein eases down until it holds 130 g, and never under the approach's
 * own floor (2.0 to 2.2 g per kg of bodyweight, the top of the usual evidence range). Calories and
 * fat do not move. Everyone with room for both keeps the owner's cutting figures exactly, and so
 * does a person who picked Advanced or their own figure.
 */
export const CUT_MIN_CARBS_G = 130;
const CUT_GOALS = ['mild_cut', 'aggressive_cut'];

export function easeCutProtein({ proteinG, fatG, goal, approach, targetKcal, floorG }) {
  if (!CUT_GOALS.includes(goal) || !['standard', 'optimised'].includes(approach) || !(targetKcal > 0) || !(floorG > 0)) return proteinG;
  const room = (targetKcal - fatG * 9 - CUT_MIN_CARBS_G * 4) / 4;
  return Math.min(proteinG, Math.max(floorG, room));
}
