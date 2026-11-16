/**
 * P1-03 (LOC-398, review round 1): the Nutrition root's one solid action.
 * The Diary draws one "Add food" per meal. Exactly one of them is the amber
 * primary: the first meal with nothing logged yet. The screen derives it from
 * the same entriesBySlot the cards are drawn from and hands it to MealSection
 * as primaryAdd; once every meal has food, no "Add food" is solid. Source guard
 * (the screen mounts through the heavy harness in screen-mount.test.js).
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'DiaryScreen.js'), 'utf8');

describe('the Diary marks the next meal to log as its one solid action', () => {
  test('the next meal is the first visible slot with no entries, and null when all have food', () => {
    expect(SRC).toMatch(/const nextMealToLogKey = visibleSlots\.find\(\(m\) => !\(entriesBySlot\[m\.key\]\?\.length\)\)\?\.key \?\? null;/);
  });

  test('only the MealSection of that meal is told primaryAdd', () => {
    expect(SRC).toMatch(/primaryAdd=\{slot\.key === nextMealToLogKey\}/);
    expect(SRC.match(/primaryAdd=/g)).toHaveLength(1);
  });
});
