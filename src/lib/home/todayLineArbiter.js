/**
 * todayLineArbiter — Campaign 22 Phase 2, Stage 1.
 *
 * THE CONTRACT. HOME-TODAY-UX-SPEC.md §13 (the ranked priority contract):
 * exactly ONE occupant may hold the Today line (region R2) at a time, chosen
 * by a fixed rank order. Everything else waits its turn. This module is that
 * choice, and nothing else: PURE, no I/O, no navigation, no AsyncStorage. It
 * takes the eligibility facts HomeScreen already computes (each existing
 * banner's show* condition, block-complete state, re-entry due, check-in
 * due, trial-ending state, recovery facts, a reserved safety slot) and
 * returns the single winning occupant, or null.
 *
 * RANKS (spec §13, task brief order — plateau and activation are explicitly
 * OUT: they stay P3, Stage 2's scope, and never reach this resolver):
 *   1. Safety-consequential state (reserved — see note below)
 *   2. Block-complete decision needed
 *   2.5 Plan update needs a choice (D231, app layout rework batch 1)
 *   3. Coach decision to review
 *   4. Weekly check-in due
 *   4.2 A limitation waiting for a decision (D231)
 *   4.5 First-review readiness line, CONFLICT DAYS ONLY (spec §17 R4:
 *       "two rows at once (weigh-in wins; readiness line moves to R2 slot
 *       rank 4.5 on conflict days)" — the caller feeds this fact only when
 *       today's weigh-in is not yet logged, so the Evidence Row below the
 *       hero holds the weigh-in prompt and this line still surfaces here
 *       rather than vanishing; on logged days it renders in R4 instead and
 *       this fact is null)
 *   5. Recovery adjustment / deload suggestion affecting today
 *   6. Re-entry question
 *   6.5 The plan-rebuilt note (D231)
 *   7. Nutrition-phase mismatch
 *   -> null (nothing eligible)
 *
 * D231 (docs/app-rework-2026-10/SPEC.md, "Batch 1: Today"): the plan update
 * choice, the plan-rebuilt note and a limitation waiting for a decision used
 * to be separate cards and rows further down Today; they are occupants of
 * this one line now, in the rank order the spec gives (block finished, plan
 * update needs a choice, coaching decision, weekly check-in, limitation
 * decision, recovery week, re-entry, plan rebuilt note, nutrition phase).
 *
 * FOUNDER DECISION (fully free, no trial, no expiry): rank 8, "Trial ENDING
 * with genuine payment action", is retired along with the trial itself --
 * resolveTrialEnding and its TODAY_LINE_RANKS slot are gone.
 *
 * RANK 1 NOTE. "ED/calm/photo suppression gates untouched and still senior"
 * (CLAUDE.md, PRESERVATION CONTRACT). Today, ED-flag/calm-mode safety acts
 * ONLY as a suppressor inside each fact's own loader (deloadSuggestion,
 * activationNudge, etc. already fail closed before their eligibility ever
 * reaches this arbiter) — there is no existing POSITIVE Home banner for a
 * "safety-consequential state" to promote. Rank 1 is wired here as a
 * reserved, always-checked-first slot so nothing junior can ever outrank a
 * genuine safety occupant if/when one is built; `facts.safety` is simply
 * `null` from every current call site.
 *
 * EVERY OCCUPANT'S action, dismissal key and target is supplied BY THE
 * CALLER (HomeScreen), already wired to the exact existing handler for that
 * fact. This module only decides WHICH one renders and writes its one-line
 * text (per HOME-TODAY-UX-SPEC.md §15 copy-contract items 1, 2 and 5; every
 * other occupant carries its existing wording, compressed to one sentence
 * where the old idiom used a separate title + body, which the new single-line
 * idiom no longer has room for).
 */

import { isLighterTrainingState, RECOVERY_STATE } from '../recoveryState';

/** @typedef {{key:string,text:string,onPress:Function,onDismiss:(Function|null),accessibilityLabel:string,wrap?:boolean}} TodayLineItem */

// Rank 2 — block-complete decision needed. Spec §18 mock H literal.
function resolveBlockComplete(facts) {
  const f = facts?.blockComplete;
  if (!f?.eligible) return null;
  return {
    key: 'block_complete',
    text: "Block finished. Choose what comes next.",
    onPress: f.onPress,
    onDismiss: null,
    accessibilityLabel: "Block finished. Choose what comes next.",
  };
}

