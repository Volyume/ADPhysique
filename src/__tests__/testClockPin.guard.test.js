/**
 * Pins the test clock helper and the suites that depend on it (LOC-948,
 * LOC-855 piece 16a).
 *
 * Why: the three HomeScreen suites read Date.now() and new Date() with no pin,
 * and the first one to mount the screen loaded its whole module graph inside a
 * 20 s test. On a cold transform cache under load that test timed out, its
 * unfinished act() overlapped the next test's, and 65 of 86 tests failed on a
 * Saturday although none of them depends on the weekday. The ShareCard suite
 * raced a real 350 ms debounce against a flush and failed the same way under
 * load. This guard keeps the helper honest and the four suites on it.
 *
 * The same cold-load cause was live in every suite that requires a screen
 * inside a test; the scan that keeps it out is in mountGuards.test.js.
 */
const fs = require('fs');
const path = require('path');
const { pinClock, DEFAULT_PIN } = require('./helpers/pinClock');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

describe('pinClock', () => {
  const RealDate = Date;
  const saved = process.env.TEST_CLOCK_NOW;
  afterEach(() => {
    global.Date = RealDate;
    if (saved === undefined) delete process.env.TEST_CLOCK_NOW; else process.env.TEST_CLOCK_NOW = saved;
  });

  test('starts the clock at the pinned instant and keeps it moving', async () => {
    delete process.env.TEST_CLOCK_NOW;
    const restore = pinClock('2026-12-05T12:00:00+00:00'); // a Saturday
    const first = Date.now();
    expect(Math.abs(first - RealDate.parse('2026-12-05T12:00:00+00:00'))).toBeLessThan(1000);
    expect(new Date().getUTCDay()).toBe(6);
    await new Promise((r) => setTimeout(r, 15));
    expect(Date.now()).toBeGreaterThan(first);
    restore();
    expect(Date).toBe(RealDate);
  });

  test('TEST_CLOCK_NOW overrides the pin, so one command can sweep the weekdays', () => {
    process.env.TEST_CLOCK_NOW = '2026-12-01T12:00:00+00:00'; // a Tuesday
    pinClock('2026-12-05T12:00:00+00:00');
    expect(new Date().getUTCDay()).toBe(2);
  });

  test('dates built from arguments are untouched, and earlier dates still count as Dates', () => {
    const before = new RealDate(2020, 0, 1);
    pinClock();
    expect(new Date(2020, 0, 1).getTime()).toBe(before.getTime());
    expect(before instanceof Date).toBe(true);
    expect(new Date() instanceof RealDate).toBe(true);
  });

  test('the default pin is a Wednesday midday, away from a week start and midnight', () => {
    const d = new RealDate(DEFAULT_PIN);
    expect(d.getUTCDay()).toBe(3);
    expect(d.getUTCHours()).toBe(12);
  });

  test('a pin that cannot be read fails loudly', () => {
    expect(() => pinClock('not a date')).toThrow(/cannot read/);
  });
});

describe('the suites that were flaky stay deterministic', () => {
  test.each([
    'HomeScreen.stateMatrix',
    'HomeScreen.redesign',
    'HomeScreen.d231Today',
  ])('%s pins the clock and loads the screen outside any test budget', (name) => {
    const src = read(`screens/__tests__/${name}.test.js`);
    expect(src).toMatch(/require\('\.\.\/\.\.\/__tests__\/helpers\/pinClock'\)/);
    expect(src).toMatch(/const restoreClock = pinClock\(\)/);
    expect(src).toMatch(/^preloadModuleGraph\(require\.resolve\('\.\.\/HomeScreen'\)\);$/m);
    // The pin must come before the first read of the clock at module level.
    expect(src.indexOf('pinClock()')).toBeLessThan(src.search(/\bDate\.now\(\)\s*-\s*\d/));
  });

  test.each([
    'videoAudit',
    'videoAudit2',
    'video',
    'filmNowAnywhere',
    'cleanupAndPolish',
  ])('ShareCardScreen.%s holds timers instead of racing the 350 ms tone debounce', (name) => {
    const src = read(`screens/__tests__/ShareCardScreen.${name}.test.js`);
    expect(src).toMatch(/beforeEach\(\(\) => \{[\s\S]{0,400}jest\.useFakeTimers\(/);
    expect(src).toMatch(/async function settleTone\(\) \{\s*await TestRenderer\.act\(async \(\) => \{ jest\.advanceTimersByTime\(/);
    expect(src).not.toMatch(/new Promise\(\(r\) => setTimeout\(r, \d+\)\)/);
  });
});
