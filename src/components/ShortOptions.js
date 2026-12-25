/**
 * "Short on time": the versions of today's workout to choose between (lib/shortOnTime.js). One list with two doors, the
 * pre-workout sheet (SessionIntentSheet) and the logger's More, "Shorten workout" (ShortOnTimeSheet below), so the two
 * can never offer different things.
 */
import { View, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Text from './Text';
import BottomSheet from './BottomSheet';
import PressableCard from './PressableCard';
import { colors, spacing, radius, type } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import * as haptics from '../lib/haptics';

/** `selected` is the option chosen, null for the full workout, undefined for neither. `onSelect` gets the same. */
export default function ShortOptions({ fullMinutes, options, selected, onSelect }) {
  const t = useTheme();
  const card = { backgroundColor: t.colors.surface2 ?? t.colors.background, borderColor: t.colors.border };
  const label = { ...t.type.bodyStrong, color: t.colors.textPrimary };
  const sub = { ...t.type.caption, color: t.colors.textSecondary };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="How much time you have" style={styles.group}>
      <Text style={[styles.heading, { ...t.type.overline, color: t.colors.textSecondary }]}>Short on time</Text>
      {[null, ...options].map((opt) => {
        const checked = selected === opt;
        const title = opt ? `About ${opt.minutes} minutes` : `Full workout, about ${fullMinutes} minutes`;
        const detail = opt ? opt.detail : 'Everything planned for today.';
        return (
          <PressableCard
            key={opt?.key ?? 'full'}
            style={[styles.option, card, checked && { borderColor: t.colors.primary }]}
            onPress={() => { haptics.selection(); onSelect(opt); }}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            accessibilityLabel={`${title}. ${detail}`}
            testID={`volyume-short-${opt?.key ?? 'full'}`}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, label]}>{title}</Text>
              <Text style={[styles.sub, sub]}>{detail}</Text>
            </View>
            <Ionicons name={checked ? 'radio-button-on' : 'radio-button-off'} size={20} color={checked ? t.colors.primary : t.colors.textSecondary} />
          </PressableCard>
        );
      })}
      <Text style={[styles.sub, sub]}>For this workout only. Your plan stays as it is, and nothing you leave out counts as missed.</Text>
    </View>
  );
}

/** The logger's door: `choices` ({ fullMinutes, options }) opens it, and a tap on a version is the choice. */
export function ShortOnTimeSheet({ choices, shortened, onClose, onSelect }) {
  return (
    <BottomSheet visible={!!choices} onClose={onClose} accessibilityLabel="Short on time" scroll>
      {choices ? (
        <ShortOptions
          fullMinutes={choices.fullMinutes}
          options={choices.options}
          selected={shortened ? undefined : null}
          onSelect={onSelect}
        />
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  heading: { marginTop: spacing.xs },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: { ...type.bodyStrong },
  sub: { ...type.caption, marginTop: spacing.xxs },
});
