/**
 * pillars.js — pure view-model builders for the Progress landing's Answer
 * Block (Campaign 23, PROGRESS-UX-SPEC.md §22 R2).
 *
 * No I/O, no store reads, no engine imports: every function here takes
 * already-loaded data and returns plain objects for the screen to render.
 * This mirrors progressSeries.js's own "re-presentation only" contract.
 *
 * D214 lane 3 (progress audit 2026-10-01, plan section 7.1 item 3): the
 * Training row's copy lives here, ladder and all (`trainingPillarCopy`, moved
 * from AnalyticsScreen.js so it is tested without a mount): an exercise's first
 * local day is its baseline (PR-3), the verdict reads "exercises" never
 * "lifts", and the evidence is the new best on the person's heaviest exercise.
 *
 * D214 addendum 9 (plain-English census, 2026-10-02: "The app needs to be in
 * plain British English that is understandable and makes sense to humans"):
 * the common term wins on these rows. The Training row says "starting point"
 * (not "baseline"), "personal best" (not "best") and "weighted exercises" (the
 * count only reads weight-and-reps exercises), the Progress photos row says
 * "photos" and "comparison" (never "scan", "comparable" or "assessment"), and
 * the day-zero lines DESCRIBE what starts the row instead of telling anyone to
 * log something (D204).
 */
import { calculate1RM, isEstimatedMaxRow } from '../algorithms';
import {
  exerciseNameFor, resolveExerciseFor, exerciseTypeOf, loadSemanticsOf,
} from '../exercise/lookup';
import { formatBodyWeight, formatBodyWeightRate, formatApproxBodyWeightRate } from '../units';
import { localDayKey } from '../dayKey';
import { formatNumber, loadIn, unitLabel } from '../format';
import { trendDirection, twoWeekWindowPhrase } from '../weightTrend';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Training pillar summary (§21/§22 R2, §8 ruling): a trailing-month
 * strength-direction count ("Strength up on N of M exercises") plus up to
 * three NAMED recent bests, deduplicated to one per exercise per LOCAL day
 * (IA-3, §28) so a single session's escalating top sets cannot inflate the
 * count.
 *
 * D214, PR-3 (progress audit 2026-10-01): the BASELINE is an exercise's first
 * local DAY, every set of it included, never its first set. A first-ever
 * session logged as 60 x 8, 65 x 8, 70 x 6 used to count the third set as an
 * improvement ("70 kg x 6, new best") and ramping sets inside each exercise's
 * first session alone could read "Strength up on 9 of 9". Now every set of the
 * first day only sets the bar, and an exercise improves only when a LATER day
 * beats it. The same rule means an exercise trained on one day only has
 * nothing to compare yet, so it is counted apart (`baselineCount`) and is
 * never in the "of M" of the verdict: `comparedCount` is the exercises with at
 * least one in-window day after their baseline day.
 *
 * `trainedCount` / `improvedCount` / `comparedCount` only consider exercises
 * whose reps and load are an estimated max's inputs: type `weight_reps` or
 * `weighted_bodyweight`, and not an assistance machine (load semantics
 * `assisted`, where the number entered is the help). D218 (founder order
 * 2026-10-03, audit F-4, F-9): a weighted_bodyweight exercise now counts here
 * (RULED CHANGE: the live record detector counts it), an assistance machine no
 * longer does (more help read as a bigger lift), a set counts only through
 * isEstimatedMaxRow (the one gate every estimated-max and record read shares,
 * which also refuses an explosive row; those were counted before), and an
 * exercise the map cannot resolve is named from its sets' own snapshot
 * (exerciseNameFor) instead of a bare "Exercise". Distance, duration and
 * reps-only exercises never appear as an exercise here.
 *
 * `featuredBest` is the row's evidence (D214 plan 7.1 item 3): the new best on
 * the person's HEAVIEST exercise in the window (the exercise with the highest
 * estimated one-rep max among the window's qualifying sets, ties to the lower
 * exercise id so the pick never depends on data order), falling back to the
 * most recent new best when that exercise has none, or null with no new best.
 *
 * @param {Array<object>} allSets - completed workout sets
 * @param {object} exerciseMap - id -> exercise row (needs `.exerciseType` or `.exercise_type` or `.type`, `.loadSemantics`, `.name`), or the shared exercise lookup
 * @param {{windowDays?: number, now?: number}} [opts]
 * @returns {{trainedCount: number, improvedCount: number, comparedCount: number, baselineCount: number, namedBests: Array<{exerciseId, exerciseName, weight, reps, at, e1rm}>, featuredBest: ?{exerciseId, exerciseName, weight, reps, at, e1rm}}}
 */
