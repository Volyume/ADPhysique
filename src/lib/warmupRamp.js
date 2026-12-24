/**
 * warmupRamp — deterministic warm-up ramp from the working weight (B8,
 * audit 05 §B8: "pure arithmetic, not a coaching decision").
 *
 * The scheme is the standard strength-community ramp, fixed and identical
 * for everyone:
 *
 *   bar × 10   (barbell exercises only — get the pattern moving)
 *   40% × 5
 *   60% × 3
 *   80% × 2
 *
 * Percentages are of the working weight, rounded to the nearest 2.5 kg
 * (the house stepper increment — gym weights are kg-only by design).
 * Rows that collapse into each other after rounding, fall to or below the
 * bar (barbell) or zero (everything else), or reach the working weight are
 * dropped, so light lifts get a shorter ramp and very light lifts get none.
 *
 * IMPORTANT (recorded product decision, ActiveWorkoutScreen): warm-up
 * suggestions must NEVER auto-appear — an earlier auto-suggest chip was
 * removed because it appeared uninvited on every first set and made no
 * sense inside supersets. This module only computes; the screen shows the
 * result strictly behind an explicit user tap (the exercise overflow
 * sheet), and tapping a row marks the entry as a Warm-up set via the same
 * setType machinery as the manual picker. Keep it pull, never push.
 *
 * Pure, no I/O, deterministic.
 */

import { kgToLb, lbToKg } from './gymLoad';

export const WARMUP_STEPS = [
  { pct: 0.4, reps: 5 },
  { pct: 0.6, reps: 3 },
  { pct: 0.8, reps: 2 },
];

const roundTo = (kg, inc) => Math.round(kg / inc) * inc;

/**
 * @param {number} workingKg the working weight the ramp leads up to
 * @param {object} [opts]
 * @param {boolean} [opts.isBarbell=false] include the empty-bar row and
 *   floor percentage rows at the bar weight
 * @param {number} [opts.barKg=20] bar weight when isBarbell
 * @param {number} [opts.roundKg=2.5] rounding increment
 * @returns {{weight: number, reps: number, isBar: boolean}[]} ordered
 *   light-to-heavy; empty when the working weight is invalid or already
 *   light enough that no ramp row fits below it
 */
// Standard Olympic barbell (kg-only by design, UK). D95 (Campaign 4):
// relocated from plateMath.js when the D14/D57-rejected plate calculator's
// module was deleted - this constant was its one genuinely live export,
// consumed by the warm-up ramp's bar floor below.
export const DEFAULT_BAR_KG = 20;

// LOC-1090 (F-175): the range Settings > Workout offers for the bar, in kg.
// 15 kg is a women's bar, 20 kg the standard bar, up to 30 kg for a specialty
// bar. A stored or typed value outside it, or not a number, is brought back
// to the nearest valid half kilo (the default for junk) so a bad synced value
// can never reach the ramp or the plate caption.
export const BAR_KG_MIN = 5;
export const BAR_KG_MAX = 30;
export const BAR_KG_STEP = 0.5;

export function normaliseBarWeightKg(value) {
  const n = Number(value);
  if (value == null || value === '' || !Number.isFinite(n)) return DEFAULT_BAR_KG;
  const clamped = Math.min(BAR_KG_MAX, Math.max(BAR_KG_MIN, n));
  return Math.round(clamped / BAR_KG_STEP) * BAR_KG_STEP;
}

// LOC-1090 (F-174, review of f694c12ae): what is STORED for the bar. Kilograms
// are kept exactly (3 dp, inside the range) so a bar a pound lifter sets to
// 45 lb is not bent to the nearest half kilo (20.5 kg = 45.2 lb).
export function clampBarKg(value) {
  const n = Number(value);
  if (value == null || value === '' || !Number.isFinite(n)) return DEFAULT_BAR_KG;
  return Math.round(Math.min(BAR_KG_MAX, Math.max(BAR_KG_MIN, n)) * 1000) / 1000;
}

// The bar's pound range in Settings and the ramp (5 lb steps).
export const BAR_LB_MIN = 15;
export const BAR_LB_MAX = 65;
export const BAR_LB_STEP = 5;

