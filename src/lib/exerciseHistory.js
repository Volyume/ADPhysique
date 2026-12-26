/**
 * Exercise history and records, derived from an exercise's previous completed
 * sets. Pure: no I/O, no React, no store. The workout logger's HistorySheet,
 * the Records segment and the section's bests line all read this one result
 * so they cannot describe the same history differently.
 *
 * Authority: docs/audit/workout-logger-audit-2026-10-06/12-BUILD-SPEC.md
 * sections 2a and 2b (register D220 addenda 1 and 2).
 *
 * Input is what `getAllCompletedSetsForExercise` returns (previous completed
 * sessions only, camelCase via rowToCamel; snake_case is accepted too).
 * Warm-ups are left out of everything. A set without a finite positive weight
 * and finite positive reps is shown in history but kept out of the records
 * and the bests.
 *
 * LOC-960 (plan revision 3, D2, D9, D10, D11): a deleted set is left out of
 * everything; a failed set is shown in history but never counts toward a
 * record; every history session carries its workout id, volume, notes and
 * best estimated max so the exercise detail screen can open "that exact
 * session"; `repRecords` is the best weight at every rep count actually
 * achieved (the one rep-record function, so the card, the detail screen and
 * the records tab cannot disagree); and `floorMs` is a reset floor (see
 * recordsResets.js) that only the records and bests honour: history, the
 * chart and liftProgress are never filtered by it, and no set is deleted.
 */
import { calculate1RM, isE1rmEligibleRow, isBallisticEvidenceRow, loadMultiplierFor } from './algorithms';
import { countsAfterFloor } from './recordsResets';
import { formatDate } from './displayFormat';
import { wholeTotalKg } from './format';
import { isToFailure } from './toFailure';

const DAY_MS = 24 * 60 * 60 * 1000;
const THREE_MONTHS_MS = 90 * DAY_MS;

function toNumber(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v.trim() !== '') return Number(v);
  return NaN;
}

function isPositive(n) {
  return Number.isFinite(n) && n > 0;
}

/** "6 Oct", with the year appended when it is not `now`'s year. The month is spelled by the shared producer
 *  (displayFormat.formatDate: one spelling on every device, "Sep" not the platform's "Sept"). */
function formatDateLabel(ms, now) {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return formatDate(d, sameYear ? 'short' : 'short-year');
}

/** Normalise one stored row, or null for a warm-up or a non-object. */
// What makes a row count, by exercise kind (D220 addendum 34): a weight
// exercise needs a weight and reps; a reps-only or timed exercise needs its
// reps (seconds, for timed work); a distance exercise needs its distance,
// which the screen keeps in `weight`.
function isValidForKind(kind, weight, reps) {
  if (kind === 'reps_only' || kind === 'duration') return isPositive(reps);
  if (kind === 'distance') return isPositive(weight);
  return isPositive(weight) && isPositive(reps);
}

function normaliseRow(row, index, kind = 'weight_reps', assisted = false) {
  if (!row || typeof row !== 'object') return null;
  const setType = row.setType ?? row.set_type ?? 'straight';
  if (setType === 'warmup') return null;
  const weight = toNumber(row.weight);
  const reps = toNumber(row.actualReps ?? row.actual_reps ?? row.reps);
  const createdAtRaw = toNumber(row.createdAt ?? row.created_at);
  // A set deleted on another device arrives as a tombstone row (deleted_at
  // set): it never shows and never counts.
  if (row.deletedAt != null || row.deleted_at != null) return null;
  const workoutId = row.workoutId ?? row.workout_id;
  const failedRaw = row.failed ?? row.isFailed ?? row.is_failed;
  const failed = failedRaw === true || Number(failedRaw) === 1;
  const rirRaw = toNumber(row.rir);
  const noteRaw = row.notes ?? row.note;
  return {
    index,
    id: row.id ?? null,
    sessionKey: workoutId === undefined || workoutId === null ? '__none__' : String(workoutId),
    workoutId: workoutId === undefined || workoutId === null ? null : String(workoutId),
    weight: Number.isFinite(weight) ? weight : 0,
    reps: Number.isFinite(reps) ? reps : 0,
    failed,
    // Shown beside the set and nothing more: it never decides `valid` or a record.
    toFailure: isToFailure(row),
    rir: Number.isFinite(rirRaw) && rirRaw >= 0 ? rirRaw : null,
    note: typeof noteRaw === 'string' && noteRaw.trim() !== '' ? noteRaw.trim() : null,
    setNumber: Number.isFinite(toNumber(row.setNumber ?? row.set_number)) ? toNumber(row.setNumber ?? row.set_number) : null,
    // A failed set is shown in history but is never a record (D220: a miss is
    // not an effort the record system counts).
    // Assisted: zero assistance with reps is valid (the best outcome); a missing assistance is not.
    valid: !failed && (assisted ? (Number.isFinite(weight) && weight >= 0 && isPositive(reps)) : isValidForKind(kind, weight, reps)),
    // A cluster row's reps are a summed total and a ballistic row is not a
    // strength effort: neither may feed an estimated max (the same rule the
    // record system applies, algorithms.isE1rmEligibleRow).
    e1rmEligible: isE1rmEligibleRow(row),
    // EL-7: a ballistic set (light load, high reps, non-maximal effort) is shown in History but is never a
    // record of any kind, as on the Progress-tab exercise page before it read from here.
    ballistic: isBallisticEvidenceRow(row),
    createdAt: Number.isFinite(createdAtRaw) ? createdAtRaw : 0,
  };
}

