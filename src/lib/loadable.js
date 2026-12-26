/**
 * loadable: which weights a piece of kit can be set to, in kilograms (25 Dec 2026).
 *
 * The one place that knows it. The coach's suggestions (livePrescription), the plate line under the weight box
 * (plateCaption) and the warm-up steps (smartWarmup) all ask here, so a weight the coach suggests is never one the
 * plate line says cannot be loaded.
 *
 *   barbell           the bar plus pairs of the usual plates: 2.5 kg steps from the bar
 *   dumbbell          the rack: 1 kg steps to 10 kg, then 2.5 kg, or 2 kg for a person on the even sizes
 *   kettlebell        the sizes a set is sold in
 *   machine, cable    the exercise's own step where it has one, else 2.5 kg; a Smith machine takes plate pairs
 *   anything else     not known: null, and the caller leaves the weight alone
 *
 * Pure, no I/O, deterministic, and imports nothing.
 */
export const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25];
export const PLATES_LB = [45, 35, 25, 10, 5, 2.5];

/** The smallest change a bar can take: a pair of the lightest plate. */
export const platePair = (unit = 'kg') => 2 * Math.min(...(unit === 'lbs' ? PLATES_LB : PLATES_KG));
const DEFAULT_BAR = 20;

const EPS = 1e-6;
const isOn = (w, step) => Math.abs(w / step - Math.round(w / step)) < EPS;
const tidy = (w) => Math.round(w * 1000) / 1000;
const atOrBelow = (w, step, from = 0) => tidy(from + Math.floor((w - from) / step + EPS) * step);
const atOrAbove = (w, step, from = 0) => tidy(from + Math.ceil((w - from) / step - EPS) * step);

// ── Kettlebells ─────────────────────────────────────────────────────────────
// Standard cast/competition ladder, in kilograms.
// Lead ruling (final pass, 2026-09-05): 2 kg steps stop at 12 kg. Above
// that the ladder moves in the 4 kg steps a cast-iron set is sold in, so
// "the next bell" is one most people actually own (16 -> 20 -> 24). A
// person with competition 2 kg steps types the bell they have.
export const KETTLEBELL_LADDER_KG = Object.freeze([
  4, 6, 8, 10, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48,
]);

// Above the ruled ladder its own last step, 4 kg, carries on (engine review
// 2026-12-24): 48 used to step to 50.5, which is no bell at all.
const TOP_LADDER_BELL_KG = 48;
const HEAVY_BELL_STEP_KG = 4;

/** The heaviest bell at or under `kg`, or null under the smallest one. */
export function bellAtOrBelowKg(kg) {
  if (kg > TOP_LADDER_BELL_KG) return Math.floor(kg / HEAVY_BELL_STEP_KG) * HEAVY_BELL_STEP_KG;
  return KETTLEBELL_LADDER_KG.reduce((best, bell) => (bell <= kg ? bell : best), null);
}

/**
 * PURE. The next real bell size strictly above `current`, or null when
 * there is none to give - a non-positive / non-finite load - in which case the caller keeps its ordinary increment
 * behaviour rather than inventing a bell. A load that is not itself a bell
 * size still snaps UP to the next one (15 -> 16), never down.
 *
 * Double-bell work (the corpus marks doubles by NAME only - "Double
 * Kettlebell Press" etc. - it carries no per-bell flag) logs the weight of
 * one bell, so the same ladder applies per bell with no special case.
 */
export function nextKettlebellLoadKg(current) {
  const w = Number(current);
  if (!Number.isFinite(w) || w <= 0) return null;
  for (const bell of KETTLEBELL_LADDER_KG) {
    if (bell > w) return bell;
  }
  return (Math.floor(w / HEAVY_BELL_STEP_KG) + 1) * HEAVY_BELL_STEP_KG;
}

/**
 * PURE. The bell one step DOWN the ladder from `current` (the largest bell
 * strictly below it), or null when there is none. The keyboard bar's "-"
 * key needs this: stepping down by the gap to the NEXT bell up skipped
 * bells (12 kg minus the 4 kg gap to 16 gave 8 kg, past the 10 on the
 * shelf; D220 addendum 37, audit D7).
 */
export function prevKettlebellLoadKg(current) {
  const w = Number(current);
  if (!Number.isFinite(w) || w <= 0) return null;
  if (w > TOP_LADDER_BELL_KG) return (Math.ceil(w / HEAVY_BELL_STEP_KG) - 1) * HEAVY_BELL_STEP_KG;
  let prev = null;
  for (const bell of KETTLEBELL_LADDER_KG) {
    if (bell < w) prev = bell;
  }
  return prev;
}

// ── Dumbbells ───────────────────────────────────────────────────────────────
/** From 10 kg up a dumbbell rack steps by 2.5 kg, or by 2 kg when the load is on that grid only. */
export function dumbbellRackStep(base) {
  return !isOn(base, 2.5) && isOn(base, 2) ? 2 : 2.5;
}