/**
 * The bar, in kilograms, the way the gym unit counts it. Kilograms: the half
 * kilo. Pounds: the nearest 5 lb (the default 20 kg is 45 lb), converted back
 * exactly. Settings, the warm-up ramp and the plate caption all read the bar
 * through this, so they always show the same figure.
 * @param {*} value stored bar weight in kg
 * @param {'kg'|'lbs'} [unit]
 */
export function barKgFor(value, unit = 'kg') {
  if (unit !== 'lbs') return normaliseBarWeightKg(value);
  const lb = kgToLb(clampBarKg(value));
  const stepped = Math.round(lb / BAR_LB_STEP) * BAR_LB_STEP;
  return lbToKg(Math.min(BAR_LB_MAX, Math.max(BAR_LB_MIN, stepped)));
}

export function warmupRamp(workingKg, { isBarbell = false, barKg = 20, roundKg = 2.5, unit = 'kg' } = {}) {
  // In pounds the whole ramp is worked out in pounds (5 lb rounding) and each
  // row converted back to kilograms for storage, so every row is a figure the
  // lifter can load with pound plates.
  if (unit === 'lbs') {
    const rows = warmupRampCore(kgToLb(workingKg), { isBarbell, barKg: kgToLb(barKg), roundKg: BAR_LB_STEP });
    return rows.map((r) => ({ ...r, weight: lbToKg(r.weight) }));
  }
  return warmupRampCore(workingKg, { isBarbell, barKg, roundKg });
}

function warmupRampCore(workingKg, { isBarbell, barKg, roundKg }) {
  const working = Number(workingKg);
  if (!Number.isFinite(working) || working <= 0) return [];
  // Junk options fall back to the defaults rather than poisoning the
  // arithmetic: roundTo(w, 0) divides by zero and a NaN bar passes no
  // comparison, either of which would render "NaN kg" rows.
  const bar = Number(barKg);
  const safeBar = Number.isFinite(bar) && bar > 0 ? bar : 20;
  const inc = Number(roundKg);
  const safeInc = Number.isFinite(inc) && inc > 0 ? inc : 2.5;

  const rows = [];
  if (isBarbell && working > safeBar) {
    rows.push({ weight: safeBar, reps: 10, isBar: true });
  }

  for (const step of WARMUP_STEPS) {
    let w = roundTo(working * step.pct, safeInc);
    if (isBarbell) w = Math.max(w, safeBar);
    // Normalise -0 from rounding and drop rows that add nothing: at or
    // below the previous row, at or above the working weight, or zero.
    w += 0;
    const prev = rows.length ? rows[rows.length - 1].weight : 0;
    if (w <= prev || w >= working || w <= 0) continue;
    rows.push({ weight: w, reps: step.reps, isBar: false });
  }

  return rows;
}

/**
 * What a logged warm-up does to the lined-up ramp (the "Add warm-up sets"
 * queue the logger keeps for the exercise on screen).
 *
 * The queue is `{ exerciseId, rows: [{weight, reps}] still to come, resume }`.
 * A warm-up is logged by its own tick, whatever weight or reps the user typed
 * into it, so editing a row never touches `rows`: the next outstanding
 * warm-up loads, and only after the last one does the working entry return.
 *
 * `handled` tells the caller the queue owns the entry change. The logger's
 * generic "a warm-up was logged, switch to the first working set" step must
 * not run when it is true, or it overwrites the next warm-up and the
 * remaining rows vanish (LOC-832).
 *
 * @param {{exerciseId: *, rows: {weight: *, reps: *}[], resume: object}|null} queue
 * @param {*} exerciseId the exercise the warm-up was logged on
 * @returns {{handled: false, queueSpent?: boolean}
 *   | {handled: true, next: {weight: *, reps: *}, queue: object}
 *   | {handled: true, next: null, resume: object, queue: null}}
 */
export function advanceWarmupQueue(queue, exerciseId) {
  if (!queue || queue.exerciseId !== exerciseId) return { handled: false };
  const [next, ...rest] = Array.isArray(queue.rows) ? queue.rows : [];
  if (next) {
    return {
      handled: true,
      next: { weight: next.weight, reps: next.reps },
      queue: { ...queue, rows: rest },
    };
  }
  // The ramp is spent. With no working entry to hand back (the lifter turned
  // the entry into a warm-up themselves), the logger's own switch to the
  // first working set applies, so it is left unhandled.
  if (!queue.resume) return { handled: false, queueSpent: true };
  return { handled: true, next: null, resume: queue.resume, queue: null };
}

