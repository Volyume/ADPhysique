/**
 * mesocycle.js
 * Standalone mesocycle scheduler, week progression, deload detection,
 * and autoregulation reader for the Volyume Coach Engine v2.
 *
 * Pure functions, no DB calls, no side effects.
 * All inputs are plain values or serialisable objects.
 *
 * WHAT IS LIVE HERE AND WHAT IS NOT (F-396, so nobody designs the plan flow
 * against the wrong block). LIVE: BLOCK_PLANNED_WEEKS / BLOCK_DELOAD_WEEK (the
 * 6-week block `activatePlanWithBlock` writes), localDaysElapsed,
 * parseBlockStartMs, getCurrentBlockWeekIndex, getBlockStatus,
 * blockCompletionState, applyTimeCrunch. NOT LIVE: MESO_SCHEDULE,
 * getMesoSchedule, getCurrentMesoWeek, evaluateAutoReg and predictDeloadWeek
 * are the old 5/6-week "experience schedule" narrative layer. They have no
 * production caller; they stay as a DST cross-check and are a standing D37
 * founder-triage item, so deleting them needs that ruling, not a clean-up.
 */

// ---------------------------------------------------------------------------
// Mesocycle schedule constants
// ---------------------------------------------------------------------------

/**
 * C5-P11-01 (D96): the length of the block the app ACTUALLY creates.
 *
 * `activatePlanWithBlock` (database.js) writes one shape for everyone:
 * BLOCK_PLANNED_WEEKS weeks, the last of them the recovery week. The
 * planEngine's "Why this plan" narrative used to derive its own week
 * count from the user's experience level and told beginners and
 * intermediates "The plan spans 5 weeks" while every other surface said
 * "Week 1 of 6" over six dots. Experience never reaches the block
 * writer, so there was no 5-week block to describe.
 *
 * Both the writer and every sentence about it now read these two
 * constants, so the explanation cannot drift from the block again.
 */
export const BLOCK_PLANNED_WEEKS = 6;
export const BLOCK_DELOAD_WEEK = BLOCK_PLANNED_WEEKS; // the last week is the recovery week

// NOT the block the app writes (that is BLOCK_PLANNED_WEEKS = 6 for everyone,
// experience-independent). This is the retired experience-based 5/6-week
// narrative schedule; only the unreferenced helpers below read it.
const MESO_SCHEDULE = {
  // beginner / intermediate: 4 accumulation + 1 recovery = 5 weeks
  standard: [
    { week: 1, phase: 'intro',   setsMultiplier: 1.00, label: 'Introduction week. Settle into the movements.' },
    { week: 2, phase: 'build',   setsMultiplier: 1.10, label: 'Build week. Push a little harder.' },
    { week: 3, phase: 'build',   setsMultiplier: 1.20, label: 'Build week. Keep the momentum going.' },
    { week: 4, phase: 'peak',    setsMultiplier: 1.25, label: 'Peak week. Your best effort this block.' },
    { week: 5, phase: 'recovery', setsMultiplier: 0.50, label: 'Recovery week. Back off and recharge.' },
  ],
  // advanced / competitive: 5 accumulation + 1 recovery = 6 weeks
  advanced: [
    { week: 1, phase: 'intro',   setsMultiplier: 1.00, label: 'Introduction week. Settle into the movements.' },
    { week: 2, phase: 'build',   setsMultiplier: 1.07, label: 'Build week. Add a little.' },
    { week: 3, phase: 'build',   setsMultiplier: 1.14, label: 'Build week. Keep climbing.' },
    { week: 4, phase: 'build',   setsMultiplier: 1.20, label: 'Build week. Push harder.' },
    { week: 5, phase: 'peak',    setsMultiplier: 1.25, label: 'Peak week. Your best effort this block.' },
    { week: 6, phase: 'recovery', setsMultiplier: 0.50, label: 'Recovery week. Back off and recharge.' },
  ],
};

// ---------------------------------------------------------------------------
// Week calculation
// ---------------------------------------------------------------------------

