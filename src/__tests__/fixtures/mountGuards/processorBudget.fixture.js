/**
 * Run only by mountGuards.test.js, in a child Jest process (the file name
 * does not match the test pattern). It installs the screen-mount processor
 * budget at 200 ms and runs three tests: one that burns more processor time
 * than that (must fail with the budget named), one that stays under it, and
 * one that brings its own budget through createCommitCounter (exempt from
 * the suite-wide one, as the seven measured tests are).
 */
const { installProcessorBudget, createCommitCounter } = require('../../mountGuards');

installProcessorBudget(200);

const burn = (ms) => {
  const start = process.cpuUsage();
  let spin = 0;
  for (;;) {
    const used = process.cpuUsage(start);
    if ((used.user + used.system) / 1000 > ms) return spin;
    spin += 1;
  }
};

test('burns more processor time than the budget', () => {
  expect(burn(400)).toBeGreaterThan(0);
});

test('stays under the budget', () => {
  expect(burn(20)).toBeGreaterThan(0);
});

test('brings its own budget', () => {
  const counter = createCommitCounter({ label: 'Own', perTap: 2, mountAllowance: 20, cpuBudgetMs: 10_000 });
  expect(burn(400)).toBeGreaterThan(0);
  expect(counter.cpuMs()).toBeLessThanOrEqual(counter.cpuBudgetMs);
});