// Rank 3 — coach decision to review. Copy item 2: "Coach - this week's
// decision" -> "This week's coaching decision". The old banner's title +
// body collapse into one sentence; when a calorie change is the real content
// it leads (spec §18 mock B), otherwise the plain title carries the tap.
function resolveCoachDecision(facts) {
  const f = facts?.coachDecision;
  if (!f?.eligible) return null;
  const text = f.caloriesKcal != null
    ? `Calories adjusted to ${f.caloriesKcal} kcal. See why.`
    : "This week's coaching decision. See why.";
  return {
    key: 'coach_decision',
    text,
    onPress: f.onPress,
    onDismiss: f.onDismiss,
    accessibilityLabel: "This week's coaching review. Tap to open.",
  };
}

// Rank 4 — weekly check-in due. Copy item 5: three sentences + optional scan
// subline collapse to ONE sentence; the scan invitation moves to the
// check-in screen it belongs to (not carried here).
function resolveCheckIn(facts) {
  const f = facts?.checkIn;
  if (!f?.eligible) return null;
  return {
    key: 'check_in',
    text: "Your weekly check-in is ready. It shapes this week's coaching decision.",
    onPress: f.onPress,
    onDismiss: f.onDismiss,
    accessibilityLabel: 'Your weekly check-in is ready. Tap to open.',
  };
}

// Rank 4.5 — the first-review readiness line on CONFLICT DAYS only (today's
// weigh-in not yet logged, so the Evidence Row's slot is the weigh-in
// prompt's). The item itself is resolveFirstReviewLine's output, passed
// through whole so its own contract (Pro-only, pre-first-review-only,
// actionable-only, self-retiring, ED/calm/wellbeing suppression) carries
// over unchanged; no dismissal — it retires itself.
function resolveFirstReview(facts) {
  const f = facts?.firstReview;
  if (!f?.item) return null;
  return {
    key: 'first_review',
    text: f.item.text,
    onPress: f.onPress,
    onDismiss: null,
    accessibilityLabel: f.item.accessibilityLabel ?? f.item.text,
  };
}

// Rank 5 — recovery adjustment / deload suggestion affecting today. Absorbs
// TWO previously-separate mechanisms (RecoveryStateCard's announcement duty,
// and the data-driven deload-suggestion banner). They are mutually exclusive
// in practice — HomeScreen's existing `inScheduledRecovery` gate already
// keeps the deload suggestion from firing while a structural recovery state
// is live — so the structural state (the block's own resolved truth) takes
// priority within the rank whenever both are somehow present.
function resolveRecovery(facts) {
  const f = facts?.recovery;
  if (!f) return null;
  if (isLighterTrainingState(f.state) && f.onOpenDetail) {
    const planned = f.state.state === RECOVERY_STATE.PLANNED_BLOCK_RECOVERY;
    const text = planned
      ? 'Recovery week. Training is deliberately lighter. What that means.'
      : 'Training is lighter for now. Why?';
    return {
      key: 'recovery_state',
      text,
      onPress: f.onOpenDetail,
      onDismiss: null,
      accessibilityLabel: text,
    };
  }
  if (f.deloadEligible) {
    return {
      key: 'deload_suggestion',
      text: 'Signs of building fatigue. See why.',
      onPress: f.onDeloadPress,
      onDismiss: f.onDeloadDismiss,
      accessibilityLabel: 'Signs of building fatigue. Tap to review.',
    };
  }
  return null;
}

// Rank 6 — re-entry question. The existing sheet/flow fires unchanged on
// tap; this only decides whether the entry point is due.
function resolveReEntry(facts) {
  const f = facts?.reEntry;
  if (!f?.eligible) return null;
  return {
    key: 're_entry',
    text: 'Welcome back. A quick question before your next session.',
    onPress: f.onPress,
    onDismiss: null,
    accessibilityLabel: 'Welcome back. A quick question before your next session.',
  };
}

// Rank 7 — nutrition-phase mismatch. Existing wording kept (already one
// sentence; not a listed copy-contract item for this stage).
function resolvePhaseMismatch(facts) {
  const f = facts?.phaseMismatch;
  if (!f?.eligible) return null;
  const text = f.savedPhaseLabel
    ? `Your nutrition targets are set for ${f.savedPhaseLabel}. Update them to match.`
    : 'Your nutrition targets do not match your current phase. Update them to match.';
  return {
    key: 'phase_mismatch',
    text,
    onPress: f.onPress,
    onDismiss: f.onDismiss,
    accessibilityLabel: 'Your nutrition targets do not match your current phase. Go to nutrition targets.',
  };
}

// D231: the three occupants below carry `wrap: true`. Each moved onto this line
// from a card or row whose text never carried a line clamp (the D104 rule:
// sentence-length copy wraps in full), and the limitation sentence can be long
// (it names the limitation), so TodayLine must not cut it at two lines at the
// largest text size. The older occupants keep the two-line clamp they had.

