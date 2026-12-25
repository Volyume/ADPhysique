/**
 * migrate_213 (when the Wellbeing check was answered) source guards. The trigger keeps the answer that stands on the
 * cloud row whatever app version writes it, by the rule in src/lib/scoffScoreRaise.js. Pins that it touches the score
 * and its time only, puts a score that stands on the row even from an older write (which migrate_134's trigger leaves
 * out), never refuses a write, needs no rights of its own and changes no stored row. Its behaviour was
 * proved on the local stack; the client half is in scoffScoreRaise.realdb.test.js.
 */
const fs = require('fs');
const path = require('path');

jest.mock('@react-native-async-storage/async-storage', () => ({}));
const { AHEAD_ALLOWED_MINUTES } = require('../lib/scoffScoreRaise');

const dir = path.join(__dirname, '../../supabase');
const SQL = fs.readFileSync(path.join(dir, 'migrate_213_scoff_score_at.sql'), 'utf8');
const code = SQL.replace(/^\s*--.*$/gm, '');
const flat = code.replace(/\s+/g, ' ');
const body = (sql, name) => new RegExp(`FUNCTION (?:public\\.)?${name}\\(\\) RETURNS trigger.*?AS \\$\\$ (.*?END) \\$\\$;`).exec(sql)[1];
const keep = body(flat, '_user_body_profile_keep_scoff_score');
const touch = body(flat, '_user_body_profile_touch_updated_at');

describe('migrate_213 scoff_score_at', () => {
  it('carries the header notes and is the only migration numbered 213', () => {
    ['Purpose:', 'Applied locally:', 'Applied remotely:', 'Safe to re-run:', 'Rollback:'].forEach((h) => expect(SQL).toContain(h));
    expect(fs.readdirSync(dir).filter((f) => f.startsWith('migrate_213_'))).toHaveLength(1);
  });

  it('is additive, re-runnable and writes no row', () => {
    expect(flat).toContain('ALTER TABLE public.user_body_profile ADD COLUMN IF NOT EXISTS scoff_score_at timestamptz;');
    expect(flat).toContain('DROP TRIGGER IF EXISTS user_body_profile_keep_scoff_score ON public.user_body_profile;');
    expect(flat).toContain('BEFORE INSERT OR UPDATE ON public.user_body_profile FOR EACH ROW');
    expect(code).not.toMatch(/\bUPDATE\s+(public\.)?user_body_profile|\bDELETE\b|\bTRUNCATE\b|DROP (COLUMN|TABLE)|INSERT INTO/i);
  });

  it('runs with the writer\'s own rights, on a pinned search path, and reads no table', () => {
    expect(flat).toContain('LANGUAGE plpgsql SET search_path = public, pg_temp AS $$');
    expect(code).not.toMatch(/SECURITY DEFINER|\bGRANT\b|\bSELECT\b|\bPERFORM\b/i);
  });

  it('assigns the score and its time only, and never refuses the write', () => {
    expect([...new Set(keep.match(/NEW\.\w+ :=/g))].sort()).toEqual(['NEW.scoff_score :=', 'NEW.scoff_score_at :=']);
    expect(keep).not.toMatch(/RETURN (OLD|NULL)/);
    expect(code).not.toMatch(/RAISE|RETURN NULL/);
  });

  it('puts an answer that stands from an older write on the row, whose other columns stay', () => {
    expect(keep).toMatch(/score := NEW\.scoff_score; answered := NEW\.scoff_score_at; NEW := OLD; NEW\.scoff_score := score; NEW\.scoff_score_at := answered; END IF; RETURN NEW; END$/);
    expect(keep).toContain('IF NEW.updated_at < OLD.updated_at '
      + 'AND (NEW.scoff_score, NEW.scoff_score_at) IS DISTINCT FROM (OLD.scoff_score, OLD.scoff_score_at) ');
    expect(keep).toContain('AND (NEW.scoff_score = OLD.scoff_score AND OLD.scoff_score_at IS NULL) IS NOT TRUE THEN score :=');
    // A row without a score does not end it early: only an insert does, and an older 0 or 1 without a time.
    expect(keep).toContain("IF TG_OP = 'INSERT' THEN RETURN NEW; END IF;");
    expect(keep).toContain('IF OLD.scoff_score IS NULL THEN IF NEW.updated_at < OLD.updated_at AND NEW.scoff_score < 2 '
      + 'AND NEW.scoff_score_at IS NULL THEN RETURN NEW; END IF; ELSIF');
    // Triggers run by name, and this one has to come before the one that puts OLD back.
    expect('user_body_profile_keep_scoff_score' < 'user_body_profile_touch_updated_at').toBe(true);
  });

  it('leaves the edit time alone when nothing changes, and is otherwise migrate_134\'s own function', () => {
    const noChange = 'IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF; ';
    expect(touch).toContain(`BEGIN ${noChange}`);
    const from134 = fs.readFileSync(path.join(dir, 'migrate_134_stale_write_triggers.sql'), 'utf8').replace(/^\s*--.*$/gm, '').replace(/\s+/g, ' ');
    expect(touch.replace(noChange, '')).toBe(body(from134, '_user_body_profile_touch_updated_at'));
    expect(flat.match(/CREATE OR REPLACE FUNCTION/g)).toHaveLength(2);
  });

  it('allows a time as far ahead as the app does: 10 minutes', () => {
    expect(AHEAD_ALLOWED_MINUTES).toBe(10);
    expect(flat.match(/interval '[^']*'/g)).toEqual([`interval '${AHEAD_ALLOWED_MINUTES} minutes'`]);
  });

  it('holds the rule', () => {
    expect(flat).toContain("IF NEW.scoff_score IS NULL OR NEW.scoff_score_at > now() + interval '10 minutes' THEN NEW.scoff_score_at := NULL;");
    expect(flat).toContain('IF NEW.scoff_score <> OLD.scoff_score AND NEW.scoff_score_at = OLD.scoff_score_at THEN NEW.scoff_score_at := NULL;');
    expect(flat).toContain('ELSIF NEW.scoff_score IS NULL '
      + 'OR (NEW.scoff_score < OLD.scoff_score AND (NEW.scoff_score_at > COALESCE(OLD.scoff_score_at, OLD.updated_at)) IS NOT TRUE) '
      + 'OR (NEW.scoff_score > OLD.scoff_score AND OLD.scoff_score_at > COALESCE(NEW.scoff_score_at, NEW.updated_at)) '
      + 'THEN NEW.scoff_score := OLD.scoff_score; NEW.scoff_score_at := OLD.scoff_score_at;');
  });

  it('records in both places what a released 4.7.1 build cannot do once it is live', () => {
    [SQL, fs.readFileSync(path.join(dir, 'README.md'), 'utf8')].forEach((s) => expect(s).toMatch(/Accepted:[\s\S]{0,120}released 4\.7\.1 build/));
  });

  it('says in both places that it must be live before a build that sends the column', () => {
    expect(SQL).toContain('MUST BE LIVE BEFORE ANY BUILD THAT CARRIES THE APP CODE');
    expect(fs.readFileSync(path.join(dir, 'README.md'), 'utf8')).toMatch(/\| 213 \|.*Must be live before any build that carries the app code/);
  });
});
