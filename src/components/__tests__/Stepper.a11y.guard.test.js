/**
 * AX-15 (launch accessibility audit, 2026-07-12) found the shared compact
 * Stepper's +/- buttons drawn at 30x34dp, below the 44dp minimum touch target,
 * and made up the difference with a default 8dp hit slop plus `padding: 8` on
 * the row (RN clips a hit slop to the parent's own bounds, so the row had to
 * make room for it).
 *
 * F-028 (LOC-870) replaces that: the compact buttons are DRAWN at 48x48dp
 * (`touchTarget.minimum`), so the target no longer depends on a hit slop and
 * the row needs no padding. The bordered pill is gone (a borderless `surface`
 * fill, the design system's panel). This suite pins the new rule at source
 * level; the render-level maths is in inputs.test.js. Rewritten from the AX-15
 * pins (COMPACT_HIT_SLOP, `padding: 8`, a 30x34 box), which pinned the thing
 * F-028 replaces: the intent (a compact stepper that is easy to hit) is kept
 * and now met by size, not by slop.
 */
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'Stepper.js'), 'utf8');

describe('Stepper compact buttons are drawn at the 48dp touch minimum (F-028, replacing AX-15)', () => {
  test('the compact button box is touchTarget.minimum wide and tall, not 30x34', () => {
    expect(src).toMatch(/btnCompact:\s*\{\s*\n\s*width:\s*touchTarget\.minimum,\s*\n\s*height:\s*touchTarget\.minimum,/);
    expect(src).not.toMatch(/width:\s*30,/);
    expect(src).not.toMatch(/height:\s*34,/);
  });

  test('no default hit slop stands in for size: a caller\'s own hitSlop passes through, harmlessly', () => {
    expect(src).not.toContain('COMPACT_HIT_SLOP');
    expect(src).toMatch(/const effectiveHitSlop = hitSlop;/);
    const hitSlopUses = src.match(/hitSlop=\{effectiveHitSlop\}/g) || [];
    expect(hitSlopUses.length).toBe(2); // decrease button + increase button
  });

  test('the compact row is a borderless surface fill with no padding to make room for a hit slop', () => {
    const rowCompact = src.match(/rowCompact:\s*\{[\s\S]*?\n\s*\},/);
    expect(rowCompact).toBeTruthy();
    // The default fill is the `surface` token; only the light redesign draws the paper fill with its one outline.
    expect(rowCompact[0]).toMatch(/backgroundColor:\s*t\.colors\.surface\b/);
    expect(rowCompact[0]).not.toMatch(/padding/);
    const beforeLightRedesign = rowCompact[0].split(/\.\.\.\(t\.redesign/)[0];
    expect(beforeLightRedesign).not.toMatch(/borderWidth|borderColor/);
  });

  test('the value is a numeral role, not a hand-set weight', () => {
    expect(src).toMatch(/\.\.\.t\.type\.numBody,/);
    expect(src).not.toMatch(/fontWeight\b|fontFamily\.bold/);
  });
});
