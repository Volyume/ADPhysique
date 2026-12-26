/**
 * The second line of an archived plan's row: its workout count and when it was used, because two archived plans
 * often carry the same name. The dates are the first and latest workout done from the plan; a plan never trained
 * from says when it was made. No archive date is stored, so none is claimed.
 */
import { format } from 'date-fns';
import { joinSep } from './displayFormat';

function day(ms, now) {
  const at = Number(ms);
  if (!Number.isFinite(at) || at <= 0) return null;
  const date = new Date(at);
  return format(date, date.getFullYear() === new Date(now).getFullYear() ? 'd MMM' : 'd MMM yyyy');
}

/**
 * @param {{ createdAt?: number }} plan
 * @param {string|null} count the row's "3 workouts" line
 * @param {{ firstAt: number, lastAt: number }|null} [span] getPlanTrainedSpans' entry for this plan
 * @param {number} [now]
 * @returns {string|null}
 */
export function archivedPlanMeta(plan, count, span = null, now = Date.now()) {
  const first = day(span?.firstAt, now);
  const last = day(span?.lastAt, now);
  let when = null;
  if (first && last) when = first === last ? `trained ${first}` : `trained ${first} to ${last}`;
  else {
    const made = day(plan?.createdAt, now);
    if (made) when = `created ${made}`;
  }
  return joinSep(count, when) || null;
}
