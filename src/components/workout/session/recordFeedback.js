/**
 * recordFeedback
 *
 * What the logger says the moment a record is earned, as feedback and never as
 * a line of the page (LOC-1016, L2). The approved frame draws nothing under the
 * set table for a record: the earning row carries its own "Personal best"
 * marker (SetRow) and the toast names the set ("New personal best: 34 kg × 9").
 * The line this module used to draw under the table, with its "Most reps at
 * 70 kg · 9" words, is gone; the record detail belongs to the Records tab
 * (LOC-960). The two PR-video actions that rode that line moved with their
 * words: "Share" is the toast's action, and "This set would be a new PR" is the
 * exercise menu's Film row wording (D229 addendum 9).
 *
 * What is left is the words and the feedback, called by the screen from the
 * log or edit that earned the record, whatever exercise is on screen then (a
 * superset's log lands on the partner exercise):
 *   recordText       the record in the logger's own grammar, for the screen
 *                    reader announcement
 *   recordSetText    the set or figure the toast names
 *   toastRecord      the approved toast (with a Share action when a video of
 *                    the set is saved), never for a first lift, never under
 *                    calm mode (the read fails closed)
 *   celebrateRecord  the haptic ladder and the screen-reader announcement
 *
 * record is detectPR's record ({ type, weight, reps, value, label }) plus
 * units, or { type: 'first_lift', weight, reps, units } for the honest
 * starting point.
 *
 * One set can break several records at once (85 kg × 7 can break the heaviest
 * lift, the best at 85 kg, the 7-rep row and the estimated max together). detectPR
 * returns all of them; `withSetRecords` keeps all of them on the record the
 * screen hands on (`records`), and `recordTexts` names every one, so the
 * announcement, the Records banner and the highlights never name only the first
 * (LOC-1167, owner section 4 and R37).
 */
import { AccessibilityInfo } from 'react-native';
import * as haptics from '../../../lib/haptics';
import { getWellbeingMode, isCalm } from '../../../lib/wellbeing';
import { kg, kgByReps } from '../../../lib/format';
import { showLoad, showSet, isPounds } from '../../../lib/gymLoad';

const MIDDLE_DOT = '\u00B7';
// A toast with an action holds long enough to be reached (the plain toast holds 2.5 s).
const ACTION_HOLD_MS = 6000;

// Numbers as the rows print them: no trailing zeros, one decimal at most.
function num(n) {
  if (n == null || !Number.isFinite(Number(n))) return null;
  return String(Math.round(Number(n) * 10) / 10);
}

/**
 * The record's words, in the logger's own grammar ("72.5 kg × 8", the row's
 * form), from the record's fields; detectPR's own label is the fallback
 * when a field is missing.
 */
export function recordText(record) {
  if (!record) return '';
  const u = record.units || 'kg';
  const w = num(record.weight);
  const r = record.reps != null ? String(record.reps) : null;
  // LOC-1090 (F-174): `displayUnits` (set only by the logger) writes the record in the lifter's gym unit; the
  // record's own `units` and numbers stay kilograms for the share card and Community.
  const lb = isPounds(record.displayUnits);
  const set = w != null && r != null
    ? (lb ? showSet(record.weight, r, 'lbs', { noLoad: null }) : kgByReps(record.weight, r, { units: u, noLoad: null }))
    : null;
  switch (record.type) {
    case 'first_lift':
      return set ? `First lift logged ${MIDDLE_DOT} ${set}` : (record.label || 'First lift logged');
    case 'heaviest_weight':
      return set ? `New heaviest weight ${MIDDLE_DOT} ${set}` : record.label;
    case '1rm_estimate': {
      const v = num(record.value);
      return v != null ? `New estimated max ${MIDDLE_DOT} ${lb ? showLoad(record.value, 'lbs') : kg(record.value, { units: u, maxDp: 1 })}` : record.label;
    }
    case 'most_reps_at_weight':
      return w != null && r != null ? `Most reps at ${lb ? showLoad(record.weight, 'lbs') : kg(record.weight, { units: u })} ${MIDDLE_DOT} ${r}` : record.label;
    case 'heaviest_lift':
      return set ? `New heaviest lift ${MIDDLE_DOT} ${set}` : record.label;
    case 'best_weight_at_reps':
      return w != null && r != null ? `${record.assisted ? 'Least assistance at' : 'Best at'} ${r} ${r === '1' ? 'rep' : 'reps'} ${MIDDLE_DOT} ${lb ? showLoad(record.weight, 'lbs') : kg(record.weight, { units: u })}` : record.label;
    case 'least_assistance':
      return set ? `Least assistance ${MIDDLE_DOT} ${set}` : record.label;
    default:
      return record.label || '';
  }
}

/**
 * Every record the one set broke, each carrying the fields the screen adds (units, setId, ...), the first (the most
 * significant, detectPR's order) as the record handed on with the whole list as `records`.
 * @param {Array<object>} prs  detectPR's records for one set
 * @param {object} fields      added to each (units, displayUnits, setId, setNumber)
 * @returns {object|null}
 */
export function withSetRecords(prs, fields = {}) {
  if (!Array.isArray(prs) || prs.length === 0) return null;
  const records = prs.map((p) => ({ ...p, ...fields }));
  return { ...records[0], records };
}

/** The records a handed-on record stands for: all that its set broke, or just itself. */
export function recordsOf(record) {
  if (!record) return [];
  return Array.isArray(record.records) && record.records.length > 0 ? record.records : [record];
}

