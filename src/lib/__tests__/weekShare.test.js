/**
 * weekShare.js: the weekly share's two forms (founder 24-25 Dec 2026).
 *
 * Pins, against the REAL database.js on an in-memory SQLite and the engine's own sentences:
 *  - the card and the digest hold the week that was logged, by the review's own count, and nothing from outside it;
 *  - no form can hold a body or food figure or word, whatever is picked (lead ruling, 25 Dec 2026);
 *  - withheld takes the reasons away, and an unknown, unread or failed safety read withholds;
 *  - no engine sentence that names screening, a hold, the cycle, the body or an unshared answer is handed on;
 *  - an empty and an unfinished week say so.
 */
jest.mock('../dbCrypto', () => {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  const adapt = {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => {
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes ?? 0), lastInsertRowId: Number(r.lastInsertRowid ?? 0) };
    },
    withTransactionAsync: async (fn) => fn(),
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('../sync', () => ({ scheduleSync: () => {}, syncAll: () => Promise.resolve() }));
jest.mock('../engineTelemetry', () => ({ track: () => Promise.resolve() }));
jest.mock('../telemetry/firsts', () => ({ trackFirst: () => Promise.resolve() }));
const mockSafety = jest.fn();
const mockProfile = jest.fn();
jest.mock('../safetyState', () => ({ ...jest.requireActual('../safetyState'), readSafetyState: (...a) => mockSafety(...a) }));
jest.mock('../deficitHold', () => ({ ...jest.requireActual('../deficitHold'), storeProfileFor: (...a) => mockProfile(...a) }));

const dbm = require('../database');
const { __raw: raw } = require('../dbCrypto');
const {
  loadWeekShare, weekCardData, buildWeekDigest, digestChoices, shareableReason, weekShareWithheld, readWeekShareWithheld,
} = require('../weekShare');
const { deriveSafetyState, SAFETY_STATE_UNKNOWN } = require('../safetyState');
const { getTrainingNote } = require('../coachingGoals');
const { localWeekStartMs, localWeekEndMs } = require('../dayKey');

const DAY = 86400000;
const U = 'u-week';
const weekStart = localWeekStartMs(new Date(2026, 11, 16, 12).getTime()); // Mon 14 Dec 2026
const after = localWeekEndMs(weekStart) + DAY;
const BODY_OR_FOOD = /body|weigh-in|weight trend|calorie|kcal|food|\bcut\b|diet/i;

const exercise = (id, name, muscle, type = 'weight_reps', semantics = 'total') => raw.prepare(`INSERT INTO exercises
  (id, name, primary_muscle, exercise_type, load_semantics, is_custom, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, 1, 1)`)
  .run(id, name, muscle, type, semantics);
let seq = 0;
function workout(startedAt, name, sets, { user = U, minutes = 58, notes = null } = {}) {
  seq += 1;
  const id = `w${seq}`;
  raw.prepare(`INSERT INTO workouts (id, user_id, name, started_at, ended_at, duration_minutes, is_completed, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`).run(id, user, name, startedAt, startedAt + minutes * 60000, minutes, notes, startedAt, startedAt);
  sets.forEach(([ex, weight, reps, setType = 'straight'], i) => {
    raw.prepare(`INSERT INTO workout_sets (id, user_id, workout_id, exercise_id, set_number, weight, actual_reps, set_type, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(`${id}-${i}`, user, id, ex, i + 1, weight, reps, setType, startedAt + i * 1000, startedAt);
  });
  return id;
}

const OUTPUT = {
  weekStart, hasEnoughData: true, sessionsPlanned: 4, volumeSignal: 2, goalPhase: 'mild_cut', weekLabel: 'Week 3 \u00b7 Mild cut',
  trend: { delta: -0.4, ewma7: 81.2, deltaLabel: '\u22120.4 kg this week' },
  whyThisWeek: 'Your weight trend is a little slower than your goal.',
  adjustments: {
    training: { signal: 'push', note: getTrainingNote('general', 2, 'push', false) },
    calories: { change: -100, note: 'Your weight trend is slower than your cut asks for.' },
  },
  appliedAdjustments: { training: { appliedAt: 1, checkinHeading: 'Next week: 2 more sets for each muscle that can take them', musclesChanged: 4 }, calories: { appliedAt: 1 } },
  heldDecisions: [{ type: 'ed_pattern_lockout', reason: 'Held for your wellbeing.' }],
};
const load = (over = {}) => loadWeekShare({ userId: U, weekStart, output: OUTPUT, now: after, ...over });

beforeAll(async () => {
  await dbm.getAllWorkouts(U); // opens the database and its schema
  exercise('bench', 'Bench Press', 'chest');
  exercise('rdl', 'Romanian Deadlift', 'hamstrings');
  exercise('curl', 'Dumbbell Curl', 'biceps', 'weight_reps', 'per_hand');
  exercise('pull', 'Pull-Up', 'back', 'reps_only');
  exercise('plank', 'Plank', 'abs', 'duration');
  workout(weekStart - 7 * DAY, 'Push A', [['bench', 80, 8], ['rdl', 110, 8], ['curl', 16, 10]]);
  workout(weekStart + 18 * 3600e3, 'Push A', [['bench', 40, 10, 'warmup'], ['bench', 82.5, 8], ['bench', 82.5, 7], ['curl', 14, 12]], { notes: 'knee pain, 81 kg today' });
  workout(weekStart + 3 * DAY, 'Pull \u2014 heavy', [['pull', 0, 9], ['pull', 0, 8], ['rdl', 110, 8], ['plank', 0, 60]], { minutes: 45 });
  workout(weekStart + 4 * DAY, 'Never started', []);
  workout(after, 'Next week', [['bench', 90, 8]]);
  workout(weekStart + DAY, 'Somebody else', [['bench', 200, 8]], { user: 'other' });
  await dbm.saveWeeklyCheckin(U, {
    weekStart, energyScore: 4, sorenessScore: 2, stressScore: 3, sleepHours: 7.5, calsAdherence: 'yes', jointPain: 0, cycleOverride: 1,
    trainingPerformance: 'hit', notes: 'Joint pain flagged this week. Away on Friday.',
  });
});

beforeEach(() => {
  mockSafety.mockResolvedValue(deriveSafetyState({ mode: 'normal', edFlag: null, scoffScore: 0 }));
  mockProfile.mockReturnValue({ ageYears: 30, heightCm: 180, weightKg: 80 });
});

describe('the image card', () => {
  test('the week that was logged, the lifts that moved and the muscles, and only that', async () => {
    const card = weekCardData(await load());
    expect(card).toMatchObject({ done: 2, doneLabel: 'Workouts done', sets: 7, newBests: 1 });
    expect(card.lifts).toEqual([{ exerciseName: 'Bench Press', weight: 82.5, reps: 8 }]);
    expect(card.muscles.map((m) => m.key)).toEqual(expect.arrayContaining(['chest', 'hamstrings', 'biceps', 'back']));
    expect(Object.keys(card).sort()).toEqual(['done', 'doneLabel', 'lifts', 'muscles', 'newBests', 'range', 'sets']);
    expect(JSON.stringify(card)).not.toMatch(/81\.2|0\.4|cut|calor|energy|knee/i);
  });

  test('its count is the review\'s own', async () => {
    const stats = await dbm.getWeeklySessionStats(U, weekStart);
    expect((await load()).sessions).toHaveLength(stats.finished);
  });

  test('with no lift past its best it shows the top lifts and claims nothing', async () => {
    const week = await load();
    const card = weekCardData({ ...week, lifts: week.lifts.map((l) => ({ ...l, moved: false, gain: 0 })) });
    expect(card.newBests).toBe(0);
    expect(card.lifts).toHaveLength(3);
  });

  test('"All N planned" only when exactly that many were done', async () => {
    const week = await load();
    expect(weekCardData({ ...week, planned: 2 }).doneLabel).toBe('All 2 planned workouts done');
    expect(weekCardData({ ...week, planned: 1 }).doneLabel).toBe('Workouts done');
  });
});

describe('the digest', () => {
  test('reads as written', async () => {
    expect(buildWeekDigest(await load(), { withheld: false, include: ['energy', 'sleep'] })).toBe([
      'My training week: Mon 14 Dec to Sun 20 Dec 2026',
      '2 of 4 planned workouts done. 7 working sets.',
      '',
      'Mon 14 Dec: Push A, 58 min',
      '- Bench Press: 82.5 kg x 8, 7',
      '- Dumbbell Curl: 14 kg each hand x 12',
      '',
      'Thu 17 Dec: Pull, heavy, 45 min',
      '- Pull-Up: 9, 8 reps',
      '- Romanian Deadlift: 110 kg x 8',
      '- Plank: 1:00',
      '',
      'Lifts that moved (by estimated one-rep max)',
      '- Bench Press: 82.5 kg x 8 (best before this week: 80 kg x 8)',
      '',
      'Sets by muscle',
      'Back 2, Chest 2, Abs 1, Biceps 1, Hamstrings 1',
      '',
      'What Volyume\'s coach decided',
      '- Next week: 2 more sets for each muscle that can take them (applied).',
      '',
      'My weekly check-in',
      '- Energy: Good',
      '- Sleep: 7.5 h a night',
      '',
      'From my Volyume training log.',
    ].join('\n'));
  });

  // Lead ruling, 25 Dec 2026: the decision is always listed; a reason made from answers not in the digest is not.
  describe('the reason beside the decision', () => {
    const WEIGHED = ['energy', 'sleep', 'soreness', 'stress', 'joints', 'performance'];
    const DECISION = '- Next week: 2 more sets for each muscle that can take them (applied).';
    const digest = (week, include) => buildWeekDigest(week, { withheld: false, include });
    test('stands only when every answer it was made from is picked', async () => {
      const week = await load();
      expect(digest(week, WEIGHED)).toContain('Its reason: "Neither your training nor your recovery');
      for (const include of [[], ['note'], ...WEIGHED.map((k) => WEIGHED.filter((x) => x !== k))]) {
        expect(digest(week, include)).toContain(DECISION);
        expect(digest(week, include)).not.toMatch(/Its reason|recovery/i);
      }
    });
    test.each([
      ['joints', { jointPain: 1 }, 'You flagged joint pain, so the plan stays as it is rather than adding work.'],
      ['stress', { stressScore: 4 }, 'Kept training steady because you reported high stress this week.'],
    ])('a reason that repeats the %s answer goes with that answer', async (key, answer, lead) => {
      const week = await load();
      week.checkin = { ...week.checkin, notes: null, ...answer };
      week.output = { ...OUTPUT, adjustments: { training: { signal: 'hold', note: `${lead} ${getTrainingNote('general', 0, 'hold', false)}` } } };
      const all = WEIGHED;
      expect(digest(week, all)).toContain(lead);
      expect(digest(week, all.filter((k) => k !== key))).not.toContain('Its reason');
    });
    test('a reason the typed note made is never given', async () => {
      const week = await load();
      week.checkin = { ...week.checkin, notes: 'I hurt my wrist' };
      week.output = { ...OUTPUT, adjustments: { training: { signal: 'hold', note: `Kept steady because you mentioned an injury in this check-in, rather than adding work until it settles. ${getTrainingNote('general', 0, 'hold', false)}` } } };
      expect(digest(week, [...WEIGHED, 'note'])).not.toMatch(/Its reason|injury|wrist/);
    });
    test('a recovery week is listed without its reason too, and a reason from the workout count alone needs no answer', async () => {
      const week = await load({ output: { ...OUTPUT, deloadSuggested: true, deloadNote: 'Fewer sets next week, with the same exercises and the same weights.' } });
      expect(digest(week, [])).toContain('- A recovery week next, with fewer sets');
      expect(digest(week, [])).not.toContain('Its reason');
      const missed = 'Your plan is exactly where you left it. Pick it up at your next workout and your coach reads the week from there.';
      expect(require('fs').readFileSync(require('path').join(__dirname, '../weeklyCoach.js'), 'utf8')).toContain(missed);
      const quiet = await load({ output: { hasEnoughData: true, sessionsPlanned: 4, volumeSignal: 0, adjustments: { training: { signal: 'hold', note: missed } } } });
      expect(digest(quiet, [])).toContain(`Its reason: "${missed}"`);
    });
  });

  test('nothing is added unless it is picked, and the cycle answer is never on offer', async () => {
    const week = await load();
    const text = buildWeekDigest(week, { withheld: false });
    expect(text).not.toMatch(BODY_OR_FOOD);
    expect(text).not.toMatch(/check-in|Energy|Stress|knee|Friday/);
    const offered = digestChoices(week);
    expect(offered.map((c) => c.key)).toEqual(['energy', 'sleep', 'soreness', 'stress', 'joints', 'performance']);
    expect(JSON.stringify(offered)).not.toMatch(/cycle|period/i);
  });

  test('no combination of options puts a weight, calorie, macro or food in the text', async () => {
    raw.prepare('UPDATE workouts SET name = ? WHERE user_id = ? AND name = ?').run('Cut week 3, 81.2 kg', U, 'Push A');
    const output = {
      ...OUTPUT,
      whyThisWeek: 'Your weight trend is slower than your cut asks for.', weight: { currentKg: 81.2, goalPhase: 'mild_cut' },
      whatWorking: ['Protein averaged 171 g and carbs 243 g.'],
      adjustments: {
        training: { signal: 'push', note: `${getTrainingNote('general', 2, 'push', false)} You weigh 81.2 kg. Calories were 2150 kcal. Protein averaged 171 g, carbs 243 g. Your intake was low. You ate chicken.` },
        calories: { change: -150, note: 'Down 150 kcal a day.' }, steps: { change: 1000 },
      },
      appliedAdjustments: { ...OUTPUT.appliedAdjustments, macros: { appliedAt: 1, protein: 171, carbs: 243 } },
    };
    const week = await load({ output });
    raw.prepare('UPDATE workouts SET name = ? WHERE user_id = ? AND name = ?').run('Push A', U, 'Cut week 3, 81.2 kg');
    week.checkin = { ...week.checkin, calsAdherence: 'yes', weightKg: 81.2, proteinAdherence: 'hit', notes: 'I weigh 81.2 kg and ate 2150 kcal of chicken' };
    const keys = [...digestChoices(week).map((c) => c.key), 'food', 'foodChange', 'note', 'weight'];
    const FORBIDDEN = /81\.2|\b150\b|2150|171|243|weigh(?!ts)|calorie|kcal|\bkj\b|protein|carb|macro|food|chicken|\bate\b|\bcut\b|diet|deficit|intake|body/i;
    let checked = 0;
    for (const withheld of [true, false]) {
      for (const units of ['kg', 'lbs']) {
        for (let mask = 0; mask < 2 ** keys.length; mask += 1) {
          const text = buildWeekDigest(week, { withheld, units, include: keys.filter((_k, i) => mask & (1 << i)) });
          if (FORBIDDEN.test(text)) throw new Error(`${withheld} ${units} ${mask}: ${text.match(FORBIDDEN)[0]}\n${text}`);
          checked += 1;
        }
      }
    }
    expect(checked).toBe(4 * 2 ** 10);
    // The reason itself was there to be tested, with its food and weight sentences gone.
    expect(buildWeekDigest(week, { withheld: false, include: keys })).toContain('Its reason: "Neither your training');
    // A lift's own load sits under the key "weight"; everything else on the card is held to the same rule.
    expect(JSON.stringify(weekCardData(week)).replace(/"weight":/g, '')).not.toMatch(FORBIDDEN);
  });

  test('withheld: no reason, whatever was picked, and it does not say so', async () => {
    const week = await load();
    const all = digestChoices(week).map((c) => c.key);
    for (const text of [buildWeekDigest(week, { withheld: true, include: all }), buildWeekDigest(week, { include: all })]) {
      expect(text).not.toMatch(BODY_OR_FOOD);
      expect(text).not.toMatch(/Its reason|Friday|wellbeing|withheld|left out|hidden/i);
      expect(text).toContain('- Bench Press: 82.5 kg x 8, 7');
      expect(text).toContain('- Energy: Good');
    }
  });

  test('pounds are converted', async () => {
    expect(buildWeekDigest(await load(), { units: 'lbs' })).toContain('- Romanian Deadlift: 242.5 lb x 8');
  });

  test('an unfinished week says so far', async () => {
    const text = buildWeekDigest(await load({ now: weekStart + 5 * DAY }), {});
    expect(text).toContain('2 of 4 planned workouts done so far.');
  });

  test('a suggestion not taken is never written as a change', async () => {
    const pending = { ...OUTPUT, appliedAdjustments: undefined };
    expect(buildWeekDigest(await load({ output: pending }), {})).toContain('2 more sets for each muscle that can take them (suggested, not applied).');
    const declined = { ...pending, declinedAdjustments: { training: { declinedAt: 1 } } };
    expect(buildWeekDigest(await load({ output: declined }), {})).toContain('(suggested, and I kept my plan as it was).');
  });
});

describe('an empty week', () => {
  const empty = () => loadWeekShare({ userId: 'nobody', weekStart, output: { hasEnoughData: true, sessionsPlanned: 3, volumeSignal: 0 }, now: after });
  test('has no image, and the digest says it plainly', async () => {
    const week = await empty();
    expect(weekCardData(week)).toBeNull();
    expect(weekCardData(null)).toBeNull();
    const text = buildWeekDigest(week, {});
    expect(text).toContain('No workouts logged this week (3 planned).');
    expect(text).not.toMatch(/undefined|null|NaN|Lifts|Sets by muscle/);
  });
});

describe('what may be handed on of the engine\'s reasons', () => {
  const base = getTrainingNote('general', 0, 'hold', false);
  test.each([
    'You flagged joint pain, so the plan stays as it is rather than adding work. If a movement hurts, swap it for a pain-free one, or add the pain under Injuries and limitations so your plan works around it.',
    'Kept steady because you mentioned an injury in this check-in, rather than adding work until it settles.',
    'Kept steady because you mentioned feeling unwell in this check-in, rather than adding work until it settles.',
    'Kept training steady because you reported high stress this week.',
  ])('dropped, the reason beside it kept: %s', (lead) => {
    expect(shareableReason(`${lead} ${base}`)).toBe(base);
  });
  test.each([
    'Training worked around your shoulder this week, so your sets stay as they are and this week is not used to judge your training. Everything unaffected carries on as normal.',
    'Wellbeing screen flagged restriction concerns.', 'Your weight trend is on target.', 'Hold lifted. You noted your cycle this week.',
  ])('dropped whole: %s', (note) => { expect(shareableReason(note)).toBeNull(); });
  test('the engine still writes those sentences this way', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../weeklyCoach.js'), 'utf8');
    for (const s of ['You flagged joint pain, so the plan stays', 'Kept steady because you mentioned an injury', 'Kept training steady because you reported high stress', 'Everything unaffected carries on as normal.']) expect(src).toContain(s);
  });
  test('a recovery week keeps its plain reason', () => {
    const note = 'Fewer sets next week, with the same exercises and the same weights.';
    expect(shareableReason(note)).toBe(note);
  });
});

describe('the safety verdict', () => {
  const clear = deriveSafetyState({ mode: 'normal', edFlag: null, scoffScore: 0 });
  test('calm, a flag, a positive score, a failed or unknown read, under 18 and a low BMI each withhold', () => {
    expect(weekShareWithheld(clear, null)).toBe(false);
    for (const s of [{ mode: 'calm' }, { mode: 'normal', edFlag: { id: 1 } }, { mode: 'normal', scoffScore: 2 }, { mode: 'read_failed' }, { mode: 'normal', edFlag: 'read_failed' }]) {
      expect(weekShareWithheld(deriveSafetyState(s), null)).toBe(true);
    }
    expect(weekShareWithheld(SAFETY_STATE_UNKNOWN, null)).toBe(true);
    expect(weekShareWithheld(undefined, null)).toBe(true);
    expect(weekShareWithheld(clear, 'under_18')).toBe(true);
    expect(weekShareWithheld(clear, 'low_bmi')).toBe(true);
    expect(weekShareWithheld(clear, 'pregnancy')).toBe(true);
  });
  test('the fresh read is strict: a score, an age under 18, a low BMI or pregnancy withholds, an adult with none does not', async () => {
    mockSafety.mockImplementation(jest.requireActual('../safetyState').readSafetyState);
    const as = (over) => mockProfile.mockReturnValue({ ageYears: 30, heightCm: 180, weightKg: 80, ...over });
    expect(await readWeekShareWithheld(U, 0)).toBe(false);
    expect(mockSafety).toHaveBeenCalledWith(U, { scoffScore: 0 });
    expect(await readWeekShareWithheld(U, 2)).toBe(true);
    as({ ageYears: 16 });
    expect(await readWeekShareWithheld(U, 0)).toBe(true);
    as({ weightKg: 55 });
    expect(await readWeekShareWithheld(U, 0)).toBe(true);
  });
  test.each(['ageYears', 'heightCm', 'weightKg'])('%s not known withholds', async (key) => {
    mockProfile.mockReturnValue({ ageYears: 30, heightCm: 180, weightKg: 80, [key]: null });
    expect(await readWeekShareWithheld(U, 0)).toBe(true);
  });
  test.each(['getUserBodyProfile', 'getMorningWeights'])('%s failing withholds, though the profile in memory looks clear', async (read) => {
    const spy = jest.spyOn(dbm, read).mockRejectedValueOnce(new Error('x'));
    expect(await readWeekShareWithheld(U, 0)).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
    expect(await readWeekShareWithheld(U, 0)).toBe(false);
  });
  test('no profile, a safety read that throws, and one that reports a failed read each withhold', async () => {
    mockProfile.mockReturnValueOnce(null);
    expect(await readWeekShareWithheld(U, 0)).toBe(true);
    mockSafety.mockRejectedValueOnce(new Error('x'));
    expect(await readWeekShareWithheld(U, 0)).toBe(true);
    mockSafety.mockResolvedValueOnce(deriveSafetyState({ mode: 'read_failed', scoffScore: 0 }));
    expect(await readWeekShareWithheld(U, 0)).toBe(true);
  });
});
