/**
 * programmePosition.js — Campaign 18 block-progression amendment.
 *
 * THE ONE PLACE TO LOOK. If you are a maintainer (or a future model) asking
 * any of these questions, the answer is here and nowhere else:
 *
 *   What sessions were required?          -> position.sessions
 *   Which are resolved, and why?          -> session.state + session.because
 *   What is next?                         -> position.nextSession
 *   Why is the block still accumulating?  -> position.preRecoveryOutstanding
 *   Where did that truth come from?       -> position.diagnostics + .source
 *
 * VOLYUME TRAINING IS SESSION-SEQUENCED. `getCurrentMesocycleWeek` still
 * answers the CALENDAR question - where the block's dates have reached - and
 * that reading is carried here as `calendarWeekIndex` so nothing loses it. It
 * no longer decides which workout is next, whether a week is finished, or
 * whether the recovery phase has begun. Position beats calendar.
 *
 * THE DEFECT THIS ENDS. `programmes.next_workout_index` was a single integer
 * advanced blindly on any completion, so an athlete whose next required
 * session was Legs, who trained Push & Arms instead, had the pointer moved
 * past Legs. Legs was never performed and never marked anything.
 *
 * IMPURE BY DESIGN, thin by intent: this module only fetches rows and hands
 * every judgement to `blockProgression`, which is pure and has no clock.
 */
import {
  getActivePlan, getRoutinesForPlan, getAllMesocyclesForUser, getMesocycleWeeks,
  getBlockTrainingData, getLiveSessionResolutions, getCurrentMesocycleWeek, getWorkoutsOutsideBlock,
} from './database';
import {
  resolveWeekSessions, nextOutstandingSession, weekProgressionResolved,
  executionSummary, SESSION_STATE,
} from './blockProgression';
import { plannedRecoveryWeek, resolveRecoveryState } from './recoveryState';
import { logError } from './errorLog';
import { localWeekStartMs, localWeekEndMs } from './dayKey';

// Number(null) is 0, not NaN, so a bare Number.isFinite check would turn an
// ABSENT anchor into anchor 0 and silently make every legacy block look like a
// new one. Null, undefined and '' are absent; everything else is measured.
const int = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : null;
};

/**
 * Workout rows as `getBlockTrainingData` returns them (raw, snake_case),
 * normalised to the shape the pure resolver reads. No filtering beyond what
 * that query already does: it selects completed workouts only.
 */
function normaliseWorkouts(rows = []) {
  return (Array.isArray(rows) ? rows : []).map((w) => ({
    id: w.id,
    routineId: w.routine_id ?? w.routineId ?? null,
    mesocycleWeekId: w.mesocycle_week_id ?? w.mesocycleWeekId ?? null,
    isCompleted: (w.is_completed ?? w.isCompleted) ? 1 : 0,
    deletedAt: w.deleted_at ?? w.deletedAt ?? null,
    startedAt: w.started_at ?? w.startedAt ?? null,
  }));
}

/**
 * THE LEGACY FLOOR (compatibility rule, documented where it is applied).
 *
 * A block with no `progressionAnchorWeek` was created under the broken
 * pointer, so the absence of a workout row in an earlier week is genuinely
 * AMBIGUOUS - it may mean the session was never done, or that the pointer
 * consumed it. Neither SKIPPED_BY_USER nor COMPLETED may be manufactured for
 * that, and resurrecting every historical gap would send an established user
 * back several weeks mid-block.
 *
 * So for a legacy block the candidate range is floored at the furthest week
 * the athlete has ACTUALLY trained. Earlier ambiguity is left alone: not
 * resolved, not resurrected, simply not claimed either way.
 *
 * New blocks carry an anchor of 1 and get the full model with no floor, so
 * this rule dies with the blocks that need it.
 */
function candidateFloor({ anchorWeek, weeks, workouts }) {
  const anchor = int(anchorWeek);
  if (anchor != null) return { floor: Math.max(1, anchor), legacy: false };
  const trainedWeekIndex = weeks
    .filter((w) => workouts.some((x) => x.mesocycleWeekId === w.id))
    .map((w) => int(w.weekIndex) ?? 0);
  const floor = trainedWeekIndex.length ? Math.max(...trainedWeekIndex) : 1;
  return { floor: Math.max(1, floor), legacy: true };
}

