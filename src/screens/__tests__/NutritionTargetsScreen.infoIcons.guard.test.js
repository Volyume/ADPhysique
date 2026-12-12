/**
 * NutritionTargetsScreen.infoIcons.guard.test.js
 *
 * LOC-868 (F-195): the two info icons on Nutrition Targets ("About protein target
 * guidelines", "About splitting protein across the day") were 16 and 14 dp glyphs
 * in a TouchableOpacity with a 10 dp hitSlop, a 36 dp touch area. They are `Press`
 * controls now: the glyph keeps its size and place, `visual` grows the touch area
 * to the 48 dp minimum through hitSlopFor, and each keeps its spoken label.
 *
 * LOC-1027 (CEO ruling, 11 Dec 2026): the guard pinned a literal 14, which went stale when
 * LOC-865 moved the glyph onto the shared `<Icon role="inline">`. The contract is that
 * `visual` equals the size the shared inline role draws, so the expected value is read
 * from the Icon role table and the Press must draw that role.
 */
import fs from 'fs';
import path from 'path';
import { hitSlopFor } from '../../components/Press';
import { ICON_ROLES } from '../../components/Icon';

const INLINE = ICON_ROLES.inline;

const SRC = fs.readFileSync(path.join(__dirname, '..', 'NutritionTargetsScreen.js'), 'utf8');

const pressFor = (label) => {
  const at = SRC.indexOf(`label="${label}"`);
  expect(at).toBeGreaterThan(0);
  const start = SRC.lastIndexOf('<Press', at);
  return SRC.slice(start, SRC.indexOf('</Press>', at));
};

describe.each([
  ['About protein target guidelines', INLINE],
  ['About splitting protein across the day', INLINE],
])('%s', (label, glyph) => {
  test('is a Press whose drawn size plus hit slop is at least 48 dp, label kept', () => {
    const block = pressFor(label);
    expect(block).toContain(`visual={${glyph}}`);
    expect(block).toContain('role="inline"');
    expect(block).not.toContain('TouchableOpacity');
    const slop = hitSlopFor(glyph);
    expect(glyph + slop.left + slop.right).toBeGreaterThanOrEqual(48);
    expect(glyph + slop.top + slop.bottom).toBeGreaterThanOrEqual(48);
  });
  test('no TouchableOpacity wraps it any more', () => {
    expect(SRC).not.toMatch(new RegExp(`TouchableOpacity[^>]*[\\s\\S]{0,200}accessibilityLabel="${label}"`));
  });
});