/** Higher weight, then more reps, then more recent wins. */
function isBetterHeaviest(a, b) {
  if (a.weight !== b.weight) return a.weight > b.weight;
  if (a.reps !== b.reps) return a.reps > b.reps;
  return a.createdAt > b.createdAt;
}

function pickHeaviest(valid) {
  let best = null;
  for (const s of valid) if (!best || isBetterHeaviest(s, best)) best = s;
  return best;
}

function groupBySession(rows) {
  const map = new Map();
  for (const r of rows) {
    let g = map.get(r.sessionKey);
    if (!g) {
      g = { key: r.sessionKey, rows: [], latest: 0 };
      map.set(r.sessionKey, g);
    }
    g.rows.push(r);
    if (r.createdAt > g.latest) g.latest = r.createdAt;
  }
  return Array.from(map.values());
}

/** Logged order: createdAt ascending; equal stamps keep reverse input order
 *  (the input is newest first, so a later index was logged earlier). */
function loggedOrder(rows) {
  return rows.slice().sort((a, b) => a.createdAt - b.createdAt || b.index - a.index);
}

function computeRecords(rows, todayWeight, now, loadMultiplier = 1, units = 'kg') {
  const valid = rows.filter((r) => r.valid);
  if (valid.length === 0) {
    return { heaviest: null, mostRepsAtWeight: null, bestEstimatedMax: null, bestSessionVolume: null };
  }

  const h = pickHeaviest(valid);
  const heaviest = { weight: h.weight, reps: h.reps, dateLabel: formatDateLabel(h.createdAt, now), at: h.createdAt, workoutId: h.workoutId };

  let mostRepsAtWeight = null;
  if (isPositive(todayWeight)) {
    let m = null;
    for (const s of valid) {
      if (s.weight !== todayWeight) continue;
      if (!m || s.reps > m.reps || (s.reps === m.reps && s.createdAt > m.createdAt)) m = s;
    }
    if (m) {
      mostRepsAtWeight = { weight: todayWeight, reps: m.reps, dateLabel: formatDateLabel(m.createdAt, now), at: m.createdAt, workoutId: m.workoutId };
    }
  }

  let e = null;
  let eValue = 0;
  for (const s of valid) {
    if (!s.e1rmEligible) continue;
    const est = calculate1RM(s.weight, s.reps);
    if (!Number.isFinite(est) || est <= 0) continue;
    if (!e || est > eValue || (est === eValue && s.createdAt > e.createdAt)) {
      e = s;
      eValue = est;
    }
  }
  const bestEstimatedMax = e
    ? { value: Math.round(eValue * 10) / 10, dateLabel: formatDateLabel(e.createdAt, now), at: e.createdAt, weight: e.weight, reps: e.reps, workoutId: e.workoutId }
    : null;

  let v = null;
  for (const g of groupBySession(valid)) {
    // N-06: per-hand load counts twice, as the workout summary and Lift Progress count it (loadMultiplierFor).
    const volume = g.rows.reduce((sum, s) => sum + s.weight * s.reps, 0) * loadMultiplier;
    if (!v || volume > v.volume || (volume === v.volume && g.latest > v.latest)) {
      v = { volume, latest: g.latest };
    }
  }
  const bestSessionVolume = v
    ? { value: wholeTotalKg(v.volume, units), dateLabel: formatDateLabel(v.latest, now), at: v.latest }
    : null;

  return { heaviest, mostRepsAtWeight, bestEstimatedMax, bestSessionVolume };
}

