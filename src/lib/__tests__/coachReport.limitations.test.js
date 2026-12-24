/**
 * coachReport.limitations.test.js: the "Injuries and limitations" section of the coach handover report.
 *
 * Pins: each limitation with its dates, side and the screen's own label; an exercise the person keeps in is never listed
 * as ruled out, and an edited row is not reported as ended; a pain question that was not asked is never "No"; counts
 * read only live swaps and omissions of completed workouts; the check-in note is printed only beside a "Yes" and never
 * when it speaks of food, body weight, mood or periods; the neutral variant is byte for byte what it was; and a person
 * with no limitation gets the report they had.
 */
import fs from 'fs';
import path from 'path';
import { buildCoachReportHtml } from '../coachReport';
import { buildLimitations } from '../coachReportLimitations';

const DAY = 86400000;
const WEEK = 7 * DAY;
const T0 = new Date(2026, 3, 6).getTime(); // Mon 6 Apr 2026
const END = T0 + 12 * WEEK;

const rule = (over) => ({
  role: 'baseline', source: 'self', ruleKind: 'demand', ruleValue: 'overhead_position', laterality: null,
  startsAt: T0 + DAY, endsAt: null, state: 'active', endedAt: null, endedReason: null, deletedAt: null, ...over,
});
const checkin = (week, jointPain, notes = null) => ({ weekStart: T0 + week * WEEK, energyScore: 3, jointPain, notes });
const effects = (workoutId, list, over = {}) => ({ workoutId, effectsJson: JSON.stringify(list), deletedAt: null, ...over });

const FIXTURE = {
  startMs: T0,
  endMs: END,
  constraints: [
    rule({ laterality: 'left', source: 'clinician_reported' }),
    rule({ role: 'episode', ruleValue: 'impact', startsAt: T0 + 60 * DAY, endsAt: T0 + 95 * DAY }),
    rule({ role: 'episode', ruleValue: 'grip_bar', laterality: 'right', startsAt: T0 - 10 * DAY, state: 'ended', endedAt: T0 + 20 * DAY, endedReason: 'user_ended' }),
    rule({ role: 'episode', ruleValue: 'standing', state: 'ended', endedAt: T0 + 30 * DAY, endedReason: 'promoted' }),
    rule({ ruleKind: 'exercise', ruleValue: 'dip' }),
    rule({ ruleKind: 'exercise_allow', ruleValue: 'press' }), // kept in
    rule({ ruleValue: 'axial_load', state: 'ended', endedAt: T0 + 5 * DAY, endedReason: 'superseded' }), // edited
    rule({ ruleValue: 'floor_access', state: 'ended', startsAt: T0 - 90 * DAY, endedAt: T0 - 30 * DAY, endedReason: 'user_ended' }), // long over
  ],
  checkins: [
    checkin(0, 0),
    checkin(1, 1, 'Left shoulder ached on <pressing>. Joint pain flagged this week.'),
    checkin(2, 1, 'My period started and I binged. Joint pain flagged this week.'),
    checkin(9, null, 'Holiday.'),
    { weekStart: T0 + 10 * WEEK, energyScore: null, jointPain: null, notes: null }, // a workout's sleep-only row
  ],
  effects: [
    effects('w1', [{ effect: 'substituted' }, { effect: 'omitted' }, { effect: 'omitted_revoked' }]),
    effects('w2', [{ effect: 'substituted' }, { effect: 'declined_today' }]),
    effects('w3', [{ effect: 'substituted_revoked' }]),
    effects('w4', [{ effect: 'omitted' }], { deletedAt: 1 }),
    effects('abandoned', [{ effect: 'omitted' }]),
    { workoutId: 'w5', effectsJson: 'not json', deletedAt: null },
  ],
  completedWorkoutIds: ['w1', 'w2', 'w3', 'w4', 'w5'],
  nameOf: (id) => ({ dip: 'Chest Dip', press: 'Shoulder Press' }[id] ?? null),
};

const report = (over = {}) => buildCoachReportHtml({
  startMs: T0,
  endMs: END,
  generatedAt: END,
  neutral: false,
  recap: { totalSessions: 30, avgSessionsPerWeek: 2.5, totalSets: 360, tonnage: 240000, uniqueExercises: 18, topExercises: [{ name: 'Back Squat', sets: 48 }], topPRs: [] },
  trend: [],
  targets: { targetKcal: 2350, proteinG: 180, carbsG: 240, fatG: 70, phase: null },
  weeks: [],
  ...over,
});

