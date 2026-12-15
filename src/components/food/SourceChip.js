/**
 * SourceChip: small badge naming where a food's numbers came from.
 *
 * Spec: UI_FLOWS_LOCKED.md lines 18-28 (component list),
 *   line 99 ("Source chip on every result"),
 *   line 142 ("Source chip below" in food detail sheet).
 *
 * Source values match the foods.source CHECK constraint in
 * DATABASE_SCHEMA_LOCKED.md ('off', 'usda', 'cofid', 'user_ocr')
 * plus 'custom' for user-created entries from custom_foods, 'curated' for a
 * built-in staple and 'recipe' for one of the person's own recipes.
 *
 * D230 R15 (food level-up 2026-10-16): ONE source vocabulary across the food
 * area, matching FoodRow's SOURCE_LABEL word for word: "Food Facts", "CoFID",
 * "USDA", "From a label", "Yours", "Volyume", "Recipe". The chip used to say
 * "OFF", "OCR" and "Custom", and fell back to a raw key in capitals ("CURATE",
 * "RECIPE") for the two sources it had no name for. A source it does not know
 * now prints nothing at all, never a key.
 *
 * Wave-1 A6 (UK provenance): CoFID rows are UK government reference data,
 * so the cofid chip carries a quiet verified treatment (success-tinted
 * border + small checkmark, existing tokens only) and is paired with an
 * InfoTooltip that explains the acronym, matching how InfoTooltip sits
 * beside labels elsewhere (e.g. NutritionTargetsScreen).
 *
 * O18 (comprehension/trust audit 2026-08-06): every source now carries its
 * own InfoTooltip, not just CoFID -- a code like 'OFF' or 'OCR' is
 * unexplained jargon to a first-time user wherever it appears (this chip
 * shows one tap from every food row, in FoodDetailSheet). CoFID keeps its
 * existing verified visual treatment (checkmark + tinted border); the other
 * sources gain only the InfoTooltip, no visual change to the chip itself.
 */
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import Icon from '../Icon';
import InfoTooltip from '../InfoTooltip';
import { spacing, redesignTokens } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';

const LABELS = {
  off:      'Food Facts',
  cofid:    'CoFID',
  usda:     'USDA',
  user_ocr: 'From a label',
  custom:   'Yours',
  curated:  'Volyume',
  recipe:   'Recipe',
};

export const COFID_TOOLTIP =
  "CoFID is the UK government's food composition dataset. Values for generic foods come from it directly.";

// O18: one explanatory line per source, matching COFID_TOOLTIP's tone (plain,
// factual, British English, no em dash). Every value in LABELS above has an
// entry here so every source chip carries a tooltip.
const TOOLTIPS = {
  off: 'Open Food Facts, a community-maintained food database.',
  usda: 'USDA, the United States food-composition database.',
  cofid: COFID_TOOLTIP,
  user_ocr: 'Read from a photo of a food label. Check the numbers look right.',
  custom: 'A food you created yourself.',
  curated: "A basic food from Volyume's own list of everyday staples.",
  recipe: 'A recipe you built yourself.',
};

// LOC-1119 (R143): the amount sheet states the source as one muted sentence, as the approved
// frame does ("Volyume. A basic food from ..."). Same label and same gloss as the chip and its
// tooltip, so the point-of-use explanation is unchanged; an unknown source prints nothing.
export function sourceLine(source) {
  const label = LABELS[source];
  if (!label) return null;
  const gloss = TOOLTIPS[source];
  return gloss ? `${label}. ${gloss}` : label;
}

// LOC-865 (F-321, F-008): the chip is a borderless grey tag, not a bordered box. The CoFID
// "verified" treatment is its tick, which is a shape and not a colour.
export default function SourceChip({ source }) {
  const t = useTheme();
  // An unknown source prints nothing: no raw key in capitals, ever.
  const label = LABELS[source];
  if (!label) return null;
  const isCofid = source === 'cofid';
  const tooltipText = TOOLTIPS[source] ?? null;
  const chip = (
    <View
      style={[styles.chip, { backgroundColor: t.colors.surface }]}
      accessibilityLabel={isCofid ? 'Source: CoFID, UK government food data' : `Source: ${label}`}
    >
      {isCofid ? (
        <View style={styles.tick}>
          <Icon name="checkmark-circle" role="inline" color={t.colors.success} />
        </View>
      ) : null}
      <Type role="detailSmall" tone="muted" numberOfLines={1}>{label}</Type>
    </View>
  );
  if (!tooltipText) return chip;
  return (
    <View style={styles.verifiedRow}>
      {chip}
      <InfoTooltip size={12} text={tooltipText} />
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: redesignTokens.round.secondary,
    alignSelf: 'flex-start',
  },
  tick: { marginRight: spacing.xxs },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
  },
});