export function computeTrainingPillarSummary(allSets, exerciseMap, opts) {
  const { improvedLifts: _improvedLifts, ...summary } = analyseTrainingWindow(allSets, exerciseMap, opts);
  return summary;
}

/**
 * The same pass as computeTrainingPillarSummary, with the exercises behind
 * `improvedCount` listed (LOC-742 Step 6, review items 48 and 55, F-238). The
 * Progress tab's "9 of 18" and the Lifts screen's "Getting stronger" rows both
 * read THIS result, so the headline count is the length of the list under it
 * and the two can never disagree: one producer, one window, one counting rule.
 * `improvedLifts` holds one entry per improved exercise (its latest new best in
 * the window), most recent first; `improvedCount === improvedLifts.length`.
 * Nothing here is a new statistic: the entries are the pass's own new bests.
 *
 * @param {Array<object>} allSets
 * @param {object} exerciseMap
 * @param {{windowDays?: number, now?: number}} [opts]
 */
export function computeStrengthLifts(allSets, exerciseMap, opts) {
  return analyseTrainingWindow(allSets, exerciseMap, opts);
}

function analyseTrainingWindow(allSets, exerciseMap, { windowDays = 30, now = Date.now() } = {}) {
  const windowStart = now - windowDays * DAY_MS;
  const byEx = {};
  for (const s of (allSets || [])) {
    const exId = s.exerciseId ?? s.exercise_id;
    if (!exId) continue;
    (byEx[exId] ??= []).push(s);
  }
  for (const id of Object.keys(byEx)) {
    byEx[id].sort((a, b) => (a.createdAt ?? a.created_at ?? 0) - (b.createdAt ?? b.created_at ?? 0));
  }

  let trainedCount = 0;
  let improvedCount = 0;
  let comparedCount = 0;
  const bests = [];
  const lastBestByExercise = {};
  let heaviest = null; // { exerciseId, e1rm }: the heaviest exercise in the window

  for (const [exId, sets] of Object.entries(byEx)) {
    const row = resolveExerciseFor(exerciseMap, sets[0]);
    const exType = exerciseTypeOf(row);
    const semantics = loadSemanticsOf(row);
    if (exType !== 'weight_reps' && exType !== 'weighted_bodyweight') continue;
    if (semantics === 'assisted') continue;
    const exerciseName = exerciseNameFor(exerciseMap, sets[0]);
    let runningMax = 0;
    let baselineDayKey = null;
    let trainedInWindow = false;
    let improvedInWindow = false;
    let comparedInWindow = false;
    let heaviestE1rm = 0;
    let lastBestDayKey = null;
    for (const s of sets) {
      if (!isEstimatedMaxRow(s, exType, semantics)) continue;
      const at = s.createdAt ?? s.created_at ?? 0;
      const w = s.weight ?? 0;
      const r = s.actualReps ?? s.actual_reps ?? 0;
      const dayKey = localDayKey(at);
      const est = calculate1RM(w, r);
      const inWindow = at >= windowStart;
      if (inWindow) {
        trainedInWindow = true;
        if (est > heaviestE1rm) heaviestE1rm = est;
      }
      if (baselineDayKey === null) baselineDayKey = dayKey;
      if (dayKey === baselineDayKey) {
        // PR-3: every set of the exercise's first local day is the baseline,
        // never a record (FQ-7 said the first SET; a session ramps).
        if (est > runningMax) runningMax = est;
        continue;
      }
      if (inWindow) comparedInWindow = true;
      if (est > runningMax) {
        runningMax = est;
        if (inWindow) {
          improvedInWindow = true;
          const entry = { exerciseId: exId, exerciseName, weight: w, reps: r, at, e1rm: est };
          // Per-exercise-per-day dedup (IA-3): only the day's best survives.
          // Because runningMax only ever rises, the LAST qualifying set on a
          // given day is that day's best, so replacing in place is correct.
          if (dayKey === lastBestDayKey) bests[bests.length - 1] = entry;
          else { bests.push(entry); lastBestDayKey = dayKey; }
          lastBestByExercise[exId] = entry;
        }
      }
    }
    if (trainedInWindow) {
      trainedCount += 1;
      if (comparedInWindow) comparedCount += 1;
      if (heaviest === null || heaviestE1rm > heaviest.e1rm
        || (heaviestE1rm === heaviest.e1rm && String(exId) < String(heaviest.exerciseId))) {
        heaviest = { exerciseId: exId, e1rm: heaviestE1rm };
      }
    }
    if (improvedInWindow) improvedCount += 1;
  }

  bests.sort((a, b) => b.at - a.at);
  const featuredBest = (heaviest && lastBestByExercise[heaviest.exerciseId]) || bests[0] || null;
  const improvedLifts = Object.values(lastBestByExercise).sort((a, b) => b.at - a.at);
  return {
    trainedCount,
    improvedCount,
    comparedCount,
    baselineCount: trainedCount - comparedCount,
    namedBests: bests.slice(0, 3),
    featuredBest,
    improvedLifts,
  };
}

