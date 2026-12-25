/**
 * importExternal.js
 *
 * Bulk-import a user's training history from another app's CSV
 * export. Supports Hevy and Strong, the two formats that cover the
 * overwhelming majority of switchers. JEFIT and others can be added
 * by writing a new parseXxx() and a detector branch.
 *
 * Pipeline:
 *   parseCSV(text)        → array of row objects (header-mapped)
 *   detectFormat(rows)    → 'hevy' | 'strong' | 'unknown'
 *   parseHevy / parseStrong → { workouts, exerciseNames }
 *   analyzeImport(userId, parsed)
 *                         → { workoutCount, setCount, mapped, unmapped }
 *   runImport(userId, parsed, opts)
 *                         → { workouts, sets, exercisesCreated, skipped }
 *
 * Design choices:
 *   - CSV parser is dependency-free and tolerates Hevy/Strong's
 *     quoted-field + escaped-quote conventions. We don't ship a full
 *     RFC-4180 parser, these two formats don't need one.
 *   - Exercise matching is fuzzy on a normalised name (lowercase,
 *     stripped of parenthetical equipment qualifiers, punctuation
 *     removed). Score ≥ 0.7 → match the existing exercise. Otherwise
 *     a custom exercise is created.
 *   - Duplicate detection: a workout is skipped if a local workout
 *     with the SAME user + SAME started_at (to the second) already
 *     exists. This makes re-imports idempotent.
 *   - All inserts are wrapped in a SQLite transaction so a mid-
 *     import error doesn't leave half a session on disk.
 */
import { toFailureFields } from './toFailure';

// `db` is lazy-required inside analyzeImport / runImport rather than at
// module top so the pure parser functions (parseCSV, detectFormat,
// parseHevy, parseStrong) are testable without pulling in expo-sqlite.
// The test suite asserts CSV correctness without touching the DB.
async function getDb() {
  // eslint-disable-next-line global-require
  return require('./database').db();
}

// Same lazy pattern for the app-wide transaction queue (2026-07-12, same
// fix class as VOLYUME-1N in food/seed.js): a raw BEGIN on the shared
// connection could interleave with a queued transaction and die with
// "cannot commit - no transaction is active" mid-import.
function getRunInTransaction() {
  // eslint-disable-next-line global-require
  return require('./database').runInTransaction;
}

// database.js caches the whole exercises table in memory and states that
// "every function that writes the exercises table calls
// _invalidateExercisesCache, so the cache is never stale". This file writes to
// that table and did not, which made the claim false here (finding 6).
function getInvalidateExercisesCache() {
  // eslint-disable-next-line global-require
  return require('./database')._invalidateExercisesCache;
}

// ─── CSV parsing ──────────────────────────────────────────────────────────

/**
 * Parse a CSV string into an array of objects keyed by the header row.
 *
 * Handles:
 *   - Quoted fields containing commas: "Push, Pull"
 *   - Escaped quotes inside quoted fields: "He said ""hi"""
 *   - \r\n and \n line endings
 *   - Trailing newline / blank lines
 *
 * Does NOT handle:
 *   - Quoted newlines mid-field (rare in fitness exports, neither
 *     Hevy nor Strong write multi-line cells)
 *   - Multi-character delimiters
 */
// Cap the parser so a pathologically large CSV (millions of rows)
// can't OOM the device. 100k rows is comfortably above the largest
// realistic gym log (10 yrs × 5 sessions/wk × 30 sets ≈ 80k) so a
// legitimate import is never blocked by this.
export const MAX_CSV_ROWS = 100_000;
export const MAX_CSV_CHARS = 12 * 1024 * 1024;
export const MAX_CSV_FIELD_CHARS = 64 * 1024;
const MAX_CSV_COLUMNS = 128;
const MAX_CSV_CELLS = 2_000_000;

