// LOC-1217 (owner answer 11 Dec 2026, items s3, s4 and p9; register F-099, F-102, F-105 to F-108, F-110).
// The guard against recurrence for the whole class, not one screen: no file that draws anything may show the photo
// score's number, its band ladder, the engine's stored signal label or comparison sentences, or a reveal for any of
// them, and the capture flow may not go back to blocking alerts. The one producer of what a photo surface may show
// is progressScanResultsContract.js (buildScoreTierContract, scanChangeWord, scanDeltaChangeSentence,
// photoFiguresOffLine). The engine still computes and stores its figures; only reading them for display is banned.
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', '..');
const RENDER_DIRS = ['screens', 'components', 'hooks', 'navigation', 'widgets', 'lib/shareCard'];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(js|jsx|ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
const files = RENDER_DIRS.flatMap((d) => walk(path.join(SRC, d)));
const sources = files.map((f) => ({ file: path.relative(SRC, f), text: code(fs.readFileSync(f, 'utf8')) }));

function offenders(pattern) {
  return sources.filter(({ text }) => pattern.test(text)).map(({ file }) => file);
}

describe('no render file shows the photo score, band, stored signal or a reveal (F-105 to F-108, F-110)', () => {
  test('the render tree was actually read', () => {
    expect(sources.some(({ file }) => file === path.join('screens', 'ProgressPhotosScreen.js'))).toBe(true);
    expect(sources.length).toBeGreaterThan(100);
  });

  test('no "N/100" formatter, no stored score or band read', () => {
    expect(offenders(/formatVolyumeScore|visualLeannessScore|leannessBandLabel|PROGRESS_SCAN_LEANNESS_BANDS/)).toEqual([]);
  });

  test('no stored signal label or stored comparison sentence is read for display', () => {
    expect(offenders(/progressSignalLabel|trendSummary|deltaExplanation\??\.summary|progressScanAssessmentCopy|explainProgressScan\b/)).toEqual([]);
  });

  test('no reveal affordance for a withheld figure', () => {
    expect(offenders(/Show anyway|Show score anyway|requiresRevealAffordance|toggleRevealLowScore/)).toEqual([]);
  });

  test('no drift wording on a photo surface', () => {
    expect(offenders(/Slight drift|Clear drift|drift to watch/)).toEqual([]);
  });
});

// F-398 item 6: the render dirs above are not the only place photo wording is built. These lib modules turn a scan
// into the words a screen draws (the Progress photos row and the Coach line), so they carry the same ban.
describe('the lib modules that write photo wording carry no direction word (F-107)', () => {
  const WORDING = ['lib/progress/pillars.js', 'lib/progressScanCoachResolver.js'];
  test.each(WORDING)('%s names a change as a change', (rel) => {
    const text = code(fs.readFileSync(path.join(SRC, rel), 'utf8'));
    expect(text).not.toMatch(/Looks \$\{|'leaner'|'fuller'|Slight drift|Clear drift|drift to watch|N\/100|\/100/);
  });
});

describe('the photo capture flow does not block with save alerts (F-099)', () => {
  test('no "Front saved" or "Back saved" alert anywhere', () => {
    expect(offenders(/appAlert\(\s*'(Front|Back|Side) saved'/)).toEqual([]);
  });
});
