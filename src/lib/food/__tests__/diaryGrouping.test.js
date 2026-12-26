/** "Group diary by meal" (founder ruling 26 Dec 2026: flat diary by default, grouping optional). */
import { inDiaryOrder } from '../diaryOrder';

jest.mock('../../errorLog', () => ({ logError: jest.fn() }));
const load = () => {
  jest.resetModules();
  const AsyncStorage = require('@react-native-async-storage/async-storage');
  return { AsyncStorage: AsyncStorage.default ?? AsyncStorage, g: require('../diaryGrouping'), logError: require('../../errorLog').logError };
};

describe('the preference', () => {
  test('is off with nothing stored, and off for a person with a stored meal count', async () => {
    const { AsyncStorage, g } = load();
    await AsyncStorage.clear();
    await g.refreshDiaryGrouping();
    expect(g.isDiaryGrouped()).toBe(false);
    await AsyncStorage.setItem('@volyume_meals_per_day', '6');
    await g.refreshDiaryGrouping();
    expect(g.isDiaryGrouped()).toBe(false);
  });

  test('setting it stores it and tells every open surface', async () => {
    const { AsyncStorage, g } = load();
    const heard = jest.fn();
    const stop = g.subscribeDiaryGrouping(heard);
    await g.setDiaryGrouped(true);
    expect(g.isDiaryGrouped()).toBe(true);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(await AsyncStorage.getItem('@volyume_diary_group_meals')).toBe('1');
    stop();
    await g.setDiaryGrouped(false);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(await AsyncStorage.getItem('@volyume_diary_group_meals')).toBe('0');
  });

  test('a read that began before a press does not undo the press; a failed read is logged and changes nothing', async () => {
    const { AsyncStorage, g, logError } = load();
    let answer;
    const spy = jest.spyOn(AsyncStorage, 'getItem').mockImplementationOnce(() => new Promise((r) => { answer = r; }));
    const reading = g.refreshDiaryGrouping();
    await g.setDiaryGrouped(true);
    answer(null);
    await reading;
    expect(g.isDiaryGrouped()).toBe(true);
    spy.mockImplementationOnce(() => Promise.reject(new Error('disk')));
    await g.refreshDiaryGrouping();
    expect(g.isDiaryGrouped()).toBe(true);
    expect(logError).toHaveBeenCalledWith('diaryGrouping.read', expect.any(Error));
    spy.mockRestore();
  });
});

describe('the words, the stored meal and the order', () => {
  const g = require('../diaryGrouping');
  const { inferMealSlotForHour } = require('../mealSlots');

  test('the meal is named when there is one, and not otherwise', () => {
    expect([g.addTitle('Meal 1'), g.addTitle(null)]).toEqual(['Add to Meal 1', 'Add']);
    expect([g.addedMessage('Oats', 'Meal 1'), g.addedMessage('Oats', null)]).toEqual(['Oats added to Meal 1.', 'Oats added.']);
  });

  test('today takes the time of day over the person\'s count; another day takes the first meal', () => {
    const six = ['meal_1', 'meal_2', 'meal_3', 'meal_4', 'meal_5', 'meal_6'];
    for (const h of [6, 10, 13, 16, 19, 22]) {
      const now = new Date(2026, 11, 26, h);
      expect(g.flatMealSlot({ mealsPerDay: 6, now })).toBe(inferMealSlotForHour(h, six));
      expect(g.flatMealSlot({ mealsPerDay: 6, isToday: false, now })).toBe('meal_1');
    }
    expect(g.flatMealSlot({ mealsPerDay: 6, now: new Date(2026, 11, 26, 22) })).not.toBe('meal_1');
  });

  test('the day is in the order added or left in; when a food was eaten plays no part; ties stay as they came', () => {
    const rows = [
      { id: 'c', logged_at: 30 }, { id: 'a', eaten_at: 10, logged_at: 90 }, { id: 'b1', logged_at: 20 }, { id: 'b2', logged_at: 20 },
      { id: 'moved', logged_at: 99, sort_index: 25 }, { id: 'old', created_at: 5 },
    ];
    expect(inDiaryOrder(rows).map((e) => e.id)).toEqual(['old', 'b1', 'b2', 'moved', 'c', 'a']);
    expect(rows[0].id).toBe('c');
  });

  test('rows with no saved place that share a moment go by time eaten, then created, then id; a saved place ignores time', () => {
    const synced = (id, over) => ({ id, logged_at: 50, ...over });
    const rows = [synced('z', { eaten_at: 9 }), synced('n'), synced('y', { eaten_at: 7, created_at: 2 }), synced('x', { eaten_at: 7, created_at: 1 }), synced('w', { eaten_at: 7, created_at: 1 })];
    expect(inDiaryOrder(rows).map((e) => e.id)).toEqual(['w', 'x', 'y', 'z', 'n']);
    expect(inDiaryOrder([{ id: 'late', sort_index: 1, eaten_at: 99 }, { id: 'early', sort_index: 2, eaten_at: 1 }]).map((e) => e.id)).toEqual(['late', 'early']);
  });
});
