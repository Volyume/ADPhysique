/**
 * scripts/paper-render/clipCheck.js
 *
 * The clip check (LOC-768 round 3d, the recurrence guard for design items 61 and 62). For each frame the Jest driver
 * wrote under <scratch>/paper-render-work/html/ (listed in report-data.json), headless Chromium lays the page out and
 * every piece of text is measured against the box that holds it:
 *
 *   own-box   a text node that is wider than the box of the block it sits in (a figure held on one line wider than
 *             its card, a word longer than its column), 1 px tolerance;
 *   ancestor  a text node that runs past the edge of an ancestor that clips (overflow hidden, clip, auto or scroll),
 *             1 px tolerance: the glyphs are cut off or pushed past that ancestor's border;
 *   page      a text node that runs past the page's own left or right edge. The page is the phone: its edge is the
 *             width the frame was rendered at (set on the page as window.__prPageWidth), NOT the Chromium window, which
 *             headless Chromium holds at 500 px or more whatever --window-size says.
 *
 * Text that is MEANT to be cut is not a hit: an element that ellipsises (`text-overflow: ellipsis`, one line) or
 * clamps to N lines (`-webkit-line-clamp`) is the design's own truncation (numberOfLines, ClampedName), and is counted
 * on its own line of the summary, not as a defect. Only width is measured; text cut at the bottom of a box is not.
 *
 * The page's width and text size are the Jest stage's (PAPER_RENDER_WIDTH, PAPER_RENDER_FONT_SCALE): run the stage,
 * then this script, once per variant. The width is read from report-data.json (`a11y.width`, see stageWidth.js), not
 * from the environment; a PAPER_RENDER_WIDTH that contradicts it stops the run (exit 2). Exit code 1 when any frame has a hit, so a wrapper can fail on it.
 *
 *   node scripts/paper-render/clipCheck.js            # every frame in report-data.json
 *   PAPER_RENDER_CLIP_ONLY=body-metrics node ...      # frames whose label contains one of these (comma separated)
 *
 * Node built-ins only; the page script is `MEASURE_SCRIPT`, which clipCheck.test.js runs in the same Chromium.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { WORK_DIR, CHROME, CHROME_FLAGS } = require('./paths');
const { stageWidth } = require('./stageWidth');

const TOLERANCE_PX = 1;
const CONCURRENCY = Number(process.env.PAPER_RENDER_CONCURRENCY) || 2;
const CHROME_TIMEOUT_MS = 90000;

/**
 * Runs in the page once the fonts are in; leaves the result as URI-encoded JSON in `data-pr-clips` on <html>.
 * Kept free of template placeholders so the test and the CLI inject the very same text.
 */
const MEASURE_SCRIPT = `
(function () {
  var TOL = ${TOLERANCE_PX};
  var IGNORED = 'script, style, #pr-sample, #pr-fold';
  function blockOf(el) {
    var b = el;
    while (b && b.parentElement && getComputedStyle(b).display.indexOf('inline') === 0) b = b.parentElement;
    return b;
  }
  function designTruncates(b) {
    for (var e = b; e && e !== document.body; e = e.parentElement) {
      var cs = getComputedStyle(e);
      if (cs.textOverflow === 'ellipsis' || (cs.webkitLineClamp && cs.webkitLineClamp !== 'none')) return true;
    }
    return false;
  }
  function clips(cs) {
    return /^(hidden|clip|auto|scroll)$/.test(cs.overflowX);
  }
  function measure() {
    var hits = [];
    var byDesign = [];
    var texts = 0;
    // Visible text that took no room on the page (Chromium has no font to lay it out with). Counted so a run that
    // measured nothing cannot pass as a run that found nothing (LOC-816: no FONTCONFIG_FILE gave 0 runs and exit 0).
    var unlaid = 0;
    // The phone's width, set by withScript from the stage's record; the body's own box when it is not set.
    var vw = window.__prPageWidth || document.body.getBoundingClientRect().width;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var range = document.createRange();
    var node;
    while ((node = walker.nextNode())) {
      var raw = node.nodeValue.replace(/\\s+/g, ' ').trim();
      var el = node.parentElement;
      if (!raw || !el || el.closest(IGNORED)) continue;
      var own = getComputedStyle(el);
      if (own.display === 'none' || own.visibility === 'hidden') continue;
      range.selectNodeContents(node);
      var left = Infinity;
      var right = -Infinity;
      Array.prototype.forEach.call(range.getClientRects(), function (r) {
        if (r.width > 0) { left = Math.min(left, r.left); right = Math.max(right, r.right); }
      });
      if (left === Infinity) { unlaid += 1; continue; }
      texts += 1;
      var block = blockOf(el);
      var found = [];
      var bs = getComputedStyle(block);
      var br = block.getBoundingClientRect();
      var boxL = br.left + parseFloat(bs.borderLeftWidth) + parseFloat(bs.paddingLeft);
      var boxR = br.right - parseFloat(bs.borderRightWidth) - parseFloat(bs.paddingRight);
      if (right > boxR + TOL || left < boxL - TOL) found.push({ kind: 'own-box', over: Math.round(Math.max(right - boxR, boxL - left)) });
      for (var a = block; a && a !== document.documentElement; a = a.parentElement) {
        var cs = getComputedStyle(a);
        if (!clips(cs)) continue;
        var ar = a.getBoundingClientRect();
        var aL = ar.left + a.clientLeft;
        var aR = aL + a.clientWidth;
        if (right > aR + TOL || left < aL - TOL) { found.push({ kind: 'ancestor', over: Math.round(Math.max(right - aR, aL - left)) }); break; }
      }
      if (right > vw + TOL || left < -TOL) found.push({ kind: 'page', over: Math.round(Math.max(right - vw, -left)) });
      if (!found.length) continue;
      if (designTruncates(block)) { byDesign.push(raw.slice(0, 70)); continue; }
      var top = found.reduce(function (m, f) { return f.over > m.over ? f : m; }, found[0]);
      hits.push({ text: raw.slice(0, 70), kind: found.map(function (f) { return f.kind; }).join('+'), over: top.over, tag: block.tagName.toLowerCase() });
    }
    document.documentElement.setAttribute('data-pr-clips', encodeURIComponent(JSON.stringify({ texts: texts, unlaid: unlaid, byDesign: byDesign, hits: hits })));
  }
  window.addEventListener('load', function () {
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure); else measure();
  });
})();
`;