/**
 * Whole local calendar days from startMs to endMs, never negative.
 *
 * F10 (EN-11): the shared DST-safe day counter. Compare local calendar days
 * rather than raw ms deltas so a DST jump during the block (spring-forward /
 * fall-back) doesn't shift the user's week counter by a day. We anchor at
 * local midnight on each side and count whole calendar days, which is what
 * the user's calendar shows them anyway. Both getCurrentMesoWeek and
 * getBlockStatus count days through here so they can never disagree about
 * which week a date falls in.
 *
 * @param {number} startMs - epoch ms
 * @param {number} endMs - epoch ms
 * @returns {number} whole calendar days elapsed (>= 0)
 */
// Exported (Stage 3 remediation, 2026-08-09): blockMetrics' per-session
// week attribution must share THIS day-counting, not fork its own raw-ms
// division (the exact F10/EN-11 divergence class this function removed).
export function localDaysElapsed(startMs, endMs) {
  const startDayMs = (() => { const d = new Date(startMs); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); })();
  const endDayMs   = (() => { const d = new Date(endMs); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); })();
  // Math.round: local midnights across a DST boundary sit 23 or 25 raw hours
  // apart, so rounding recovers the exact calendar-day count.
  return Math.max(0, Math.round((endDayMs - startDayMs) / (1000 * 60 * 60 * 24)));
}

/**
 * Returns which week of the current mesocycle we are in (1-indexed).
 * Wraps back to 1 after the schedule length.
 *
 * RETAINED DESPITE ZERO PRODUCTION CALLERS (Campaign 4,
 * coherence-cleanup-2026-08-10, AUDIT-DEAD-FUNCTIONS.md §2.9, Class D):
 * this is a deliberate seam, not dead code, for two independent reasons:
 *   1. DST oracle -- mesocycle.f10.dst.test.js asserts this function and the
 *      LIVE getBlockStatus never disagree across a UK DST fall-back, so
 *      deleting it would remove the only cross-check that proves the live
 *      block-week maths is DST-safe.
 *   2. Single-resolver guard family -- blockWeekResolver.test.js pins that no
 *      screen/hook re-implements block/week date maths independently of this
 *      shared resolver family (getCurrentMesoWeek / getBlockStatus /
 *      getCurrentBlockWeekIndex, all in this file). Block-bound code always
 *      resolves through getCurrentBlockWeekIndex + getBlockStatus, never
 *      through this narrative layer (see blockLifecycle.stage1.test.js).
 * A future dead-code sweep must not delete this on a naive zero-caller read.
 *
 * @param {string|number} startDateMs - epoch ms (or ISO string) of mesocycle start
 * @param {'beginner'|'intermediate'|'advanced'|'competitive'} experience
 * @param {number} [nowMs] - epoch ms to treat as "now"; defaults to Date.now().
 *   Injectable so tests can pin the clock without monkey-patching Date.
 * @returns {number} 1-based week number
 */
export function getCurrentMesoWeek(startDateMs, experience = 'intermediate', nowMs = Date.now(), { wrap = true } = {}) {
  const schedule = getMesoSchedule(experience);
  const start = parseBlockStartMs(startDateMs);
  // CALC-8: an invalid start (NaN / undefined) used to propagate NaN out as the
  // week number. Fall back to week 1 instead.
  if (!Number.isFinite(start)) return 1;
  const daysElapsed = localDaysElapsed(start, nowMs);
  const weeksElapsed = Math.floor(daysElapsed / 7);
  // Stage 1 (2026-08-09): wrap stays the default for the generic
  // autoregulation narrative; { wrap: false } clamps at the end of the
  // EXPERIENCE SCHEDULE (5 or 6 weeks) instead of dressing week 7 up as
  // "Introduction week" again. NOTE: this is the schedule's length, not a
  // block's plannedWeeks. Block-bound code must not use this function at
  // all: the honest block week comes from getCurrentBlockWeekIndex +
  // getBlockStatus (which is what the database resolver uses). This
  // narrative layer currently has no production callers.
  if (!wrap) return Math.min(weeksElapsed + 1, schedule.length);
  return (weeksElapsed % schedule.length) + 1;
}

