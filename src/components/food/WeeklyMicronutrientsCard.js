/**
 * WeeklyMicronutrientsCard.js — Ultimate-Audit item 16 (MN-1), D22 ruling
 * (docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md, "D22 —
 * Items 15 and 16 rulings", 16b: "FOOD INSIGHTS weekly average secondary").
 *
 * Renders on FoodInsightsScreen (registered ungated since D137; this card adds
 * no gate of its own, so it sits behind exactly the same access rule as the
 * rest of that screen). Shows the 7-DAY
 * average per-day intake for whichever micronutrients clear the COVERAGE
 * FLOOR defined and documented in `src/lib/food/micronutrientCoverage.js`
 * (`computeWeeklyMicronutrientAverages`, `WEEKLY_COVERAGE_FLOOR`): at least
 * half the window's total logged energy must come from foods with a known
 * value for a nutrient before it is shown at all. A nutrient below the floor
 * is omitted, never displayed as a misleadingly low average.
 *
 * Register (item-16-micronutrients-scoping.md §5, femaleNutritionAwareness.js
 * precedent): awareness, not a target. No colour-coding, no red/deficiency
 * states, no supplement suggestions, no per-day view, no NRV percentage here
 * (deliberately quieter than the per-food detail sheet — this mirrors the
 * plain "value + unit/day" convention this exact screen already uses for its
 * macro-level Averages card, so the two sit consistently side by
 * side). Never fed to the coaching engine (no import here reaches
 * nutritionEngine.js / weeklyCoach.js / coachApply.js or any other engine
 * module — display layer only).
 *
 * 2026-12-24: sugars and salt sit in the same list under the same rules (the
 * coverage floor, a weekly average, no limit, no reference figure beside them:
 * their UK reference intakes are maximums, which this card never states).
 */
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import { colors, fontSize, spacing, type, redesignTokens } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import Card from '../Card';
import SectionLabel from '../SectionLabel';
import Type from '../Type';
import LabelValueRow from '../LabelValueRow';
import { SkeletonRow } from '../Skeleton';
import { getFoodEntriesForRange } from '../../lib/food/db';
import { resolveFoodRefs } from '../../lib/food/sources/localCache';
import { MICRONUTRIENTS } from '../../lib/food/micronutrients';
import {
  computeWeeklyMicronutrientAverages, computeWeeklyLabelAverages, LABEL_NUTRIENTS,
} from '../../lib/food/micronutrientCoverage';
import { logError } from '../../lib/errorLog';
import { plural } from '../../lib/displayFormat';

/**
 * @param userId      current user id, or null/undefined while signed out
 * @param startDate   yyyy-mm-dd, first day of the fixed 7-day window
 * @param endDate     yyyy-mm-dd, last day of the fixed 7-day window
 * @param showSugar   the person's own Display setting for the sugars line
 * @param showSalt    the same for the salt line (both govern the food sheet too)
 */