export function parseCSV(text) {
  if (typeof text !== 'string') throw new TypeError('CSV input must be text');
  if (text.length > MAX_CSV_CHARS) throw new Error('CSV exceeds the 12 MB import limit');
  const rows = [];
  let cur = [];
  let field = '';
  let inQuote = false;
  let truncated = false;

  function append(value) {
    field += value;
    if (field.length > MAX_CSV_FIELD_CHARS) {
      throw new Error('CSV contains an individual field that is too large');
    }
  }
  function pushField() {
    if (cur.length >= MAX_CSV_COLUMNS) throw new Error('CSV contains too many columns');
    cur.push(field);
    field = '';
  }
  function pushRow() {
    if (cur.length || field !== '') {
      pushField();
      rows.push(cur);
      cur = [];
      if (rows.length > MAX_CSV_ROWS + 1) truncated = true;
    }
  }

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuote) {
      if (c === '"') {
        if (text[i + 1] === '"') { append('"'); i++; }
        else { inQuote = false; }
      } else {
        if (c === '\r' || c === '\n') throw new Error('CSV contains a malformed quoted row');
        append(c);
      }
    } else {
      if (c === '"') {
        if (field !== '') throw new Error('CSV contains a malformed quoted field');
        inQuote = true;
      } else if (c === ',') {
        pushField();
      } else if (c === '\n') {
        pushRow();
      } else if (c === '\r') {
        // swallow; \r\n handled by the \n branch
      } else {
        if (c === '\u0000' || c === '\uFFFD') throw new Error('CSV contains malformed text');
        append(c);
      }
    }
    // Stop parsing once we've hit the row cap. The remaining bytes
    // get dropped rather than allocated; the partial result is still
    // a valid CSV import for the rows we did read.
    if (truncated) throw new Error('CSV exceeds the 100,000 row import limit');
  }
  // Trailing field / row without a final newline
  if (inQuote) {
    throw new Error('CSV contains an unterminated quoted field');
  }
  if (field !== '' || cur.length) pushRow();

  if (rows.length < 2) return [];
  const header = rows[0].map(h => String(h || '').trim());
  if (header.some((key) => !key || ['__proto__', 'prototype', 'constructor'].includes(key))
    || new Set(header).size !== header.length) {
    throw new Error('CSV contains invalid or duplicate column names');
  }
  const body = rows.slice(1).filter(r => r.some(c => String(c).trim() !== ''));
  if (body.some((row) => row.length !== header.length)) {
    throw new Error('CSV contains a malformed row');
  }
  if (body.length * header.length > MAX_CSV_CELLS) {
    throw new Error('CSV expands to too many values');
  }
  return body
    .map(r => {
      const obj = {};
      for (let i = 0; i < header.length; i++) obj[header[i]] = r[i] ?? '';
      return obj;
    });
}

// ─── Format detection ────────────────────────────────────────────────────

export function detectFormat(rows) {
  if (!rows?.length) return 'unknown';
  const keys = Object.keys(rows[0]);
  const has = (k) => keys.includes(k);

  // Hevy fingerprint, has 'exercise_title' and 'set_index' (Hevy's
  // unmistakeable column names; neither Strong nor JEFIT uses these).
  if (has('exercise_title') && has('set_index')) return 'hevy';

  // Strong fingerprint, title-case columns "Exercise Name" and
  // "Set Order". Strong is the only app using that exact casing.
  if (has('Exercise Name') && has('Set Order')) return 'strong';

  return 'unknown';
}

// ─── Hevy parser ─────────────────────────────────────────────────────────
// Hevy CSV is one ROW per SET. Workouts are reconstructed by grouping
// on (title, start_time). Columns we read:
//   title, start_time, end_time, description,
//   exercise_title, set_index, set_type, weight_kg, reps, rpe,
//   exercise_notes