/**
 * Returns which week (1-indexed) of THIS BLOCK's own real schedule "now"
 * falls in, clamped to its authoritative plannedWeeks.
 *
 * Wave 2 (cross-surface-consistency-audit-2026-07-30): the single date-based
 * primitive database.js's getCurrentMesocycleWeek resolver uses to find the
 * TRUE current mesocycle_weeks row (mesocycle_weeks only has rows for
 * 1..plannedWeeks, so this clamps rather than growing past the schedule).
 * Shares localDaysElapsed (F10, DST-safe) with getCurrentMesoWeek and
 * getBlockStatus below, so all three can never disagree about which
 * calendar week a date falls in -- they differ only in what they clamp/wrap
 * for, because they answer different questions:
 *   - getCurrentMesoWeek:  position in the generic 5/6-week autoregulation
 *                          narrative (wraps by experience schedule length)
 *   - getBlockStatus:      has THIS block's real schedule finished
 *                          (deliberately UNclamped so weeksOverdue counts)
 *   - getCurrentBlockWeekIndex: which mesocycle_weeks ROW exists right now
 *                          for THIS block (clamped to plannedWeeks, since no
 *                          row exists beyond it)
 *
 * @param {string|number} startDateMs - epoch ms (or ISO string) of block start
 * @param {number} plannedWeeks - the block's authoritative total weeks
 * @param {number} [nowMs] - epoch ms to treat as "now"
 * @returns {number} 1-based week index, clamped to [1, plannedWeeks]
 */
// C6 T-2 (D97-24): a stored date-ONLY string ('YYYY-MM-DD') is the block's
// calendar start day and must anchor at LOCAL midnight - new Date(str)
// parses it as UTC midnight, which lands 19:00-20:00 the PREVIOUS local
// day in the Americas (week ticking a day early) and one hour into the
// day under BST (an hour late at midnight). Full ISO timestamps keep
// their instant. Every status/week read in this module shares this rule.
export function parseBlockStartMs(v) {
  if (typeof v !== 'string') return v;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  return new Date(v).getTime();
}

export function getCurrentBlockWeekIndex(startDateMs, plannedWeeks, nowMs = Date.now()) {
  const start = parseBlockStartMs(startDateMs);
  const totalWeeks = Number.isFinite(plannedWeeks) && plannedWeeks > 0 ? Math.round(plannedWeeks) : 1;
  if (!Number.isFinite(start)) return 1;
  const daysElapsed = localDaysElapsed(start, nowMs);
  const weekIndex = Math.floor(daysElapsed / 7) + 1;
  return Math.min(Math.max(1, weekIndex), totalWeeks);
}

/**
 * Returns the full mesocycle schedule array for this experience level.
 *
 * @param {'beginner'|'intermediate'|'advanced'|'competitive'} experience
 * @returns {Array<{week, phase, setsMultiplier, label}>}
 */
export function getMesoSchedule(experience) {
  return (experience === 'advanced' || experience === 'competitive')
    ? MESO_SCHEDULE.advanced
    : MESO_SCHEDULE.standard;
}

// ---------------------------------------------------------------------------
// Autoregulation reader
// ---------------------------------------------------------------------------

/**
 * Computes the autoregulation adjustment recommendation based on a
 * window of recent session feedback objects.
 *
 * Feedback object shape:
 *   {
 *     sessionDifficulty:  1-5  (1=Very Easy, 5=Brutal)
 *     overallPump:        1-3  (1=None, 3=Good)
 *     soreness24hBefore:  1-3  (1=Fresh, 3=Sore)
 *     fatigueLevel:       1-5  (1=Fresh, 5=Exhausted)
 *     jointDiscomfort:    0-3  (0=None, 3=Significant)
 *   }
 *
 * Returns an action object:
 *   {
 *     action:    'continue' | 'hold_volume' | 'reduce_volume' | 'deload_now'
 *     setsAdjust: number  (signed %; e.g. -10 means drop 10%)
 *     message:   string   (plain English, jargon-free, ≤25 words)
 *   }
 *
 * @param {Object[]} feedbackWindow - last 1–4 sessions (most recent last)
 * @returns {{ action: string, setsAdjust: number, message: string }}
 */
