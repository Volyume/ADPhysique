/**
 * Release audit 4.3.0 (trust.md section 2, P1): account deletion and Article 9
 * consent withdrawal both run delete_user_data(), and it did not name
 * marketing_email_log or marketing_survey_responses (migrate_123, a user_id
 * column with no foreign key), so those rows survived the user's erasure.
 *
 * The rule pinned here: every table the migrations create with a user_id column
 *   - with NO foreign key must be removed by the latest delete_user_data(), or be
 *     on the documented retention list below;
 *   - WITH a foreign key must say ON DELETE CASCADE (so the row goes when the
 *     auth user, or the community profile delete_user_data deletes, goes) or be
 *     named by delete_user_data() as well.
 */
const fs = require('fs');
const path = require('path');

const SUPABASE = path.join(__dirname, '..', '..', 'supabase');

// Deliberate retentions, documented in migrate_154 ("DELIBERATELY RETAINED").
// Adding to this list is a privacy decision, not a test fix.
const RETAINED = {
  account_deletions_log: 'the surviving record that a deletion happened (migrate_062, migrate_096, migrate_154)',
  marketing_email_optout: 'the permanent suppression list; deleting it makes the person contactable again (migrate_154)',
};

const migrationFiles = fs.readdirSync(SUPABASE)
  .filter((f) => /^migrate_\d+.*\.sql$/.test(f))
  .sort((a, b) => parseInt(a.slice(8), 10) - parseInt(b.slice(8), 10));

function read(f) { return fs.readFileSync(path.join(SUPABASE, f), 'utf8'); }

function userIdTables() {
  const found = {};
  for (const f of migrationFiles) {
    const re = /CREATE TABLE(?: IF NOT EXISTS)?\s+(?:public\.)?"?(\w+)"?\s*\(([\s\S]*?)\n\);/g;
    let m;
    while ((m = re.exec(read(f)))) {
      const line = m[2].split('\n').find((l) => /^\s*user_id\s/.test(l));
      if (line) {
        found[m[1]] = {
          file: f,
          fk: /REFERENCES/i.test(line),
          cascade: /ON DELETE CASCADE/i.test(line),
        };
      }
    }
  }
  return found;
}

function latestDeleteUserDataBody() {
  const marker = /CREATE OR REPLACE FUNCTION (?:public\.)?delete_user_data\(\)/g;
  for (let i = migrationFiles.length - 1; i >= 0; i -= 1) {
    const text = read(migrationFiles[i]);
    let last = -1;
    let m;
    while ((m = marker.exec(text))) last = m.index;
    marker.lastIndex = 0;
    if (last >= 0) {
      const end = text.indexOf('$$;', text.indexOf('$$', last) + 2);
      return { file: migrationFiles[i], body: text.slice(last, end) };
    }
  }
  throw new Error('no delete_user_data() definition found');
}

describe('delete_user_data() erasure coverage', () => {
  const tables = userIdTables();
  const { body } = latestDeleteUserDataBody();
  const named = new Set([...body.matchAll(/(?:DELETE FROM|UPDATE)\s+(?:public\.)?(\w+)/g)].map((x) => x[1]));

  test('the scan finds the user-scoped tables it is meant to police', () => {
    expect(Object.keys(tables).length).toBeGreaterThan(20);
    expect(tables.marketing_email_log).toBeDefined();
    expect(tables.marketing_survey_responses).toBeDefined();
    expect(named.has('workouts')).toBe(true);
  });

  test('every user_id table without a foreign key is deleted or on the retention list', () => {
    const orphans = Object.entries(tables)
      .filter(([name, t]) => !t.fk && !named.has(name) && !RETAINED[name])
      .map(([name, t]) => `${name} (${t.file})`);
    expect(orphans).toEqual([]);
  });

  test('every user_id table with a foreign key cascades or is deleted by name', () => {
    const bad = Object.entries(tables)
      .filter(([name, t]) => t.fk && !t.cascade && !named.has(name))
      .map(([name, t]) => `${name} (${t.file})`);
    expect(bad).toEqual([]);
  });

  test('the retention list names only tables that exist and are not also deleted', () => {
    for (const name of Object.keys(RETAINED)) {
      expect(tables[name]).toBeDefined();
      expect(named.has(name)).toBe(false);
    }
  });
});
