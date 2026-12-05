/**
 * reminderClock: the one way a reminder time is written on screen (LOC-866,
 * F-143).
 *
 * The Coaching reminders screen wrote "7 AM" for a whole hour and "7.30 pm"
 * for the evening backstop, and its next-check-in line built "6 PM:30" for a
 * time with minutes. One formatter now writes every time: lower-case am or pm,
 * a full stop between hour and minutes ("7.30 pm"), nothing after a whole hour
 * ("7 am"). Pure: it formats, it schedules nothing.
 */

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * @param {number} hour 0 to 23
 * @param {number} [minute] 0 to 59
 * @returns {string} "7 am", "12 pm", "7.30 pm"
 */
export function formatClock(hour, minute = 0) {
  const h = ((Math.trunc(Number(hour)) || 0) % 24 + 24) % 24;
  const m = Math.min(59, Math.max(0, Math.trunc(Number(minute)) || 0));
  const suffix = h < 12 ? 'am' : 'pm';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${twelve} ${suffix}` : `${twelve}.${String(m).padStart(2, '0')} ${suffix}`;
}

/**
 * "Thursday 24 Sep at 6 pm" for a Date (local time).
 * @param {Date} date
 * @returns {string}
 */
export function formatNextFire(date) {
  return `${DAY_NAMES[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]} at ${formatClock(date.getHours(), date.getMinutes())}`;
}
