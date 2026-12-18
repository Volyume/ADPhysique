/**
 * Test helper: a file path with forward slashes whatever the platform.
 *
 * The guards compare the paths they find on disk with allow-lists written
 * with "/". Windows returns "\\" from path.relative / path.join, so a guard
 * would see every allow-listed file as an offender. Normalise at the point the
 * path is produced. On Linux and macOS path.sep is already "/", so this changes
 * nothing there.
 */
const path = require('path');

/** The path with the platform separator replaced by "/". */
const toPosix = (p) => String(p).split(path.sep).join('/');

/** path.relative(from, to), always with "/". */
const relPosix = (from, to) => toPosix(path.relative(from, to));

module.exports = { toPosix, relPosix };
