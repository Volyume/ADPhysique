/**
 * Processor-time budgets for tests (LOC-873, F-377, F-360; the owner's ruling
 * on LOC-894, 3 Dec 2026).
 *
 * A test that asserts "this takes under N ms" with `Date.now()` or
 * `performance.now()` measures the shared server, not the code: the same work
 * took 574 and 704 ms on a busy machine and a few ms on an idle one
 * (exerciseFuzzySearch, LOC-399). `process.cpuUsage()` counts the time THIS
 * process spent on a processor (its JavaScript thread and its own background
 * threads, garbage collection among them) and nothing another process spent,
 * so a ceiling on it stays a ceiling on the code. The same helper is what
 * mountGuards.js uses for the screen-mount budgets.
 *
 * The ceiling is never raised to make a test pass under load: it is the figure
 * the test always had, now measured in the unit that does not move with load.
 * `src/__tests__/wallClockBudget.guard.test.js` fails any test that goes back
 * to subtracting two clock readings.
 */

/** Processor milliseconds (user + system) this process has used since `since`. */
function cpuMsSince(since) {
  const used = process.cpuUsage(since);
  return (used.user + used.system) / 1000;
}

/**
 * Runs `fn` and returns what it returned with the processor time it took.
 * @template T
 * @param {() => T} fn
 * @returns {{ result: T, cpuMs: number }}
 */
function measureCpu(fn) {
  const since = process.cpuUsage();
  const result = fn();
  return { result, cpuMs: cpuMsSince(since) };
}

/** Same, for an async function. */
async function measureCpuAsync(fn) {
  const since = process.cpuUsage();
  const result = await fn();
  return { result, cpuMs: cpuMsSince(since) };
}

/**
 * The processor time of the BEST of `repeats` runs of `fn`, with the result of
 * the last run. A single reading of a 5 to 20 ms operation is dominated by what
 * the process's other threads happen to do inside the window (a garbage
 * collection, a JIT compile): the same call read 5 ms and 30 ms back to back on
 * an idle core. The minimum of a few runs is the cost of the operation itself,
 * the figure a ceiling is meant to bound, and it does not move with load.
 * `fn` must be safe to run repeatedly (a read, a pure function).
 * @template T
 * @param {() => T} fn
 * @param {number} [repeats]
 * @returns {{ result: T, cpuMs: number }}
 */
function measureCpuBest(fn, repeats = 5) {
  let best = Infinity;
  let result;
  for (let i = 0; i < repeats; i += 1) {
    const m = measureCpu(fn);
    result = m.result;
    if (m.cpuMs < best) best = m.cpuMs;
  }
  return { result, cpuMs: best };
}

module.exports = { cpuMsSince, measureCpu, measureCpuAsync, measureCpuBest };
