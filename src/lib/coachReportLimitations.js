/**
 * coachReportLimitations.js: the "Injuries and limitations" section of the coach handover report (coachReport.js).
 *
 * Facts only, as the person entered them: each limitation with its dates, side and what it rules out, the weekly
 * check-in's joint or tendon pain answers, and how often an exercise was swapped or left out because of one. No
 * diagnosis, no advice, no reading of what the answers mean. Pure except the one reader at the foot.
 *
 * The report calls this for the full variant alone: the neutral variant is unchanged and these records are not read
 * for it. The report leaves the device only through the person's own share action.
 */
import { familyLabel } from './exercise/movementFamily';
import { sidedRuleLabel } from './capability/phrase';
import {
  demandLabel, CONSTRAINT_ROLE, CONSTRAINT_RULE_KIND, CONSTRAINT_SOURCE, CONSTRAINT_STATE, ENDED_REASON,
} from './capability/model';
import { localWeekStartMs } from './dayKey';
import { WEEK_CHANGED_NOTE } from './bestCoach/weekChanged';

// The sentences the check-in adds to the note by itself.
const AUTO_SENTENCES = ['Joint pain flagged this week.', WEEK_CHANGED_NOTE];
// The check-in note is a general one ("Anything else to flag?"), so a note that speaks of food, body weight, mood or
// periods is left out of a document meant for somebody else. On top of the report's own disclosure filter.
const PRIVATE_NOTE = /\b(period|menstru|pregnan|binge|bing|purg|vomit|laxativ|starv|fasted|fasting|diet|calori|kcal|food|weigh(ed|ing)? (in|myself|my)|(my|body) ?weight|(lost|gained) weight|weight (loss|gain)|body fat|anorexi|bulimi|mood|depress|anxi|panic|suicid|self.?harm)/i;

/** The label the "Injuries and limitations" screen gives a rule (HowYouTrainScreen ruleLabel), with its side. */
export function limitationLabel(row, nameOf = () => null) {
  if (row.ruleKind === CONSTRAINT_RULE_KIND.FAMILY) return familyLabel(row.ruleValue) ?? row.ruleValue;
  if (row.ruleKind === CONSTRAINT_RULE_KIND.EXERCISE) return nameOf(row.ruleValue) ?? 'An exercise';
  const sided = sidedRuleLabel(row);
  if (sided) return sided;
  return row.laterality ? `${demandLabel(row.ruleValue)}, ${row.laterality} side` : demandLabel(row.ruleValue);
}

/**
 * @returns {{ current: Array<object>, ended: Array<object>, pain: Array<object>, swapped: number, leftOut: number,
 *   workoutsAffected: number }|null} null when there is no limitation, no pain answered "yes" and nothing eased
 */
export function buildLimitations({ startMs, endMs, constraints = [], checkins = [], effects = [], completedWorkoutIds = [], nameOf }) {
  const line = (r) => ({
    label: limitationLabel(r, nameOf),
    startsAt: r.startsAt,
    endedAt: r.state === CONSTRAINT_STATE.ENDED ? r.endedAt : null,
    expectedEnd: r.role === CONSTRAINT_ROLE.EPISODE && r.state !== CONSTRAINT_STATE.ENDED ? (r.endsAt ?? null) : null,
    temporary: r.role === CONSTRAINT_ROLE.EPISODE,
    becameLongTerm: r.endedReason === ENDED_REASON.PROMOTED,
    clinician: r.source === CONSTRAINT_SOURCE.CLINICIAN_REPORTED,
  });
  // An "allow" row keeps an exercise in: it rules nothing out. A superseded row was edited, not ended: its replacement is listed.
  const rows = constraints.filter((r) => r.deletedAt == null
    && r.ruleKind !== CONSTRAINT_RULE_KIND.EXERCISE_ALLOW && r.endedReason !== ENDED_REASON.SUPERSEDED);
  const byStart = (a, b) => a.startsAt - b.startsAt || a.label.localeCompare(b.label);
  const current = rows.filter((r) => r.state !== CONSTRAINT_STATE.ENDED && r.startsAt <= endMs).map(line).sort(byStart);
  const ended = rows.filter((r) => r.state === CONSTRAINT_STATE.ENDED && r.endedAt >= startMs && r.endedAt <= endMs).map(line).sort(byStart);

  // A real check-in carries an energy score; a workout's sleep-only row is not one. Null is never written as "No":
  // the question can be left blank, and is not asked while a temporary limitation is set.
  const pain = checkins.filter((c) => c.energyScore != null).map((c) => {
    const note = AUTO_SENTENCES.reduce((s, line) => s.replace(line, ''), String(c.notes ?? '')).replace(/\s+/g, ' ').trim();
    const yes = c.jointPain === 1 || c.jointPain === true;
    return {
      weekStart: c.weekStart,
      answer: c.jointPain == null ? null : yes ? 'yes' : 'no',
      note: yes && note && !PRIVATE_NOTE.test(note) ? note : null,
    };
  }).sort((a, b) => a.weekStart - b.weekStart);

  const done = new Set(completedWorkoutIds);
  let swapped = 0;
  let leftOut = 0;
  let workoutsAffected = 0;
  for (const e of effects) {
    if (e.deletedAt != null || !done.has(e.workoutId)) continue;
    let list = [];
    try { list = JSON.parse(e.effectsJson) ?? []; } catch (_) { list = []; }
    if (!Array.isArray(list)) continue;
    // Exactly these two: a revoked one was trained after all, and "just for today" is the person's own swap.
    const s = list.filter((x) => x?.effect === 'substituted').length;
    const o = list.filter((x) => x?.effect === 'omitted').length;
    swapped += s;
    leftOut += o;
    if (s + o > 0) workoutsAffected += 1;
  }

  if (!current.length && !ended.length && !pain.some((p) => p.answer === 'yes') && !workoutsAffected) return null;
  return { current, ended, pain: pain.some((p) => p.answer) ? pain : [], swapped, leftOut, workoutsAffected };
}