export function evaluateAutoReg(feedbackWindow = []) {
  if (!feedbackWindow.length) {
    return { action: 'continue', setsAdjust: 0, message: 'Keep logging workouts and we\'ll start making personalised adjustments.' };
  }

  // Weight recent sessions more heavily
  const weights = feedbackWindow.map((_, i) => i + 1);
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  function weightedAvg(field) {
    return feedbackWindow.reduce((sum, fb, i) => sum + (fb[field] ?? 0) * weights[i], 0) / totalWeight;
  }

  const avgDifficulty    = weightedAvg('sessionDifficulty');   // 1–5
  const avgFatigue       = weightedAvg('fatigueLevel');         // 1–5
  const avgSoreness      = weightedAvg('soreness24hBefore');    // 1–3
  const avgPump          = weightedAvg('overallPump');           // 1–3

  // Joint discomfort is an emergency brake
  const latestFb = feedbackWindow[feedbackWindow.length - 1];
  if ((latestFb?.jointDiscomfort ?? 0) >= 3) {
    return {
      action: 'deload_now',
      setsAdjust: -50,
      message: 'Joint discomfort is significant. Cut your sets roughly in half this week and avoid any painful movements.',
    };
  }

  // Multi-session joint discomfort (≥2 twice in window)
  const jointAlerts = feedbackWindow.filter(fb => (fb.jointDiscomfort ?? 0) >= 2).length;
  if (jointAlerts >= 2) {
    return {
      action: 'reduce_volume',
      setsAdjust: -20,
      message: 'Persistent joint discomfort detected. Dropping sets by around 20% this week. Swap any painful exercises.',
    };
  }

  // Exhaustion pattern
  if (avgFatigue >= 4.5 && avgDifficulty >= 4.5) {
    return {
      action: 'deload_now',
      setsAdjust: -50,
      message: 'Multiple very hard workouts with high fatigue. That points to a recovery week.',
    };
  }

  // Overreaching signals: high fatigue + coming in sore
  if (avgFatigue >= 4 && avgSoreness >= 2.5) {
    return {
      action: 'reduce_volume',
      setsAdjust: -15,
      message: 'Coming into workouts sore with high fatigue. Trim your sets by around 15% this week to protect recovery.',
    };
  }

  // Sessions brutally hard with poor pump (poor recovery/absorption)
  if (avgDifficulty >= 4.2 && avgPump <= 1.3) {
    return {
      action: 'hold_volume',
      setsAdjust: 0,
      message: 'Workouts feel hard but muscles feel flat. Keep your sets steady for now until recovery improves.',
    };
  }

  // Positive signal: sessions feel manageable, good pump, low soreness
  if (avgDifficulty <= 2.5 && avgPump >= 2.5 && avgSoreness <= 1.5 && avgFatigue <= 2.5) {
    return {
      action: 'continue',
      setsAdjust: 0,
      message: 'Recovery is excellent. Stay on track and add a set where workouts feel short.',
    };
  }

  // Slightly hard but managing
  if (avgDifficulty >= 3.8 && avgFatigue >= 3.5) {
    return {
      action: 'hold_volume',
      setsAdjust: 0,
      message: 'Training is challenging. Keep your sets steady this week and focus on sleep and nutrition.',
    };
  }

  return {
    action: 'continue',
    setsAdjust: 0,
    message: 'All signals normal. Continue the plan as written.',
  };
}

// ---------------------------------------------------------------------------
// Deload prediction
// ---------------------------------------------------------------------------

/**
 * Predicts how many weeks until a recovery week is likely needed,
 * based on current mesocycle position and recent feedback trend.
 *
 * @param {Object[]} feedbackWindow - recent sessions
 * @param {number}   mesoWeek       - current 1-indexed week
 * @param {'beginner'|'intermediate'|'advanced'|'competitive'} experience
 * @returns {{ weeksUntilDeload: number | null, reason: string }}
 */
