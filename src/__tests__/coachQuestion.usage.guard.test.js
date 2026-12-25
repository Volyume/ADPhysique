/**
 * coachQuestion.usage.guard.test.js: the two monthly caps of "Ask your coach" (migrate_212, register D303).
 *
 * WHAT THIS PINS: the caps in the SQL equal the app's; the tables hold counts only, are closed to the app, and go with
 * the account; only the service role may run either function, so nobody can use up the whole-app count by hand; and a use
 * is given back only for a receipt still open. Behaviour was proved on the local database (two applies, the
 * 21st call, calls at once, the whole-app ceiling, a receipt used twice).
 */
const fs = require('fs');
const path = require('path');
const { USES_PER_MONTH, USES_PER_MONTH_ALL, NOTES_PER_MONTH } = require('../lib/askCoach/limits');

const FILE = path.resolve(__dirname, '..', '..', 'supabase', 'migrate_212_coach_question_usage.sql');
const SQL = fs.readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n').replace(/^\s*--.*$/gm, '');
const table = (name) => new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${name} \\(\\n([\\s\\S]*?)\\n\\);`).exec(SQL)[1];
const fn = (name) => {
  const at = SQL.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
  return SQL.slice(at, SQL.indexOf('END $$;', at));
};

describe('migrate_212', () => {
  test('the caps are the app\'s', () => {
    expect(fn('coach_question_claim')).toContain(`c_per_person constant integer := ${USES_PER_MONTH};`);
    // The whole app's month is written once in the SQL, and both claims read it from there. The app's and the service's
    // copies of USES_PER_MONTH_ALL are held equal by coachQuestion.parity.guard.test.js.
    expect(SQL).toContain(`coach_question_app_ceiling()\nRETURNS integer\nLANGUAGE sql\nIMMUTABLE\nSET search_path = public, pg_temp\nAS $$ SELECT ${USES_PER_MONTH_ALL} $$;`);
    expect(SQL.match(new RegExp(`\\b${USES_PER_MONTH_ALL}\\b`, 'g'))).toHaveLength(1);
    expect(SQL).toContain('REVOKE ALL ON FUNCTION public.coach_question_app_ceiling() FROM PUBLIC, anon, authenticated;');
    for (const name of ['coach_question_claim', 'coach_note_claim']) {
      expect(fn(name)).toContain('c_whole_app constant integer := public.coach_question_app_ceiling();');
    }
    expect([USES_PER_MONTH, USES_PER_MONTH_ALL]).toEqual([20, 22000]);
    expect(fn('coach_note_claim')).toContain(`c_per_person constant integer := ${NOTES_PER_MONTH};`);
    expect(NOTES_PER_MONTH).toBe(35);
  });

  test('the tables hold counts only, and a person\'s rows go with the account', () => {
    const columns = (name) => table(name).split('\n').map((l) => l.trim().split(' ')[0]).filter((w) => w !== 'PRIMARY');
    expect(columns('coach_question_usage')).toEqual(['user_id', 'month', 'used', 'open_receipts']);
    expect(columns('coach_question_global')).toEqual(['month', 'used']);
    // On one line, in this form: deleteUserDataCoverage.guard finds the table by it.
    expect(table('coach_question_usage')).toContain('user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,');
  });

  test('neither table can be read or written by the app', () => {
    for (const t of ['coach_question_usage', 'coach_question_global']) {
      expect(SQL).toContain(`ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;`);
      expect(SQL).toContain(`REVOKE ALL ON TABLE public.${t} FROM PUBLIC, anon, authenticated;`);
    }
    expect(SQL).not.toMatch(/CREATE POLICY|GRANT [^;]* ON TABLE/);
  });

  test.each([['coach_question_claim', 'uuid'], ['coach_question_release', 'uuid, uuid'], ['coach_note_claim', 'uuid'], ['coach_note_release', 'uuid, uuid']])('%s can be run by the service role only', (name, args) => {
    const body = fn(name);
    expect(body).toContain('SECURITY DEFINER\nSET search_path = public, pg_temp');
    expect(body).toContain('IF _user_id IS NULL THEN\n    RAISE EXCEPTION');
    expect(body).not.toContain('auth.uid()');
    expect(SQL).toContain(`REVOKE ALL ON FUNCTION public.${name}(${args}) FROM PUBLIC, anon, authenticated;`);
    expect(SQL).toContain(`GRANT EXECUTE ON FUNCTION public.${name}(${args}) TO service_role;`);
    expect(SQL.match(/GRANT [^;]*;/g)).toHaveLength(4);
  });

  test('a use is given back only for a receipt still open on that person\'s row, and never below zero', () => {
    const body = fn('coach_question_release');
    expect(body).toContain('WHERE user_id = _user_id AND _receipt = ANY (open_receipts)');
    expect(body.indexOf('RETURN false;')).toBeLessThan(body.indexOf('UPDATE public.coach_question_global'));
    expect(body.match(/greatest\(used - 1, 0\)/g)).toHaveLength(2);
  });

  test('the coach\'s own texts have their own count and receipts, added so that an older table gets them', () => {
    for (const col of ['notes_used', 'note_receipts']) {
      expect(SQL).toContain(`ALTER TABLE public.coach_question_usage ADD COLUMN IF NOT EXISTS ${col} `);
    }
    const claim = fn('coach_note_claim');
    expect(claim).not.toMatch(/SET used = used \+ 1, open_receipts/);
    expect(claim).toContain('AND notes_used < c_per_person');
    expect(claim).toContain('UPDATE public.coach_question_global');
    const release = fn('coach_note_release');
    expect(release).toContain('_receipt = ANY (note_receipts)');
    expect(release).not.toContain('open_receipts');
  });

  test('additive and safe to run again', () => {
    expect(SQL).not.toMatch(/\b(DROP|TRUNCATE)\b|DELETE FROM/);
    expect(SQL).not.toMatch(/CREATE TABLE (?!IF NOT EXISTS)|CREATE FUNCTION/);
  });
});
