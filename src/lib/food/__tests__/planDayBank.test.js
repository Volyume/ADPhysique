/**
 * planDayBank: the two pure helpers that let the meal builder and the diary
 * re-sync follow "Plan a bigger day" (the calorie bank, the one thing that may
 * move a single day). Pinned against the REAL food-level editor: a banked day
 * is sized through it (protein protected, floor held, the person's own item
 * labels kept), no bank returns the very same day, and a diary date is matched
 * to the stored plan day by the planned rows actually on it, never by counting
 * days from today.
 */
import {
  planDayForDate, editPlanDayForDate, planDayIndexForPlannedRows, diarySlotFor, bankedDayLine, slotTotalsForDate,
} from '../planDayBank';
import { resolveComponent } from '../curatedFoods';
import { mealTotals } from '../curatedMeals';

function meal(slot, components) {
  const items = components.map((c) => resolveComponent(c.food, c.g));
  return { slot, mealId: slot, name: slot, components, items, totals: mealTotals(items) };
}
function dayOf(...slots) {
  const totals = mealTotals(slots.flatMap((s) => s.items));
  return { slots, totals };
}
const base = () => dayOf(
  meal('meal_1', [{ food: 'oats', g: 80 }, { food: 'whey', g: 40 }]),
  meal('meal_2', [{ food: 'chicken_breast', g: 180 }, { food: 'white_rice', g: 200 }]),
);
const rowsOf = (day) => day.slots.flatMap((s) => s.items.map((it) => ({
  meal_slot: diarySlotFor(s.slot), food_ref: it.foodRef, kcal: it.kcal, quantity_g: it.quantityG, is_planned: 1,
})));

describe('planDayForDate', () => {
  test('no delta returns the very same day object', () => {
    const day = base();
    expect(planDayForDate(day, { deltaKcal: 0, floorKcal: 1200 })).toBe(day);
    expect(planDayForDate(day, {})).toBe(day);
  });

  test('a bigger day grows the portions, leaves protein staples and the stored day alone', () => {
    const day = base();
    const before = JSON.stringify(day);
    const out = planDayForDate(day, { deltaKcal: 300, floorKcal: 500 });
    expect(out.totals.kcal - day.totals.kcal).toBeGreaterThan(250);
    expect(out.slots[1].items[0].quantityG).toBe(180);
    expect(JSON.stringify(day)).toBe(before);
  });

  test('keeps the labels the person set on each item', () => {
    const day = base();
    day.slots[1].items[1] = { ...day.slots[1].items[1], weightState: 'raw' };
    day.slots[0].items[0] = { ...day.slots[0].items[0], weightState: 'cooked' };
    const out = planDayForDate(day, { deltaKcal: 300, floorKcal: 500 });
    expect(out.slots[1].items[1].weightState).toBe('raw');
    expect(out.slots[0].items[0].weightState).toBe('cooked');
    expect(out.slots[1].items[1].quantityG).toBeGreaterThan(200);
  });

  test('a lower day never crosses the floor, and a cut with no floor is a hold', () => {
    const day = base();
    const floor = day.totals.kcal - 50;
    expect(planDayForDate(day, { deltaKcal: -400, floorKcal: floor }).totals.kcal).toBeGreaterThanOrEqual(floor);
    expect(planDayForDate(day, { deltaKcal: -400 }).totals.kcal).toBe(day.totals.kcal);
  });
});

describe('planDayIndexForPlannedRows', () => {
  const porridge = dayOf(meal('meal_1', [{ food: 'oats', g: 80 }]), meal('meal_2', [{ food: 'white_rice', g: 200 }]));
  const chicken = dayOf(meal('meal_1', [{ food: 'whey', g: 40 }]), meal('meal_2', [{ food: 'chicken_breast', g: 180 }]));

  test('finds the day whose meals hold every planned row, whatever the grams say', () => {
    const rows = rowsOf(chicken).map((r) => ({ ...r, quantity_g: r.quantity_g + 40 }));
    expect(planDayIndexForPlannedRows([porridge, chicken], rows)).toBe(1);
    expect(planDayIndexForPlannedRows([porridge, chicken], rows.slice(1))).toBe(1);
  });

  test('a food in another meal, a second copy, or an unknown food matches nothing', () => {
    const [first] = rowsOf(porridge);
    expect(planDayIndexForPlannedRows([porridge], [{ ...first, meal_slot: 'meal_3' }])).toBeNull();
    expect(planDayIndexForPlannedRows([porridge], [first, first])).toBeNull();
    expect(planDayIndexForPlannedRows([porridge], [{ ...first, food_ref: 'custom:x' }])).toBeNull();
    expect(planDayIndexForPlannedRows([porridge], [])).toBeNull();
  });

  test('several candidates: the closest calories, then the earliest', () => {
    const small = dayOf(meal('meal_1', [{ food: 'oats', g: 40 }]));
    const large = dayOf(meal('meal_1', [{ food: 'oats', g: 120 }]));
    expect(planDayIndexForPlannedRows([small, large], rowsOf(large))).toBe(1);
    expect(planDayIndexForPlannedRows([small, large], rowsOf(small))).toBe(0);
    expect(planDayIndexForPlannedRows([large, large], rowsOf(large))).toBe(0);
  });
});

