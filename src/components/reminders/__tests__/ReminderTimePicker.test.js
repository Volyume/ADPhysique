/**
 * F-040 (LOC-1027): the reminder time picker reports a whole { hour, minute }, any time of the day to the minute.
 * The preset lists it replaces stopped at 06:00 and 20:00; 05:30 and 21:45 must round-trip.
 */
jest.mock('../../food/EatenTimePicker', () => 'EatenTimePicker');
const { timeToDate, dateToTime } = require('../ReminderTimePicker');

describe('ReminderTimePicker time helpers', () => {
  test.each([[5, 30], [21, 45], [0, 0], [23, 59], [6, 5]])('%i:%i round-trips to the minute', (h, m) => {
    expect(dateToTime(timeToDate(h, m))).toEqual({ hour: h, minute: m });
  });
  test('a missing time falls back to midnight, never NaN', () => {
    expect(dateToTime(timeToDate(undefined, undefined))).toEqual({ hour: 0, minute: 0 });
  });
});
