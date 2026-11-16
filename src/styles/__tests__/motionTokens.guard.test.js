/**
 * A-07: every `motion.<name>` the app reads must exist in the `motion` table.
 * `motion.fast` never did, so four onboarding fades (the plan-generation
 * card's stage rows and its payoff crossfade) got `duration: undefined` and
 * ran at React Native's 500 ms default. This scans every non-test source file
 * and fails on any reference to a name the table does not have, so the same
 * mistake cannot recur anywhere. The last test pins the four fixed sites to
 * the durations the D147 spec names (200 ms row treatment, 220 ms crossfade).
 */
const fs = require('fs');
const path = require('path');
const { motion } = require('../theme');

const SRC_ROOT = path.join(__dirname, '..', '..');

function sourceFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      sourceFiles(full, out);
    } else if (/\.js$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('motion tokens', () => {
  test('every motion.<name> read in src exists in the motion table', () => {
    const known = new Set(Object.keys(motion));
    const missing = [];
    for (const file of sourceFiles(SRC_ROOT)) {
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        // (?<![\w-]) skips file names such as coverage-02-motion.md in comments.
        for (const m of line.matchAll(/(?<![\w-])motion\.([A-Za-z_]\w*)/g)) {
          if (!known.has(m[1])) missing.push(`${path.relative(SRC_ROOT, file)}:${i + 1} motion.${m[1]}`);
        }
      });
    }
    expect(missing).toEqual([]);
  });

  test('the duration tokens the onboarding card needs are real numbers', () => {
    expect(motion.state).toBe(200);
    expect(motion.exit).toBe(220);
    expect(motion.fast).toBeUndefined();
  });

  test('the four plan-card fades use them, not an undefined duration', () => {
    const src = fs.readFileSync(path.join(SRC_ROOT, 'screens', 'ProOnboardingScreen.js'), 'utf8');
    expect(src).not.toMatch(/duration: motion\.fast/);
    expect(src.match(/duration: motion\.state, useNativeDriver: true/g)).toHaveLength(2);
    expect(src.match(/duration: motion\.exit(, delay: 80)?, useNativeDriver: true/g)).toHaveLength(2);
  });
});