describe('what is gathered', () => {
  const data = buildLimitations(FIXTURE);

  test('current and recently ended limitations, with the labels the screen uses', () => {
    expect(data.current.map((r) => r.label)).toEqual(['Chest Dip', 'Overhead work with your left shoulder', 'Impact and jumping']);
    expect(data.ended.map((r) => r.label)).toEqual(['Firm gripping with your right hand', expect.stringMatching(/standing/i)]);
    expect(data.ended[1].becameLongTerm).toBe(true);
  });

  test('live swaps and omissions of completed workouts are counted, nothing else', () => {
    expect(data).toMatchObject({ swapped: 2, leftOut: 1, workoutsAffected: 2 });
  });

  test('an unasked pain question is no answer, and a sleep-only row is no week', () => {
    expect(data.pain.map((p) => p.answer)).toEqual(['no', 'yes', 'yes', null]);
  });

  test('no limitation, no pain and nothing eased is no section', () => {
    expect(buildLimitations({ startMs: T0, endMs: END })).toBeNull();
    expect(buildLimitations({ startMs: T0, endMs: END, checkins: [checkin(0, 0), checkin(1, null)] })).toBeNull();
    // A kept-in exercise alone rules nothing out.
    expect(buildLimitations({ startMs: T0, endMs: END, constraints: [rule({ ruleKind: 'exercise_allow', ruleValue: 'press' })] })).toBeNull();
  });

  test('pain answered yes with no limitation still reports, and says none is recorded', () => {
    const html = report({ limitations: buildLimitations({ startMs: T0, endMs: END, checkins: [checkin(0, 1)] }) });
    expect(html).toContain('No limitation is recorded in this period.');
    expect(html).toContain('<td>Week commencing 6 Apr 2026</td><td>Yes</td>');
  });
});

describe('what is printed', () => {
  const html = report({ limitations: buildLimitations(FIXTURE) });

  test('dates, side, source and planned end, in the report\'s date format', () => {
    expect(html).toContain('<h2>Injuries and limitations</h2>');
    expect(html).toContain('<td>Overhead work with your left shoulder</td><td>Since 7 Apr 2026</td><td>Long-term, the account holder says a clinician asked for this</td>');
    expect(html).toContain('<td>Since 5 Jun 2026</td><td>Temporary, expected until 10 Jul 2026</td>');
    expect(html).toContain('<td>26 Mar 2026 to 26 Apr 2026</td><td>Temporary</td>');
    expect(html).toContain('Temporary, then became long-term');
    expect(html).not.toContain('Shoulder Press');
    // Every row starts with a capital, a movement family (stored in lower case) included.
    const family = report({ limitations: buildLimitations({ startMs: T0, endMs: END, constraints: [rule({ ruleKind: 'family', ruleValue: 'spinal_erector' })] }) });
    expect(family).toContain('<td>Deadlifting and back extensions</td>');
  });

  test('a note is printed beside a yes, escaped and without the app\'s own sentence', () => {
    expect(html).toContain('Yes. Note: Left shoulder ached on &lt;pressing&gt;.');
    expect(html).not.toContain('flagged');
  });

  test('lifting words are not private words: a physio needs them', () => {
    const note = (text) => buildLimitations({ startMs: T0, endMs: END, checkins: [checkin(0, 1, text)] }).pain[0].note;
    expect(note('Elbow hurts on heavy weights, fine at 20 kg. My week has changed lately.')).toBe('Elbow hurts on heavy weights, fine at 20 kg.');
    expect(note('Knee sore and I lost weight again.')).toBeNull();
    expect(note('Weighed myself twice, hip sore.')).toBeNull();
  });

  test('a note about food, mood or periods, or beside no answer, stays out', () => {
    expect(html).not.toMatch(/period started|binged|Holiday/);
    expect(html).toContain('<td>No answer</td>');
  });

  test('counts, and no advice, diagnosis, disclosure or em dash', () => {
    expect(html).toContain('<td>Exercises swapped for another</td><td class="n">2</td>');
    expect(html).toContain('<td>Exercises left out</td><td class="n">1</td>');
    expect(html).not.toMatch(/\u2014|diagnos|\bshould\b|recommend|restriction|scoff|eating|wellbeing/i);
  });
});

describe('the neutral variant and the empty case are unchanged', () => {
  test('neutral prints nothing of it, even if handed it', () => {
    expect(report({ neutral: true, limitations: buildLimitations(FIXTURE) })).toBe(report({ neutral: true }));
  });

  test('a report with nothing recorded is byte for byte the report as it was', () => {
    expect(report({ limitations: null })).toBe(report());
    expect(report()).not.toContain('Injuries and limitations');
  });

  test('the records are not read for the neutral variant, and a failed read is no section', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'coachReport.js'), 'utf8');
    expect(src).toMatch(/neutral \? Promise\.resolve\(null\) : readLimitations\(userId, \{ startMs, endMs \}\)\.catch\(\(\) => null\)/);
  });
});

test('the row on Injuries and limitations makes this report, beside the export and only with consent', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'HowYouTrainScreen.js'), 'utf8').replace(/\r\n/g, '\n');
  const section = src.slice(src.indexOf('<SectionHeader title="Your data" />'), src.indexOf('label="Delete this information"'));
  expect(section).toContain("'Coach handover report'");
  expect(section.indexOf('Export this information')).toBeLessThan(section.indexOf('Coach handover report'));
  expect(src).toContain('exportCoachReportPdf({ userId })');
});