// D231 rank 2.5 — the plan can be updated but needs a choice from the person
// (the structure engine could not rebuild it without one). Tap does what the
// old card's "Update your plan" did; the dismissal is the card's "Not now"
// (the same stored dismissal), supplied by the caller.
function resolvePlanChoice(facts) {
  const f = facts?.planChoice;
  if (!f?.eligible) return null;
  return {
    key: 'plan_choice',
    text: 'Your plan can be updated. It needs a choice from you.',
    onPress: f.onPress,
    onDismiss: f.onDismiss ?? null,
    accessibilityLabel: 'Your plan can be updated. It needs a choice from you. Tap to update your plan.',
    wrap: true,
  };
}

// The two sentences a limitation waiting for a decision has always used on
// Today. The "Still need it?" wording matches HowYouTrainScreen's own
// episodeSub for the same state exactly (never invented phrasing); with more
// than one prompt pending, or a rule that arrived undecided, the generic line
// stands, since no single sentence is true of them all.
export const LIMITATION_DECISION_GENERIC = 'A change to your limitations is waiting for your decision.';

/**
 * The one sentence for a pending limitation decision, or null when nothing is
 * waiting. Pure.
 * @param {{ awaitingCount?: number, awaitingSubject?: (string|null), undecided?: boolean }} [f]
 * @returns {string|null}
 */
export function limitationDecisionText(f) {
  const count = Number(f?.awaitingCount) || 0;
  if (count === 1) {
    return f.awaitingSubject
      ? `You thought you would be back to ${f.awaitingSubject} by about now. Still need it?`
      : 'You thought this would be done by about now. Still need it?';
  }
  if (count > 1 || f?.undecided) return LIMITATION_DECISION_GENERIC;
  return null;
}

// D231 rank 4.2 — a limitation waiting for the person's decision (an episode
// past its planned end still applying, or a rule that arrived undecided).
// Tap opens Injuries & limitations, as the two rows it replaces did. No
// dismissal: those rows had none. The rule's own condition is the caller's.
function resolveLimitationDecision(facts) {
  const f = facts?.limitation;
  const text = limitationDecisionText(f);
  if (!text) return null;
  return {
    key: 'limitation_decision',
    text,
    onPress: f.onPress,
    onDismiss: null,
    accessibilityLabel: `${text} Open Injuries & limitations`,
    wrap: true,
  };
}

// D231 rank 6.5 — the one-time note of what changed after a plan was rebuilt.
// Tap opens the note in a sheet whose "Got it" retires it; no dismissal here.
function resolvePlanNote(facts) {
  const f = facts?.planNote;
  if (!f?.eligible) return null;
  return {
    key: 'plan_note',
    text: 'Your plan was updated. See what changed.',
    onPress: f.onPress,
    onDismiss: null,
    accessibilityLabel: 'Your plan was updated. Tap to see what changed.',
    wrap: true,
  };
}

// Rank 1 — reserved safety-consequential slot. See module header note.
function resolveSafety(facts) {
  const f = facts?.safety;
  if (!f) return null;
  return {
    key: f.key ?? 'safety',
    text: f.text,
    onPress: f.onPress,
    onDismiss: f.onDismiss ?? null,
    accessibilityLabel: f.accessibilityLabel ?? f.text,
  };
}

// The fixed rank order. Exported for tests that need to assert the order
// itself, not just the outcome.
export const TODAY_LINE_RANKS = [
  resolveSafety,
  resolveBlockComplete,
  resolvePlanChoice,
  resolveCoachDecision,
  resolveCheckIn,
  resolveLimitationDecision,
  resolveFirstReview,
  resolveRecovery,
  resolveReEntry,
  resolvePlanNote,
  resolvePhaseMismatch,
];

/**
 * THE single decision point. Walks the fixed rank order and returns the
 * first eligible occupant, or null when nothing is eligible (or when the
 * caller signals resume-state suppression — see below).
 *
 * RESUME SUPPRESSION (spec §12 / build brief): while a workout is actively
 * in progress the Today line renders nothing, safety excepted — a resumable
 * workout outranks every P1 occupant. Callers pass `hasActiveWorkout`; this
 * function still evaluates rank 1 first so a genuine safety occupant is
 * never suppressed by an in-progress workout.
 *
 * @param {object} facts
 * @param {boolean} [facts.hasActiveWorkout]
 * @returns {TodayLineItem|null}
 */
export function resolveTodayLine(facts = {}) {
  const safety = resolveSafety(facts);
  if (safety) return safety;
  if (facts.hasActiveWorkout) return null;
  for (let i = 1; i < TODAY_LINE_RANKS.length; i++) {
    const occupant = TODAY_LINE_RANKS[i](facts);
    if (occupant) return occupant;
  }
  return null;
}

export default resolveTodayLine;