/**
 * The working entry a ramp hands back after its last warm-up. The card can be tapped in the moment the coach's numbers
 * have arrived but the boxes are not filled yet: the ramp then kept a blank working set, and set 1 came back empty and
 * could not be logged. With no weight in the box, the suggestion the ramp was built towards comes back instead.
 * No suggestion (a first-time lift) stays blank: that weight is the lifter's to choose.
 */
export function rampResume(entry, suggestion = null) {
  const kept = { weight: entry?.weight, reps: entry?.reps, isGhost: !!entry?.isGhost };
  const blank = kept.weight == null || kept.weight === '';
  if (!blank || !(Number(suggestion?.weight) > 0)) return kept;
  return { weight: suggestion.weight, reps: suggestion.repsTarget ?? kept.reps, isGhost: true };
}

/**
 * What a logged WORKING set does to a ramp that still has warm-ups outstanding
 * (LOC-1197, R116/R117). The outstanding warm-ups are not dropped: the next one
 * loads as the entry so it can be logged at its own weight and reps, and the
 * working entry just seeded for the next set becomes the queue's `resume`, so
 * it comes back after the last warm-up. `resume` is always the entry seeded
 * AFTER the working set, never the one from before the ramp was lined up.
 *
 * @param {{exerciseId: *, rows: {weight: *, reps: *}[]}|null} queue
 * @param {*} exerciseId the exercise the working set was logged on
 * @param {?{weight: *, reps: *, isGhost?: boolean, setType?: string}} entry the working entry exactly as it
 *   would show for the next working set (resolver, tick-run plan and Use last session applied)
 * @param {?{weight: *, reps: *}} seed what `seededEntryRef` should hold when it comes back
 *   (Use last session leaves the resolver's numbers there so the entry reads as typed)
 * @returns {?{next: {weight: *, reps: *}, queue: object}} null when nothing is outstanding
 */
export function warmupAfterWorkingSet(queue, exerciseId, entry = null, seed = null) {
  if (!queue || queue.exerciseId !== exerciseId) return null;
  const [next, ...rest] = Array.isArray(queue.rows) ? queue.rows : [];
  if (!next) return null;
  const resume = entry && typeof entry === 'object'
    ? { weight: entry.weight, reps: entry.reps, isGhost: !!entry.isGhost }
    : null;
  // The person's own working set type (back-off, failure...) comes back too.
  if (resume && typeof entry.setType === 'string' && entry.setType !== 'warmup') resume.setType = entry.setType;
  if (resume && seed && typeof seed === 'object') resume.seed = { weight: seed.weight, reps: seed.reps };
  return {
    next: { weight: next.weight, reps: next.reps },
    queue: { exerciseId, rows: rest, resume },
  };
}

/**
 * The entry "Use last session" puts in the wells for one last-session set
 * (history counted as typed, never the target). Shared by the tap and by the
 * working-set hand-back so both compute the same numbers.
 *
 * @param {{set: object}} lc the last-session cell
 * @param {boolean} noWeight reps-only or timed work
 * @param {*} fallbackReps reps when the last set has none
 * @returns {{weight: string, reps: *, isGhost: false}}
 */
export function lastSessionEntry(lc, noWeight, fallbackReps) {
  return {
    weight: noWeight ? '' : String(lc.set.weight ?? 0),
    reps: lc.set.actualReps ?? lc.set.reps ?? fallbackReps,
    isGhost: false,
  };
}

/**
 * Rebuild the lined-up warm-up ramp from a saved set draft. The draft carries
 * `warmupQueue: { rows, resume }` beside a warm-up entry (LOC-832); a draft
 * without it, one for a working entry, or one with a malformed ramp restores
 * no queue. An empty `rows` restores: the entry is the last warm-up.
 *
 * @param {object|null} draft the parsed set draft
 * @param {*} exerciseId the exercise the draft belongs to
 * @returns {{exerciseId: *, rows: {weight: *, reps: *}[], resume: object}|null}
 */
