/**
 * WaterRow: the Diary's water card (NU-9, Wave A C7), moved out of
 * DiaryScreen.js as a named component (D230 R4, 4.7) with the same props
 * and behaviour.
 *
 * D230 R14 (4.6): the control is the house Stepper with its 48 dp buttons:
 * a tap moves 250 ml, a hold moves 500 ml (the one-time hint below teaches
 * it), and the value, "1.5 of 2.5 litres", is itself the control that opens
 * the daily target picker. The caller owns the write: `onAdd(ml)` and
 * `onSub(ml)` carry the DELTA, never a computed total, so the database
 * applies it atomically (food/db.js adjustWaterMl) and a second tap inside
 * the first write's await window can never be lost.
 *
 * D230 R2 (one amber on the Diary): the fill keeps its tint: it is a data
 * mark (a chart), like the calorie ring and the macro bars, and the house rule
 * on amber is about chrome, not charts.
 *
 * LOC-865 piece 8 (F-278): compact, as the approved Diary draws it. The droplet
 * is gone, "Water" is a heading on its own line above the control, the panel
 * pads on the scale's 12, and the bar is a hairline of 4. The control, its
 * 48 dp buttons, the 250 / 500 ml steps, the value that opens the target and
 * the one-time hint are unchanged.
 */
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import Stepper from '../Stepper';
import HintCaption from '../HintCaption';
import * as haptics from '../../lib/haptics';
import { redesignTokens } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';

const pv = redesignTokens;

export const WATER_STEP_ML = 250;
export const WATER_HOLD_STEP_ML = 500;
// The same ceiling food/db.js setWater and adjustWaterMl hold a day to.
export const WATER_MAX_ML = 20000;

// "1.5 of 2.5 litres": the day's water against the target, in words a
// screen reader speaks as written.
export function waterValueText(ml, targetMl) {
  const litres = ((Number(ml) || 0) / 1000).toFixed(1);
  const targetL = ((Number(targetMl) || 0) / 1000).toFixed(1);
  return `${litres} of ${targetL} litres`;
}

export default function WaterRow({
  ml, targetMl, onAdd, onSub, onEditTarget,
  showHint = false, onDismissHint,
}) {
  const t = useTheme();
  const value = waterValueText(ml, targetMl);
  const progress = targetMl > 0 ? Math.max(0, Math.min(1, ml / targetMl)) : 0;
  // The Stepper reports the next value; the row hands its caller the delta.
  const onStep = (next) => {
    const delta = next - ml;
    if (delta > 0) onAdd?.(delta);
    else if (delta < 0) onSub?.(-delta);
  };
  return (
    <View style={[styles.waterRow, { backgroundColor: t.colors.surface }]}>
      <Type role="label" accessibilityRole="header">Water</Type>
      <View style={styles.controlRow}>
        {/* NU-9: a hold moves a bottle (500 ml) at a time, so a full day of
            water no longer needs 12 taps; the value doubles as the target
            editor. */}
        <Stepper
          value={ml}
          onChange={onStep}
          min={0}
          max={WATER_MAX_ML}
          step={WATER_STEP_ML}
          label="Water"
          formatValue={() => value}
          decreaseLabel="Remove 250 millilitres of water. Hold to remove 500."
          increaseLabel="Add 250 millilitres of water. Hold to add 500."
          onDecreaseLongPress={() => onSub(500)}
          onIncreaseLongPress={() => onAdd(500)}
          onValuePress={() => { haptics.selection(); onEditTarget?.(); }}
          valuePressLabel={`Water ${value}. Change your daily target.`}
          style={styles.waterStepper}
        />
      </View>
      <View
        style={[styles.waterTrack, { backgroundColor: pv.color.track }]}
        accessibilityRole="progressbar"
        accessibilityLabel="Water intake"
        accessibilityValue={{ min: 0, max: targetMl, now: Math.round(ml) }}
      >
        <View testID="water-fill" style={[styles.waterFill, { backgroundColor: t.colors.primary, width: `${Math.round(progress * 100)}%` }]} />
      </View>
      {/* Wave A C7: the hold-for-500 move had no visible affordance
          (accessibilityLabel only). Gone once discovered or dismissed. */}
      {showHint ? (
        <HintCaption
          text="Hold to add 500 ml."
          onDismiss={onDismissHint}
          style={styles.waterHint}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  waterRow: {
    borderRadius: pv.round.panel,
    paddingHorizontal: pv.space.md,
    paddingVertical: pv.space.sm,
    gap: pv.space.sm,
  },
  // The control row: the buttons sit at the two edges.
  controlRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: pv.space.md },
  // The buttons sit at the two edges and the value fills the space between.
  waterStepper: { flex: 1, minWidth: 200 },
  waterTrack: { height: pv.space.xs, borderRadius: pv.round.secondary, overflow: 'hidden' },
  waterFill: { height: '100%', borderRadius: pv.round.secondary },
  // The row already pads/gaps its children; HintCaption's own padding would
  // double up, so this instance is flush.
  waterHint: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
});
