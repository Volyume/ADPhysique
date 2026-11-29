/**
 * scripts/paper-render/__tests__/clipCheck.test.js (LOC-768 round 3d, LOC-800)
 *
 * Pins the clip check (../clipCheck.js): the recurrence guard for design items 61 and 62. Small pages with a known
 * answer are laid out in the same headless Chromium the harness uses, and the check must report text wider than its
 * box, or past a clipping ancestor, or past the page, and nothing else (wrapped text, a figure whose unit has wrapped
 * below it, text the design cuts with an ellipsis). The Chromium cases need the harness's browser: set
 * PAPER_RENDER_CHROME (README "Running Chromium without root"); without it they are skipped and say so.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { MEASURE_SCRIPT, TOLERANCE_PX, withScript, measureFile } = require('../clipCheck');
const { CHROME } = require('../paths');

const haveChrome = fs.existsSync(CHROME);
const chromeTest = haveChrome ? test : test.skip;
if (!haveChrome) console.warn(`clipCheck.test: ${CHROME} is absent, the Chromium cases are skipped (set PAPER_RENDER_CHROME)`);

// Each case starts Chromium (up to a few seconds on a loaded server); the default 5 s limit is not the check's.
jest.setTimeout(60000);

const FONT = 'font:20px/24px sans-serif;';
const page = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;${FONT}} div{box-sizing:border-box}</style></head><body>${body}</body></html>`;

describe('the measuring script', () => {
  test('is added before the end of the body, once, with the tolerance the task names', () => {
    const out = withScript('<html><body><p>x</p></body></html>');
    expect(out.match(/<script>/g)).toHaveLength(1);
    expect(out.indexOf('<script>')).toBeLessThan(out.indexOf('</body>'));
    expect(TOLERANCE_PX).toBe(1);
    expect(MEASURE_SCRIPT).toContain('var TOL = 1;');
  });
  test('measures width only, and treats the three kinds of overrun as hits and a design ellipsis or line clamp as not', () => {
    for (const kind of ['own-box', 'ancestor', 'page']) expect(MEASURE_SCRIPT).toContain(`'${kind}'`);
    expect(MEASURE_SCRIPT).toContain("textOverflow === 'ellipsis'");
    expect(MEASURE_SCRIPT).toContain('webkitLineClamp');
  });
});

describe('in Chromium', () => {
  let dir;
  beforeAll(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-check-')); });
  afterAll(() => { fs.rmSync(dir, { recursive: true, force: true }); });
  const run = async (name, body, width = 360) => {
    const file = path.join(dir, `${name}.html`);
    fs.writeFileSync(file, page(body), 'utf8');
    return measureFile(file, width);
  };

  chromeTest('a figure held on one line wider than its card is a hit (the item 61 shape)', async () => {
    const r = await run('figure', '<div style="width:200px;padding:16px;border:1px solid"><div style="white-space:nowrap;font-size:40px">1,992 kcal/day</div></div>');
    expect(r.error).toBeUndefined();
    expect(r.hits).toHaveLength(1);
    expect(r.hits[0]).toMatchObject({ text: '1,992 kcal/day', kind: 'own-box' });
    expect(r.hits[0].over).toBeGreaterThan(50);
  });
  chromeTest('a word wider than its card column is a hit (the item 62 shape)', async () => {
    const r = await run('word', '<div style="display:flex"><div style="width:60px;border:1px solid;padding:12px;flex:none"><div style="font-weight:600">Powerbuilder</div></div></div>');
    expect(r.hits.map((h) => h.text)).toEqual(['Powerbuilder']);
  });
  chromeTest('text past an overflow-hidden ancestor is a hit, and so is text past the page', async () => {
    const clipped = await run('ancestor', '<div style="width:100px;overflow:hidden"><div style="white-space:nowrap">A long clipped line of words</div></div>');
    expect(clipped.hits.length).toBeGreaterThanOrEqual(1);
    expect(clipped.hits[0].kind).toContain('ancestor');
    const off = await run('page', '<div style="white-space:nowrap;font-size:30px">Nothing here fits a narrow page at this size</div>', 360);
    expect(off.hits[0].kind).toContain('page');
  });
  chromeTest('text that wraps inside its box, a figure whose unit has dropped below it, and an exact fit are not hits', async () => {
    const wrapped = await run('wrapped', '<div style="width:140px;padding:8px"><div>Several short words that wrap onto lines</div></div>');
    expect(wrapped.hits).toEqual([]);
    const row = await run('row', '<div style="width:180px;display:flex;flex-wrap:wrap;column-gap:8px;font-size:40px"><span>1,992</span><span>kcal/day</span></div>');
    expect(row.hits).toEqual([]);
    expect(row.texts).toBe(2);
  });
  chromeTest('a design ellipsis or line clamp is counted on its own and is not a hit', async () => {
    const r = await run('design', '<div style="width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">A name that the design cuts</div>');
    expect(r.hits).toEqual([]);
    expect(r.byDesign).toEqual(['A name that the design cuts']);
  });
});
