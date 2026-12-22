/**
 * exerciseLoops (D246, D248): manifest v1 and v2, path validation, what is
 * fetched and when, flagged entries and the cue boundaries.
 */
jest.mock('expo-file-system/legacy', () => {
  const files = new Map();
  return {
    __files: files,
    cacheDirectory: '/cache/',
    readAsStringAsync: jest.fn(async (f) => { if (!files.has(f)) throw new Error('none'); return files.get(f); }),
    writeAsStringAsync: jest.fn(async (f, v) => { files.set(f, v); }),
    makeDirectoryAsync: jest.fn(async () => {}),
    getInfoAsync: jest.fn(async (f) => ({ exists: files.has(f) })),
    deleteAsync: jest.fn(async (f) => { files.delete(f); }),
    moveAsync: jest.fn(async ({ from, to }) => { files.set(to, files.get(from)); files.delete(from); }),
    readDirectoryAsync: jest.fn(async (d) => [...files.keys()].filter((f) => f.startsWith(d)).map((f) => f.slice(d.length))),
    downloadAsync: jest.fn(async (url, to) => {
      files.set(to, url.endsWith('.json') ? '{"setup":[0,4.83],"execution":[4.83,15.03],"watch":[15.03,26.6]}' : 'bytes');
      return { status: 200 };
    }),
  };
});

const { CORPUS_BY_NAME } = require('../exerciseCorpus/index.js');

const NAMES = [...CORPUS_BY_NAME.values()].filter((e) => !e.retiredInto).slice(0, 2).map((e) => e.name);
const EX = { name: NAMES[0] };

const video = (extra) => ({
  kind: 'video', dark: 'v2/a-dark.mp4', light: 'v2/a-light.mp4', audio: 'v2/a.m4a', cues: 'v2/a.json', seconds: 26.6, review: null, ...extra,
});

let lib;
let FS;
function load(version, entry) {
  jest.resetModules();
  FS = require('expo-file-system/legacy');
  FS.__files.clear();
  lib = require('../exerciseLoops');
  const exercises = { [lib.loopSlug(EX.name)]: entry };
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ version, exercises }) }));
}
const downloads = () => FS.downloadAsync.mock.calls.map(([url]) => url.replace(lib.LOOPS_BASE_URL, ''));

test('a version 1 entry without kind is a silent loop', async () => {
  load(1, { dark: 'v1/a-dark.mp4', light: 'v1/a-light.mp4', seconds: 5.2, review: null });
  expect(await lib.ensureLoop(EX, 'dark')).toBeTruthy();
  expect(await lib.getDemonstration(EX, 'dark')).toMatchObject({ kind: 'loop', audioPath: null, cuesPath: null, cues: null, seconds: 5.2 });
  expect(downloads()).toEqual(['/v1/a-dark.mp4']);
});

test('a version 2 video fetches the video and cues, and the narration only when asked', async () => {
  load(2, video());
  await lib.ensureLoop(EX, 'light');
  expect(await lib.getDemonstration(EX, 'light')).toMatchObject({
    kind: 'video', audioPath: 'v2/a.m4a', cuesPath: 'v2/a.json', seconds: 26.6, cues: { watch: [15.03, 26.6] },
  });
  expect(downloads()).toEqual(['/v2/a-light.mp4', '/v2/a.json']);
  expect(await lib.ensureNarration(EX, 'light')).toMatch(/a\.m4a$/);
  await lib.ensureNarration(EX, 'light');
  expect(downloads().filter((u) => u.endsWith('.m4a'))).toEqual(['/v2/a.m4a']);
});

test('the Wi-Fi prefetch never takes audio', async () => {
  load(2, video());
  expect(await lib.prefetchLoops([EX], 'dark')).toBe(true);
  expect(downloads()).toEqual(['/v2/a-dark.mp4', '/v2/a.json']);
});

test('paths with a scheme, a parent step, another root or the wrong type are refused', async () => {
  for (const bad of ['https://x.test/a.mp4', 'v2/../a.mp4', 'v3/a.mp4', '/v2/a.mp4', 'v2/a.m4a']) {
    load(2, video({ dark: bad }));
    expect(await lib.ensureLoop(EX, 'dark')).toBeNull();
    expect(downloads()).toEqual([]);
  }
  load(2, video({ audio: 'v2/a.mp4', cues: 'https://x.test/a.json' }));
  await lib.ensureLoop(EX, 'dark');
  expect(await lib.getDemonstration(EX, 'dark')).toMatchObject({ audioPath: null, cuesPath: null });
  expect(await lib.ensureNarration(EX, 'dark')).toBeNull();
});

test('a flagged entry is hidden', async () => {
  load(2, video({ review: 'check the grip' }));
  expect(await lib.ensureLoop(EX, 'dark')).toBeNull();
  expect(await lib.getDemonstration(EX, 'dark')).toBeNull();
  expect(downloads()).toEqual([]);
});

test('a step owns its start and not its end', () => {
  load(2, video());
  const cues = { setup: [0, 4.83], execution: [4.83, 15.03], watch: [15.03, 26.6] };
  expect([0, 4.82, 4.83, 15.02, 15.03, 26.59, 26.6, -1].map((s) => lib.stepAt(cues, s)))
    .toEqual(['setup', 'setup', 'execution', 'execution', 'watch', 'watch', null, null]);
  expect(lib.stepAt(null, 1)).toBeNull();
});
