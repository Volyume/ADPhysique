/**
 * ArchetypePicker: the training style cards a not-competing person chooses
 * from (founder ruling 2026-10-19). Each card is the style's name, a compact
 * muscle map filled from the rulebook's own tiers (strong for priority
 * muscles, light for maintenance), and one plain line about the training.
 * A muscle map, never a body to aim for: the cards show training emphasis
 * only. Two columns, one at large text sizes. Nothing is pre-selected; the
 * caller decides whether a choice is required.
 */
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Text from './Text';
import PressableCard from './PressableCard';
import Icon from './Icon';
import BodyDiagramHeatmap from './BodyDiagramHeatmap';
import { spacing, radius, withAlpha, alpha } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { stackAtFontScale } from '../hooks/useStackAtLargeText';
import { ARCHETYPE_OPTIONS, archetypeEmphasis, archetypeEmphasisLabel } from '../lib/trainingArchetypes';
import { textWidth } from '../lib/textWidth';
import { fontFamily } from '../styles/fontFamily';

// Redesigned path (LOC-742 Step 8, review item 62): the half-width card's own
// padding and border, in dp, taken off its width to find the room a title has.
// Audit #104: a half card now grows to fill exactly half the grid less the gap,
// so the right column meets the panel's inner edge. The words keep the 8 inset:
// at 12 the longest whole title no longer fits a half card at 412 and the rule
// above drops the grid to one column.
// Design round 3 (2026-12-20, X-045): the visible title of a card is one line at 360; the one name that wraps there is shortened on the
// card only ("Upper-body density" is "Upper density"). The full name stays the spoken label and every other surface's name.
const CARD_TITLES = { upper_density: 'Upper density' };
// Design round 4 (2026-12-20, Z-007 onboarding cards): "Also known as ..." is not drawn on the card (three lines at most); it stays in the card's spoken label.
// Design round 4 (2026-12-20, X-047/ArchetypePicker): the full descriptions ran past three lines on the half-width cards and were cut
// mid-sentence ("with one leg d..."). The card prints these shorter lines (each fits three lines at 360); the spoken label and
// every other surface keep the full description.
const CARD_BLURBS = {
  balanced: 'Every muscle trained evenly. The all-round plan.',
  v_taper: 'More back and shoulder work for width. One leg day.',
  x_frame: 'Shoulders, back and legs all at priority.',
  upper_density: 'Chest and back two or three times a week. One leg day.',
  powerbuilder: 'Heavy lifts at 3 to 6 reps, with size work around them.',
  minimalist: 'Each muscle at its weekly minimum, for shorter sessions.',
};
const cardDescription = (d, value) => CARD_BLURBS[value] || String(d).replace(/\s*Also known as [^.]*\.?\s*$/i, '');
const CARD_CHROME = 2 * (spacing.sm + 1);

/**
 * True when the longest style title, drawn at the size and text scale in
 * force, is wider than the inside of a half-width card, so a word would be cut
 * ("Powerbuilder" at 360 wide). Pure; the width is the grid's own.
 * @param {number} gridWidth
 * @param {number} titleSize the title's drawn size at scale 1
 * @param {number} fontScale
 */
export function titlesNeedOneColumn(gridWidth, titleSize, fontScale) {
  const room = (gridWidth - spacing.sm) / 2 - CARD_CHROME;
  const size = titleSize * Math.max(1, fontScale || 1);
  return ARCHETYPE_OPTIONS.some((o) => textWidth(o.label, size) > room);
}

export default function ArchetypePicker({ value = null, onChange, error = null }) {
  const t = useTheme();
  const live = buildLiveStyles(t);
  const { fontScale } = useWindowDimensions();
  // At large text (the one switch, hooks/useStackAtLargeText.js) the cards stack to one column.
  // Design audit r8 V-163: two columns at every width (a long title wraps whole inside its card); only large text stacks.
  const oneColumn = stackAtFontScale(fontScale);

  return (
    <View style={styles.wrap} accessibilityRole="radiogroup">
      {/* The error sits ABOVE the cards. The four cards are taller than a phone screen, and a step that scrolls to
          this group on a missed answer left the error under them, out of view (emulator pass, 2026-12-23). */}
      {error ? <Text style={[styles.error, live.error]} accessibilityRole="alert">{error}</Text> : null}
      <View style={styles.grid}>
        {ARCHETYPE_OPTIONS.map((opt) => {
          const selected = value === opt.value;
          const emphasis = archetypeEmphasis(opt.value);
          const paint = Object.fromEntries(Object.entries(emphasis).map(([m, e]) => [m, {
            color: e === 'priority' ? t.colors.primary : withAlpha(t.colors.primary, alpha.mid),
          }]));
          return (
            <PressableCard
              key={opt.value}
              onPress={() => onChange && onChange(opt.value)}
              style={[styles.card, live.card, oneColumn ? styles.cardFull : styles.cardHalf, selected && [styles.cardSelected, live.cardSelected]]}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${opt.label}. ${opt.description} ${archetypeEmphasisLabel(opt.value)}`}
              testID={`archetype-${opt.value}`}
            >
              <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                {selected ? (
                  // Kit selected grammar: a tick that is not a colour, as well as the heavier edge.
                  <View style={styles.tick} testID="archetype-selected-tick">
                    <Icon name="check" role="control" color={t.colors.textPrimary} />
                  </View>
                ) : null}
                <BodyDiagramHeatmap compact volumeByMuscle={paint} />
                <Text style={[styles.name, live.name]}>{CARD_TITLES[opt.value] || opt.label}</Text>
                <Text style={[styles.desc, live.desc]} numberOfLines={3} ellipsizeMode="tail">{cardDescription(opt.description, opt.value)}</Text>
              </View>
            </PressableCard>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  card: { borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, gap: spacing.xs },
  cardHalf: { width: '48%', flexGrow: 1 },
  cardFull: { width: '100%' },
  cardSelected: { borderWidth: 2 },
  tick: { position: 'absolute', top: 0, right: 0, zIndex: 1 },
  name: { marginTop: spacing.xs },
  desc: {},
  error: {},
});

function buildLiveStyles(t) {
  return {
    card: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    cardSelected: { borderColor: t.colors.primary, backgroundColor: withAlpha(t.colors.primary, alpha.ghost) },
    // Design audit r13 W-040: the title is the 13 px label in its semibold face (one line at 360: "Upper-body density"),
    // the line under it the 13 px small body (the kit's floor for copy that runs to a sentence), never the 11 px caption.
    name: { ...t.type.label, fontFamily: fontFamily.semibold, color: t.colors.textPrimary },
    desc: { ...t.type.bodySm, color: t.colors.textSecondary },
    error: { ...t.type.bodySm, color: t.colors.error },
  };
}