export function parseHevy(rows) {
  const byKey = new Map();
  const exerciseNames = new Set();
  let skippedRows = 0;

  for (const r of rows) {
    const title = String(r.title || '').trim() || 'Hevy workout';
    const startedAt = parseHevyDate(r.start_time);
    const exName = String(r.exercise_title || '').trim();
    if (!startedAt || !exName) { skippedRows += 1; continue; }
    const key = `${title}::${startedAt}`;

    let w = byKey.get(key);
    if (!w) {
      w = {
        title,
        startedAt,
        endedAt: parseHevyDate(r.end_time) ?? null,
        description: String(r.description || '').trim() || null,
        sets: [],
        exerciseOrder: [],   // first-seen exercise order
      };
      byKey.set(key, w);
    }

    if (!w.exerciseOrder.includes(exName)) w.exerciseOrder.push(exName);
    exerciseNames.add(exName);

    w.sets.push({
      exerciseName: exName,
      setIndex: parseInt(r.set_index, 10) || 0,
      setType: mapHevySetType(r.set_type),
      ...toFailureFields(isFailureWord(r.set_type)),
      // Hevy writes the column in the units the person chose there.
      weightKg: parseNum(r.weight_kg) ?? lbToKg(parseNum(r.weight_lbs)),
      reps: parseInt(r.reps, 10) || 0,
      rpe: parseNum(r.rpe),
      notes: String(r.exercise_notes || '').trim() || null,
    });
  }

  return {
    workouts: [...byKey.values()].sort((a, b) => a.startedAt - b.startedAt),
    exerciseNames,
    skippedRows,
  };
}

function mapHevySetType(s) {
  const v = String(s || '').toLowerCase();
  if (v === 'warmup' || v === 'warm-up' || v === 'warm up') return 'warmup';
  if (v === 'dropset' || v === 'drop_set' || v === 'drop-set') return 'dropset';
  if (v === 'amrap') return 'amrap';
  // 'failure' is a working set with the to-failure mark (founder ruling, 24 Dec 2026). It used to arrive as AMRAP,
  // which the engine reads as a different kind of set.
  return 'straight';
}

const isFailureWord = (s) => String(s || '').trim().toLowerCase() === 'failure';

// ─── Strong parser ───────────────────────────────────────────────────────
// Strong CSV is also one ROW per SET. Columns we read:
//   Date, Workout Name, Exercise Name, Set Order, Weight, Reps,
//   Distance, Seconds, Notes, Workout Notes, RPE
//
// Date is "YYYY-MM-DD HH:MM:SS" in local time; we treat it as UTC for
// the purposes of sorting (rare edge case where strict local-tz
// fidelity matters; the user's training history is accurate enough).

export function parseStrong(rows) {
  const byKey = new Map();
  const exerciseNames = new Set();
  let skippedRows = 0;

  for (const r of rows) {
    const title = String(r['Workout Name'] || '').trim() || 'Strong workout';
    const startedAt = parseStrongDate(r.Date);
    const exName = String(r['Exercise Name'] || '').trim();
    if (!startedAt || !exName) { skippedRows += 1; continue; }
    const key = `${title}::${startedAt}`;

    let w = byKey.get(key);
    if (!w) {
      w = {
        title,
        startedAt,
        endedAt: null,
        description: String(r['Workout Notes'] || '').trim() || null,
        sets: [],
        exerciseOrder: [],
      };
      byKey.set(key, w);
    }
    if (!w.exerciseOrder.includes(exName)) w.exerciseOrder.push(exName);
    exerciseNames.add(exName);

    w.sets.push({
      exerciseName: exName,
      setIndex: parseInt(r['Set Order'], 10) || 0,
      setType: 'straight',
      // Strong writes a tagged set's letter in place of its number: F is a set to failure.
      ...toFailureFields(/^f(ailure)?$/i.test(String(r['Set Order'] ?? '').trim())),
      weightKg: /^lb/i.test(String(r['Weight Unit'] || '').trim()) ? lbToKg(parseNum(r.Weight)) : parseNum(r.Weight),
      reps: parseInt(r.Reps, 10) || 0,
      rpe: parseNum(r.RPE),
      notes: String(r.Notes || '').trim() || null,
    });
  }

  return {
    workouts: [...byKey.values()].sort((a, b) => a.startedAt - b.startedAt),
    exerciseNames,
    skippedRows,
  };
}