/**
 * @param {{ sets: Array<object>, todayWeight?: number, now?: number, units?: string }} args
 * @returns {{
 *   history: Array<{ dateLabel: string, sets: Array<{ weight: number, reps: number, isBest: boolean }> }>,
 *   records: { lifetime: object, threeMonths: object },
 *   repsAtWeight: Array<{ weight: number, reps: number, dateLabel: string }>,
 *   bests: null | { lastDateLabel: string, heaviest: null | { weight: number, reps: number }, atWeight: null | { weight: number, reps: number } },
 * }}
 */
/**
 * Records for the kinds that have no weight (D220 addendum 34): a reps-only
 * exercise keeps its most reps in a set and its most reps in a session; a
 * timed exercise its longest set and its longest session (seconds); a
 * distance exercise its farthest set (distance and time) and its farthest
 * session. Each record carries its date label, as the weight records do.
 */
function computeKindRecords(kind, rows, now) {
  const valid = rows.filter((r) => r.valid);
  const empty = emptyKindRecords(kind);
  if (valid.length === 0) return empty;
  const sessions = groupBySession(valid);
  const bestSession = (sum) => {
    let b = null;
    for (const g of sessions) {
      const value = g.rows.reduce((acc, s) => acc + sum(s), 0);
      if (!b || value > b.value || (value === b.value && g.latest > b.latest)) b = { value, latest: g.latest };
    }
    return b ? { value: Math.round(b.value * 10) / 10, dateLabel: formatDateLabel(b.latest, now), at: b.latest } : null;
  };
  if (kind === 'reps_only') {
    let m = null;
    for (const s of valid) if (!m || s.reps > m.reps || (s.reps === m.reps && s.createdAt > m.createdAt)) m = s;
    return {
      mostReps: { reps: m.reps, dateLabel: formatDateLabel(m.createdAt, now), at: m.createdAt },
      bestSessionReps: bestSession((s) => s.reps),
    };
  }
  if (kind === 'duration') {
    let m = null;
    for (const s of valid) if (!m || s.reps > m.reps || (s.reps === m.reps && s.createdAt > m.createdAt)) m = s;
    return {
      longestSet: { reps: m.reps, dateLabel: formatDateLabel(m.createdAt, now), at: m.createdAt },
      longestSession: bestSession((s) => s.reps),
    };
  }
  // distance: the farthest set, ties to the faster one, then the latest.
  let f = null;
  for (const s of valid) {
    if (!f || s.weight > f.weight || (s.weight === f.weight && (s.reps < f.reps || (s.reps === f.reps && s.createdAt > f.createdAt)))) f = s;
  }
  return {
    farthestSet: { weight: f.weight, reps: f.reps, dateLabel: formatDateLabel(f.createdAt, now), at: f.createdAt },
    bestSessionDistance: bestSession((s) => s.weight),
  };
}

function emptyKindRecords(kind) {
  if (kind === 'reps_only') return { mostReps: null, bestSessionReps: null };
  if (kind === 'duration') return { longestSet: null, longestSession: null };
  return { farthestSet: null, bestSessionDistance: null };
}

/** The session's best valid set for a kind without a weight (D220 addendum 34). */
function pickBestOfSessionForKind(kind, ordered) {
  let best = null;
  for (const s of ordered) {
    if (!s.valid) continue;
    if (!best) { best = s; continue; }
    if (kind === 'distance') {
      if (s.weight > best.weight || (s.weight === best.weight && s.reps < best.reps)) best = s;
    } else if (s.reps > best.reps) best = s;
  }
  return best;
}

/**
 * Best weight at every rep count actually achieved (LOC-960 D2, D10).
 *
 * Eligibility is the record system's own (`detectPR`): not a warm-up, not
 * deleted, not failed, a finite positive weight and reps, and an
 * estimated-max-eligible row (no cluster, myo-rep, rest-pause or ballistic
 * set). A rep count nobody achieved has no row; there is no fixed list.
 *
 * Per rep count the best is the heaviest weight (the LEAST assistance on an
 * assistance machine, where less help is stronger, D107-2). A tie on weight
 * goes to the EARLIEST set: the record was first set then, and a later equal
 * set does not move it.
 *
 * Each row carries `dominated`: true when a set with more reps matched or
 * beat its weight (on the assistance machine: matched or beat it with less
 * help). It is information only: the Records tab lists every achieved rep
 * count, dominated or not (owner, LOC-960 review: records at any achieved
 * count are equally valid).
 *
 * @param {Array<object>} sets raw or normalised stored rows (newest first or not)
 * @param {{ kind?: string, loadSemantics?: string, floorMs?: number, sinceMs?: number, now?: number }} [opts]
 *   floorMs: a reset floor; sets before it do not count. sinceMs: a further
 *   lower bound (the 3 months scope). Both apply to records only.
 * @returns {Array<{ reps: number, weight: number, createdAt: number, dateLabel: string, workoutId: string|null, dominated: boolean }>} ascending by reps
 */