/** The words of every record the set broke, one line each, in the logger's grammar. */
export function recordTexts(record) {
  return recordsOf(record).map((r) => recordText({ displayUnits: record.displayUnits, units: record.units, ...r })).filter(Boolean);
}

/**
 * The set or figure of a record as the approved toast words it ("34 kg × 9"), or '' when the record has
 * none to name (LOC-863: "New personal best: 34 kg × 9").
 */
export function recordSetText(record) {
  if (!record) return '';
  const u = record.units || 'kg';
  const w = num(record.weight);
  const r = record.reps != null ? String(record.reps) : null;
  const lb = isPounds(record.displayUnits);
  if (record.type === '1rm_estimate') {
    const v = num(record.value);
    return v != null ? `${lb ? showLoad(record.value, 'lbs') : kg(record.value, { units: u, maxDp: 1 })} estimated max` : '';
  }
  if (lb) return w != null && r != null ? (showSet(record.weight, r, 'lbs', { noLoad: null }) || '') : '';
  return w != null && r != null ? (kgByReps(record.weight, r, { units: u, noLoad: null }) || '') : '';
}

/**
 * What the record beat, in the figure it beat it in ("was 60 kg", "was 6 reps"), or '' when there was nothing to beat
 * or the record's own words already compare another figure (a companion of the heaviest lift).
 */
export function recordWasText(record) {
  const before = num(record?.previousValue);
  if (before == null || Number(before) <= 0) return '';
  const load = isPounds(record.displayUnits) ? showLoad(record.previousValue, 'lbs')
    : kg(record.previousValue, { units: record.units || 'kg', maxDp: record.type === '1rm_estimate' ? 1 : undefined });
  switch (record.type) {
    case 'most_reps_at_weight': return `was ${before} ${before === '1' ? 'rep' : 'reps'}`;
    case '1rm_estimate':
    case 'heaviest_weight':
    case 'least_assistance':
    case 'best_weight_at_reps': return `was ${load}`;
    default: return '';
  }
}

/**
 * What the record beat as a bare figure for the row's narrow cell ("8 reps", "60 kg"), or '' when there is none. A figure
 * the person really lifted comes first; an estimated max is only used alone, and says it is one ("max 31.4"): "31.4 kg"
 * beside a 27.5 kg set would read as a lift that never happened.
 */
export function recordBeatsText(record) {
  const all = recordsOf(record).map((r) => ({
    estimate: r.type === '1rm_estimate',
    text: recordWasText({ displayUnits: record.displayUnits, units: record.units, ...r }).replace(/^was /, ''),
  })).filter((r) => r.text);
  const lifted = all.find((r) => !r.estimate);
  if (lifted) return lifted.text;
  return all.length ? `max ${all[0].text.replace(/\s*(kg|lbs?)$/, '')}` : '';
}

/** Every record the set broke with what it beat, one line each, for the Records tab's own banner. */
export function recordLinesWithBefore(record) {
  return recordsOf(record).map((r) => {
    const full = { displayUnits: record.displayUnits, units: record.units, ...r };
    return [recordText(full), recordWasText(full)].filter(Boolean).join(', ');
  }).filter(Boolean);
}

/**
 * The approved personal-best toast ("New personal best: 34 kg × 9", LOC-863): shown once a real record is
 * earned, never for a first lift (that stays quiet) and never under calm mode (the read fails closed: a
 * failed read shows nothing). `show` is the toast's own show(). `action` is the optional "Share" action
 * (D229 addendum 9, item 2) the screen hands in when a video of that set is saved; it rides the toast,
 * which then holds longer so the action can be reached.
 * @param {any} record
 * @param {(message: string, options?: object) => void} show
 * @param {{ label: string, onPress: () => void } | null} [action]
 */
export function toastRecord(record, show, action = null) {
  if (!record || record.type === 'first_lift' || typeof show !== 'function') return;
  const text = recordSetText(record);
  if (!text) return;
  getWellbeingMode()
    .then((m) => {
      if (isCalm(m)) return;
      // It says what was beaten, so the record is understood without opening anything.
      const message = [`New personal best: ${text}`, recordWasText(record)].filter(Boolean).join(', ');
      if (action) show(message, { action, duration: ACTION_HOLD_MS });
      else show(message);
    })
    .catch(() => { /* a failed read shows no toast: calm mode fails closed */ });
}

/**
 * The feedback for a record the moment it is earned: the screen-reader
 * announcement (P9/E11: announced, not just shown; a first lift is never
 * announced as a record) and the haptic weight (calm mode, reduce-motion
 * and a first lift get the light tick; a real record keeps the PR ladder,
 * the vocabulary's). Called by the screen from the log or edit that earned
 * the record, so a superset's forward jump never swallows it.
 */
export function celebrateRecord(record, { reduceMotion = false } = {}) {
  if (!record) return;
  const isFirstLift = record.type === 'first_lift';
  const text = recordTexts(record).join('. ');
  // The first lift's words already open with "First lift logged", so the opening is said once.
  const firstSet = isFirstLift ? text.replace(new RegExp(`^First lift logged( ${MIDDLE_DOT} )?`), '') : '';
  try {
    AccessibilityInfo.announceForAccessibility(
      isFirstLift ? `First lift logged${firstSet ? `. ${firstSet}` : ''}.` : `Personal record. ${text}.`,
    );
  } catch (_) { /* best-effort */ }
  if (isFirstLift || reduceMotion) {
    haptics.selection();
    return;
  }
  getWellbeingMode()
    .then((m) => (isCalm(m) ? haptics.selection() : haptics.prAchieved()))
    .catch(() => { haptics.selection(); }); // a failed read keeps the light tick
}
