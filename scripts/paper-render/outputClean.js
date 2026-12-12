/**
 * scripts/paper-render/outputClean.js (LOC-873, F-386)
 *
 * shoot.js used to start every run with `fs.rmSync(OUT_DIR, { recursive: true })`.
 * That removed the whole folder it was pointed at: a run at 2.0x text deleted the
 * 412 set beside it, and a folder the operator pointed it at (a stored reference,
 * a folder with other work in it) was emptied. The reason for the wipe is sound:
 * a screen that mounted last run but fails this run must not leave a stale,
 * now-inaccurate PNG that looks current.
 *
 * This keeps that and nothing more. A run removes only the PNGs of ITS OWN SET:
 * the files whose set suffix (-light, -hc, -cvd, -fs2, -w360, in that order after
 * the screen name) is this run's. The default set also owns `welcome/` and
 * `store/`, which only a default run writes. Every other file in the folder, and
 * the other sets' PNGs, are left alone. `index.html` and `report.md` are
 * rewritten by the run itself.
 *
 * Plain Node: safe to require from anywhere, and from the tests.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

// The set suffix a file name ends with, before `.png`: any run of the suffix
// parts a11yParams.js builds (theme, hc, cvd, font scale, width).
const SET_SUFFIX = /((?:-(?:light|hc|cvd|fs\d+(?:_\d+)?|w\d{3}))*)\.png$/;

/** The set suffix of a PNG file name ('' for the default set). */
function setOf(fileName) {
  const m = SET_SUFFIX.exec(fileName);
  return m ? m[1] : null;
}

/**
 * @param {string[]} names the entries of the folder
 * @param {string} suffix this run's set suffix (a11yParams.js: '' for the default)
 * @returns {string[]} the PNG files this run owns
 */
function ownedPngs(names, suffix) {
  return names.filter((n) => /\.png$/.test(n) && setOf(n) === suffix);
}

/**
 * Removes this run's stale output and nothing else. @returns {string[]} what it removed
 * @param {string} dir the output folder (made if missing)
 * @param {string} suffix this run's set suffix
 */
function cleanOwnedOutput(dir, suffix) {
  fs.mkdirSync(dir, { recursive: true });
  const removed = [];
  for (const n of ownedPngs(fs.readdirSync(dir), suffix)) {
    fs.rmSync(path.join(dir, n), { force: true });
    removed.push(n);
  }
  if (suffix === '') {
    for (const sub of ['welcome', 'store']) {
      const p = path.join(dir, sub);
      if (fs.existsSync(p)) { fs.rmSync(p, { recursive: true, force: true }); removed.push(`${sub}/`); }
    }
  }
  return removed;
}

module.exports = { setOf, ownedPngs, cleanOwnedOutput, SET_SUFFIX };
