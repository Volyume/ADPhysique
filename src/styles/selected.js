/**
 * selected: the one way a chosen option looks (LOC-861 piece 4, F-322).
 *
 * The register found three grammars for "selected" (amber tint and border, ink
 * border, tint plus outline plus tick) and colour alone carrying it for
 * colour-blind lifters. The approved design has one: the chosen label turns
 * SemiBold ink and carries a mark that is not a colour (the amber bar under a
 * switch segment, a tick on a chip or a card). This file is that rule for the
 * boxed choices (Chip, OptionCard, ScalePicker); SegmentedControl already draws
 * the bar form and is the other half of the same rule.
 *
 * Owner order 19 Dec 2026: a chosen box is a THIN edge (1 px, amber in dark, ink in light) with the faint
 * amber wash, never a heavy fill; the edge is a second cue, never the only one: the label weight and the
 * tick differ without any colour.
 * The box keeps its size either way, so choosing never moves the neighbours:
 * the caller passes the padding it draws the box with (`pad`), and each side's
 * padding gives up exactly the edge it has (1 px, chosen or not), so edge plus
 * padding is the same on every side. It is
 * returned as paddingHorizontal and paddingVertical because a box that sets
 * those (Chip, ScalePicker) would otherwise beat a plain `padding` (React
 * Native lets the edge-specific padding win whatever the order), which is
 * the defect the first review found.
 */
import { redesignTokens, withAlpha, alpha } from './theme';

/**
 * @param {{ colors: Record<string,string>, redesign?: boolean }} t useTheme()
 * @param {boolean} selected
 * @param {{ horizontal?: number, vertical?: number }} [pad] the padding the box is drawn with
 * @returns {{ box: object, label: object, tick: boolean, labelRole: 'label'|'labelStrong' }}
 */
export function selectedChoice(t, selected, pad = {}) {
  const c = t.colors;
  // Owner order 19 Dec 2026: a chosen box is a thin (1 px) edge, the faint tint and the tick, never a heavy
  // fill. Dark: the amber edge (3:1 on every dark surface) over the barest amber wash (the named `ghost` stop, 8%). Light:
  // amber on white is only 2:1, so the edge is the ink and the wash is the light palette's own `markerTint`.
  // The edge is 1 px for every box, chosen or not, so nothing moves; the unchosen box is the quiet outline with no fill, so it takes the panel or page it sits on.
  const dark = t.resolvedTheme === 'dark';
  // Light, chosen only (lead ruling, light/large-text audit T-002): the ink edge is 2 px so a chosen box reads at a
  // glance against the 1 px outline of its neighbours (the 3:1 edge colour alone was quiet on a white page). The
  // box still never changes size: the padding gives up exactly the edge it has, 2 px chosen, 1 px not. Dark is as before.
  const edge = !dark && selected ? 2 : 1;
  return {
    box: {
      borderRadius: redesignTokens.round.button,
      borderWidth: edge,
      paddingHorizontal: Math.max(0, (pad.horizontal || 0) - edge),
      paddingVertical: Math.max(0, (pad.vertical || 0) - edge),
      borderColor: selected ? (dark ? c.marker : c.textPrimary) : c.border,
      // Round 8 (lead ruling, 2026-12-20): in light an unchosen box is a CONTROL on white (the page's own paper) with the 3:1
      // outline, so on a grey panel it reads crisper than its container; dark keeps the transparent box as before.
      backgroundColor: selected ? (dark ? withAlpha(c.marker, alpha.ghost) : c.markerTint) : (dark ? 'transparent' : c.background),
    },
    label: { color: c.textPrimary },
    tick: !!selected,
    labelRole: selected ? 'labelStrong' : 'label',
  };
}

/**
 * selectedRow: the same chosen look for an option that is a ROW of a panel (split from its neighbours by the panel's own
 * hairline) and not a free-standing box (round 5, LP-002). The chosen row takes the accent edge and the tint of
 * `selectedChoice`, drawn a little inside the panel so the edge does not touch the panel's own; the unchosen rows have the
 * same edge in no colour, so choosing never moves a word. The row bleeds `bleed` past the panel's padding and pads back
 * by the same amount (less the edge), so the text stays where the panel's padding put it.
 * @param {{ colors: Record<string,string>, resolvedTheme?: string }} t useTheme()
 * @param {boolean} selected
 * @param {{ vertical?: number, bleed?: number }} [pad]
 */
export function selectedRow(t, selected, pad = {}) {
  const c = t.colors;
  const dark = t.resolvedTheme === 'dark';
  const edge = dark ? 1 : 2;
  const bleed = pad.bleed || 0;
  return {
    marginHorizontal: -bleed,
    paddingHorizontal: Math.max(0, bleed - edge),
    paddingVertical: Math.max(0, (pad.vertical || 0) - edge),
    borderRadius: redesignTokens.round.button,
    borderWidth: edge,
    borderColor: selected ? (dark ? c.marker : c.textPrimary) : 'transparent',
    backgroundColor: selected ? (dark ? withAlpha(c.marker, alpha.ghost) : c.markerTint) : 'transparent',
  };
}
