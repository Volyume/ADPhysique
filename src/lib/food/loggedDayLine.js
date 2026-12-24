import { parseLocalDay } from '../dayKey';

/**
 * The points of a Food Insights line: one per LOGGED day, so the line never
 * dips to a false zero. Each carries its own time (`t`), which makes the chart
 * space the days by date, and the first and last logged days carry the labels,
 * so both ends of the line are named whether or not the window's own first and
 * last days were logged.
 * @param {string[]} days  the window's days, oldest first
 * @param {Map<string, object>} rollupByDate
 * @param {(rollup: object) => number} valueOf
 * @param {(iso: string) => string} labelOf
 */
export function loggedDayLine(days, rollupByDate, valueOf, labelOf) {
  const logged = days.filter((d) => (rollupByDate.get(d)?.entries_count ?? 0) > 0);
  return logged.map((iso, i) => ({
    value: Math.round(valueOf(rollupByDate.get(iso)) ?? 0),
    label: i === 0 || i === logged.length - 1 ? labelOf(iso) : '',
    iso,
    t: parseLocalDay(iso).getTime(),
  }));
}

/** A flat target rule under such a line, on the same days. */
export const targetRuleFor = (line, value) => line.map((p) => ({ value, t: p.t }));
