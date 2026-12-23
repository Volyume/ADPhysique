/**
 * scripts/paper-render/jest.config.js
 *
 * The harness's own Jest config, passed to Jest with `--config` by run.sh. It
 * is package.json's `jest` block with the changes below and nothing else:
 *
 *   1. Image requires resolve to `{ testUri: <absolute path> }` through
 *      assetTransform.js instead of the number 1 (package.json's
 *      moduleNameMapper sends them all to __mocks__/asset-stub.js), so the
 *      converter can draw the real brand mark and avatars. Fonts, audio and
 *      svg keep the stub.
 *   2. testMatch finds this folder's `*.test.js`.
 *   3. On a commit that maps lucide-react-native to its one-node Jest
 *      stand-in (the kit trial, LOC-412), that mapping is dropped, so the
 *      kit's icons draw their real paths (through the react-native-svg mock
 *      in mockPreamble.js) instead of an unknown-type box. A commit without
 *      the mapping is untouched.
 *   4. PAPER_RENDER_REDESIGN=1 maps `lib/redesign` to redesignOn.js (the flag
 *      on) for that run, so a commit whose shipped flag (src/lib/redesign.js) is
 *      still off can be drawn and clip-checked redesigned. Since 4.0.0 the flag
 *      ships on, so the mapping changes nothing there. Unset: no mapping.
 *
 * Jest only auto-discovers a config in the root directory (package.json
 * there), so this file is invisible to `npm test` / `npx jest --listTests`,
 * which run.sh checks before every run.
 */
'use strict';

const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const base = require(path.join(ROOT, 'package.json')).jest;

const ASSET_MAPPER_KEY = '\\.(png|jpg|jpeg|gif|svg|webp|ttf|otf|mp3|mp4|wav|tflite)$';
if (!Object.prototype.hasOwnProperty.call(base.moduleNameMapper, ASSET_MAPPER_KEY)) {
  throw new Error('paper-render jest.config.js: package.json no longer maps assets with the expected key; update ASSET_MAPPER_KEY.');
}
const { [ASSET_MAPPER_KEY]: assetStub, '^lucide-react-native$': _lucideStandIn, ...otherMappers } = base.moduleNameMapper;

// An image inside node_modules must reach the transform too, not be skipped
// as "third-party" and then read as JavaScript: ignore a path only when it is
// NOT an image.
const IMAGE = '\\.(png|jpe?g|gif|webp)$';
const transformIgnorePatterns = base.transformIgnorePatterns.map((p) => `^(?!.*${IMAGE}).*${p}`);

// LOC-742: the one test-only way to draw the redesign. The real constant is never edited and no second flag exists.
const redesignMapper = process.env.PAPER_RENDER_REDESIGN === '1'
  ? { [require('./redesignOn.js').IMPORT_PATTERN]: path.join(__dirname, 'redesignOn.js') }
  : {};

module.exports = {
  ...base,
  rootDir: ROOT,
  testMatch: ['**/scripts/paper-render/*.test.js'],
  // The state-coverage pass only: see stateEnvironment.js.
  ...(process.env.PAPER_RENDER_STATES === '1' ? { testEnvironment: path.join(__dirname, 'stateEnvironment.js') } : {}),
  moduleNameMapper: {
    '\\.(svg|ttf|otf|mp3|mp4|wav|tflite)$': assetStub,
    ...otherMappers,
    ...redesignMapper,
  },
  transform: {
    [IMAGE]: path.join(__dirname, 'assetTransform.js'),
    ...base.transform,
  },
  transformIgnorePatterns,
};
