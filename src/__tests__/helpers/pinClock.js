/**
 * Test clock pin (LOC-948, LOC-855 piece 16a).
 *
 * A screen suite that reads `Date.now()` or `new Date()` without a pin sees a
 * different day, week and time of day on every run, so it can fail on a
 * weekend or at a day boundary for reasons that have nothing to do with the
 * code under test. `pinClock` sets the clock to one fixed instant and keeps it
 * moving at the real rate from there.
 *
 * It moves with real time on purpose. Jest's fake timers hold the clock still
 * until ticked, which hands two writes in the same test the same timestamp
 * (preferences, swap scope) and clashes with suites that install their own
 * fake clock. An offset clock has neither problem.
 *
 * It offsets the real clock, so a process whose clock is set from outside (a
 * libfaketime job, if CI ever adds one: `main-ci.yml` runs plain
 * `npx jest --runInBand --ci` today) is ignored by a suite that pins. Such a
 * job would have to set TEST_CLOCK_NOW as well, which wins over every pin.
 *
 * The default instant is a Wednesday midday in UK winter time, well away from
 * a Monday week start and from midnight. A suite that depends on the day
 * passes it explicitly, and TEST_CLOCK_NOW (an ISO string with an offset)
 * overrides every pin so one command can sweep the whole week:
 *   TEST_CLOCK_NOW=2026-12-05T12:00:00+00:00 npx jest <files>
 */
const DEFAULT_PIN = '2026-12-02T12:00:00+00:00';

function pinClock(iso = DEFAULT_PIN) {
  const RealDate = Date;
  const wanted = process.env.TEST_CLOCK_NOW || iso;
  const target = RealDate.parse(wanted);
  if (Number.isNaN(target)) throw new Error(`pinClock: cannot read "${wanted}" as a date`);
  const offset = target - RealDate.now();

  class PinnedDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(RealDate.now() + offset);
      else super(...args);
    }
    static now() { return RealDate.now() + offset; }
  }
  // Dates made before the pin must still count as Dates.
  Object.defineProperty(PinnedDate, Symbol.hasInstance, { value: (o) => o instanceof RealDate });

  global.Date = PinnedDate;
  return () => { global.Date = RealDate; };
}

module.exports = { pinClock, DEFAULT_PIN };
