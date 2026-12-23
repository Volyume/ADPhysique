#!/usr/bin/env node
/**
 * jest-run.cjs: run Jest and fail the run if any test file left work going
 * after it finished.
 *
 * Jest reports that with one of two messages. Run in one process (GitHub's
 * test job) it also sets the exit code to 1; run across workers (the default,
 * and what `npm test` does on a laptop) it prints the message and exits 0.
 * That difference is how the test job stayed red on GitHub from 2026-10-01
 * while every local run looked green. This wrapper makes the two agree:
 * either message fails the run, wherever it is run, and the files Jest named
 * are listed at the end.
 *
 * `jest.afterEnv.js` is the other half: it closes what a test file left open,
 * so these messages should not appear at all. This is the check that they
 * stay gone.
 *
 * Use: node scripts/jest-run.cjs [any jest arguments]
 */
const { spawn } = require('node:child_process');

const LATE = [
  /Cannot log after tests are done/,
  /after the Jest environment has been torn down/,
];
const FROM = /torn down\. From (\S+?)\.?$/;

/** Count the late-work messages in a block of Jest output and collect the files Jest named. Pure. */
function scanOutput(text) {
  let late = 0;
  const files = new Set();
  for (const line of String(text || '').split('\n')) {
    if (!LATE.some((re) => re.test(line))) continue;
    late += 1;
    const m = FROM.exec(line.trim());
    if (m) files.add(m[1]);
  }
  return { late, files: [...files].sort() };
}

/** The wrapper's exit code: Jest's own failure wins; a clean Jest exit with late work is 1. Pure. */
function exitCodeFor({ jestCode, signal = null, late = 0 }) {
  if (signal || jestCode == null) return 1;
  if (jestCode !== 0) return jestCode;
  return late > 0 ? 1 : 0;
}

function main() {
  const jestBin = require.resolve('jest/bin/jest');
  const child = spawn(process.execPath, [jestBin, ...process.argv.slice(2)], {
    stdio: ['inherit', 'pipe', 'pipe'],
    env: process.env,
  });
  let late = 0;
  const files = new Set();
  let tail = '';
  const take = (chunk, out) => {
    out.write(chunk);
    const text = tail + chunk.toString('utf8');
    const cut = text.lastIndexOf('\n');
    if (cut < 0) { tail = text; return; }
    tail = text.slice(cut + 1);
    const found = scanOutput(text.slice(0, cut));
    late += found.late;
    found.files.forEach((f) => files.add(f));
  };
  child.stdout.on('data', (c) => take(c, process.stdout));
  child.stderr.on('data', (c) => take(c, process.stderr));
  child.on('close', (jestCode, signal) => {
    const last = scanOutput(tail);
    late += last.late;
    last.files.forEach((f) => files.add(f));
    if (late > 0) {
      process.stderr.write(`\njest-run: ${late} message${late === 1 ? '' : 's'} from work that outlived its test file. `
        + 'Every test may have passed, but the run fails: unmount what the test mounts and wait for what it starts.\n');
      if (files.size) process.stderr.write(`Files named by Jest:\n${[...files].sort().map((f) => `  ${f}`).join('\n')}\n`);
    }
    process.exit(exitCodeFor({ jestCode, signal, late }));
  });
}

if (require.main === module) main();

module.exports = { scanOutput, exitCodeFor };
