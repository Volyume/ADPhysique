/**
 * LOC-873 (F-386): a paper-render run removes only the PNGs of its own set. Run
 * with the harness's own config (it is invisible to `npm test`):
 *   npx jest --config scripts/paper-render/jest.config.js scripts/paper-render/outputClean.test.js
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setOf, ownedPngs, cleanOwnedOutput } = require('./outputClean');

describe('which set a PNG belongs to', () => {
  test.each([
    ['001-HomeScreen.png', ''],
    ['012-SettingsScreen-light.png', '-light'],
    ['012-SettingsScreen-fs2.png', '-fs2'],
    ['012-SettingsScreen-fs1_3.png', '-fs1_3'],
    ['012-SettingsScreen-fs2-w360.png', '-fs2-w360'],
    ['040-RecapStory-month.png', ''], // a screen's own variant is not a run suffix
    ['040-RecapStory-month-hc.png', '-hc'],
  ])('%s is in the %j set', (name, set) => {
    expect(setOf(name)).toBe(set);
  });
});

describe('cleanOwnedOutput', () => {
  const make = (files) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-clean-'));
    for (const f of files) { const p = path.join(dir, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, 'x'); }
    return dir;
  };
  const left = (dir) => fs.readdirSync(dir).sort();

  test('a default run removes the default PNGs, welcome/ and store/, and leaves the variant sets and other files', () => {
    const dir = make(['001-HomeScreen.png', '001-HomeScreen-fs2.png', '002-A-light.png', 'notes.txt', 'welcome/today.jpg', 'store/play/01.png', 'reference/home.json']);
    expect(cleanOwnedOutput(dir, '').sort()).toEqual(['001-HomeScreen.png', 'store/', 'welcome/']);
    expect(left(dir)).toEqual(['001-HomeScreen-fs2.png', '002-A-light.png', 'notes.txt', 'reference']);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('a 2.0x run removes only the -fs2 PNGs: the 412 set beside it survives', () => {
    const dir = make(['001-HomeScreen.png', '001-HomeScreen-fs2.png', '002-A-fs2.png', 'welcome/today.jpg']);
    expect(cleanOwnedOutput(dir, '-fs2').sort()).toEqual(['001-HomeScreen-fs2.png', '002-A-fs2.png']);
    expect(left(dir)).toEqual(['001-HomeScreen.png', 'welcome']);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('a stale PNG of the run\'s own set is still removed (a screen that no longer mounts leaves no picture)', () => {
    const dir = make(['014-GoneScreen.png']);
    cleanOwnedOutput(dir, '');
    expect(left(dir)).toEqual([]);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('the old wipe is what this replaces (a deliberately broken comparison)', () => {
    const dir = make(['001-HomeScreen.png', '001-HomeScreen-fs2.png', 'mine.txt']);
    fs.rmSync(dir, { recursive: true, force: true }); // what shoot.js used to do to its folder
    expect(fs.existsSync(dir)).toBe(false);
  });

  test('ownedPngs ignores non-PNG files', () => {
    expect(ownedPngs(['a.png', 'a.txt', 'b-fs2.png', 'index.html'], '')).toEqual(['a.png']);
  });
});