/** The weeks left before recovery, counted from the week the outstanding work belongs to: that is the week being trained. */
function countedFromWork(state, activeWeekIndex) {
  if (!state || activeWeekIndex == null || activeWeekIndex >= state.weekIndex || activeWeekIndex >= state.recoveryWeek) return state;
  return { ...state, weeksToRecovery: state.recoveryWeek - activeWeekIndex };
}

/**
 * The athlete's authoritative programme position.
 *
 * Returns null when there is no active block or the read fails - callers then
 * fall back to whatever they showed before, which is honest: an unreadable
 * block is not evidence of anything.
 */
export async function resolveProgrammePosition(userId) {
  if (!userId) return null;
  try {
    const [plan, mesos, calendarWeek] = await Promise.all([
      getActivePlan(userId),
      getAllMesocyclesForUser(userId),
      getCurrentMesocycleWeek(userId).catch(() => null),
    ]);
    const block = (mesos ?? [])
      .filter((m) => !m.deletedAt && (m.isActive === 1 || m.isActive === true))
      .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))[0] ?? null;
    if (!block || !plan?.id) return null;

    const [routines, weekRows, training, resolutions] = await Promise.all([
      getRoutinesForPlan(plan.id),
      getMesocycleWeeks(block.id),
      getBlockTrainingData(userId, block.id),
      getLiveSessionResolutions(userId),
    ]);
    if (!routines?.length || !weekRows?.length) return null;

    const weeks = (weekRows ?? [])
      .map((w) => ({ id: w.id ?? w.week_id, weekIndex: int(w.week_index ?? w.weekIndex) }))
      .filter((w) => w.id && w.weekIndex != null)
      .sort((a, b) => a.weekIndex - b.weekIndex);
    const workouts = normaliseWorkouts(training?.workouts);

    const plannedWeeks = int(block.plannedWeeks ?? block.durationWeeks);
    const recoveryWeek = plannedRecoveryWeek({
      plannedWeeks, deloadWeek: block.deloadWeek,
    });
    // The calendar reading is CARRIED, never obeyed.
    const calendarWeekIndex = int(calendarWeek?.weekIndex) ?? 1;

    const { floor, legacy } = candidateFloor({
      anchorWeek: block.progressionAnchorWeek, weeks, workouts,
    });

    // Accumulation weeks the athlete has actually reached. A week the calendar
    // has not arrived at yet cannot be outstanding, and a week below the legacy
    // floor is left alone.
    const candidates = weeks.filter((w) => (
      w.weekIndex >= floor
      && w.weekIndex <= calendarWeekIndex
      && (recoveryWeek == null || w.weekIndex < recoveryWeek)
    ));

    const diagnostics = [];
    let activeWeek = null;
    let sessions = [];
    for (const w of candidates) {
      const resolved = resolveWeekSessions({
        weekId: w.id, routines, workouts, resolutions,
      });
      const conflicted = resolved.filter((s) => s.conflict);
      for (const c of conflicted) {
        diagnostics.push({
          kind: 'session_conflict', weekIndex: w.weekIndex,
          routineId: c.routineId, conflict: c.conflict,
        });
      }
      if (!weekProgressionResolved(resolved)) { activeWeek = w; sessions = resolved; break; }
    }

    // Nothing outstanding anywhere the athlete has reached: the position is
    // simply where the calendar is, capped at the block's own recovery week.
    let source = 'outstanding_required_session';
    if (!activeWeek) {
      source = 'all_reached_weeks_resolved';
      const target = recoveryWeek != null
        ? Math.min(calendarWeekIndex, recoveryWeek) : calendarWeekIndex;
      activeWeek = weeks.find((w) => w.weekIndex === target)
        ?? weeks[weeks.length - 1] ?? null;
      sessions = activeWeek
        ? resolveWeekSessions({ weekId: activeWeek.id, routines, workouts, resolutions })
        : [];
    }

    const preRecoveryOutstanding = candidates.some((w) => {
      const resolved = resolveWeekSessions({ weekId: w.id, routines, workouts, resolutions });
      return resolved.some((s) => s.state === SESSION_STATE.OUTSTANDING);
    });

    // A rebuild or a plan switch starts a new block, and this week's workouts under the old one were still done
    // this week: the display ledger holds them too (never the session states above). A failed read leaves them out.
    let outsideBlock = [];
    try {
      const weekStart = localWeekStartMs(Date.now());
      outsideBlock = (await getWorkoutsOutsideBlock(userId, block.id, weekStart, localWeekEndMs(weekStart))) ?? [];
    } catch (e) {
      logError('programmePosition.outsideBlock', e, { userId });
    }

    return {
      blockId: block.id,
      planId: plan.id,
      plannedWeeks,
      recoveryWeek,
      // What the DATES say. Kept so nothing loses the calendar reading, and so
      // a diagnostic can show when the two genuinely disagree.
      calendarWeekIndex,
      // What the PROGRAMME says. This is the authoritative one.
      activeWeekIndex: activeWeek?.weekIndex ?? null,
      activeWeekId: activeWeek?.id ?? null,
      sessions,
      nextSession: nextOutstandingSession(sessions),
      weekResolved: weekProgressionResolved(sessions),
      execution: executionSummary(sessions),
      // LOC-1118: display-only ledger, no effect on any state above. Every completed workout of the block with its
      // start time, the plan week the ledger attributes it to (null when none) and its routine (null for a blank
      // workout). The plan-week card accounts for every lit cell and every counted session from it, in words
      // (this plan week, an earlier plan week, or outside the plan), so the count and the seven day
      // cells never read as a contradiction.
      blockWorkouts: workouts
        .filter((x) => x.isCompleted === 1 && x.deletedAt == null && x.startedAt != null)
        .map((x) => ({
          id: x.id,
          startedAt: Number(x.startedAt),
          routineId: x.routineId ?? null,
          weekIndex: weeks.find((wk) => wk.id === x.mesocycleWeekId)?.weekIndex ?? null,
        }))
        .concat(outsideBlock.map((x) => ({
          id: x.id, startedAt: Number(x.started_at), routineId: x.routine_id ?? null, weekIndex: null,
        })))
        .filter((x) => Number.isFinite(x.startedAt)),
      // THE RECOVERY GATE. The planned recovery week may not become the active
      // phase while any required pre-recovery session is still outstanding.
      preRecoveryOutstanding,
      recoveryPhaseAllowed: !preRecoveryOutstanding,
      // THE GATED RECOVERY STATE. Every surface reads this one rather than the
      // calendar-side reading on getCurrentMesocycleWeek, so the planned
      // recovery week cannot appear while a required accumulation session is
      // still outstanding. The adaptive branch is untouched: it is evidence
      // about recovery, not a position in the block.
      recoveryState: countedFromWork(resolveRecoveryState({
        // The CALENDAR week is the right input here: "have we reached the
        // recovery week" is a calendar question, and `recoveryPhaseAllowed` is
        // what stops the answer being acted on while work is outstanding.
        // Passing the active week instead would silently take the normal
        // accumulation branch and lose the reason WHY recovery is being held.
        weekIndex: calendarWeekIndex,
        plannedWeeks,
        deloadWeek: block.deloadWeek,
        isDeload: !!calendarWeek?.isDeload,
        awaitingDecision: !!calendarWeek?.awaitingDecision,
        recoveryPhaseAllowed: !preRecoveryOutstanding,
      }), activeWeek?.weekIndex),
      source,
      legacyBlock: legacy,
      candidateFloorWeek: floor,
      diagnostics,
    };
  } catch (e) {
    logError('programmePosition.resolveProgrammePosition', e, { userId });
    return null;
  }
}

/**
 * IS EVERY REQUIRED SESSION AT THIS POSITION RESOLVED? (F-18 / evidence B-1.)
 *
 * The week-complete fact, derived in ONE place so Home and Train cannot
 * disagree about it. True only when the position is readable, the active
 * week's required sessions are all resolved (completed, skipped or ended
 * early) and nothing outstanding is left to offer. A null position is an
 * unreadable block, which is not evidence that anything is finished, so it
 * is false.
 *
 * The defect this names: with nothing outstanding, `nextSession` is null and
 * both surfaces fell back to the plan's FIRST routine, so an athlete who had
 * done every required session this week was invited to start session 1 again
 * under the eyebrow "Day 1 of N", with nothing saying the week was done.
 */
export function isWeekComplete(position) {
  return !!position && position.nextSession == null && position.weekResolved === true;
}

/**
 * The next required session, or null. The single answer Home, Plans and Train
 * all consume, so they cannot disagree about what is next.
 */
export async function resolveNextSession(userId) {
  const position = await resolveProgrammePosition(userId);
  return position?.nextSession ?? null;
}