export function predictDeloadWeek(feedbackWindow = [], mesoWeek = 1, experience = 'intermediate') {
  const schedule = getMesoSchedule(experience);
  const totalWeeks = schedule.length;
  const recoveryWeek = schedule.find(s => s.phase === 'recovery')?.week ?? totalWeeks;

  // Weeks left in this block before the scheduled recovery week
  const weeksToScheduled = recoveryWeek - mesoWeek;

  if (weeksToScheduled <= 0) {
    return { weeksUntilDeload: 0, reason: 'This is your rest week. Keep workouts lighter this week.' };
  }

  if (!feedbackWindow.length) {
    return {
      weeksUntilDeload: weeksToScheduled,
      reason: `Scheduled rest week is in ${weeksToScheduled} ${weeksToScheduled === 1 ? 'week' : 'weeks'}.`,
    };
  }

  // Check autoReg result
  const autoReg = evaluateAutoReg(feedbackWindow);

  if (autoReg.action === 'deload_now') {
    return {
      weeksUntilDeload: 0,
      reason: 'Your last few workouts point to taking your recovery week now rather than waiting.',
    };
  }

  if (autoReg.action === 'reduce_volume') {
    const early = Math.max(1, weeksToScheduled - 1);
    return {
      weeksUntilDeload: early,
      reason: `Fatigue is building. Rest week likely in about ${early} ${early === 1 ? 'week' : 'weeks'}.`,
    };
  }

  return {
    weeksUntilDeload: weeksToScheduled,
    reason: `Scheduled rest week is in ${weeksToScheduled} ${weeksToScheduled === 1 ? 'week' : 'weeks'}.`,
  };
}

// ---------------------------------------------------------------------------
// Time-crunch session trimmer
// ---------------------------------------------------------------------------

/**
 * Applies a "time crunch" adjustment to a session plan:
 * - Reduces rest between sets by 30%
 * - Drops the lowest-priority isolation exercises until the session fits
 *
 * @param {Object[]} exercises      - array of exercise objects with restSec, sets, etc.
 * @param {number}   targetMinutes  - hard cap for the trimmed session
 * @param {number}   estimateFn     - function(exercises) => estimated minutes
 * @returns {{ exercises: Object[], restReduction: number, dropped: string[] }}
 */
