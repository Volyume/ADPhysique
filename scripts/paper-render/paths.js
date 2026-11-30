/**
 * scripts/paper-render/paths.js
 *
 * The one place the harness decides where it reads and writes. Every stage
 * (the Jest driver, shoot.js, welcome.js, store.js, phoneSet.js) takes its
 * directories from here, so a run can never write into another session's
 * folder by default.
 *
 *   PAPER_RENDER_SCRATCH     working root (default: <os tmpdir>/paper-render)
 *   PAPER_RENDER_OUT_DIR     where shoot.js writes the full-height PNGs,
 *                            index.html and report.md
 *                            (default: <scratch>/paper-renders)
 *   PAPER_RENDER_PHONE_DIR   where phoneSet.js writes jpg/ and manifest.json
 *                            (default: <scratch>/phone)
 *   PAPER_RENDER_CHROME      the Chromium binary
 *   PAPER_RENDER_ONLY        comma-separated screen names (e.g.
 *                            "HomeScreen,CoachOutputScreen"): the every-screen
 *                            pass renders only these, for a quick look at one
 *                            fix. Unset renders everything.
 *   PAPER_RENDER_NO_FOLD=1   leave the dashed "fold" marker out of the pages
 *   PAPER_RENDER_SET=kit-trial, PAPER_RENDER_THEME, PAPER_RENDER_HIGHER_CONTRAST,
 *   PAPER_RENDER_COLOR_BLIND_SAFE, PAPER_RENDER_FONT_SCALE: see
 *                            paper-render.test.js's header and a11yParams.js.
 *
 * CHROME_FLAGS: the one set of flags every Chromium launch uses (shoot.js,
 * welcome.js, store.js). --disable-dev-shm-usage: a container's /dev/shm is
 * often 64 MB (this server's is); with several Chromium processes at once
 * (shoot.js runs 4) shared memory runs out, one renderer dies with SIGTRAP
 * and the others stall until their timeout, so pictures go missing at
 * random. Measured 2026-11-21 (LOC-649): 4 concurrent screenshots without the
 * flag, 1 or 2 of 4 written; with it, 8 of 8 in 6 to 8 s. The flag puts that
 * memory in the temporary directory instead.
 *
 * Plain Node, no Jest: safe to require from anywhere.
 */
'use strict';

const os = require('node:os');
const path = require('node:path');

const SCRATCH = process.env.PAPER_RENDER_SCRATCH || path.join(os.tmpdir(), 'paper-render');

module.exports = {
  SCRATCH,
  WORK_DIR: path.join(SCRATCH, 'paper-render-work'),
  OUT_DIR: process.env.PAPER_RENDER_OUT_DIR || path.join(SCRATCH, 'paper-renders'),
  PHONE_DIR: process.env.PAPER_RENDER_PHONE_DIR || path.join(SCRATCH, 'phone'),
  CHROME: process.env.PAPER_RENDER_CHROME || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  CHROME_FLAGS: Object.freeze([
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
    '--disable-dev-shm-usage',
  ]),
};
