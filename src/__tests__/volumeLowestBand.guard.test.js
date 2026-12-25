/**
 * Owner ruling, 25 Dec 2026: "We probably want to omit the body parts that say too few to hold size."
 * The lowest weekly band is never named and never listed. This holds both halves: the words exist nowhere in the app's
 * source or in what it builds, and every per-muscle list that reads the judgement asks the one filter.
 */
const fs = require('fs');
const path = require('path');

const { VOLUME_BAND_LABELS, isListedGroup, volumeGroupLines, volumeGroupHeading } = require('../lib/volumeBandLabels');
const { judgeWeek, GROUP_ORDER } = require('../lib/volumeJudgement');
const { STRIP_TOOLTIP, buildVolumeStrip } = require('../lib/progress/volumeStrip');
const { GLOSSARY } = require('../lib/coachGlossary');
const { detailFacts, muscleDetailRows } = require('../lib/recovery/muscleDetail');

const PHRASE = /too few (sets )?(this week )?to hold|too few to hold|muscles with too few sets|it takes to hold|to hold this muscle/i;
const SRC = path.join(__dirname, '..');

function sources(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '__tests__' || e.name === 'askCoach') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) sources(full, out);
    else if (/\.(js|jsx|ts|tsx)$/.test(e.name)) out.push(full);
  }
  return out;
}
const codeOnly = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const files = sources(SRC).map((f) => ({ rel: path.relative(SRC, f).replace(/\\/g, '/'), code: codeOnly(fs.readFileSync(f, 'utf8')) }));

test('no source string says it', () => {
  expect(files.filter((f) => PHRASE.test(f.code)).map((f) => f.rel)).toEqual([]);
});

test('no screen or component names the lowest band label', () => {
  const hit = files.filter((f) => /^(screens|components)\//.test(f.rel) && /below_maintenance|BELOW_MAINTENANCE/.test(f.code));
  expect(hit.map((f) => f.rel)).toEqual([]);
});

test('every file that judges or names a muscle band asks the one filter, so a new list cannot forget it', () => {
  // The judgement itself, and the plan's figures that draw no per-muscle band word.
  const EXEMPT = new Set(['lib/volumeJudgement.js', 'lib/volumeBandLabels.js', 'lib/progress/volumeStrip.js']);
  const judging = files.filter((f) => !EXEMPT.has(f.rel) && /\bjudgeWeek\(|\bVOLUME_BAND_LABELS\b/.test(f.code));
  expect(judging.length).toBeGreaterThan(0);
  expect(judging.filter((f) => !/\bisListedGroup\b/.test(f.code)).map((f) => f.rel)).toEqual([]);
});

test('the lowest band has no label, no heading and no line', () => {
  expect(VOLUME_BAND_LABELS.below_maintenance).toBe('');
  expect(GROUP_ORDER.filter((g) => !isListedGroup(g))).toEqual(['below_maintenance']);
  expect(volumeGroupHeading('below_maintenance')).toBe('');
  expect(volumeGroupLines().split('\n')).toHaveLength(GROUP_ORDER.length - 1);
  for (const role of ['focus', 'raised', 'standard', 'maintenance']) {
    const j = judgeWeek({ muscle: 'biceps', sets: 1, role });
    expect([j.label, j.line, j.reason]).toEqual(['', '', null]);
  }
});

test('the explanation texts do not carry the phrase', () => {
  for (const text of [volumeGroupLines(), STRIP_TOOLTIP, GLOSSARY.volumeHeatmapBands]) {
    expect(text).not.toMatch(PHRASE);
    expect(text).not.toMatch(/too few|under 2 sets a week/i);
  }
});

test('the Progress strip counts no muscle out loud', () => {
  const strip = buildVolumeStrip({
    allSets: [{ id: 's1', workoutId: 'w', exerciseId: 'b', setType: 'straight', weight: 60, actualReps: 8, createdAt: Date.now() }],
    exerciseMap: { b: { id: 'b', primaryMuscle: 'chest' } },
    nowMs: Date.now(),
  });
  expect(strip.line).toBe('This week so far: 1 set logged across 1 muscle');
  expect(strip.spoken).toBe(strip.line);
});

test('a muscle detail with one set draws no band row', () => {
  const week = { credit: 1, direct: 1, indirect: 0, sessionCredit: 1, sessionDirect: 1 };
  const facts = detailFacts({ muscle: 'biceps', role: 'standard', week, nowMs: Date.now() });
  expect(facts.week.map((r) => r.label)).not.toContain('Range it falls in');
  expect(facts.week.map((r) => r.label)).toContain('Sets so far');
  expect(muscleDetailRows({ muscle: 'biceps', role: 'standard', week }).map((r) => r.label)).not.toContain('Band');
});
