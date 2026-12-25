import { View, StyleSheet, TouchableOpacity } from 'react-native';
import Text from './Text';
import { fontWeight, spacing, radius, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { annualSavingsPct } from '../lib/payments/catalogue';
import { themedStyles } from '../hooks/useThemedStyles';

const DEFAULT_ORDER = ['annual', 'monthly'];
const PRICE_LOADING = '\u2026';

export default function BillingPeriodSelector({
  value,
  onChange,
  monthlyPrice,
  annualPrice,
  disabled = false,
  order = DEFAULT_ORDER,
  style,
}) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  const savingsPct = annualSavingsPct();
  const prices = { annual: annualPrice, monthly: monthlyPrice };

  return (
    <View style={[styles.row, style]}>
      {order.map((period) => {
        const selected = value === period;
        const isAnnual = period === 'annual';
        const label = isAnnual ? 'Annual' : 'Monthly';
        const price = prices[period] ?? PRICE_LOADING;
        const accessibilityLabel = isAnnual
          ? (annualPrice ? `Annual, ${annualPrice}, save ${savingsPct} per cent` : `Annual, save ${savingsPct} per cent`)
          : (monthlyPrice ? `Monthly, ${monthlyPrice}` : 'Monthly');
        return (
          <TouchableOpacity
            key={period}
            style={[styles.button, selected && styles.buttonActive]}
            onPress={() => onChange(period)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled }}
            accessibilityLabel={accessibilityLabel}
          >
            {isAnnual ? (
              <View style={styles.saveBadge}>
                <Text style={styles.saveBadgeText}>Save {savingsPct}%</Text>
              </View>
            ) : null}
            <Text style={[styles.label, selected && styles.textActive]}>{label}</Text>
            <Text style={[styles.price, selected && styles.textActive]}>{price}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    row: { flexDirection: 'row', gap: spacing.md },
    button: {
      flex: 1,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
      alignItems: 'center',
      gap: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    buttonActive: { borderColor: t.colors.primary, backgroundColor: t.colors.primaryBg },
    label: {
      fontSize: t.fontSize.sm,
      fontFamily: fontFamily.semibold,
      fontWeight: fontWeight.semibold,
      color: t.colors.textSecondary,
    },
    price: {
      fontSize: t.fontSize.md,
      fontFamily: fontFamily.bold,
      fontWeight: fontWeight.bold,
      color: t.colors.textPrimary,
    },
    textActive: { color: t.colors.primary },
    saveBadge: {
      position: 'absolute',
      top: -9,
      alignSelf: 'center',
      borderRadius: radius.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: 1,
      backgroundColor: t.colors.primaryFill,
    },
    saveBadgeText: {
      fontSize: t.fontSize.micro,
      fontFamily: fontFamily.heavy,
      fontWeight: fontWeight.black,
      color: t.colors.onPrimary,
    },
  });
}


