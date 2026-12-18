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
 * A chosen box also gets the heavier ink edge, but the edge is a second cue,
 * never the only one: the label weight and the tick differ without any colour.
 * The box keeps its size either way, so choosing never moves the neighbours:
 * the caller passes the padding it draws the box with (`pad`), and each side's
 * padding gives up exactly the edge it gains (a 2 px edge on the chosen, 1 px
 * on the others), so edge plus padding is the same on every side. It is
 * returned as paddingHorizontal and paddingVertical because a box that sets
 * those (Chip, ScalePicker) would otherwise beat a plain `padding` (React
 * Native lets the edge-specific padding win whatever the order), which is
 * the defect the first review found.
 */
import { redesignTokens } from './theme';

/**
 * @param {{ colors: Record<string,string>, redesign?: boolean }} t useTheme()
 * @param {boolean} selected
 * @param {{ horizontal?: number, vertical?: number }} [pad] the padding the box is drawn with
 * @returns {{ box: object, label: object, tick: boolean, labelRole: 'label'|'labelStrong' }}
 */
export function selectedChoice(t, selected, pad = {}) {
  const c = t.colors;
  // Graphite dark: a chosen box is the amber tint with a 1 px amber outline and off-white words (the same idiom as
  // the chosen "Estimated 1RM" chip); the edge stays 1 px for every box, so nothing moves. Light is unchanged.
  const dark = t.resolvedTheme === 'dark';
  const edge = selected && !dark ? 2 : 1;
  return {
    box: {
      borderRadius: redesignTokens.round.button,
      borderWidth: edge,
      paddingHorizontal: Math.max(0, (pad.horizontal || 0) - edge),
      paddingVertical: Math.max(0, (pad.vertical || 0) - edge),
      borderColor: selected ? (dark ? c.marker : c.textPrimary) : c.border,
      backgroundColor: selected ? (dark ? c.markerTint : c.surface) : c.background,
    },
    label: { color: c.textPrimary },
    tick: !!selected,
    labelRole: selected ? 'labelStrong' : 'label',
  };
}
