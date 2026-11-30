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