// D214 (PR-2, PR-3, PR-8): "Last session today / yesterday / 12 days ago", the
// honest recency fact the Training row falls back to when it has no new best to
// name. A fact, never an instruction (D204).
function lastSessionFact(lastSessionAt, now) {
  if (!Number.isFinite(lastSessionAt)) return null;
  // Local calendar days, the repo's convention (dayKey.js), never 24-hour
  // blocks: a session at 22:00 yesterday read at 08:00 is "yesterday".
  const startOfDay = (ms) => new Date(ms).setHours(0, 0, 0, 0);
  const days = Math.max(0, Math.round((startOfDay(now) - startOfDay(lastSessionAt)) / DAY_MS));
  if (days === 0) return 'Last workout today';
  if (days === 1) return 'Last workout yesterday';
  return `Last workout ${days} days ago`;
}

/**
 * The Training pillar's two lines (Campaign 23 §8/§21/§22 R2; D214 plan 7.1
 * item 3). Built from computeTrainingPillarSummary's pure counts, moved here
 * from AnalyticsScreen.js so the ladder is tested without mounting the screen.
 * Factual evidence statements only (D204), the zero-history state's included
 * (addendum 9, P1: "Your training history starts with your first session.").
 *
 * The ladder, top rung first:
 *   - no logged session (sessionCount.js's one definition): "No sessions
 *     logged yet";
 *   - no weighted exercise in the window: "No weighted exercises logged in the
 *     last 30 days" with the honest last-session fact (only weight-and-reps
 *     exercises count, so a month of bodyweight or cardio work reads this);
 *   - nothing to compare yet (PR-3: every exercise trained in the window has
 *     only its first day, the baseline): "Starting point set on N exercises",
 *     never "Strength up on 0 of 0";
 *   - a new best on at least one compared exercise: "Strength up on 9 of 9
 *     exercises done more than once in the last 30 days" ("exercises", never
 *     "lifts" as shorthand; the denominator is the exercises with a
 *     comparison, and the sentence says so), the evidence the personal best on
 *     the person's heaviest exercise falling back to the most recent:
 *     "Barbell Bench Press 95 kg for 7 reps, a new personal best.";
 *   - compared but none improved: "No new personal bests in the last 30 days"
 *     with the last-session fact.
 * The window is a ROLLING 30 days (S6-4, D200-3), never a calendar month: the
 * Recaps door on the same screen uses the calendar month.
 *
 * @param {{ completedWorkoutCount: number, summary: object, lastSessionAt: ?number,
 *   unitsLabel: string, now?: number }} args
 * @returns {{ state: string, evidence: ?string }}
 */
