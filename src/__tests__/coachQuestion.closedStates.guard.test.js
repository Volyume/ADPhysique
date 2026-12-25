/**
 * coachQuestion.closedStates.guard.test.js: nobody whose coach figures are withheld is ever answered (register D303).
 *
 * Runs the function's real closedStates.ts beside the app's real coachFiguresWithheld. The function may be stricter
 * (an unknown age, no profile row), never looser. A read that fails, or a throw, is withheld.
 */
import { ageFromDateOfBirth } from '../lib/ageFromDateOfBirth';
import { coachFiguresWithheld } from '../lib/coachOutput/coachLines';
import { deriveSafetyState } from '../lib/safetyState';

// By a built path: tsc would otherwise follow the import and refuse Deno's .ts endings.
const path = require('path');

const FN = path.resolve(__dirname, '..', '..', 'supabase', 'functions', 'coach-question');
const { figuresWithheld, withheldFrom } = require(path.join(FN, 'closedStates.ts'));  

const UID = 'person-1';
const NOW = Date.UTC(2026, 11, 25, 12);
const CALM = '@volyume_wellbeing_mode';
const BLOB = `@volyume_user_profile_${UID}`;
const body = (over = {}) => ({ date_of_birth: '1990-05-01', height_cm: 180, scoff_score: null, ...over });
const rows = (over = {}) => ({ openFlags: [], prefs: [], body: body(), weights: [{ weight_kg: 80 }], ...over });
const blob = (saved) => [{ key: BLOB, value: JSON.stringify(saved) }];

describe('withheldFrom', () => {
  test.each([
    ['an open flag', { openFlags: [{ id: 'x' }] }],
    ['calm mode', { prefs: [{ key: CALM, value: 'calm' }] }],
    ['the screener at 2', { body: body({ scoff_score: 2 }) }],
    ['the screener at 2 in the saved profile only', { body: body({ scoff_score: 0 }), prefs: blob({ scoffScore: 2 }) }],
    ['under 18', { body: body({ date_of_birth: '2009-05-01' }) }],
    ['age unknown', { body: body({ date_of_birth: null }) }],
    ['a date of birth that is not a date', { body: body({ date_of_birth: 'soon' }), prefs: blob({ age: 30 }) }],
    ['a saved age under 18', { body: body({ date_of_birth: null }), prefs: blob({ age: 17 }) }],
    ['a BMI under 18.5', { weights: [{ weight_kg: 59 }] }],
    ['a BMI under 18.5 from the saved weight', { weights: [], prefs: blob({ weightKg: 59 }) }],
    ['a BMI under 18.5 from the saved height', { body: body({ height_cm: null }), prefs: blob({ heightCm: 210 }) }],
    ['no profile row', { body: null }],
    ['a saved profile that cannot be read', { prefs: [{ key: BLOB, value: '{' }] }],
  ])('withheld: %s', (_, over) => {
    expect(withheldFrom(rows(over), UID, NOW)).toBe(true);
  });

  test.each([
    ['nothing set', {}],
    ['the screener at 1', { body: body({ scoff_score: 1 }) }],
    ['wellbeing mode normal', { prefs: [{ key: CALM, value: 'normal' }] }],
    ['no height', { body: body({ height_cm: null }) }],
    ['no weight at all', { weights: [] }],
    ['a saved age with no date of birth', { body: body({ date_of_birth: null }), prefs: blob({ age: 30 }) }],
  ])('open: %s', (_, over) => {
    expect(withheldFrom(rows(over), UID, NOW)).toBe(false);
  });

  test('never open where the app\'s own gate is closed', () => {
    const births = ['1960-01-01', '2008-12-24', '2008-12-25', '2008-12-26', '2008-12-27', '2012-06-01'];
    let compared = 0;
    for (const mode of ['calm', 'normal', 'unspecified']) for (const flag of [null, { id: 'x' }]) {
      for (const score of [null, 0, 1, 2, 5]) for (const birth of births) {
        for (const heightCm of [null, 150, 180, 200]) for (const weightKg of [null, 40, 59.9, 60, 80]) {
          const app = coachFiguresWithheld({
            safety: deriveSafetyState({ mode, edFlag: flag, scoffScore: score }),
            scoffPositive: (score ?? 0) >= 2,
            ageYears: ageFromDateOfBirth(birth, NOW), heightCm, weightKg,
          });
          const server = withheldFrom({
            openFlags: flag ? [flag] : [], prefs: [{ key: CALM, value: mode }],
            body: body({ date_of_birth: birth, height_cm: heightCm, scoff_score: score }),
            weights: weightKg ? [{ weight_kg: weightKg }] : [],
          }, UID, NOW);
          if (server !== app) throw new Error(JSON.stringify({ mode, flag, score, birth, heightCm, weightKg, app, server }));
          compared += 1;
        }
      }
    }
    expect(compared).toBe(3 * 2 * 5 * 6 * 4 * 5);
  });
});

describe('figuresWithheld reads the person\'s own rows', () => {
  const DATA = { ed_pattern_flags: [], user_prefs: [], user_body_profile: body(), morning_weights: [{ weight_kg: 80 }] };
  function client(answers = {}) {
    const seen = {};
    return {
      seen,
      from(table) {
        const calls = [];
        seen[table] = calls;
        const q = new Proxy({}, {
          get: (_, name) => {
            if (name === 'then') return (done, fail) => Promise.resolve(answers[table] ?? { data: DATA[table], error: null }).then(done, fail);
            return (...args) => { calls.push([name, ...args]); return q; };
          },
        });
        return q;
      },
    };
  }

  test('open when all four reads come back ordinary, and every read is limited to the person', async () => {
    const c = client();
    expect(await figuresWithheld(c, UID, NOW)).toBe(false);
    expect(Object.keys(c.seen).sort()).toEqual(Object.keys(DATA).sort());
    for (const calls of Object.values(c.seen)) expect(calls).toContainEqual(['eq', 'user_id', UID]);
    expect(c.seen.ed_pattern_flags).toEqual(expect.arrayContaining([['is', 'cleared_at', null], ['is', 'deleted_at', null]]));
    expect(c.seen.morning_weights).toEqual(expect.arrayContaining([['is', 'deleted_at', null], ['order', 'logged_at', { ascending: false }]]));
  });

  test.each(Object.keys(DATA))('a failed read of %s is withheld', async (table) => {
    expect(await figuresWithheld(client({ [table]: { data: null, error: { message: 'x' } } }), UID, NOW)).toBe(true);
  });

  test('a throw is withheld', async () => {
    expect(await figuresWithheld({ from() { throw new Error('x'); } }, UID, NOW)).toBe(true);
  });
});