function parseStrongDate(s) {
  if (!s) return null;
  // Either "YYYY-MM-DD HH:MM:SS" or ISO. Both parse cleanly via Date.
  const ms = Date.parse(String(s).replace(' ', 'T'));
  return Number.isFinite(ms) ? ms : null;
}

// ─── Analysis + exercise matching ────────────────────────────────────────

/**
 * Inspect a parsed import against the user's local exercise library.
 * No writes. Returns the breakdown the UI shows on the preview screen.
 */
export async function analyzeImport(userId, parsed) {
  if (!userId || !parsed) return null;
  const d = await getDb();

  const exRows = await d.getAllAsync('SELECT id, name FROM exercises WHERE deleted_at IS NULL');
  const existing = exRows.map(r => ({ id: r.id, name: r.name, norm: normaliseName(r.name) }));

  const mapped = new Map();    // import name → existing exercise id
  const unmapped = [];         // import names with no good match

  for (const name of parsed.exerciseNames) {
    const m = bestMatch(name, existing);
    if (m) mapped.set(name, m.id);
    else unmapped.push(name);
  }

  // Duplicate detection: count how many of these workouts already
  // exist locally (same started_at to the second + same user).
  let alreadyImported = 0;
  for (const w of parsed.workouts) {
    const hit = await d.getFirstAsync(
      'SELECT 1 FROM workouts WHERE user_id = ? AND started_at = ? LIMIT 1',
      [userId, w.startedAt],
    );
    if (hit) alreadyImported++;
  }

  const setCount = parsed.workouts.reduce((n, w) => n + w.sets.length, 0);
  const unlikelySets = parsed.workouts.reduce(
    (n, w) => n + w.sets.filter((s) => (s.weightKg ?? 0) > UNLIKELY_KG || (s.reps ?? 0) > UNLIKELY_REPS).length, 0,
  );

  return {
    workoutCount: parsed.workouts.length,
    setCount,
    mappedCount: mapped.size,
    unmappedCount: unmapped.length,
    unmappedNames: unmapped.slice(0, 24),  // cap preview list
    alreadyImported,
    skippedRows: parsed.skippedRows ?? 0,
    unlikelySets,
    firstAt: parsed.workouts[0]?.startedAt ?? null,
    lastAt: parsed.workouts[parsed.workouts.length - 1]?.startedAt ?? null,
    _mappedIndex: mapped,                  // internal, passed back to runImport
  };
}

/**
 * Commit the import. Idempotent, calling twice with the same parsed
 * set will only insert each workout once thanks to the started_at
 * duplicate check. Wrapped in a single SQLite transaction so a thrown
 * error in the middle rolls everything back.
 */
