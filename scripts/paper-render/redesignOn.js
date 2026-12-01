/**
 * scripts/paper-render/redesignOn.js
 *
 * The harness's stand-in for src/lib/redesign.js while PAPER_RENDER_REDESIGN=1
 * (LOC-742). jest.config.js maps every import of `lib/redesign` to this file for
 * that run only, so the picture and the clip check draw the redesigned look
 * (the flag on) without a second flag in src and without editing the real
 * constant. With the variable unset nothing is mapped and the real flag (off)
 * decides. Test-only: nothing in src imports this file.
 */
'use strict';

exports.REDESIGN_ENABLED = true;

// The one place that says which imports the stand-in replaces: every relative
// import that resolves to src/lib/redesign.js, from outside lib (`../lib/redesign`)
// and from inside it (`../redesign`, as src/lib/notifications/ does). Read by
// jest.config.js here and by scripts/redesign-sweep/jest.redesign-on.config.js.
exports.IMPORT_PATTERN = '^(?:\\.{1,2}/)+(?:.*/)?(?:lib/)?redesign$';
