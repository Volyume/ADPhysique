# data/gyms is a scripts-only asset

These files are the build output of `scripts/gyms/build.mjs` and the input of
`scripts/gyms/seed-sql.mjs` (run by the apply-named-sql workflow to seed the
server gym directory). The app never reads them: it calls server functions
(`src/lib/gyms/`). Nothing under `src/` may import or require this folder, and
Metro does not bundle it. `privacyTruth.guard.test.js` pins both.

Register F-359 (LOC-1208): kept in the repo on purpose, because the seed
workflow and `src/__tests__/gymsSubmitDedupeTokenizer.test.js` read
`uk-gyms.v1.jsonl.gz` directly.