export async function runImport(userId, parsed, analysis) {
  if (!userId || !parsed || !analysis) {
    return { workouts: 0, sets: 0, exercisesCreated: 0, skipped: 0 };
  }
  const d = await getDb();

  const newExerciseIds = new Map();   // name → new id
  const workoutIds = [];              // what undoImport (importUndo.js) removes
  let workouts = 0;
  let sets = 0;
  let skipped = 0;

  // Rides the app-wide runInTransaction queue; a thrown error inside the
  // task rolls the whole import back exactly as the old manual
  // BEGIN/ROLLBACK did, and still propagates to the caller.
  try {
    await getRunInTransaction()(d, async () => {
    // IMPORT ISOLATION (adversarial audit 2026-08-26, finding 6). These
    // creations used to run BEFORE the transaction opened. So an import that
    // failed part-way rolled back every workout and set, and left the custom
    // exercises behind: a library full of entries from an import the user was
    // told had failed, referenced by nothing, and pushed to cloud on the next
    // sync. "All or nothing" has to include them, because they are the part
    // the user actually sees.
    //
    // Names that didn't match an existing exercise → create as custom.
    for (const name of analysis.unmappedNames || []) {
      const id = await createCustomExerciseRow(d, name);
      newExerciseIds.set(name, id);
    }
    // Names that didn't even fit in the preview list (unmappedCount may
    // be larger than the unmappedNames array, which is capped), we
    // still need to create them. analysis.unmappedNames is the full list
    // when ≤ 24 names; for longer lists we re-derive from parsed and
    // skip ones we already mapped.
    if ((analysis.unmappedCount ?? 0) > newExerciseIds.size) {
      for (const name of parsed.exerciseNames) {
        if (analysis._mappedIndex?.has(name)) continue;
        if (newExerciseIds.has(name)) continue;
        const id = await createCustomExerciseRow(d, name);
        newExerciseIds.set(name, id);
      }
    }

    for (const w of parsed.workouts) {
      // Duplicate skip, match on user + started_at.
      const hit = await d.getFirstAsync(
        'SELECT id FROM workouts WHERE user_id = ? AND started_at = ? LIMIT 1',
        [userId, w.startedAt],
      );
      if (hit) { skipped++; continue; }

      const wid = uuid();
      const ended = w.endedAt ?? null;
      const duration = ended ? Math.max(0, Math.round((ended - w.startedAt) / 60000)) : null;
      const now = Date.now();

      await d.runAsync(
        `INSERT INTO workouts
          (id, user_id, routine_id, mesocycle_id, started_at, ended_at,
           duration_minutes, notes, is_completed, name, created_at, updated_at)
         VALUES (?, ?, NULL, NULL, ?, ?, ?, ?, 1, ?, ?, ?)`,
        [
          wid, userId, w.startedAt, ended, duration,
          w.description || null, w.title || null, now, now,
        ],
      );
      workouts++;
      workoutIds.push(wid);

      // Stable set numbering within (workout, exercise). Hevy gives
      // set_index but it's zero-indexed and not always present in
      // older exports. Strong uses Set Order which is 1-indexed.
      // Normalise to 1-indexed per-exercise, warm-ups and working sets apart, as
      // the logger numbers its own (setNumberForKind): it looks up last time's
      // first working set as number 1.
      const perExCounter = new Map();
      // D218 (founder order 2026-10-03, audit F-22 and P37): a set row carries
      // its workout's OWN time, not the import's. `created_at` used to be `now`
      // for every set, so History (keyed by the workout's date) was right while
      // every surface keyed by set time (the volume heatmap and its strip, the
      // weekly volume trend, the Consistency load bars, the block rows, PR
      // timelines) put the whole imported history in the week of the import,
      // in one identical millisecond. `created_at` is the workout's started_at
      // plus the set's 0-based position among the rows written for THIS
      // workout (a skipped set does not use one), so the rows keep their order
      // and stay in the workout's own week. `updated_at` stays the import time
      // so the sync push (last-write-wins on updated_at) still carries them.
      // Rows imported before this change are not repaired (ruled: the cloud
      // holds no imported sets today).
      let writtenIndex = 0;
      for (const s of w.sets) {
        const exerciseId = analysis._mappedIndex?.get(s.exerciseName)
          ?? newExerciseIds.get(s.exerciseName);
        if (!exerciseId) { continue; }

        const kind = `${exerciseId}:${s.setType === 'warmup' ? 'warm' : 'work'}`;
        const setNum = (perExCounter.get(kind) ?? 0) + 1;
        perExCounter.set(kind, setNum);

        const sid = uuid();
        // Denormalise the exercise name onto the row, this is what
        // makes cross-device sync recoverable when a future install's
        // canonical exercise IDs differ.
        await d.runAsync(
          `INSERT INTO workout_sets
            (id, user_id, workout_id, exercise_id, exercise_name, set_number, set_type,
             actual_reps, weight, rpe, notes, failed, created_at, updated_at, amrap_reps)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
          [
            sid, userId, wid, exerciseId, s.exerciseName, setNum, s.setType || 'straight',
            // A set with reps and no weight is stored at 0, as the logger stores a bodyweight set.
            s.reps || 0, s.weightKg ?? (s.reps > 0 ? 0 : null), s.rpe ?? null,
            s.notes || null, w.startedAt + writtenIndex, now,
            s.amrapReps ?? null, // the to-failure mark (toFailure.js)
          ],
        );
        writtenIndex += 1;
        sets++;
      }
    }
    });
  } finally {
    // Whichever way the transaction went. On success the new customs must
    // become visible: getAllExercises serves a whole-table memory cache, and
    // syncExercises reads THROUGH it, so a stale cache did not merely hide the
    // imported exercises from the library screen, it kept them off the cloud
    // for the rest of the session. On failure the cache may have been filled
    // from inside the rolled-back transaction, so it has to go either way.
    try { getInvalidateExercisesCache()(); } catch (_) { /* best-effort */ }
  }

  return {
    workouts, sets, exercisesCreated: newExerciseIds.size, skipped, workoutIds, exerciseIds: [...newExerciseIds.values()],
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// Hevy writes "5 Oct 2026, 18:00", local time with no zone. Node's Date.parse reads that and Hermes,
// the engine on the phone, does not, so every real Hevy file used to say "No workouts found".
function parseHevyDate(s) {
  if (!s) return null;
  const m = /^\s*(\d{1,2})\s+([a-z]{3})[a-z]*\.?\s+(\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*$/i.exec(String(s));
  if (m) {
    const month = MONTHS.indexOf(m[2].toLowerCase());
    if (month < 0) return null;
    const ms = new Date(+m[3], month, +m[1], +m[4], +m[5], +(m[6] ?? 0)).getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  const ms = Date.parse(String(s));
  return Number.isFinite(ms) ? ms : null;
}

// Above these a set is counted on the preview as worth a look. It is still imported as written.
const UNLIKELY_KG = 500;
const UNLIKELY_REPS = 100;

function lbToKg(lb) {
  return lb == null ? null : Math.round(lb * 0.45359237 * 100) / 100;
}

function parseNum(s) {
  if (s == null || s === '') return null;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

// Strips parenthetical qualifiers ("(Barbell)", "(Dumbbell)") and
// punctuation, lower-cases everything, collapses whitespace. The
// resulting form is what we compare for fuzzy matching.
function normaliseName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// "Bench Press (Dumbbell)" as "bench press dumbbell": the equipment the other app keeps in brackets
// is a word of Volyume's own names, and tells the barbell and dumbbell lifts apart.
function qualifiedName(s) {
  return normaliseName(String(s || '').replace(/[()]/g, ' '));
}

// The common Hevy and Strong names that word overlap gets wrong or misses, and the library lift each one
// is (their dashes left out: punctuation is dropped before comparing). Exported so a test can hold every target to a live library name.
export const SAME_LIFT = {
  'Squat (Barbell)': 'Barbell Back Squat',
  'Incline Bench Press (Dumbbell)': 'Incline Dumbbell Press',
  'Front Squat': 'Barbell Front Squat',
  'Front Squat (Barbell)': 'Barbell Front Squat',
  'Deadlift (Barbell)': 'Conventional Deadlift',
  'Romanian Deadlift (Barbell)': 'Romanian Deadlift (Barbell)',
  'Romanian Deadlift (Dumbbell)': 'Romanian Deadlift (Dumbbell)',
  'Bent Over Row (Barbell)': 'Barbell Row (Bent Over)',
  'Bent Over Row (Dumbbell)': 'Dumbbell Row',
  'Lat Pulldown (Cable)': 'Lat Pulldown (Wide Grip)',
  'Seated Row (Cable)': 'Seated Cable Row',
  'Seated Cable Row V Grip (Cable)': 'Seated Cable Row',
  'Leg Press': 'Leg Press',
  'Leg Press (Machine)': 'Leg Press',
  'Bicep Curl (Barbell)': 'Barbell Curl',
  'Bicep Curl (Dumbbell)': 'Dumbbell Curl',
  'Bicep Curl (Cable)': 'Cable Curl',
  'Triceps Pushdown': 'Tricep Pushdown (Bar)',
  'Triceps Pushdown (Cable Straight Bar)': 'Tricep Pushdown (Bar)',
  'Triceps Rope Pushdown': 'Tricep Pushdown (Rope)',
  'Skullcrusher (Barbell)': 'Barbell Skull Crusher',
  'Skullcrusher (Dumbbell)': 'Dumbbell Skull Crusher',
  'Triceps Dip': 'Tricep Dip (Parallel Bars)',
  'Push Up': 'Push-Up',
  'Seated Calf Raise': 'Seated Calf Raise',
  'Bulgarian Split Squat': 'Bulgarian Split Squat',
  'Preacher Curl (Barbell)': 'Preacher Curl (Barbell)',
  'Seated Shoulder Press (Machine)': 'Machine Shoulder Press',
  'Shoulder Press (Machine)': 'Machine Shoulder Press',
  'Rear Delt Reverse Fly (Machine)': 'Machine Rear Delt Fly',
};
const SAME_LIFT_BY_NAME = new Map(Object.entries(SAME_LIFT).map(([theirs, ours]) => [qualifiedName(theirs), ours]));

// A dumbbell lift is never the barbell one, however alike the rest of the name is.
const KIT = ['barbell', 'dumbbell', 'cable', 'machine', 'kettlebell', 'smith', 'band', 'sandbag', 'trx'];
function otherKit(importedFull, existingFull) {
  const has = (s) => KIT.filter((k) => s.split(' ').includes(k));
  const theirs = has(importedFull);
  const ours = has(existingFull);
  return theirs.length > 0 && ours.length > 0 && !theirs.some((k) => ours.includes(k));
}

// Score: Jaccard-style token overlap on normalised names. Returns 0..1.
function similarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const ta = new Set(a.split(' ').filter(Boolean));
  const tb = new Set(b.split(' ').filter(Boolean));
  if (!ta.size || !tb.size) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  return inter / new Set([...ta, ...tb]).size;
}

// Pick the best existing exercise above a 0.7 threshold. Ties broken
// by preferring the more-specific local name (longer normalised
// form). Returns the matched exercise or null.
function bestMatch(importedName, existing) {
  const norm = normaliseName(importedName);
  if (!norm) return null;
  const full = qualifiedName(importedName);
  const named = SAME_LIFT_BY_NAME.get(full);
  const exact = existing.find((ex) => ex.name === importedName)
    ?? (named ? existing.find((ex) => ex.name === named) : null)
    ?? existing.find((ex) => similarity(full, qualifiedName(ex.name)) === 1);
  if (exact) return exact;
  let best = null;
  let bestScore = 0;
  for (const ex of existing) {
    if (otherKit(full, qualifiedName(ex.name))) continue;
    const s = similarity(norm, ex.norm);
    if (s > bestScore || (s === bestScore && best && ex.norm.length > best.norm.length)) {
      best = ex; bestScore = s;
    }
  }
  return bestScore >= 0.7 ? best : null;
}

// Create a is_custom=1 row for an unmatched name. primary_muscle stays
// null, the user can edit it later in the exercise library.
async function createCustomExerciseRow(d, name) {
  const id = uuid();
  const now = Date.now();
  await d.runAsync(
    `INSERT OR IGNORE INTO exercises
      (id, name, primary_muscle, secondary_muscles, equipment, movement_pattern,
       is_custom, created_at, updated_at, exercise_category, increment_kg)
     VALUES (?, ?, NULL, NULL, NULL, NULL, 1, ?, ?, 'compound', 2.5)`,
    [id, name, now, now],
  );
  return id;
}

// Delegates to the single id generator (A2-036). Lazy require keeps the
// pure CSV parsers importable without pulling anything else in.
function uuid() {
  // eslint-disable-next-line global-require
  return require('./uuid').generateUUID();
}