export function trainingPillarCopy({ completedWorkoutCount, summary, lastSessionAt, unitsLabel, now = Date.now() }) {
  if (completedWorkoutCount === 0) {
    return { state: 'No workouts logged yet', evidence: 'Your training history starts with your first workout.' };
  }
  // S6-6 (progress-tab audit 2026-09-24): the "last session" fact rides in the
  // EVIDENCE line, never in the state, so a session of cardio only cannot read
  // the self-contradicting "No sessions in the last 0 days".
  const lastSession = lastSessionFact(lastSessionAt, now);
  if (summary.trainedCount === 0) {
    return { state: 'No weighted exercises logged in the last 30 days', evidence: lastSession };
  }
  if (!(summary.comparedCount > 0)) {
    // Nothing trained in the window has a second day yet: all of it is baseline.
    const n = Number.isFinite(summary.baselineCount) ? summary.baselineCount : summary.trainedCount;
    return {
      state: `Starting point set on ${n} exercise${n === 1 ? '' : 's'}`,
      evidence: 'Strength changes show once an exercise has been trained on two different days.',
    };
  }
  const state = summary.improvedCount > 0
    // The denominator is the exercises with a comparison (done on more than
    // one day), and the sentence says so (addendum 9, census 6.6): "9 of 9"
    // beside twelve trained exercises no longer hides the three it leaves out.
    ? `Strength up on ${summary.improvedCount} of ${summary.comparedCount} exercise${summary.comparedCount === 1 ? '' : 's'} done more than once in the last 30 days`
    // "holding steady" claimed a steadiness no new best does not prove (lane
    // 3 review N3); the fact alone, with the last session beside it.
    : 'No new personal bests in the last 30 days';
  const best = summary.featuredBest;
  const evidence = best
    // The weight lifted, never rounded (82.5 kg is what the plates said), and
    // the reps in words: "x 7" did not say what the 7 was (addendum 9, 0.13).
    ? `${best.exerciseName} ${formatNumber(loadIn(best.weight, unitsLabel))} ${unitLabel(unitsLabel)} for ${best.reps} rep${best.reps === 1 ? '' : 's'}, a new personal best.`
    : lastSession;
  return { state, evidence };
}

/**
 * Visual pillar copy (§16, §22 R2): turns the already-derived v1 scan
 * evidence + v2 packet fields (see useVisualPillar.js, which builds these
 * from the SAME producer chain the coach card/check-in already use — no new
 * scan derivation here) into the landing's two-line state/evidence pair.
 * Only the packet's data-quality fields are read (status, trendWindow,
 * confidenceTier, eligibleForAssessment); `packet.assessment` is a coach-
 * comparison classification (needs a weekly weight-trend/goal-phase context
 * this landing pillar does not have) and is deliberately not consulted here.
 *
 * Accepts (and ignores) `capturedAt` for signature parity with
 * useVisualPillar's data shape: the lead review removed the date-anchored
 * wording (the latest scan's capture date is the WRONG endpoint for a
 * "change since" claim, and the baseline's date is not carried by the
 * bounded summary), so no date is rendered until a true baseline date
 * exists to cite.
 *
 * @param {{hasScan: boolean, hasNote: boolean, packet: object|null, capturedAt: number|null}} args
 * @returns {{state: string, evidence: string}}
 */
export function buildVisualPillarCopy({ hasScan, hasNote, packet, capturedAt: _capturedAt }) {
  if (!hasScan && packet?.status === 'photos_only') {
    // Lead ruling 2026-12-23: photos are saved but no set has been compared yet.
    return { state: 'Photos saved', evidence: 'Your photo comparison starts with a full set taken on one day.', row: 'Photos saved' };
  }
  if (!hasScan) {
    // Founder device order 2026-08-17: the empty state names the feature in
    // the user's words - "scan" is capture-flow vocabulary a brand-new user
    // has not met yet, and the row label alone ("Visual" at the time) told
    // them nothing.
    // D214 addendum 9 (P2): a description of what starts the row, not an
    // instruction (D204).
    return { state: 'No photos yet', evidence: 'Your photo comparison starts with your first set of progress photos.', row: 'No photos yet' };
  }
  if (!hasNote) {
    // Addendum 9 (0.11, P3): photos, never "scan"; the line says what
    // happened to the set instead of telling the person to retake it.
    return { state: 'Latest photos were not clear enough', evidence: 'They could not be compared with your earlier photos.', row: 'Latest photos were not clear enough' };
  }
  const status = packet?.status ?? null;
  const trendWindow = packet?.trendWindow ?? { count: 0, direction: 'uncertain', comparableOnly: false };
  if (status === 'not_comparable') {
    return { state: 'Latest set of photos could not be compared', evidence: 'Kept as a record. A matching set will compare next time.', row: 'Latest set could not be compared' };
  }
  if (packet?.eligibleForAssessment) {
    // F-398 item 6 (F-107): no direction word. "Leaner" reads as progress and "fuller" as a warning
    // whatever the person's goal, so a change is named as a change for everyone, the same rule as
    // SCAN_CHANGE_WORD in progressScanResultsContract.js (s4, owner answer 11 Dec 2026).
    const changed = trendWindow.direction === 'down' || trendWindow.direction === 'up';
    const confWord = packet.confidenceTier === 'high' ? 'high confidence' : 'moderate confidence';
    // Lead amendment (Stage 2 review): the earlier draft said "Visible
    // change since <month of the LATEST scan>" — but the change is since
    // the comparison BASELINE, whose date the bounded summary does not
    // carry (evidence.baselineScanId/spanDays are null by design). Naming
    // the wrong endpoint is false precision (§25 copy law), so the claim
    // anchors to what IS known: the count of comparable sets of photos.
    // Addendum 9 (0.11): "... across your last 3 sets of photos (high
    // confidence).", the common words for the same facts.
    const count = Number(trendWindow.count) || 0;
    return {
      state: 'Visible change',
      // The Progress row's one line: a read of change from photos is an estimate, and says so.
      row: 'Estimated visible change',
      evidence: `${changed ? 'A change' : 'Looks steady'} across your last ${count} set${count === 1 ? '' : 's'} of photos (${confWord}).`,
    };
  }
  const remaining = Math.max(0, 3 - (trendWindow.count ?? 0));
  return {
    state: 'Building your photo comparison',
    row: 'Building your photo comparison',
    evidence: remaining > 0
      ? `${remaining} more set${remaining === 1 ? '' : 's'} of matching photos until your first comparison.`
      : 'Your next set of matching photos will complete your first comparison.',
  };
}


