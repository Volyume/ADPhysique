# The crash on restart after an appearance change (Sentry VOLYUME-3V, 27 Dec 2026)

## What happened

iPhone, 4.7.2 (build 20), TestFlight. The founder switched from light to dark; Volyume restarted to apply it and
died with a fatal EXC_BAD_ACCESS. The crashed thread's trace, innermost last:

    AppContext deinit -> ModuleRegistry deinit -> ModuleHolder deinit -> SQLiteModule OnDestroy
    -> SQLiteModule.closeDatabase (SQLiteModule.swift:489) -> sqlite3Close -> disconnectAllVtab
    -> sqlite3VtabUnlock -> fts5DisconnectMethod -> fts5FreeVtab -> sqlite3Fts5IndexClose -> exsqlite3_finalize

## Cause (read from the code, then reproduced)

expo-sqlite 16 closes a database in two steps (`node_modules/expo-sqlite/ios/SQLiteModule.swift`,
`closeDatabase` and `maybeFinalizeAllStatements`; Android does the same in `NativeDatabaseBinding.cpp`):

1. with `finalizeUnusedStatementsBeforeClosing` on (the default), finalise every statement `sqlite3_next_stmt`
   returns for the connection;
2. `sqlite3_close`.

FTS5 keeps its own prepared statements on the same connection while a search table is in use (Volyume has
`foods_fts` and `custom_foods_fts`). Step 1 finalises those too. Step 2 then disconnects the virtual tables and FTS5
finalises the same statements again, on freed memory.

It needs two things in one run of the app: the food search tables were touched, and a database was closed. The
module closes its databases when the old runtime goes at a restart (appearance change), and the app closes one at
a snapshot restore and a local reset.

## Reproduction

`repro.c.txt` is a C program against the SQLite source expo-sqlite ships (`node_modules/expo-sqlite/vendor/sqlite3`).
It makes an FTS5 table, writes and searches it, finalises its own statement, then closes either way. Built with:

    gcc -g -O0 -fsanitize=address -DSQLITE_ENABLE_FTS5=1 -DSQLITE_THREADSAFE=1 -I$V repro.c $V/sqlite3.c -lpthread -ldl -lm

Close only (the option off):

    statements still on the connection after the app finalised its own: 8
    close returned 0
    exit=0

Sweep, then close (the default, what 4.7.2 and 4.7.3 do):

    statements still on the connection after the app finalised its own: 8
    swept
    =================================================================
    ==1552==ERROR: AddressSanitizer: heap-use-after-free on address 0x512000000ac8 at pc 0x5596c0cc9495 bp 0x7ffcbe7108d0 sp 0x7ffcbe7108c0
    READ of size 8 at 0x512000000ac8 thread T0
        #0 0x5596c0cc9494 in exsqlite3_finalize node_modules/expo-sqlite/vendor/sqlite3/sqlite3.c:91565
        #1 0x5596c0ed3c40 in sqlite3Fts5IndexClose node_modules/expo-sqlite/vendor/sqlite3/sqlite3.c:251080
        #2 0x5596c0edda3e in fts5FreeVtab node_modules/expo-sqlite/vendor/sqlite3/sqlite3.c:254057
        #3 0x5596c0eddad3 in fts5DisconnectMethod node_modules/expo-sqlite/vendor/sqlite3/sqlite3.c:254068
        #4 0x5596c0de7506 in sqlite3VtabUnlock node_modules/expo-sqlite/vendor/sqlite3/sqlite3.c:157740
        #5 0x5596c0de77f5 in sqlite3VtabDisconnect node_modules/expo-sqlite/vendor/sqlite3/sqlite3.c:157808
        #6 0x5596c0e58627 in disconnectAllVtab node_modules/expo-sqlite/vendor/sqlite3/sqlite3.c:183825
        #7 0x5596c0e58a19 in sqlite3Close node_modules/expo-sqlite/vendor/sqlite3/sqlite3.c:183875
        #8 0x5596c0e58dd9 in exsqlite3_close node_modules/expo-sqlite/vendor/sqlite3/sqlite3.c:183957

Eight statements are still on the connection after the program finalised its own: FTS5's. The second run dies in
the same six frames as the phone.

## Fix

`src/lib/dbOpenOptions.js`: one frozen options object, `{ finalizeUnusedStatementsBeforeClosing: false }`, passed at
every `openDatabaseAsync` (dbCrypto, dbSnapshot, localDbReset). Volyume holds no prepared statements of its own, so
the sweep had nothing legitimate to do. It is one object at every open because expo-sqlite shares a native
connection only between opens with equal options.

With the sweep off a close can now be refused as busy if a statement is running at that instant. expo-sqlite marks
the connection closed as soon as a close is attempted, so `closeDatabase` in `src/lib/database.js` forgets a handle
whose close was refused and the next read opens afresh.

## What is not proven here

- Not run on a phone. The native change is one option read by expo-sqlite's own close; the reproduction is on
  Linux with the same SQLite source, not inside the app.
- One narrower case remains, and existed before: if a statement is running on another thread at the instant the
  old runtime goes, the close is refused and that connection stays open until Volyume is next closed. If that
  statement was inside a write transaction, later writes could report the database as locked until then. Before
  this fix the same instant finalised a statement in use on another thread, which is worse.
- 4.7.2 and 4.7.3 do not carry the fix. It needs a build, or an over-the-air update (it is JavaScript only).