export function restoreWarmupQueue(draft, exerciseId) {
  const saved = draft ? draft.warmupQueue : null;
  // An empty `rows` is valid: the entry is the last (or only) warm-up, and the
  // queue still owns handing the working entry back after it is logged.
  if (!saved || !Array.isArray(saved.rows)) return null;
  // A ramp started from an entry the lifter had already set to Warm-up has no
  // working entry to hand back: `resume` is saved as an explicit null, and is
  // still valid. A draft with no `resume` key at all is a broken ramp.
  const resume = saved.resume;
  if (resume === undefined || (resume !== null && typeof resume !== 'object')) return null;
  // A row is a real warm-up (weight and reps above zero) or an empty one the lifter lined up to fill in ("Add another
  // warm-up": both blank). Anything else is a broken ramp.
  const isEmptyRow = (r) => r && r.weight === '' && r.reps === '';
  const rows = saved.rows.filter((r) => r && ((Number(r.weight) > 0 && Number(r.reps) > 0) || isEmptyRow(r)));
  if (rows.length !== saved.rows.length) return null;
  return {
    exerciseId,
    rows: rows.map((r) => ({ weight: r.weight, reps: r.reps })),
    resume: resume
      ? {
        weight: resume.weight,
        reps: resume.reps,
        isGhost: !!resume.isGhost,
        ...(typeof resume.setType === 'string' && resume.setType !== 'warmup' ? { setType: resume.setType } : {}),
        ...(resume.seed ? { seed: { weight: resume.seed.weight, reps: resume.seed.reps } } : {}),
      }
      : null,
  };
}

/**
 * Load one row of a ramp into the logger and line up what comes after it.
 *
 * Both ways of starting a ramp (the card's "Add warm-up sets" and a row picked
 * in the overflow "Warm-up sets" sheet) go through here, so they behave alike:
 * the picked row becomes the entry, every row after it is queued, and a row
 * before it is skipped because the lifter chose to start later. Before this
 * the sheet loaded the picked row alone, so logging it dropped the rest of the
 * ramp and the logger went straight to working sets.
 *
 * `resume` is the working entry to hand back once the last warm-up is logged.
 * Without one (an entry that is already a warm-up with no queue) the later
 * rows are still queued, with a null `resume`: they stay outstanding, and
 * after the last the logger's own switch to the first working set applies.
 *
 * @param {{exerciseId: *, rows: {weight: *, reps: *}[], index?: number,
 *   resume?: ?{weight: *, reps: *, isGhost?: boolean}}} input
 * @returns {?{entry: {weight: *, reps: *}, skipped: number,
 *   queue: {exerciseId: *, rows: {weight: *, reps: *}[], resume: ?object}}}
 *   null when `index` names no row
 */
export function loadWarmupRamp({ exerciseId, rows, index = 0, resume = null } = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const picked = list[index];
  if (!picked) return null;
  const safeResume = resume && typeof resume === 'object'
    ? { weight: resume.weight, reps: resume.reps, isGhost: !!resume.isGhost }
    : null;
  return {
    entry: { weight: picked.weight, reps: picked.reps },
    skipped: index,
    queue: {
      exerciseId,
      rows: list.slice(index + 1).map((r) => ({ weight: r.weight, reps: r.reps })),
      resume: safeResume,
    },
  };
}

/**
 * Add ONE empty warm-up row for the exercise on screen (the exercise menu's
 * "Add warm-up set"). The lifter types the warm-up's own weight and reps; no
 * percentage or rep count is suggested. The working entry the lifter had is
 * kept as the queue's `resume`, so logging (or skipping) the warm-up hands it
 * back untouched, and the warm-up never takes a working-set position (it is
 * numbered within its own kind). Any number can be added, one at a time.
 *
 * An entry that is already a warm-up is its own empty row to fill in, so there
 * is nothing to add and `null` comes back.
 *
 * @param {{weight: *, reps: *, setType?: string, isGhost?: boolean}} entry the entry on screen
 * @param {*} exerciseId
 * @returns {?{entry: {weight: string, reps: string},
 *   queue: {exerciseId: *, rows: [], resume: {weight: *, reps: *, isGhost: boolean}}}}
 */
export function startManualWarmup(entry, exerciseId) {
  if (!entry || (entry.setType ?? 'straight') === 'warmup') return null;
  return {
    entry: { weight: '', reps: '' },
    queue: {
      exerciseId,
      rows: [],
      resume: { weight: entry.weight, reps: entry.reps, isGhost: !!entry.isGhost },
    },
  };
}
