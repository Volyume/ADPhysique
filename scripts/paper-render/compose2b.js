/**
 * scripts/paper-render/compose2b.js (LOC-767, piece 2b)
 *
 * Builds the two kinds of sheet piece 2b delivers, from PNGs the harness has
 * already made (this script renders nothing itself except the sheet):
 *
 *   pairs     <id>.png          the CURRENT screen on the left, the NEW frame on the right
 *   journeys  journey-<id>.png  the frames of one journey in order, "Step n of N"
 *
 * Usage (plain Node):
 *   node scripts/paper-render/compose2b.js <variant> <newDir> <curDir> <outDir>
 *     variant  a label for the run: 412, 360 or 360-fs2
 *     newDir   the PAPER_RENDER_SET=preview-2b output (files 2b-<frameId>[-w360][-fs2].png)
 *     curDir   the paper-renders folder of the current-screen run (files NNN-<Screen>[-variant].png)
 *     outDir   where the sheets go
 * Frame metadata comes from <newDir>/../paper-render-work/report-data.json (`frames`); journeys
 * from <newDir>/../paper-render-work/journeys.json (written by the Jest driver: [{ id, title, steps: [{ frame, caption }] }]).
 * Chromium and flags come from paths.js. Images are shown at CSS width = the run's phone width.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { CHROME, CHROME_FLAGS } = require('./paths');

const [, , VARIANT, NEW_DIR, CUR_DIR, OUT_DIR] = process.argv;
if (!VARIANT || !NEW_DIR || !CUR_DIR || !OUT_DIR) {
  console.error('usage: compose2b.js <variant> <newDir> <curDir> <outDir>');
  process.exit(2);
}
const WIDTH = VARIANT.startsWith('360') ? 360 : 412;
const SUFFIX = { '412': '', '360': '-w360', '360-fs2': '-fs2-w360' }[VARIANT];
if (SUFFIX === undefined) throw new Error(`unknown variant ${VARIANT}`);

const REPORT = path.join(NEW_DIR, '..', 'paper-render-work', 'report-data.json');
const frames = (JSON.parse(fs.readFileSync(REPORT, 'utf8')).frames || []);
const journeysFile = process.env.PAPER_RENDER_JOURNEYS || path.join(NEW_DIR, '..', 'paper-render-work', 'journeys.json');
const journeys = journeysFile && fs.existsSync(journeysFile) ? JSON.parse(fs.readFileSync(journeysFile, 'utf8')) : [];

function pngSize(file) {
  const fd = fs.openSync(file, 'r');
  try { const b = Buffer.alloc(24); fs.readSync(fd, b, 0, 24, 0); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; } finally { fs.closeSync(fd); }
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function newFile(id) {
  const f = path.join(NEW_DIR, `2b-${id}${SUFFIX}.png`);
  return fs.existsSync(f) ? f : null;
}
function curFile(source) {
  if (!source) return null;
  const files = fs.readdirSync(CUR_DIR);
  // 'CommunityHubScreen-feed' -> NNN-CommunityHubScreen-feed(-fs2)(-w360).png ; harness names carry the run's own suffix
  const want = new RegExp(`^\\d+-${source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${SUFFIX.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.png$`);
  const hit = files.find((n) => want.test(n));
  return hit ? path.join(CUR_DIR, hit) : null;
}

function imgBlock(file, caption) {
  if (!file) return `<div class="col"><div class="cap">${esc(caption)}</div><div class="none" style="width:${WIDTH}px">No picture</div></div>`;
  const { w, h } = pngSize(file);
  const cssH = Math.round((h / w) * WIDTH);
  return { html: `<div class="col"><div class="cap">${esc(caption)}</div><img src="file://${file}" width="${WIDTH}" height="${cssH}"></div>`, cssH };
}

function sheet(file, title, blocks) {
  const cols = blocks.map((b) => (typeof b === 'string' ? { html: b, cssH: 120 } : b));
  const bodyH = Math.max(...cols.map((c) => c.cssH)) + 90;
  const totalW = cols.length * (WIDTH + 24) + 24;
  const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;background:#e9eaeb;font:14px/1.4 Inter,Helvetica,Arial,sans-serif;color:#191b1e}
    h1{font-size:16px;margin:0;padding:14px 24px 4px}
    .row{display:flex;gap:24px;padding:12px 24px 24px;align-items:flex-start}
    .cap{font-size:13px;font-weight:600;margin-bottom:8px}
    img{display:block;background:#fff;box-shadow:0 0 0 1px #c9cbcd}
    .none{height:200px;display:flex;align-items:center;justify-content:center;background:#f4f5f5;color:#5c6269}
  </style><h1>${esc(title)}</h1><div class="row">${cols.map((c) => c.html).join('')}</div>`;
  const htmlPath = `${file}.html`;
  fs.writeFileSync(htmlPath, html);
  return { htmlPath, width: totalW, height: bodyH + 40 };
}

function shoot(htmlPath, out, width, height, gap) {
  return new Promise((resolve, reject) => {
    const args = [...CHROME_FLAGS, '--force-device-scale-factor=1', `--window-size=${width},${height + gap}`, `--screenshot=${out}`, `file://${htmlPath}`];
    const p = spawn(CHROME, args, { stdio: ['ignore', 'ignore', 'ignore'] });
    const timer = setTimeout(() => { p.kill('SIGKILL'); reject(new Error(`timeout ${out}`)); }, 120000);
    p.on('exit', () => { clearTimeout(timer); fs.existsSync(out) ? resolve() : reject(new Error(`no output ${out}`)); });
  });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmp = path.join(OUT_DIR, '.html'); fs.mkdirSync(tmp, { recursive: true });
  // Chromium's window-to-viewport gap is 0 for --headless=new screenshots of a given window size.
  const gap = 0;
  let n = 0;
  for (const f of frames) {
    const cur = curFile(f.source); const nw = newFile(f.id);
    const blocks = [
      imgBlock(cur, f.source ? `Current: ${f.source}` : 'Current: no such screen in the app today'),
      imgBlock(nw, `New: ${f.title}`),
    ];
    const s = sheet(path.join(tmp, f.id), `${f.id} (${VARIANT})`, blocks);
    await shoot(s.htmlPath, path.join(OUT_DIR, `${f.id}.png`), s.width, s.height, gap); n += 1;
  }
  for (const j of journeys) {
    const blocks = j.steps.map((st, i) => imgBlock(newFile(st.frame), `Step ${i + 1} of ${j.steps.length}: ${st.caption}`));
    const s = sheet(path.join(tmp, `journey-${j.id}`), `Journey: ${j.title} (${VARIANT})`, blocks);
    await shoot(s.htmlPath, path.join(OUT_DIR, `journey-${j.id}.png`), s.width, s.height, gap); n += 1;
  }
  console.log(`[compose2b] ${VARIANT}: ${n} sheets in ${OUT_DIR}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