function runChrome(args) {
  return new Promise((resolve) => {
    const child = spawn(CHROME, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => { child.kill('SIGKILL'); }, CHROME_TIMEOUT_MS);
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (e) => { clearTimeout(timer); resolve({ code: -1, stdout, stderr: String(e.message) }); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }); });
  });
}

/**
 * The page's HTML with the measuring script added before </body>, and the phone's width the page edge is measured at.
 * @param {string} html
 * @param {number} [width] CSS px the frame was rendered at
 */
function withScript(html, width) {
  const edge = Number.isFinite(width) ? `window.__prPageWidth=${width};` : '';
  const tag = `<script>${edge}${MEASURE_SCRIPT}</script>`;
  return html.includes('</body>') ? html.replace('</body>', `${tag}</body>`) : `${html}${tag}`;
}

/**
 * Measure one HTML file rendered at `width` CSS px. Returns { texts, byDesign, hits } or { error }.
 * @param {string} htmlPath
 * @param {number} width the width the frame was rendered at (stageWidth)
 */
async function measureFile(htmlPath, width) {
  if (!Number.isFinite(width)) throw new Error('clipCheck.measureFile needs the width the frame was rendered at');
  const copy = htmlPath.replace(/\.html$/, '.clip.html');
  fs.writeFileSync(copy, withScript(fs.readFileSync(htmlPath, 'utf8'), width), 'utf8');
  try {
    const res = await runChrome([
      ...CHROME_FLAGS, `--window-size=${width},1000`, '--virtual-time-budget=4000', '--dump-dom', `file://${copy}`,
    ]);
    const m = /data-pr-clips="([^"]*)"/.exec(res.stdout);
    if (!m) return { error: `chromium exit ${res.code}: no measurement in the dumped page` };
    return JSON.parse(decodeURIComponent(m[1]));
  } finally {
    try { fs.unlinkSync(copy); } catch (_) { /* already gone */ }
  }
}

/**
 * A frame that has visible text but not one run laid out was not measured: the browser could not lay the text out, so
 * "no hits" would say nothing. Reported as NOT MEASURED, which fails the run (exit 1).
 * @param {{texts?: number, unlaid?: number, error?: string}} r one frame's result
 * @returns {string|null} the reason, or null when the frame was measured
 */
function unmeasuredReason(r) {
  if (r.error) return r.error;
  if (!r.texts && r.unlaid > 0) {
    return `${r.unlaid} text runs took no room on the page: Chromium has no fonts to lay them out with (set FONTCONFIG_FILE as in the README, "Running Chromium without root")`;
  }
  return null;
}

const frameLabel = (s) => (s.pngHint || '').replace(/\.png$/, '') || `${s.n}-${s.name}`;