const startCase = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);

/** The section's HTML. `esc`, `date` and `prose` are the report's own escaper, date format and disclosure filter. */
export function limitationsHtml(data, { esc, date, prose }) {
  const about = (r) => [
    r.temporary
      ? (r.expectedEnd ? `Temporary, expected until ${date(r.expectedEnd)}` : 'Temporary')
      : 'Long-term',
    r.becameLongTerm ? 'then became long-term' : '',
    r.clinician ? 'the account holder says a clinician asked for this' : '',
  ].filter(Boolean).join(', ');
  const table = (rows, when) => `<table>${rows.map((r) => (
    `<tr><td>${esc(startCase(r.label))}</td><td>${esc(when(r))}</td><td>${esc(about(r))}</td></tr>`
  )).join('')}</table>`;
  const parts = [];
  if (data.current.length) {
    parts.push(`<h3>Kept out of training now</h3>${table(data.current, (r) => `Since ${date(r.startsAt)}`)}`);
  }
  if (data.ended.length) {
    parts.push(`<h3>Ended in this period</h3>${table(data.ended, (r) => `${date(r.startsAt)} to ${date(r.endedAt)}`)}`);
  }
  if (!data.current.length && !data.ended.length) parts.push('<p>No limitation is recorded in this period.</p>');
  if (data.pain.length) {
    const answer = { yes: 'Yes', no: 'No' };
    const rows = data.pain.map((p) => {
      const note = prose(p.note);
      const said = answer[p.answer] ?? 'No answer';
      return `<tr><td>Week commencing ${esc(date(p.weekStart))}</td><td>${esc(note ? `${said}. Note: ${note}` : said)}</td></tr>`;
    }).join('');
    parts.push(`<h3>Any joint or tendon pain? Weekly check-in answers</h3><table>${rows}</table>`
      + (data.pain.some((p) => !p.answer) ? '<p class="note">The question is not asked while a temporary limitation is set, and it can be left blank.</p>' : ''));
  }
  if (data.workoutsAffected) {
    const row = (label, n) => (n ? `<tr><td>${label}</td><td class="n">${n}</td></tr>` : '');
    parts.push('<h3>Changed in workouts because of a limitation</h3><table>'
      + row('Exercises swapped for another', data.swapped)
      + row('Exercises left out', data.leftOut)
      + row('Workouts this happened in', data.workoutsAffected)
      + '</table>');
  }
  return `<h2>Injuries and limitations</h2>${parts.join('')}`
    + '<p class="note">As entered by the account holder. Volyume has not assessed or checked it.</p>';
}

/** The records for the section, read only. Throws when they cannot be read, so the caller never prints "none recorded". */
export async function readLimitations(userId, { startMs, endMs }) {
  // eslint-disable-next-line global-require
  const db = require('./database');
  const [constraints, checkins, effects, workouts, lookup] = await Promise.all([
    db.getCapabilityConstraints(userId, { includeEnded: true }),
    db.getCheckinsInRange(userId, localWeekStartMs(startMs), endMs + 1),
    db.getAllSessionConstraintEffectsForUser(userId),
    db.getCompletedWorkoutsBetween(userId, startMs, endMs + 1),
    db.getExerciseLookup(),
  ]);
  return buildLimitations({
    startMs, endMs, constraints, checkins, effects,
    completedWorkoutIds: workouts.map((w) => w.id),
    nameOf: (id) => lookup.get(id)?.name ?? null,
  });
}