export default function WeeklyMicronutrientsCard({ userId, startDate, endDate, showSugar = true, showSalt = true }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  // { averages, labelAverages, loggedDays, hasEntries } | null
  const [result, setResult] = useState(null);
  // Stale-response guard (same idiom as the deleted diary panel / DiaryScreen's
  // loadGuardRef): a window-selector change elsewhere on this screen, or a
  // fast re-focus, must never let a slower earlier resolve clobber a newer one.
  const loadTokenRef = useRef(0);

  const load = useCallback(async () => {
    const token = ++loadTokenRef.current;
    if (!userId) {
      setResult(null);
      setError(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(false);
    try {
      const rawEntries = await getFoodEntriesForRange(userId, startDate, endDate);
      // Planned-but-unconfirmed scaffolding (is_planned=1) is not food the
      // user has actually eaten yet; excluded the same way the rollup is
      // (db.js recomputeRollup: "AND is_planned = 0").
      const entries = (rawEntries || []).filter((e) => !e.is_planned);
      const loggedDayKeys = new Set(entries.map((e) => e.entry_date));
      // D230 R17: every entry's food in ONE batched read (the resolver the
      // Diary uses, D138), not one round trip per entry. An unresolvable ref
      // maps to null in the Map and reads as {} here, as before.
      const foods = entries.length > 0
        ? await resolveFoodRefs(userId, entries.map((e) => e.food_ref))
        : new Map();
      const items = entries.map((e) => ({
        kcal: e.kcal,
        grams: e.quantity_g,
        food: foods.get(String(e.food_ref)) || {},
      }));
      if (loadTokenRef.current !== token) return; // superseded, drop
      const averages = computeWeeklyMicronutrientAverages(items, loggedDayKeys.size);
      const labelAverages = computeWeeklyLabelAverages(items, loggedDayKeys.size);
      setResult({ averages, labelAverages, loggedDays: loggedDayKeys.size, hasEntries: entries.length > 0 });
    } catch (e) {
      if (loadTokenRef.current !== token) return;
      logError('WeeklyMicronutrientsCard.load', e, { userId });
      setError(true);
    } finally {
      if (loadTokenRef.current === token) setLoading(false);
    }
  }, [userId, startDate, endDate]);

  useEffect(() => { load(); }, [load]);

  const included = result ? MICRONUTRIENTS.filter((n) => result.averages[n.key]?.included) : [];
  const includedVitamins = included.filter((n) => n.group === 'vitamin');
  const includedMinerals = included.filter((n) => n.group === 'mineral');

  const labelShown = { sugars: showSugar, salt: showSalt };
  const includedLabel = result
    ? LABEL_NUTRIENTS.filter((n) => labelShown[n.key] && result.labelAverages[n.key]?.included) : [];

  return (
    <>
      <SectionLabel heading variant="title" style={styles.sectionLabelSpacing}>Vitamins and minerals</SectionLabel>
      <Card style={styles.card}>
        {loading ? (
          <View accessibilityLabel="Loading vitamins and minerals">
            <SkeletonRow />
            <SkeletonRow />
          </View>
        ) : error ? (
          <Text style={[styles.emptyText, live.emptyText]}>Your vitamins and minerals did not load. Try again in a moment.</Text>
        ) : !result?.hasEntries ? (
          <Text style={[styles.emptyText, live.emptyText]}>
            Log food across the week to see a picture build here.
          </Text>
        ) : included.length + includedLabel.length === 0 ? (
          <Text style={[styles.emptyText, live.emptyText]}>
            Not enough foods with known values yet to show an average.
          </Text>
        ) : (
          <>
            <Text style={[styles.introText, live.introText]}>
              A rough picture from the foods with known values. Gaps mean unknown, not zero.
            </Text>
            {includedVitamins.length ? (
              <>
                <SectionLabel inPanel style={styles.groupLabelSpacer}>Vitamins</SectionLabel>
                {includedVitamins.map((n) => (
                  <WeeklyRow key={n.key} nutrient={n} avg={result.averages[n.key].avgPerDay} />
                ))}
              </>
            ) : null}
            {includedMinerals.length ? (
              <>
                <SectionLabel inPanel style={styles.groupLabelSpacer}>Minerals</SectionLabel>
                {includedMinerals.map((n) => (
                  <WeeklyRow key={n.key} nutrient={n} avg={result.averages[n.key].avgPerDay} />
                ))}
              </>
            ) : null}
            {includedLabel.length ? (
              <>
                <SectionLabel inPanel style={styles.groupLabelSpacer}>Sugars and salt</SectionLabel>
                {includedLabel.map((n) => (
                  <WeeklyRow key={n.key} nutrient={n} avg={result.labelAverages[n.key].avgPerDay} />
                ))}
              </>
            ) : null}
            <Type role="detailSmall" tone="muted" style={styles.cardFootnote}>
              {`Average over ${result.loggedDays} ${plural(result.loggedDays, 'day')} logged this week.`}
            </Type>
          </>
        )}
      </Card>
    </>
  );
}

// F-011, F-221: the shared label and value row, not a local copy. The label wraps whole
// words and, at 1.3x text and over, the value drops under it, so the longer
// names ("Pantothenic acid (B5)") never run past the panel at large text.
function WeeklyRow({ nutrient, avg }) {
  return (
    <LabelValueRow
      label={nutrient.label}
      value={`${avg} ${nutrient.unit}/day`}
      accessibilityLabel={`${nutrient.label}, ${avg} ${nutrient.unit} a day on average`}
    />
  );
}

const styles = StyleSheet.create({
  // Design audit 2026-12-19 (round 2): the section heading every other Trends block uses (the 18 title, not the
  // muted eyebrow), on the kit rhythm: 24 from the block above, 12 to its panel. The empty line starts on the
  // panel's text edge, as the other blocks' empty lines do, instead of centred in a padded box.
  sectionLabelSpacing: { marginTop: redesignTokens.space.sectionGap, marginBottom: redesignTokens.space.headingGap },
  card: {},
  emptyText: {
    color: colors.textMuted, fontSize: fontSize.sm,
  },
  introText: { ...type.bodySm, color: colors.textSecondary, marginBottom: spacing.sm },
  groupLabelSpacer: { marginTop: spacing.md, marginBottom: spacing.xs },
  cardFootnote: { marginTop: spacing.md },
});

// CP-10 theming batch (component sweep, 2026-07-10): live override for the
// frozen `styles` block above, same "frozen base + live override" pattern as
// BillingPeriodSelector.js's buildLiveStyles. sectionLabelSpacing/card/
// groupLabelSpacer have no colour tokens.
function buildLiveStyles(t) {
  return {
    emptyText: { color: t.colors.textMuted },
    introText: { color: t.colors.textSecondary },
  };
}
