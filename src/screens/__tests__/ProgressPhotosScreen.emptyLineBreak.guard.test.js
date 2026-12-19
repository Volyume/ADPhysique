/**
 * Pins the empty Progress photos state's paragraph break. A JSX attribute
 * string does not read escapes, so `text="...\n\n..."` showed a literal
 * "\n\n" on the phone (found in the 2026-10-23 screen renders). The text must
 * be a JS string expression so the break is real.
 */
import fs from 'fs';
import path from 'path';

const SRC = fs.readFileSync(path.join(__dirname, '..', 'ProgressPhotosScreen.js'), 'utf8');

describe('Progress photos empty state', () => {
  test('LOC-867 (F-114): the empty state does not set photos against the scale ("cannot tell muscle from water")', () => {
    expect(SRC).not.toMatch(/cannot tell muscle from water/);
  });

  // RE-PINNED (layout/copy, design audit r8 V-074): the duplicate empty block ("No saved photos yet" repeating the intro
  // line) is removed; the empty page is the intro, "Add your first set" and the private note. What stays pinned is that no
  // attribute string carries a literal backslash-n.
  test('no text attribute carries a literal backslash-n, and the duplicate empty block is gone', () => {
    expect(SRC).not.toContain('Add front, back and side photos to start.');
    expect(SRC).not.toMatch(/text="[^"]*\\n/);
  });
});
