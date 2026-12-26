/**
 * plateCaption: the read-only line under the weight on a barbell exercise,
 * "20 kg bar + 2 × 25 kg each side" (LOC-1090, F-173).
 *
 * A caption, not a calculator: it never edits the weight, offers no plate
 * picker and keeps no inventory (D57: the plate calculator stays out). It
 * only says how the weight already typed is loaded on a standard bar, so a
 * lifter at the rack does not do the sum. Pure, no I/O, deterministic.
 *
 * Plates are the usual full set. The weight minus the bar is shared equally
 * between the two sides and filled greedily from the heaviest plate. When the
 * weight cannot be made exactly (a half kilo that no pair of plates gives, a
 * number at or below the bar) there is no caption rather than a wrong one.
 */
import { weightFigure } from './format';
import { PLATES_KG, PLATES_LB, loadableAround, platePair } from './loadable';

// The multiplication sign with its spaces, kept as one constant (a count of plates, not a load by reps).
const TIMES = ' \u00d7 ';

export { PLATES_KG, PLATES_LB };

/**
 * @param {number|string} total  the weight in the person's gym unit
 * @param {number} bar           the bar in the same unit
 * @param {'kg'|'lbs'} [unit='kg']
 * @returns {string|null} the caption, or null when there is nothing exact to say
 */
export function plateCaption(total, bar, unit = 'kg') {
  const t = Number(total);
  const b = Number(bar);
  if (total == null || total === '' || !Number.isFinite(t) || !Number.isFinite(b) || b <= 0) return null;
  const lb = unit === 'lbs';
  const perSide = Math.round(((t - b) / 2) * 1000) / 1000;
  if (!(perSide > 0)) return null;
  let left = perSide;
  const picks = [];
  for (const plate of (lb ? PLATES_LB : PLATES_KG)) {
    const count = Math.floor(left / plate + 1e-9);
    if (count > 0) {
      picks.push(count > 1 ? [count, weightFigure(plate)].join(TIMES) : weightFigure(plate));
      left = Math.round((left - count * plate) * 1000) / 1000;
    }
  }
  if (left > 0 || picks.length === 0) return null;
  const u = lb ? 'lb' : 'kg';
  return `${weightFigure(b)} ${u} bar + ${picks.join(' + ')} ${u} each side`;
}

/**
 * The line in the caption's place when the usual plates cannot make a weight: the nearer weight to load (the lower on a
 * tie) and the two either side that they can, "Load 60 kg: standard plates make 60 or 62.5 kg, not 61". Null when the weight can be made, or is the bar alone or less.
 * `atMost` (a recovery week): the weight to load is never above the one asked for.
 * `converted`: the weight was entered in the other unit, so nobody asked for this exact figure and it is not named.
 */
export function plateGap(total, bar, unit = 'kg', opts = {}) {
  const near = nearestLoad(total, bar, unit, opts);
  if (!near) return null;
  const u = unit === 'lbs' ? 'lb' : 'kg';
  const line = `Load ${weightFigure(near.load)} ${u}: standard plates make ${weightFigure(near.under)} or ${weightFigure(near.over)} ${u}`;
  return opts.converted ? line : `${line}, not ${weightFigure(Number(total))}`;
}

/** The weight that line names and the two either side, as numbers in the same unit; null wherever the line is null. */
export function nearestLoad(total, bar, unit = 'kg', { atMost = false } = {}) {
  if (plateCaption(total, bar, unit)) return null;
  const t = Number(total);
  const b = Number(bar);
  if (total == null || total === '' || !Number.isFinite(t) || !Number.isFinite(b) || b <= 0 || t <= b) return null;
  // The same answer the coach's own targets are rounded by (loadable.js).
  const { under, over } = loadableAround({ kind: 'bar', step: platePair(unit), bar: b }, t);
  return { load: atMost || t - under <= over - t ? under : over, under, over };
}

/**
 * Where to scroll so a caption cut by the bottom edge of the list reads whole, or null when nothing is cut: it is all on
 * show, or all below the edge (cleanly absent). `whole`: the row of chips at the top of the list, which the move must not
 * cut in half either: it goes just past them, or, where one is open and being read, nothing moves. `maxY`: as far as the
 * list may go (the row being typed into stays below the column labels); past that the caption is left wholly off instead.
 */
const CHIPS_CLOSED_MAX = 96; // two rows of closed chips; taller means one is open
export function captionRevealY({ top, height, offset, viewport, whole = null, maxY = Infinity }) {
  if (!(viewport > 0) || !(height > 0)) return null;
  const edge = offset + viewport;
  if (top >= edge || top + height <= edge) return null;
  const y = offset + (top + height - edge);
  const chipsEnd = whole ? whole.top + whole.height : 0;
  if (y > maxY) return top >= viewport ? top - viewport : null;
  if (!whole || y <= whole.top || y >= chipsEnd) return y;
  return whole.height <= CHIPS_CLOSED_MAX && chipsEnd < top && chipsEnd <= maxY ? chipsEnd : null;
}