/**
 * Which frames a run measures. A wanted screen that did not mount, or whose HTML file is gone, is reported (not
 * dropped), so the run fails on it; a run that selects nothing at all is a `problem`, never a clean pass (LOC-816 review: a misspelled
 * PAPER_RENDER_CLIP_ONLY, or a report-data.json left over from a moved HTML folder, read "0 frames, 0 hits", exit 0).
 * @param {Array<{mounted?: boolean, htmlPath?: string, pngHint?: string, n?: number|string, name?: string}>} screens report.screens
 * @param {string[]} only PAPER_RENDER_CLIP_ONLY, split; empty = every frame
 * @param {(p: string) => boolean} exists
 * @returns {{frames: object[], missing: Array<{frame: string, error: string}>, problem: string|null}}
 */
function selectFrames(screens, only, exists) {
  const all = screens || [];
  const wanted = all.filter((s) => !only.length || only.some((o) => frameLabel(s).includes(o)));
  const frames = [];
  const missing = [];
  for (const s of wanted) {
    if (!s.mounted) {
      const why = String(s.error || 'no error recorded').split('\n')[0].slice(0, 200);
      missing.push({ frame: frameLabel(s), error: `did not mount: ${why}` });
    } else if (s.htmlPath && exists(s.htmlPath)) frames.push(s);
    else missing.push({ frame: frameLabel(s), error: `html file missing: ${s.htmlPath || '(no htmlPath in the report)'}` });
  }
  let problem = null;
  if (!wanted.length) {
    problem = only.length
      ? `PAPER_RENDER_CLIP_ONLY=${only.join(',')} matches none of the ${all.length} frames in the report (nothing was measured; the label is the frame's file name without .png, for example 011-WorkoutSummaryScreen-fs2-w360).`
      : 'report-data.json has no frame (nothing was measured): run the Jest stage first.';
  }
  return { frames, missing, problem };
}

async function main() {
  const reportJson = path.join(WORK_DIR, 'report-data.json');
  if (!fs.existsSync(reportJson)) {
    console.error(`[clip-check] ${reportJson} does not exist: run the Jest stage first.`);
    process.exitCode = 2;
    return;
  }
  const report = JSON.parse(fs.readFileSync(reportJson, 'utf8'));
  let CSS_WIDTH;
  try {
    CSS_WIDTH = stageWidth(report);
  } catch (e) {
    console.error(`[clip-check] ${e.message}`);
    process.exitCode = 2;
    return;
  }
  const only = (process.env.PAPER_RENDER_CLIP_ONLY || '').split(',').map((x) => x.trim()).filter(Boolean);
  const { frames, missing, problem } = selectFrames(report.screens, only, fs.existsSync);
  if (problem) {
    console.error(`[clip-check] ${problem}`);
    process.exitCode = 2;
    return;
  }
  const results = new Array(frames.length);
  let next = 0;
  async function worker() {
    for (;;) {
      const i = next; next += 1;
      if (i >= frames.length) return;
      // eslint-disable-next-line no-await-in-loop
      results[i] = { frame: frameLabel(frames[i]), ...(await measureFile(frames[i].htmlPath, CSS_WIDTH)) };
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, frames.length) }, worker));

  for (const r of results) { if (!r.error) { const why = unmeasuredReason(r); if (why) r.error = why; } }
  results.push(...missing);
  const failed = results.filter((r) => r.error);
  const flagged = results.filter((r) => r.hits && r.hits.length);
  for (const r of flagged) for (const h of r.hits) console.log(`[clip-check] HIT ${r.frame}: "${h.text}" (${h.kind}, ${h.over}px past, in <${h.tag}>)`);
  for (const r of failed) console.log(`[clip-check] NOT MEASURED ${r.frame}: ${r.error}`);
  const hitCount = flagged.reduce((n, r) => n + r.hits.length, 0);
  const designCuts = results.flatMap((r) => (r.byDesign || []).map((t) => `${r.frame}: "${t}"`));
  const byDesign = designCuts.length;
  const texts = results.reduce((n, r) => n + (r.texts || 0), 0);
  for (const d of designCuts) console.log(`[clip-check] cut by design ${d}`);
  fs.writeFileSync(path.join(WORK_DIR, 'clip-report.json'), JSON.stringify({ width: CSS_WIDTH, frames: results }, null, 2), 'utf8');
  console.log(`[clip-check] width ${CSS_WIDTH}: ${frames.length} frames, ${texts} text runs measured, ${hitCount} hits in ${flagged.length} frames, ${byDesign} cut by design (ellipsis or line clamp), ${failed.length} not measured`);
  if (hitCount || failed.length) process.exitCode = 1;
}

module.exports = { MEASURE_SCRIPT, TOLERANCE_PX, withScript, measureFile, unmeasuredReason, selectFrames };

if (require.main === module) main();