export function repRecords(sets, opts = {}) {
  const { kind = 'weight_reps', loadSemantics = 'total', floorMs = 0, sinceMs = 0 } = opts;
  if (kind === 'reps_only' || kind === 'duration' || kind === 'distance') return [];
  const nowMs = Number.isFinite(opts.now) ? opts.now : Date.now();
  const rows = [];
  (Array.isArray(sets) ? sets : []).forEach((raw, i) => {
    const r = normaliseRow(raw, i, 'weight_reps');
    if (r) rows.push(r);
  });
  return repRecordsFromRows(rows, loadSemantics, floorMs, sinceMs, nowMs);
}

function repRecordsFromRows(rows, loadSemantics, floorMs, sinceMs, nowMs) {
  const assisted = loadSemantics === 'assisted';
  const since = Number(sinceMs) || 0;
  const better = (a, b) => (assisted ? a < b : a > b);
  const byReps = new Map();
  for (const s of rows) {
    if (!s.valid || !s.e1rmEligible) continue;
    if (!Number.isInteger(s.reps)) continue;
    // The reset floor and the date window are different rules: a set with no time counts after a reset
    // (recordsResets.countsAfterFloor, the PR check's rule) but never falls inside a dated window.
    if (!countsAfterFloor(s.createdAt, floorMs)) continue;
    if (since > 0 && s.createdAt < since) continue;
    const cur = byReps.get(s.reps);
    if (!cur || better(s.weight, cur.weight) || (s.weight === cur.weight && s.createdAt < cur.createdAt)) {
      byReps.set(s.reps, s);
    }
  }
  const out = Array.from(byReps.values())
    .sort((a, b) => a.reps - b.reps)
    .map((s) => ({
      reps: s.reps,
      weight: s.weight,
      createdAt: s.createdAt,
      dateLabel: formatDateLabel(s.createdAt, nowMs),
      workoutId: s.workoutId,
      dominated: false,
    }));
  for (const r of out) {
    r.dominated = out.some((o) => o.reps > r.reps && (assisted ? o.weight <= r.weight : o.weight >= r.weight));
  }
  return out;
}

/** An assistance machine's records: less help is stronger (D107-2); no estimated max. */
function computeAssistedRecords(rows, todayWeight, now) {
  const valid = rows.filter((r) => r.valid);
  if (valid.length === 0) {
    return { leastAssistance: null, mostRepsAtWeight: null, mostRepsInSet: null, bestSessionReps: null };
  }
  let least = null;
  for (const s of valid) {
    if (!least || s.weight < least.weight || (s.weight === least.weight && (s.reps > least.reps || (s.reps === least.reps && s.createdAt > least.createdAt)))) least = s;
  }
  let atWeight = null;
  if (isPositive(todayWeight)) {
    for (const s of valid) {
      if (s.weight !== todayWeight) continue;
      if (!atWeight || s.reps > atWeight.reps || (s.reps === atWeight.reps && s.createdAt > atWeight.createdAt)) atWeight = s;
    }
  }
  let mostReps = null;
  for (const s of valid) if (!mostReps || s.reps > mostReps.reps || (s.reps === mostReps.reps && s.createdAt > mostReps.createdAt)) mostReps = s;
  let bestSession = null;
  for (const g of groupBySession(valid)) {
    const reps = g.rows.reduce((sum, s) => sum + s.reps, 0);
    if (!bestSession || reps > bestSession.reps || (reps === bestSession.reps && g.latest > bestSession.latest)) bestSession = { reps, latest: g.latest };
  }
  return {
    leastAssistance: { weight: least.weight, reps: least.reps, dateLabel: formatDateLabel(least.createdAt, now), at: least.createdAt, workoutId: least.workoutId },
    mostRepsAtWeight: atWeight ? { weight: todayWeight, reps: atWeight.reps, dateLabel: formatDateLabel(atWeight.createdAt, now), workoutId: atWeight.workoutId } : null,
    mostRepsInSet: { reps: mostReps.reps, weight: mostReps.weight, dateLabel: formatDateLabel(mostReps.createdAt, now), at: mostReps.createdAt, workoutId: mostReps.workoutId },
    bestSessionReps: { value: bestSession.reps, dateLabel: formatDateLabel(bestSession.latest, now), at: bestSession.latest },
  };
}

