/**
 * scripts/paper-render/stageWidth.js (LOC-805)
 *
 * The one place the harness's later stages learn the phone width the Jest stage rendered at. The Jest stage records it
 * in report-data.json (`a11y.width`, from PAPER_RENDER_WIDTH). shoot.js and clipCheck.js used to read the environment
 * again, so a second command run without the variable measured 360 px frames as "width 412" and passed. Now the
 * recorded width wins, and an environment value that contradicts it is refused.
 *
 * Plain Node, no Jest: safe to require from anywhere.
 */
'use strict';

const DEFAULT_WIDTH = 412;

/**
 * @param {{a11y?: {width?: number}} | null} report parsed report-data.json
 * @param {Record<string, string | undefined>} [env]
 * @returns {number} the width in CSS px
 * @throws when PAPER_RENDER_WIDTH is set and differs from the width the frames were rendered at
 */
function stageWidth(report, env = process.env) {
  const recorded = report && report.a11y && Number.isInteger(report.a11y.width) ? report.a11y.width : null;
  const raw = env.PAPER_RENDER_WIDTH;
  const given = raw === undefined || raw === '' ? null : Number(raw);
  if (recorded === null) return given || DEFAULT_WIDTH;
  if (given !== null && given !== recorded) {
    throw new Error(
      `PAPER_RENDER_WIDTH=${raw} contradicts the frames in report-data.json, which were rendered at ${recorded} px. ` +
      `Unset it, or run the Jest stage again at ${raw}.`,
    );
  }
  return recorded;
}

module.exports = { stageWidth, DEFAULT_WIDTH };
