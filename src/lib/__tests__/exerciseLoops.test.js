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
      files.set(to, url.split('?')[0].endsWith('.json') ? '{"setup":[0,4.83],"execution":[4.83,15.03],"watch":[15.03,26.6]}' : 'bytes');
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

// Founder ruling 2026-12-24: a review note is his own note about the film and never hides it.
test('an entry with a review note still plays', async () => {
  load(2, video({ review: 'check the grip' }));
  expect(await lib.ensureLoop(EX, 'dark')).not.toBeNull();
  expect(await lib.getDemonstration(EX, 'dark')).not.toBeNull();
});

test('a step owns its start and not its end', () => {
  load(2, video());
  const cues = { setup: [0, 4.83], execution: [4.83, 15.03], watch: [15.03, 26.6] };
  expect([0, 4.82, 4.83, 15.02, 15.03, 26.59, 26.6, -1].map((s) => lib.stepAt(cues, s)))
    .toEqual(['setup', 'setup', 'execution', 'execution', 'watch', 'watch', null, null]);
  expect(lib.stepAt(null, 1)).toBeNull();
});

// One exercise can be rendered again without every other file being fetched again: its entry carries its own
// revision. The manifest's version stays as it is; a bump there is a new name for every file.
describe('a per-exercise revision', () => {
  const cached = () => [...FS.__files.keys()].filter((f) => !f.endsWith('manifest.json')).sort();

  test('an entry with no revision keeps the file names it always had', async () => {
    load(2, video());
    await lib.ensureLoop(EX, 'dark');
    const slug = lib.loopSlug(EX.name);
    expect(cached()).toEqual([`/cache/exercise-loops/${slug}--cues--2--v2_a.json`, `/cache/exercise-loops/${slug}--dark--2--v2_a-dark.mp4`].sort());
    expect(downloads()).toEqual(['/v2/a-dark.mp4', '/v2/a.json']);
  });

  test('a revision is a new file, fetched once, and the file it replaces is removed', async () => {
    load(2, video());
    await lib.ensureLoop(EX, 'dark');
    const before = cached();
    // The same paths, rendered again: only the entry's revision moves.
    const exercises = { [lib.loopSlug(EX.name)]: video({ rev: 3 }) };
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ version: 2, exercises }) }));
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + lib.MANIFEST_TTL_MS + 1000);
    FS.downloadAsync.mockClear();
    expect(await lib.ensureLoop(EX, 'dark')).toBeTruthy();
    expect(downloads()).toEqual(['/v2/a-dark.mp4?rev=3', '/v2/a.json?rev=3']);
    const after = cached();
    expect(after).toHaveLength(2);
    expect(after.every((f) => f.includes('--2--r3--'))).toBe(true);
    expect(after.some((f) => before.includes(f))).toBe(false);
    expect((await lib.getDemonstration(EX, 'dark')).cues).toEqual(expect.objectContaining({ watch: [15.03, 26.6] }));
    // Held now: nothing is fetched a second time.
    FS.downloadAsync.mockClear();
    await lib.ensureLoop(EX, 'dark');
    expect(downloads()).toEqual([]);
    Date.now.mockRestore();
  });

  test('a revision that is not a positive whole number is no revision', async () => {
    for (const rev of [0, -1, 1.5, '2', null, {}]) {
      load(2, video({ rev }));
      // eslint-disable-next-line no-await-in-loop
      await lib.ensureLoop(EX, 'dark');
      expect(downloads()).toEqual(['/v2/a-dark.mp4', '/v2/a.json']);
      expect(cached().every((f) => !f.includes('--r'))).toBe(true);
    }
  });
});

// Files replaced on the branch under the same names, with no `rev` in the manifest.
describe('a file replaced without a manifest revision', () => {
  test('is asked for again by a new address, and the old copy is removed', async () => {
    load(2, video());
    const old = '/cache/exercise-loops/hanging-leg-raise--dark--2--v2_a-dark.mp4';
    FS.__files.set(old, 'old bytes');
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ version: 2, exercises: { 'hanging-leg-raise': video() } }) }));
    expect(await lib.ensureLoop({ name: 'Hanging Leg Raise' }, 'dark')).toMatch(/--2--r1--v2_a-dark\.mp4$/);
    expect(downloads()).toEqual(['/v2/a-dark.mp4?rev=1', '/v2/a.json?rev=1']);
    expect(FS.__files.has(old)).toBe(false);
  });

  test('every listed name is a built-in exercise, so none is a typo', () => {
    load(2, video());
    const slugs = new Set([...CORPUS_BY_NAME.values()].map((e) => lib.loopSlug(e.name)));
    expect([...lib.REPLACED_WITHOUT_REV].filter((s) => !slugs.has(s))).toEqual([]);
  });

  test('a manifest revision still counts on top', async () => {
    load(2, video());
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ version: 2, exercises: { 'sissy-squat': video({ rev: 1 }) } }) }));
    await lib.ensureLoop({ name: 'Sissy Squat' }, 'dark');
    expect(downloads()).toEqual(['/v2/a-dark.mp4?rev=2', '/v2/a.json?rev=2']);
  });
});

// Owner 2026-12-24: the Guide video vanished when sound was turned on, and a failure also deleted a file that played.
describe('loopFailureStep: a video that fails is put back before it is given up on', () => {
  test('replay first, then fetch the file again, then the still', () => {
    expect([1, 2, 3, 4].map((n) => lib.loopFailureStep(n, false))).toEqual(['replay', 'refetch', 'giveUp', 'giveUp']);
  });
  test('offline a held file is never thrown away', () => {
    expect([1, 2, 3].map((n) => lib.loopFailureStep(n, true))).toEqual(['replay', 'giveUp', 'giveUp']);
  });
});
