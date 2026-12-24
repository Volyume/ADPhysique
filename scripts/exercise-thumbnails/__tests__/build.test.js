/**
 * The stills job: which moment is cut, what a second run skips, what stops it, and that the workflow can only write to
 * the media branch. ffmpeg itself runs on the GitHub machine only and is not exercised here.
 */
const fs = require('fs');
const path = require('path');
const YAML = require('yaml');
const { frameTime, planThumbs, indexText, isWebp } = require('../build.cjs');

const entry = (slug) => ({ dark: `v2/${slug}-dark.mp4`, light: `v2/${slug}-light.mp4`, cues: `v2/${slug}.json`, seconds: 20 });
const plan = (over = {}) => planThumbs({
  manifest: { exercises: { 'leg-press': entry('leg-press') } },
  overrides: {},
  cuesOf: () => ({ setup: [0, 5], execution: [5, 13], watch: [13, 20] }),
  blobOf: (p) => `blob:${p}`,
  state: {},
  exists: () => true,
  ...over,
});

test('the moment: an override, else three quarters through the execution, else the midpoint', () => {
  expect(frameTime({ cues: { execution: [5, 13] }, seconds: 20 })).toBe(11);
  expect(frameTime({ override: 7.5, cues: { execution: [5, 13] }, seconds: 20 })).toBe(7.5);
  expect(frameTime({ cues: null, seconds: 20 })).toBe(10);
  expect(() => frameTime({ override: 21, seconds: 20 })).toThrow();
  expect(() => frameTime({ cues: null })).toThrow();
});

test('one still per theme under the app\'s key; a second run skips it until its video, moment or file changes', () => {
  const { jobs } = plan();
  expect(jobs.map((j) => [j.key, j.out, j.skip])).toEqual([
    ['leg-press-dark', 'thumbs/leg-press-dark.webp', false], ['leg-press-light', 'thumbs/leg-press-light.webp', false],
  ]);
  const state = Object.fromEntries(jobs.map((j) => [j.key, j.from]));
  const skips = (over) => plan({ state, ...over }).jobs.map((j) => j.skip);
  expect(skips()).toEqual([true, true]);
  expect(skips({ blobOf: (p) => (p.includes('dark') ? 'new' : `blob:${p}`) })).toEqual([false, true]);
  expect(skips({ overrides: { 'leg-press': 6 } })).toEqual([false, false]);
  expect(skips({ exists: (p) => !p.includes('light') })).toEqual([true, false]);
});

test('a missing video is a named problem and an override for an unknown exercise stops the run', () => {
  expect(plan({ blobOf: (p) => (p.includes('light') ? undefined : 'b') }).problems).toEqual([expect.stringContaining('leg-press: the light video')]);
  expect(() => plan({ overrides: { typo: 3 } })).toThrow('typo');
});

test('the index is valid JSON the app accepts, and a cut-off picture is not a WebP', () => {
  expect(JSON.parse(indexText({ b: { dark: '1', light: '2' }, a: { dark: '3', light: '4' } }))).toEqual({
    version: 1, size: 160, count: 2, thumbs: { a: { dark: '3', light: '4' }, b: { dark: '1', light: '2' } },
  });
  const whole = Buffer.alloc(40);
  whole.write('RIFF', 0, 'latin1'); whole.writeUInt32LE(32, 4); whole.write('WEBP', 8, 'latin1');
  expect(isWebp(whole)).toBe(true);
  expect(isWebp(whole.subarray(0, 30))).toBe(false);
  expect(isWebp(Buffer.alloc(0))).toBe(false);
});

test('the workflow is manual, runs from main and pushes only to exercise-loops, never by force', () => {
  const text = fs.readFileSync(path.resolve(__dirname, '../../../.github/workflows/exercise-thumbnails.yml'), 'utf8');
  const doc = YAML.parse(text);
  expect(Object.keys(doc.on)).toEqual(['workflow_dispatch']);
  expect(doc.jobs.stills.if).toContain("github.ref == 'refs/heads/main'");
  expect(text.match(/git push.*/g)).toEqual(['git push origin HEAD:refs/heads/exercise-loops']);
  expect(text.match(/git add.*/g)).toEqual(['git add thumbs thumbs.json']);
});