export function applyTimeCrunch(exercises, targetMinutes, estimateFn, options = {}) {
  if (!exercises?.length) {
    return { exercises: [], restReduction: 0.30, dropped: [] };
  }

  // Starter-session bounds (COMP-013). Off by default: when neither is set the
  // function behaves exactly as before for every existing caller. When set, a
  // final deterministic trim (Step 3) caps the session to a finishable subset.
  const { maxSetsPerExercise, maxExercises } = options;
  const hasStarterTrim = maxSetsPerExercise != null || maxExercises != null;

  // Step 1: reduce rest by 30%
  const withReducedRest = exercises.map(ex => ({
    ...ex,
    restSec: Math.round((ex.restSec ?? 90) * 0.70),
  }));

  if (!hasStarterTrim && estimateFn(withReducedRest) <= targetMinutes) {
    return { exercises: withReducedRest, restReduction: 0.30, dropped: [] };
  }

  // Starter sessions (COMP-013): a finishable subset that does NOT depend on the
  // minutes budget. Keep the first `maxExercises` in plan order and cap each at
  // `maxSetsPerExercise` — deterministic, the same lifts and order as Day 1, the
  // first N exercises (not the first N of an isolation-dropped survivor list).
  // This runs INSTEAD of the budget-fit isolation drop below.
  if (hasStarterTrim) {
    let starter = withReducedRest;
    const starterDropped = [];
    if (maxExercises != null && starter.length > maxExercises) {
      for (const ex of starter.slice(maxExercises)) starterDropped.push(ex.exerciseName);
      starter = starter.slice(0, maxExercises);
    }
    if (maxSetsPerExercise != null) {
      starter = starter.map(ex => ({ ...ex, sets: Math.min(ex.sets ?? 0, maxSetsPerExercise) }));
    }
    return { exercises: starter, restReduction: 0.30, dropped: starterDropped };
  }

  // Step 2: drop lowest-priority isolation exercises (compound always protected)
  // Priority order: compound > isolation (by compoundIsolation tag); within each, sort by sets
  const dropped = [];

  // Sort a working copy: compounds first, then isolations by fewest sets (easiest to drop)
  const sorted = [...withReducedRest].sort((a, b) => {
    const aIsIso = (a.compoundIsolation === 'isolation') ? 1 : 0;
    const bIsIso = (b.compoundIsolation === 'isolation') ? 1 : 0;
    if (aIsIso !== bIsIso) return aIsIso - bIsIso; // compounds first
    return (a.sets ?? 0) - (b.sets ?? 0); // fewer sets → drop first (still within isolation)
  });

  // We need to maintain original order for the exercises we keep;
  // build a removable set index
  const removable = sorted
    .filter(ex => ex.compoundIsolation === 'isolation')
    .reverse(); // last in sorted (highest sets) comes first in candidates

  let result = [...withReducedRest];
  for (const candidate of removable) {
    if (estimateFn(result) <= targetMinutes) break;
    const idx = result.findIndex(ex => ex.exerciseName === candidate.exerciseName && ex.sets === candidate.sets);
    if (idx !== -1) {
      dropped.push(result[idx].exerciseName);
      result.splice(idx, 1);
    }
  }

  return { exercises: result, restReduction: 0.30, dropped };
}


// ---------------------------------------------------------------------------
// Block completion detection
// ---------------------------------------------------------------------------

/**
 * Determines where a training block is in its lifecycle.
 *
 * @param {string|number} startDateMs - ISO date string or epoch ms of block start
 * @param {number} plannedWeeks - total weeks in the block (includes recovery week)
 * @returns {{
 *   status: 'active' | 'recovery' | 'completed_awaiting_decision',
 *   awaitingDecision: boolean,
 *   currentWeek: number,
 *   totalWeeks: number,
 *   weeksOverdue: number,
 *   recoveryWeek: number,
 * }}
 *
 * Status meaning (Stage 1, 2026-08-09):
 *   active   , still in the accumulation phase, keep training
 *   recovery , currently in the final (lighter) week of the block
 *   completed_awaiting_decision , the block (recovery week included) is
 *     finished; the user's explicit next-block decision is pending, however
 *     long that takes. awaitingDecision mirrors it as a boolean and
 *     weeksOverdue counts full weeks since the state began (0 in the first
 *     post-recovery week), so copy can say how long the decision has waited.
 */
/**
 * Campaign 18 adversarial closure, job A1. THE lifecycle state of a STORED
 * mesocycle row.
 *
 * WHY THIS EXISTS. `getBlockStatus` answers "where is this block in its
 * calendar", which is the right question for a LIVE block and the wrong one
 * for history: it cannot see that the user walked away in week two, because
 * the calendar runs out regardless. Two consumers needed the historical
 * question and each had grown its own answer:
 *
 *   - blockAdvisor's `completedPastBlock` (Campaign 16 epoch counting)
 *   - planAutoGen's structure memory, which read `m.completedAt` and
 *     `m.status === 'completed'` — NEITHER OF WHICH EXISTS. `mesocycles` has
 *     no completed_at column, `status` is written once with its DEFAULT
 *     'active' and nothing ever updates it. So every historical block read as
 *     not-completed and the structure memory could never fire. That defect is
 *     what this function replaces; the answer is derived from what the row
 *     ACTUALLY records, never from a column nobody writes.
 *
 * The three states, and the evidence behind each:
 *
 *   ACTIVE     the block's own calendar has not run out yet.
 *   COMPLETED  it ran to its planned end. A stored end_date at or after the
 *              planned end is the strongest evidence (one day of tolerance
 *              for local-date storage across a DST boundary); with no end
 *              date at all the calendar decides, which is exactly
 *              getBlockStatus's awaitingDecision.
 *   ABANDONED  the user left it early. `endActiveMesocycles` truncates the
 *              live block's end_date to TODAY when they switch away, so an
 *              end date BEFORE the planned end is a recorded fact about the
 *              athlete's behaviour, not an inference.
 *
 * A soft-deleted or undatable row is ABANDONED: it can never be counted as
 * evidence, and there is no state in which saying less would be unsafe.
 *
 * Pure, like everything else here. `nowMs` is injected.
 */