// ─── D214: the Body pillar's two lines ──────────────────────────────────────
// Moved here from AnalyticsScreen.js so it can be tested without mounting the
// screen. The headline is the derivation's insight (the weekly coach's own
// verdict when fresh); the evidence line is the smoothed weight and its rate
// in the person's units, and it is withheld whenever the shared derivation
// says so (`pillarFigure: false`: calm mode, or an open ED flag under the
// D214 Q2 ruling, a withhold strengthened, never weakened). No screen-local
// gate decides this.
// D214 addendum 4 (Body metrics, section 3 item 9): the evidence line names
// its referent and window ("Trend 82.4 kg, +0.1 kg/week over the last 2
// weeks", the two-week reading the derivation carries), a lapsed trend says
// so with no figure (BM-3: never "No weigh-ins logged yet" to a person with
// forty), and the headline never carries the maintenance sentence (BM-15,
// weightTrend.js).
export function bodyPillarCopy(weightTrend, bodyWeightUnits) {
  if (!weightTrend?.render) {
    return { state: 'No weigh-ins logged yet', evidence: 'Your trend starts with your first morning weigh-in.' };
  }
  // The row's headline is a fragment like the other three rows', so the
  // derivation's sentence drops its full stop here (the spoken label joins
  // the parts with its own stops).
  const headline = String(weightTrend.insight ?? '').replace(/\.$/, '');
  if (weightTrend.lapsed) {
    return { state: headline, evidence: null };
  }
  const parts = [];
  if (weightTrend.pillarFigure !== false && weightTrend.state >= 2 && weightTrend.ewmaNow != null) {
    parts.push(`Trend ${formatBodyWeight(weightTrend.ewmaNow, bodyWeightUnits)}`);
    const twoWeek = weightTrend.twoWeek;
    if (twoWeek && twoWeek.enough && Number.isFinite(twoWeek.ratePerWeek)) {
      // The rate follows the user's display units (section 15 single-system
      // rule), never a kg rate beside an lbs/stone weight on the same row.
      // A short-window slope, said as the scale's own resolution and an estimate (LOC-855 Q2, R156). The sign is
      // always kept: the headline beside it does not always name a direction ("Moving at the planned rate").
      // A reading the one steady rule calls steady carries no signed rate: it is a sentence of its own.
      // Beside a verdict a steady trend says nothing more: "Holding steady" would read as a second verdict.
      if (trendDirection(twoWeek) !== 'steady') parts.push(`${formatApproxBodyWeightRate(twoWeek.ratePerWeek, bodyWeightUnits)} ${twoWeekWindowPhrase(twoWeek)}`);
      else if (!weightTrend.verdictLine) parts.push(`Holding steady ${twoWeekWindowPhrase(twoWeek)}.`);
    } else if (twoWeek === undefined && weightTrend.showRate && Number.isFinite(weightTrend.weeklyChange)) {
      // A derivation without the two-week reading (a caller that predates
      // it) prints the engine's own rate as before.
      parts.push(formatBodyWeightRate(weightTrend.weeklyChange, bodyWeightUnits));
    }
  }
  // The steady sentence ends in its own full stop and follows one; a rate is a fragment after a comma.
  const joiner = parts[1]?.endsWith('.') ? '. ' : ', ';
  return { state: headline, evidence: parts.length ? parts.join(joiner) : null };
}
