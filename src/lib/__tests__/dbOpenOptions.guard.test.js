/**
 * Every open of a Volyume database passes the one shared set of options, and that set keeps expo-sqlite from
 * finalising statements behind SQLite's back at a close.
 *
 * Sentry VOLYUME-3V (27 Dec 2026, iPhone, 4.7.2): a fatal EXC_BAD_ACCESS when the appearance switch restarted
 * Volyume. expo-sqlite's default close finalises every statement on the connection, the food search index's own
 * among them; SQLite's close then has FTS5 finalise those again, on freed memory. Reproduced with the SQLite
 * source expo-sqlite ships: docs/audit/sqlite-fts5-close-crash-2026-12-27 (the crash with the sweep, a clean
 * close without it). The native side cannot run under Jest, so this locks the two things the fix depends on:
 * the value, and that no open leaves it out. An open with different options would also be given a second native
 * connection to the same file (expo-sqlite shares a connection only between opens with equal options), which the
 * code that counts and releases the shared connection does not expect.
 */
const fs = require('fs');
const path = require('path');
const { DB_OPEN_OPTIONS } = require('../dbOpenOptions');

const SRC = path.join(__dirname, '..', '..');

function sourceFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__' && entry.name !== '__mocks__') sourceFiles(full, out);
    } else if (/\.js$/.test(entry.name) && !/\.test\.js$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

// Calls only: a mention in a comment is followed by words or a quoted name and a closing bracket, never by code
// that passes the options.
const OPEN_CALL = /\bopenDatabase(?:Async|Sync)\(([^)]*)\)/g;
const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

test('the shared options turn the close-time sweep off, and nothing else', () => {
  expect(DB_OPEN_OPTIONS).toEqual({ finalizeUnusedStatementsBeforeClosing: false });
  expect(Object.isFrozen(DB_OPEN_OPTIONS)).toBe(true);
});

test('every open of a database in src passes the shared options', () => {
  const opens = [];
  for (const file of sourceFiles(SRC)) {
    const code = stripComments(fs.readFileSync(file, 'utf8'));
    for (const match of code.matchAll(OPEN_CALL)) {
      opens.push({ file: path.relative(SRC, file).split(path.sep).join('/'), args: match[1].replace(/\s+/g, ' ').trim() });
    }
  }
  // The opens that exist today: the encrypted open and its probes, the snapshot checks, the reset's release.
  expect(opens.length).toBeGreaterThanOrEqual(9);
  const without = opens.filter((o) => !/,\s*DB_OPEN_OPTIONS$/.test(o.args));
  expect(without).toEqual([]);
});

test('the modules that open a database import the shared options from one place', () => {
  for (const file of ['dbCrypto.js', 'dbSnapshot.js', 'localDbReset.js']) {
    const source = fs.readFileSync(path.join(SRC, 'lib', file), 'utf8');
    expect(source).toMatch(/import \{ DB_OPEN_OPTIONS \} from '\.\/dbOpenOptions';/);
  }
});