// A banked date's target has not changed, so no food may say "the amount changed to match your new target".
describe('a banked view keeps each food\'s stored reason', () => {
  test('a moved portion gains no target-change reason; a reason already stored is kept', () => {
    const day = base();
    day.slots[0].components[0] = { ...day.slots[0].components[0], foodReason: 'your_usual' };
    const { day: out, change } = editPlanDayForDate(day, { deltaKcal: 300, floorKcal: 500 });
    expect(change.edits.length).toBeGreaterThan(0);
    const reasons = out.slots.flatMap((s) => s.components.map((c) => c.foodReason));
    expect(reasons).not.toContain('target_change');
    expect(out.slots[0].components[0].foodReason).toBe('your_usual');
    // The moved portion still carries its new grams.
    const moved = change.edits[0];
    const slot = out.slots.find((s) => s.slot === moved.slot);
    expect(slot.components.find((c) => c.food === moved.food).g).toBe(moved.gramsAfter);
  });
});

// The builder's one line under a banked day's header says only what the editor really did.
describe('bankedDayLine', () => {
  test('no bank is no line', () => {
    expect(bankedDayLine({ bankedDelta: 0, change: null })).toBeNull();
    expect(bankedDayLine()).toBeNull();
  });

  test('the whole move realised: the portions are sized for the day', () => {
    const { change } = editPlanDayForDate(base(), { deltaKcal: 300, floorKcal: 500 });
    expect(Math.abs(change.adjustmentKcalApplied - 300)).toBeLessThanOrEqual(10);
    expect(bankedDayLine({ bankedDelta: 300, change })).toBe('Higher-calorie day. These portions are sized for it.');
  });

  test('nothing the editor may resize: the meals stay as planned, and the line does not claim otherwise', () => {
    // A saved meal or recipe carries no components, so no portion moves.
    const fixed = { slots: [{ slot: 'meal_1', name: 'My stew', items: base().slots[1].items, totals: base().slots[1].totals }] };
    const { day, change } = editPlanDayForDate(fixed, { deltaKcal: 300, floorKcal: 500 });
    expect(day.slots[0].items).toBe(fixed.slots[0].items);
    expect(change.adjustmentKcalApplied).toBe(0);
    expect(bankedDayLine({ bankedDelta: 300, change })).toBe('Higher-calorie day. These meals stay as planned.');
    expect(bankedDayLine({ bankedDelta: -120, change: { adjustmentKcalApplied: 0 } })).toBe('Lower-calorie day. These meals stay as planned.');
  });

  test('part of the move: sized as close as they go', () => {
    expect(bankedDayLine({ bankedDelta: 300, change: { adjustmentKcalApplied: 140 } }))
      .toBe('Higher-calorie day. These portions are sized as close to it as they go.');
    // A lower day the floor held part-way reads the same way.
    expect(bankedDayLine({ bankedDelta: -200, change: { adjustmentKcalApplied: -60, floorHeld: true } }))
      .toBe('Lower-calorie day. These portions are sized as close to it as they go.');
  });
});

// A swap sheet lists each choice at the size the plate will draw it on that date.
describe('slotTotalsForDate', () => {
  const replacement = () => meal('other', [{ food: 'chicken_breast', g: 160 }, { food: 'white_rice', g: 180 }]);

  test('no delta: the replacement\'s own totals', () => {
    const r = replacement();
    expect(slotTotalsForDate(base(), 'meal_2', r, { deltaKcal: 0, floorKcal: 500 })).toBe(r.totals);
    expect(slotTotalsForDate(base(), 'meal_2', r)).toBe(r.totals);
    expect(slotTotalsForDate(base(), 'meal_2', null, { deltaKcal: 300 })).toBeNull();
  });

  test('a banked date: the totals of that meal inside the banked day, protein untouched', () => {
    const day = base();
    const r = replacement();
    const shown = slotTotalsForDate(day, 'meal_2', r, { deltaKcal: 300, floorKcal: 500 });
    const whole = planDayForDate({ ...day, slots: [day.slots[0], { ...r, slot: 'meal_2' }] }, { deltaKcal: 300, floorKcal: 500 });
    expect(shown).toEqual(whole.slots[1].totals);
    expect(shown.kcal).toBeGreaterThanOrEqual(r.totals.kcal);
    // The protein staple keeps its grams; only the carb portion moved.
    expect(whole.slots[1].components.find((c) => c.food === 'chicken_breast').g).toBe(160);
    // The stored day and the replacement are not changed.
    expect(day.slots[1].name).toBe('meal_2');
    expect(r.slot).toBe('other');
  });
});