function sessionVolume(rows, loadMultiplier = 1) {
  return rows.reduce((sum, s) => (s.valid ? sum + s.weight * s.reps : sum), 0) * loadMultiplier;
}

/** The session's heaviest estimated max, from its eligible sets (null when none). */
function sessionE1rm(rows) {
  let best = 0;
  for (const s of rows) {
    if (!s.valid || !s.e1rmEligible) continue;
    const est = calculate1RM(s.weight, s.reps);
    if (Number.isFinite(est) && est > best) best = est;
  }
  return best > 0 ? Math.round(best * 10) / 10 : null;
}

export function buildExerciseHistory({
  sets, todayWeight, now, units = 'kg', kind = 'weight_reps', floorMs = 0, loadSemantics = 'total', fallbackToLastWeight = false,
} = {}) {
  const nowMs = Number.isFinite(now) ? now : Date.now();
  const floor = Number.isFinite(floorMs) && floorMs > 0 ? floorMs : 0;
  const weightKind = kind !== 'reps_only' && kind !== 'duration' && kind !== 'distance';
  const assisted = weightKind && loadSemantics === 'assisted';
  const emptyRecords = () => {
    if (!weightKind) return emptyKindRecords(kind);
    if (assisted) return { leastAssistance: null, mostRepsAtWeight: null, mostRepsInSet: null, bestSessionReps: null };
    return { heaviest: null, mostRepsAtWeight: null, bestEstimatedMax: null, bestSessionVolume: null };
  };
  const empty = {
    history: [],
    records: { lifetime: emptyRecords(), threeMonths: emptyRecords() },
    repsAtWeight: [],
    repsAtWeightLifetime: [],
    repRecords: { lifetime: [], threeMonths: [] },
    volumeChange: null,
    weightForBest: null,
    bests: null,
  };
  if (!Array.isArray(sets) || sets.length === 0) return empty;

  const rows = [];
  sets.forEach((raw, i) => {
    const r = normaliseRow(raw, i, weightKind ? 'weight_reps' : kind, assisted);
    if (r) rows.push(r);
  });
  if (rows.length === 0) return empty;

  const today = typeof todayWeight === 'number' || typeof todayWeight === 'string'
    ? toNumber(todayWeight)
    : NaN;

  // History: one entry per session, newest first by latest createdAt. It is
  // never filtered by a reset floor: a reset moves the records, not the log.
  const sessions = groupBySession(rows).sort((a, b) => b.latest - a.latest);
  const history = sessions.map((g) => {
    const ordered = loggedOrder(g.rows);
    const best = weightKind ? pickBestOfSession(ordered, assisted) : pickBestOfSessionForKind(kind, ordered);
    const notes = [];
    for (const s of ordered) if (s.note && !notes.includes(s.note)) notes.push(s.note);
    return {
      sessionKey: g.key,
      workoutId: ordered[0]?.workoutId ?? null,
      startedAt: g.latest,
      dateLabel: formatDateLabel(g.latest, nowMs),
      volume: weightKind && !assisted ? wholeTotalKg(sessionVolume(ordered, loadMultiplierFor(loadSemantics)), units) : null,
      workingSetCount: ordered.filter((s) => s.valid).length,
      bestEstimatedMax: weightKind && !assisted ? sessionE1rm(ordered) : null,
      notes,
      sets: ordered.map((s, j) => ({
        id: s.id, index: j, setNumber: s.setNumber, weight: s.weight, reps: s.reps, rir: s.rir, failed: s.failed, isBest: s === best,
        ...(s.toFailure ? { toFailure: true } : {}),
      })),
    };
  });

  // The change in volume against the session before it: only when both are
  // weight sessions with at least one working set (the PDF's "% vs prior").
  let volumeChange = null;
  if (weightKind && !assisted && history.length >= 2) {
    const cur = history[0];
    const prev = history[1];
    if (cur.workingSetCount > 0 && prev.workingSetCount > 0 && cur.volume > 0 && prev.volume > 0) {
      volumeChange = {
        current: cur.volume,
        previous: prev.volume,
        percent: Math.round(((cur.volume - prev.volume) / prev.volume) * 1000) / 10,
      };
    }
  }

  // Records and bests honour the reset floor and nothing else does.
  const recordRows = rows.filter((r) => !r.ballistic && (floor <= 0 || countsAfterFloor(r.createdAt, floor)));
  const cutoff = nowMs - THREE_MONTHS_MS;
  const recent = recordRows.filter((r) => r.createdAt >= cutoff);
  if (!weightKind) {
    // No weight: no reps-at-weight table and no bests line; the records are
    // the kind's own (D220 addendum 34).
    return {
      ...empty,
      history,
      records: { lifetime: computeKindRecords(kind, recordRows, nowMs), threeMonths: computeKindRecords(kind, recent, nowMs) },
    };
  }

  // The weight the "Best at" card speaks of: the weight in the open set, else
  // (when asked) the top weight of the last session (D10).
  let weightForBest = isPositive(today) ? today : null;
  if (weightForBest === null && fallbackToLastWeight) {
    const top = pickBestOfSession(loggedOrder(sessions[0].rows), assisted);
    if (top) weightForBest = top.weight;
  }
  const atWeight = weightForBest ?? NaN;

  if (assisted) {
    const lifetime = computeAssistedRecords(recordRows, atWeight, nowMs);
    const threeMonths = computeAssistedRecords(recent, atWeight, nowMs);
    return {
      ...empty,
      history,
      volumeChange,
      weightForBest,
      records: { lifetime, threeMonths },
      repRecords: {
        lifetime: repRecordsFromRows(recordRows, 'assisted', 0, 0, nowMs),
        threeMonths: repRecordsFromRows(recent, 'assisted', 0, 0, nowMs),
      },
      bests: {
        lastDateLabel: history[0].dateLabel,
        heaviest: lifetime.leastAssistance ? { weight: lifetime.leastAssistance.weight, reps: lifetime.leastAssistance.reps } : null,
        atWeight: lifetime.mostRepsAtWeight ? { weight: lifetime.mostRepsAtWeight.weight, reps: lifetime.mostRepsAtWeight.reps } : null,
      },
    };
  }

  const lifetime = computeRecords(recordRows, atWeight, nowMs, loadMultiplierFor(loadSemantics), units);
  const threeMonths = computeRecords(recent, atWeight, nowMs, loadMultiplierFor(loadSemantics), units);

  // Best reps at each distinct weight, heaviest first: the last 90 days
  // (`repsAtWeight`, as before) and everything since the floor (the Records tab
  // follows its Lifetime | 3 months choice, D10).
  const repsPerWeight = (list) => {
    const perWeight = new Map();
    for (const s of list) {
      if (!s.valid) continue;
      const cur = perWeight.get(s.weight);
      if (!cur || s.reps > cur.reps || (s.reps === cur.reps && s.createdAt > cur.createdAt)) {
        perWeight.set(s.weight, s);
      }
    }
    return Array.from(perWeight.values())
      .sort((a, b) => b.weight - a.weight)
      .map((s) => ({ weight: s.weight, reps: s.reps, dateLabel: formatDateLabel(s.createdAt, nowMs), workoutId: s.workoutId }));
  };

  const bests = {
    lastDateLabel: history[0].dateLabel,
    heaviest: lifetime.heaviest
      ? { weight: lifetime.heaviest.weight, reps: lifetime.heaviest.reps }
      : null,
    atWeight: lifetime.mostRepsAtWeight
      ? { weight: lifetime.mostRepsAtWeight.weight, reps: lifetime.mostRepsAtWeight.reps }
      : null,
  };

  return {
    history,
    records: { lifetime, threeMonths },
    repsAtWeight: repsPerWeight(recent),
    repsAtWeightLifetime: repsPerWeight(recordRows),
    repRecords: {
      lifetime: repRecordsFromRows(recordRows, 'total', 0, 0, nowMs),
      threeMonths: repRecordsFromRows(recent, 'total', 0, 0, nowMs),
    },
    volumeChange,
    weightForBest,
    bests,
  };
}

/**
 * The session's best valid set: heaviest, ties by most reps, then first logged. On an ASSISTED exercise the entered
 * weight is the machine's help, so the best set is the one with the LEAST assistance (D107-2), ties by most reps
 * (release audit N-04).
 */
function pickBestOfSession(ordered, assisted = false) {
  let best = null;
  for (const s of ordered) {
    if (!s.valid) continue;
    const beats = !best || (assisted ? s.weight < best.weight : s.weight > best.weight);
    if (beats || (best && s.weight === best.weight && s.reps > best.reps)) best = s;
  }
  return best;
}
