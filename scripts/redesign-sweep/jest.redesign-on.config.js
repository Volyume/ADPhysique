/**
 * scripts/redesign-sweep/jest.redesign-on.config.js
 *
 * LOC-742 Step 11: the whole Jest suite run with the redesign flag ON.
 *
 * It is package.json's `jest` block plus one extra mapper that sends every
 * import of `lib/redesign` to scripts/paper-render/redesignOn.js (the flag on,
 * the same stand-in the picture harness uses). The shipped flag in
 * src/lib/redesign.js is never edited and no second flag exists.
 *
 *   env -u NODE_ENV npx jest --config scripts/redesign-sweep/jest.redesign-on.config.js
 *
 * A test that pins the old look fails here by design, and the same test is
 * green under `npm test` (flag off). What this run is for: a screen or hook
 * that throws, or draws something else wrong, once the flag is on. Jest only
 * auto-discovers package.json's block, so `npm test` never reads this file.
 */
'use strict';

const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const base = require(path.join(ROOT, 'package.json')).jest;
const { IMPORT_PATTERN } = require('../paper-render/redesignOn.js');

module.exports = {
  ...base,
  rootDir: ROOT,
  moduleNameMapper: {
    ...base.moduleNameMapper,
    [IMPORT_PATTERN]: path.join(ROOT, 'scripts', 'paper-render', 'redesignOn.js'),
  },
};
