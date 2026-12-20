/**
 * Owner order 19 Dec 2026: the chosen box (styles/selected.js) is a thin edge, the faint wash and the tick, and a
 * disabled filled Button is the quiet track surface with the muted ink. What this pins, in BOTH palettes:
 *   - the chosen box's edge clears 3:1 on the page, the panel and the raised surface it can sit on, and its label
 *     ink clears 4.5:1 on the wash laid over each of them;
 *   - the unchosen box is the outline (3:1) with no fill of its own;
 *   - a disabled filled Button's label clears 4.5:1 on its quiet surface, and that surface is not the enabled fill.
 */
import { resolveTheme, withAlpha, alpha } from '../theme';
import { selectedChoice } from '../selected';

const rgb = (c) => {
  if (c.startsWith('#')) return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return c.match(/[\d.]+/g).slice(0, 3).map(Number);
};
const over = (fg, bg) => {
  const m = fg.match(/[\d.]+/g);
  const a = fg.startsWith('rgba') ? Number(m[3]) : 1;
  const f = rgb(fg); const b = rgb(bg);
  return `#${f.map((v, i) => Math.round(v * a + b[i] * (1 - a)).toString(16).padStart(2, '0')).join('')}`;
};
const lum = (c) => { const [r, g, b] = rgb(c).map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

for (const appearance of ['dark', 'light']) {
  describe(`${appearance} palette`, () => {
    const t = resolveTheme({ appearance });
    const c = t.colors;
    const grounds = ['background', 'surface', 'surface2'];

    test('the chosen box: thin edge, 3:1 boundary, 4.5:1 label on its wash, on every ground it can sit on', () => {
      const on = selectedChoice(t, true, { horizontal: 12, vertical: 8 }).box;
      // Lead ruling (light audit T-002): the chosen box's ink edge is 2 px in light so it reads at a glance; dark stays 1 px.
      expect(on.borderWidth).toBe(appearance === 'dark' ? 1 : 2);
      for (const g of grounds) {
        expect(contrast(on.borderColor, c[g])).toBeGreaterThanOrEqual(3);
        const wash = over(on.backgroundColor, c[g]);
        expect(contrast(c.textPrimary, wash)).toBeGreaterThanOrEqual(4.5);
      }
    });

    test('the unchosen box is the outline with no fill', () => {
      const off = selectedChoice(t, false, { horizontal: 12, vertical: 8 }).box;
      expect(off.borderWidth).toBe(1);
      // RE-PINNED 2026-12-20 (round 8): in light the unchosen box is a control on white (the page paper); dark stays transparent.
      expect(off.backgroundColor).toBe(appearance === 'dark' ? 'transparent' : c.background);
      for (const g of grounds) expect(contrast(off.borderColor, c[g])).toBeGreaterThanOrEqual(3);
    });

    test('the dark wash is the named ghost stop, never a heavy fill', () => {
      const on = selectedChoice(t, true).box;
      if (appearance === 'dark') expect(on.backgroundColor).toBe(withAlpha(c.marker, alpha.ghost));
      else expect(on.backgroundColor).toBe(c.markerTint);
    });

    test('a disabled filled Button: secondary ink at 4.5:1 on the track surface, which is not the enabled fill', () => {
      expect(contrast(c.textSecondary, c.surface3)).toBeGreaterThanOrEqual(4.5);
      expect(c.surface3).not.toBe(c.primaryFill);
    });
  });
}