/**
 * Dumbbell racks are discrete too (D220 addendum 34, 2026-10-09, the logger
 * audit's D11: the 5%-capped plate increment put a 22 kg bell at 23 kg,
 * which no rack has). The next bell up from `current`, in kg: below 10 kg
 * racks step by 1 kg; from 10 kg a rack steps by 2.5 kg or by 2 kg, and the
 * load the person is already lifting says which rack they are on (a load on
 * the 2.5 grid steps 2.5; a load on the even grid steps 2; a load on
 * neither rounds up to the 2.5 grid). Null for a non-positive or non-finite
 * load, so the caller keeps its ordinary increment.
 */
export function nextDumbbellLoadKg(current) {
  const w = Number(current);
  if (!Number.isFinite(w) || w <= 0) return null;
  if (w < 10) return Math.floor(w) + 1;
  if (isOn(w, 2.5)) return w + 2.5;
  if (isOn(w, 2)) return w + 2;
  return Math.ceil(w / 2.5) * 2.5;
}

/**
 * PURE. The dumbbell one step down the rack from `current`, by the same
 * rack rule nextDumbbellLoadKg reads upward: at or below 10 kg the rack
 * steps by 1 kg; above 10 kg a load on the 2.5 grid steps 2.5 and a load on
 * the even grid steps 2; a load on neither drops to the 2.5 grid below.
 * Null at or below 1 kg, or for a non-finite load.
 */
export function prevDumbbellLoadKg(current) {
  const w = Number(current);
  if (!Number.isFinite(w) || w <= 1) return null;
  if (w <= 10) return Math.ceil(w) - 1;
  if (isOn(w, 2.5)) return w - 2.5;
  if (isOn(w, 2)) return w - 2;
  return Math.floor(w / 2.5) * 2.5;
}

// ── The one question ────────────────────────────────────────────────────────
/**
 * What the exercise is loaded with, or null where that is not known. Takes the `equipment_category` value or the raw
 * `equipment` text.
 */
export function kitFor({ equipmentCategory = null, incrementKg = null, barKg = null } = {}) {
  const name = String(equipmentCategory || '').toLowerCase();
  if (name.includes('kettlebell')) return { kind: 'kettlebell' };
  if (name.includes('dumbbell')) return { kind: 'dumbbell' };
  if (name.includes('barbell')) return { kind: 'bar', step: platePair(), bar: Number(barKg) > 0 ? Number(barKg) : DEFAULT_BAR };
  if (name.includes('smith')) return { kind: 'stack', step: platePair() };
  if (name.includes('machine') || name.includes('cable')) return { kind: 'stack', step: Number(incrementKg) > 0 ? Number(incrementKg) : platePair() };
  return null;
}

/**
 * The weights the kit can be set to around `weight`: the nearest at or under it and at or over it, both `weight` itself
 * (and `on` true) where it can be made. `under` is null when there is none. `base` is the load the person is on, which
 * says which dumbbell rack they use. Under the bar, a lighter bar is meant: plain plate-pair steps.
 * Some bells are sold but are not a step the coach takes (14 and 18 kg kettlebells, a 7.5 kg dumbbell): somebody who
 * lifts one is on a real weight, but `steps: true` leaves them out, for a weight nobody has asked for yet.
 * @returns {{on: boolean, under: number|null, over: number}}
 */
export function loadableAround(kit, weight, base = weight, { steps = false } = {}) {
  const w = Number(weight);
  const some = (n) => (n > 0 ? n : null);
  if (kit.kind === 'kettlebell') {
    const bell = bellAtOrBelowKg(w);
    if (bell === w || (!steps && w >= KETTLEBELL_LADDER_KG[0] && isOn(w, 2))) return { on: true, under: w, over: w };
    return { on: false, under: bell, over: nextKettlebellLoadKg(w) };
  }
  if (kit.kind === 'dumbbell') {
    const step = w < 10 ? 1 : dumbbellRackStep(base);
    if (w > 0 && (isOn(w, step) || (!steps && (isOn(w, 2.5) || isOn(w, 2))))) return { on: true, under: w, over: w };
    return { on: false, under: some(atOrBelow(w, step)), over: atOrAbove(w, step) };
  }
  const { step, bar = 0 } = kit;
  if (w >= bar - EPS) {
    const [under, over] = [atOrBelow(w, step, bar), atOrAbove(w, step, bar)];
    return Math.abs(over - under) < EPS && w > 0 ? { on: true, under: w, over: w } : { on: false, under: some(under), over: over || step };
  }
  if (w > 0 && isOn(w, step)) return { on: true, under: w, over: w };
  return { on: false, under: some(atOrBelow(w, step)), over: Math.min(bar, atOrAbove(w, step)) };
}

/** The next weight the kit can be set to strictly above `weight`. */
export function nextLoadable(kit, weight) {
  if (kit.kind === 'kettlebell') return nextKettlebellLoadKg(weight);
  if (kit.kind === 'dumbbell') return nextDumbbellLoadKg(weight);
  return loadableAround(kit, weight + 0.002).over;
}

/** The next one strictly below it, or null when there is none. */
export function prevLoadable(kit, weight) {
  if (kit.kind === 'kettlebell') return prevKettlebellLoadKg(weight);
  if (kit.kind === 'dumbbell') return prevDumbbellLoadKg(weight);
  return loadableAround(kit, weight - 0.002).under;
}
