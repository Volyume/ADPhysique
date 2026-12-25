import { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import BottomSheet from '../BottomSheet';
import Button from '../Button';
import TextField from '../TextField';
import { spacing } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import { energyUnitLabel } from '../../lib/format';
import { validateOwnTargets, ownTargetsFormValues } from '../../lib/ownTargets';
import useHideNumbers from '../../hooks/useHideNumbers';
import { HIDE_NUMBERS_COPY } from '../../lib/hideNumbers';

/**
 * OwnTargetsSheet (lane F4, N-025, 2026-12-20): the person's own calorie and
 * protein target, for someone who has not set coaching up. Two empty fields
 * (nothing suggested, nothing pre-filled), the floor held by validateOwnTargets,
 * Save disabled with the reason shown until the numbers are valid.
 *
 * Presentation only: the caller saves, after its own consent and withhold
 * checks. `onSave({ kcal, proteinG })` gets stored-unit (kcal) values.
 *
 * @param {{ visible: boolean, onClose: () => void, row?: object|null, floorKcal: number,
 *   energyUnit?: 'kcal'|'kj', onSave: (v: { kcal: number, proteinG: number|null }) => Promise<void>|void,
 *   onRemove?: () => Promise<void>|void }} props
 */
export default function OwnTargetsSheet({ visible, onClose, row = null, floorKcal, energyUnit = 'kcal', onSave, onRemove }) {
  const t = useTheme();
  const hidden = useHideNumbers();
  const unit = energyUnitLabel(energyUnit);
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [touched, setTouched] = useState({ kcal: false, protein: false });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const v = ownTargetsFormValues(hidden ? null : row, energyUnit);
    setKcal(v.kcal);
    setProtein(v.protein);
    setTouched({ kcal: false, protein: false });
    setBusy(false);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hidden numbers: the boxes open empty, and one the person leaves alone keeps the number it has.
  const kept = hidden && row ? ownTargetsFormValues(row, energyUnit) : null;
  const kcalIn = kept && !touched.kcal ? kept.kcal : kcal;
  const proteinIn = kept && !touched.protein ? kept.protein : protein;
  const result = useMemo(
    () => validateOwnTargets({ kcal: kcalIn, proteinG: proteinIn, floorKcal, energyUnit }),
    [kcalIn, proteinIn, floorKcal, energyUnit],
  );
  // An empty calorie box is not an error to shout about until the person has been in it; Save still says why it waits.
  const kcalShown = touched.kcal && kcal.trim() !== '' ? result.kcalError : null;
  const proteinShown = touched.protein ? result.proteinError : null;
  const reason = result.ok ? undefined : (result.kcalError || result.proteinError || undefined);

  async function save() {
    if (!result.ok || busy) return;
    setBusy(true);
    try {
      await onSave({ kcal: result.kcal, proteinG: result.proteinG });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy || !onRemove) return;
    setBusy(true);
    try {
      await onRemove();
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} keyboardAvoiding scroll accessibilityLabel="Your targets">
      <Type role="sheetTitle" accessibilityRole="header">Your targets</Type>
      <Type role="sub" tone="muted" style={styles.sub}>These are your numbers. Volyume leaves them alone, unless calories fall below the minimum your body needs.</Type>

      <TextField
        label="Calories"
        value={kcal}
        placeholder={kept?.kcal ? HIDE_NUMBERS_COPY.word : undefined}
        onChangeText={(v) => { setKcal(v); setTouched((s) => ({ ...s, kcal: true })); }}
        keyboardType="number-pad"
        placeholderTextColor={t.colors.textMuted}
        accessibilityLabel={`Calories in ${unit}`}
        trailing={<View style={styles.unit}><Type role="detail" tone="muted">{unit}</Type></View>}
        error={kcalShown}
        testID="own-targets-kcal"
      />
      <TextField
        label="Protein (optional)"
        value={protein}
        placeholder={kept?.protein ? HIDE_NUMBERS_COPY.word : undefined}
        onChangeText={(v) => { setProtein(v); setTouched((s) => ({ ...s, protein: true })); }}
        keyboardType="number-pad"
        placeholderTextColor={t.colors.textMuted}
        accessibilityLabel="Protein in grams, optional"
        trailing={<View style={styles.unit}><Type role="detail" tone="muted">g</Type></View>}
        error={proteinShown}
        testID="own-targets-protein"
      />

      <View style={styles.actions}>
        <Button
          title="Save targets"
          onPress={save}
          disabled={!result.ok || busy}
          disabledReason={busy ? undefined : reason}
          accessibilityLabel="Save targets"
          testID="own-targets-save"
        />
        {row ? (
          <Button
            variant="destructiveOutline"
            title="Remove targets"
            onPress={remove}
            disabled={busy}
            accessibilityLabel="Remove targets"
            testID="own-targets-remove"
          />
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sub: { marginTop: -spacing.xs },
  unit: { paddingRight: spacing.sm },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
