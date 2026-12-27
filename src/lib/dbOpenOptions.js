/**
 * The one set of options every open of a Volyume database passes to expo-sqlite.
 *
 * finalizeUnusedStatementsBeforeClosing is OFF, and must stay off (Sentry VOLYUME-3V, 27 Dec 2026: a fatal
 * EXC_BAD_ACCESS on an iPhone, 4.7.2, when the appearance switch restarted Volyume).
 *
 * With it on (expo-sqlite's default), closing a database first finalises EVERY statement still on the connection.
 * That sweep also takes the food search index's own statements: FTS5 keeps a set of prepared statements on the same
 * connection for as long as a search table is in use. The close that follows then lets FTS5 finalise those same
 * statements a second time, on memory already freed. The crash is in exsqlite3_finalize, under
 * sqlite3Fts5IndexClose, under sqlite3Close: the phone's trace exactly, and reproduced with the SQLite source
 * expo-sqlite ships (docs/audit/sqlite-fts5-close-crash-2026-12-27). Any close after the search tables were touched
 * could do it: the restart on an appearance change (the module closes its databases as the old runtime goes), a
 * snapshot restore, a reset of the local database. iOS and Android sweep the same way.
 *
 * With it off, a close finalises nothing behind SQLite's back and FTS5 cleans up after itself. Volyume holds no
 * prepared statements of its own (every read and write prepares and finalises in one call), so nothing is left
 * for the sweep to do.
 *
 * It is ONE object used at EVERY open because expo-sqlite shares a native connection only between opens with equal
 * options: an open with different options would get a second connection to the same file, and the code that
 * counts and releases that shared connection (dbCrypto, localDbReset) would be counting the wrong one.
 * Pinned by src/lib/__tests__/dbOpenOptions.guard.test.js.
 */
export const DB_OPEN_OPTIONS = Object.freeze({ finalizeUnusedStatementsBeforeClosing: false });
