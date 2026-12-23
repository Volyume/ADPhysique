/**
 * TierComparisonStrip
 *
 * Pricing-comparison strip used by the paywall and Subscription
 * management surfaces. Two columns side-by-side in the 2-tier model:
 * Free on the left, Pro on the right (Pro highlighted). Below each
 * price, the three differences that matter.
 *
 * Three differences only, adding a fourth row was rejected at
 * design lock ("list length kills conversion").
 *
 * Pricing comes from src/lib/payments/catalogue.js so the displayed
 * numbers always match the SKU the buy CTA will purchase.
 */
import { View, StyleSheet, Pressable } from 'react-native';
import Text from './Text';
import { spacing, radius, fontWeight, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { usePlayPrices } from '../lib/payments/usePlayPrices';
import { themedStyles } from '../hooks/useThemedStyles';

// Three-row content for the 2-tier model. Free on the left (the lesser
// tier), Pro on the right (the fuller, paid tier). Each row names a real,
// shipped, Pro-gated differentiator. The rows were rewritten by the
// 2026-06-21 audit, which also removed an unverified "90 days history" gate.
// Comment corrected 2026-08-10 (Campaign 4 docs-truth): it used to justify
// the rewrite by saying "Peak Week and block planning" and "Photos and coach
// handover" did not exist. Both DO exist now, so that reasoning must not be
// reused as an argument against naming them. The coach handover report is
// live (src/lib/coachReport.js, offered on SettingsDataScreen), and progress
// photos are live and Pro-gated. The three rows below are still accurate;
// only their old rationale was stale.
const COMPARISON_ROWS = [
  { free: 'Workout logging',      pro: 'Food diary, macros & barcode' },
  { free: 'Create your own plans', pro: 'Division-specific plans' },
  { free: 'Progress stats',       pro: 'Weekly Coach decisions' },
];

export default function TierComparisonStrip({
  pricingWindow = 'monthly',  // billing period now ('monthly' | 'annual'); legacy name
  highlighted = 'pro',   // 'free' | 'pro', which column gets the amber outline
  onPickPro,             // optional: makes the Pro column tappable
}) {
  // C-2 / PLAY-002: localised store price. priceFor returns null until the
  // active store responds; the Pro column shows a short placeholder, never a
  // hardcoded price.
  const priceFor = usePlayPrices();
  // CP-10 theming tail (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);

  const FreeColumn = (
    <View
      style={[
        styles.col,
        highlighted === 'free' && styles.colHighlighted,
      ]}
    >
      <Text style={styles.colHeader}>Free</Text>
      {/* C5-P8-01 (D96): this slot rendered a hardcoded "£0" beside the Pro
          column's store-localised price, so a user in Ireland or the US read
          "£0" next to "$4.99" - a currency the app does not charge in,
          undermining the price it does. PLAY-002's own rule (catalogue.js)
          forbids exactly this. The tier word carries the same meaning with
          no currency at all. No price, product ID or purchase path is
          touched. */}
      <Text style={styles.colPrice}>Free</Text>
      {/* COMP-007: empty cadence spacer keeps Free's rows aligned with Pro's
          (only Pro shows a real "per year/month" line). */}
      <Text style={styles.colCadence}> </Text>
      {COMPARISON_ROWS.map((row, i) => (
        <Text key={`free-${i}`} style={styles.rowText} numberOfLines={2}>
          {row.free}
        </Text>
      ))}
    </View>
  );

  // The label carries what the column shows (name, price, cadence, the three rows): a bare
  // "Pro plan" would hide the price and the comparison from a screen reader (LOC-873).
  const proPrice = priceFor('pro', pricingWindow);
  const proLabel = [
    'Pro plan',
    proPrice ? `${proPrice} ${pricingWindow === 'annual' ? 'per year' : 'per month'}` : null,
    ...COMPARISON_ROWS.map((row) => row.pro),
  ].filter(Boolean).join('. ');

  const ProColumn = (
    <Pressable accessibilityRole="button"
      accessibilityLabel={proLabel}
      onPress={onPickPro}
      disabled={!onPickPro}
      style={({ pressed }) => [
        styles.col,
        highlighted === 'pro' && styles.colHighlighted,
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={styles.colHeader}>Pro</Text>
      <Text style={styles.colPrice}>{proPrice ?? '…'}</Text>
      {/* COMP-007: cadence suffix so the annual price isn't misread as monthly. */}
      <Text style={styles.colCadence}>{pricingWindow === 'annual' ? 'per year' : 'per month'}</Text>
      {COMPARISON_ROWS.map((row, i) => (
        <Text key={`pro-${i}`} style={styles.rowText} numberOfLines={2}>
          {row.pro}
        </Text>
      ))}
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      {FreeColumn}
      {ProColumn}
    </View>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    wrap: {
      flexDirection: 'row',
      gap: spacing.md,
      width: '100%',
    },
    col: {
      flex: 1,
      borderRadius: radius.lg,
      padding: spacing.lg,
      borderWidth: 2,
      backgroundColor: t.colors.surface,
      borderColor: t.colors.border,
    },
    colHighlighted: { borderColor: t.colors.primary, backgroundColor: t.colors.primaryBg },
    colHeader: {
      fontSize: t.fontSize.lg,
      fontFamily: fontFamily.semibold,
      fontWeight: fontWeight.semibold,
      marginBottom: spacing.xs,
      color: t.colors.textPrimary,
    },
    colPrice: {
      fontSize: t.fontSize.xxl,
      fontFamily: fontFamily.semibold,
      fontWeight: fontWeight.semibold,
      color: t.colors.textPrimary,
    },
    colCadence: { ...t.type.caption, marginBottom: spacing.md, color: t.colors.textMuted },
    rowText: { ...t.type.bodySm, marginBottom: spacing.sm, color: t.colors.textSecondary },
  });
}


