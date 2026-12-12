/**
 * ReminderTimePicker - the one real time picker for every reminder time (F-040, LOC-1027).
 *
 * Reminder times used to be chosen from preset lists (training 06:00 to 20:00 in nine presets, a meal 07:00 to
 * 21:00 in twelve, quiet hours in seven), so a shift worker training at 05:30 or 21:30 could not set it. This opens
 * the phone's own time picker (the app's existing `@react-native-community/datetimepicker` through
 * `EatenTimePicker`, no new dependency) on the time as it stands, and reports a whole `{ hour, minute }`: any time
 * of the day, to the minute.
 *
 * `useReminderTimePicker()` gives a screen one picker for all of its time rows: `open({ title, hour, minute,
 * onPick })` shows it, and `element` is what the screen draws once.
 */
import { useCallback, useState } from 'react';
import EatenTimePicker from '../food/EatenTimePicker';

/** A Date today at hour:minute (the picker reads only its hours and minutes). */
export function timeToDate(hour, minute) {
  const d = new Date();
  d.setHours(Number.isFinite(hour) ? hour : 0, Number.isFinite(minute) ? minute : 0, 0, 0);
  return d;
}

/** The { hour, minute } a picked Date carries. */
export function dateToTime(date) {
  return { hour: date.getHours(), minute: date.getMinutes() };
}

/**
 * @returns {{ open: (req: { title: string, hour: number, minute: number, onPick: (t: {hour:number,minute:number}) => void }) => void, element: any }}
 */
export function useReminderTimePicker() {
  const [req, setReq] = useState(null);
  const open = useCallback((next) => setReq(next), []);
  const close = useCallback(() => setReq(null), []);
  const element = req ? (
    <EatenTimePicker
      visible
      title={req.title}
      value={timeToDate(req.hour, req.minute)}
      onChange={(d) => { const picked = dateToTime(d); req.onPick(picked); }}
      onClose={close}
    />
  ) : null;
  return { open, element };
}

export default useReminderTimePicker;
