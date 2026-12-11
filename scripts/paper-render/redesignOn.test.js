/**
 * The harness's test-only way to draw the redesign (LOC-742): with
 * PAPER_RENDER_REDESIGN=1 jest.config.js maps the imports of `lib/redesign` to
 * redesignOn.js (the flag on) for that run only. Pins that the mapping exists
 * only for that variable, catches exactly the imports the app makes, and that
 * the harness never edits the real flag in src (whatever value it has: it was
 * false while the redesign was built and is true since 4.0.0, LOC-852, so no
 * test here pins a value of the app's flag; the harness's own reader,
 * registry.readRedesignFlag(), is the one thing that must read it).
 * Run with the harness config (scripts/paper-render/jest.config.js).
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { readRedesignFlag } = require('./registry');

const ROOT = path.resolve(__dirname, '..', '..');
const configWith = (value) => {
  const saved = process.env.PAPER_RENDER_REDESIGN;
  if (value === undefined) delete process.env.PAPER_RENDER_REDESIGN; else process.env.PAPER_RENDER_REDESIGN = value;
  jest.resetModules();
  try { return require('./jest.config.js'); } finally {
    if (saved === undefined) delete process.env.PAPER_RENDER_REDESIGN; else process.env.PAPER_RENDER_REDESIGN = saved;
  }
};
const redesignKeys = (cfg) => Object.keys(cfg.moduleNameMapper).filter((k) => /redesign\$$/.test(k));

describe('PAPER_RENDER_REDESIGN', () => {
  test('unset or anything but 1: nothing is mapped, the real flag decides', () => {
    expect(redesignKeys(configWith(undefined))).toEqual([]);
    expect(redesignKeys(configWith('0'))).toEqual([]);
    expect(redesignKeys(configWith(''))).toEqual([]);
  });

  test('1: the imports the app makes of lib/redesign go to the stand-in, and nothing else does', () => {
    const cfg = configWith('1');
    const keys = redesignKeys(cfg);
    expect(keys).toHaveLength(1);
    const re = new RegExp(keys[0]);
    for (const imp of ['../lib/redesign', '../../lib/redesign', './lib/redesign', '../../../src/lib/redesign', '../redesign']) expect(re.test(imp)).toBe(true);
    for (const imp of ['../lib/redesignTokens', '../lib/format', 'redesign', '../styles/theme']) expect(re.test(imp)).toBe(false);
    expect(cfg.moduleNameMapper[keys[0]]).toBe(path.join(__dirname, 'redesignOn.js'));
  });

  test('every import of the real flag anywhere in src is caught, from inside lib/ as well as outside it (LOC-816)', () => {
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    const re = new RegExp(configWith('1') && require('./redesignOn.js').IMPORT_PATTERN);
    const realFlag = path.join(ROOT, 'src/lib/redesign.js');
    let seen = 0;
    for (const f of walk(path.join(ROOT, 'src')).filter((n) => n.endsWith('.js') && !n.includes('__tests__'))) {
      for (const m of fs.readFileSync(f, 'utf8').matchAll(/from '(\.{1,2}\/[^']*redesign)'/g)) {
        seen += 1;
        // It resolves to the real flag file, and the pattern catches it.
        expect(path.resolve(path.dirname(f), m[1]) + '.js').toBe(realFlag);
        expect(re.test(m[1])).toBe(true);
      }
    }
    expect(seen).toBeGreaterThan(8);
  });

  test('the stand-in is the flag on; the harness reads the shipped flag whatever its value and never edits it', () => {
    expect(require('./redesignOn.js').REDESIGN_ENABLED).toBe(true);
    // The harness's own reader parses the real declaration to a boolean (its unset-variable branch), whichever value src has.
    const saved = process.env.PAPER_RENDER_REDESIGN;
    delete process.env.PAPER_RENDER_REDESIGN;
    try {
      const declared = /export const REDESIGN_ENABLED = (true|false);/.exec(fs.readFileSync(path.join(ROOT, 'src/lib/redesign.js'), 'utf8'));
      expect(declared).not.toBeNull();
      expect(readRedesignFlag()).toBe(declared[1] === 'true');
    } finally {
      if (saved !== undefined) process.env.PAPER_RENDER_REDESIGN = saved;
    }
    for (const f of fs.readdirSync(__dirname).filter((n) => n.endsWith('.js') && n !== 'redesignOn.test.js')) {
      expect(fs.readFileSync(path.join(__dirname, f), 'utf8')).not.toMatch(/writeFileSync\([^)]*redesign\.js/);
    }
  });

  test('nothing in src imports the stand-in', () => {
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    for (const f of walk(path.join(ROOT, 'src')).filter((n) => n.endsWith('.js') && !n.includes('__tests__'))) {
      expect(fs.readFileSync(f, 'utf8')).not.toMatch(/redesignOn/);
    }
  });
});