export const BLOCK_COMPLETION = Object.freeze({
  ACTIVE: 'active',
  COMPLETED: 'completed',
  ABANDONED: 'abandoned',
});

export function blockCompletionState(meso, nowMs = Date.now()) {
  if (!meso || typeof meso !== 'object') return BLOCK_COMPLETION.ABANDONED;
  if (meso.deletedAt != null || meso.deleted_at != null) return BLOCK_COMPLETION.ABANDONED;
  const start = parseBlockStartMs(meso.startDate ?? meso.start_date ?? null);
  const weeks = Number(meso.plannedWeeks ?? meso.planned_weeks
    ?? meso.durationWeeks ?? meso.duration_weeks);
  if (!Number.isFinite(start) || !(weeks > 0)) return BLOCK_COMPLETION.ABANDONED;

  const DAY_MS = 24 * 60 * 60 * 1000;
  const plannedEnd = start + weeks * 7 * DAY_MS - DAY_MS;
  const endRaw = meso.endDate ?? meso.end_date ?? null;
  const end = endRaw == null ? null : parseBlockStartMs(endRaw);
  if (end != null && Number.isFinite(end)) {
    return end >= plannedEnd ? BLOCK_COMPLETION.COMPLETED : BLOCK_COMPLETION.ABANDONED;
  }
  return getBlockStatus(start, weeks, nowMs).awaitingDecision
    ? BLOCK_COMPLETION.COMPLETED
    : BLOCK_COMPLETION.ACTIVE;
}

export function getBlockStatus(startDateMs, plannedWeeks, nowMs = Date.now()) {
  let start = parseBlockStartMs(startDateMs ?? nowMs);
  // Wave-3 review: mirror getCurrentMesoWeek's CALC-8 guard. An unparseable
  // stored start date used to propagate NaN into currentWeek/weeksOverdue
  // ('Week NaN' in any consumer). Treat it as a block starting now (week 1).
  if (!Number.isFinite(start)) start = nowMs;
  // F10 (EN-11): count whole LOCAL calendar days via the same DST-safe
  // anchoring getCurrentMesoWeek uses (localDaysElapsed). The old raw-ms
  // floor lost an hour across a DST change, so the two functions could
  // disagree by a day — and therefore by a whole week at a week boundary —
  // about where the block stands.
  const daysElapsed = localDaysElapsed(start, nowMs);
  const currentWeek = Math.floor(daysElapsed / 7) + 1;
  const recoveryWeek = plannedWeeks; // last week is always recovery

  // Stage 1 (adaptive mesocycle build, founder order 2026-08-09; blueprint
  // §1.8/§3.5): a finished block is ONE explicit state, however long it is
  // ignored. The old 'complete' -> 'overdue' split let consumers treat the
  // first post-recovery week differently from the fifth while the user
  // silently trained the deload row's targets under a wrapping narrative.
  // weeksOverdue still counts so copy can say how long the decision has
  // been waiting.
  let status;
  if (currentWeek < recoveryWeek) {
    status = 'active';
  } else if (currentWeek === recoveryWeek) {
    status = 'recovery';
  } else {
    status = 'completed_awaiting_decision';
  }

  return {
    status,
    awaitingDecision: status === 'completed_awaiting_decision',
    currentWeek,
    totalWeeks: plannedWeeks,
    weeksOverdue: Math.max(0, currentWeek - recoveryWeek - 1),
    recoveryWeek,
  };
}
