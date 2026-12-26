/**
 * CopyFromDaySheet: "Copy from another day" (food audit F-3), moved out of
 * DiaryScreen.js as a named component (D230 R4, 4.7) with the same
 * behaviour: open while `days` is an array (null hides it), one row per
 * recent logged day, a tap hands that day back to the caller, which copies
 * it into the day in view. Copy semantics stay with the caller (D230 Wave 3).
 *
 * Rows are the house NavRow (4.7) with the haptic switched OFF: tapping a
 * day WRITES the diary, and diary-marking moments keep the recorded
 * no-haptic exception (Haptics completion pass, 2026-07-10). Each row's sub
 * line reads "3 foods · 1850 kcal", one spaced middle dot (D230 R15).
 * The title is a heading (D230 R16).
 *
 * D231 (app layout rework, batch 3): this sheet is now the one way to copy a
 * day, so it also does what the Diary's separate "Copy yesterday" row did.
 * The rows are the picker's days in the order they arrive, most recent first
 * (getRecentLoggedDays reads the days before the one in view, newest first),
 * so the day before the day in view leads whenever it has food, and reads
 * "Yesterday" when the day in view is today.
 */
import { useRef } from 'react';
import { StyleSheet } from 'react-native';
import Text from '../Text';
import BottomSheet from '../BottomSheet';
import SectionLabel from '../SectionLabel';
import { NavRow, NavGroup } from '../NavRow';
import { friendlyDate } from '../../lib/food/diaryDates';
import { energyUnitLabel, formatEnergy } from '../../lib/format';
import { colors, spacing, type } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import { plural } from '../../lib/displayFormat';
import useHideNumbers from '../../hooks/useHideNumbers';

// "3 foods · 1,850 kcal"; "3 foods" alone while the Diary withholds its
// figures under the wider chain (F-257, LOC-1214): a day's total is the same
// figure the withheld panel sets aside.
export function copyDayMeta(day, energyUnit = 'kcal', figuresWithheld = false) {
  const count = Number(day?.count) || 0;
  if (figuresWithheld) return `${count} ${plural(count, 'food')}`;
  const energy = formatEnergy(Math.round(day?.kcal ?? 0), energyUnit);
  return `${count} ${plural(count, 'food')} · ${energy} ${energyUnitLabel(energyUnit)}`;
}

export default function CopyFromDaySheet({ days: openDays, onClose, onPick, energyUnit = 'kcal', figuresWithheld = true }) {
  const t = useTheme();
  const hidden = useHideNumbers();
  const live = buildLiveStyles(t);
  // The list stays drawn while the sheet slides away: emptied at once, the sheet changed height in the middle of closing,
  // and a hold on the date soon after could go unanswered (walk of 26 Dec 2026).
  const lastDays = useRef(null);
  if (openDays) lastDays.current = openDays;
  const days = openDays ?? lastDays.current;
  return (
    <BottomSheet
      visible={openDays != null}
      onClose={onClose}
      scroll
      accessibilityLabel="Copy from another day"
    >
      <SectionLabel heading style={styles.title}>Copy from another day</SectionLabel>
      {days && days.length === 0 ? (
        <Text style={[styles.empty, live.empty]}>No earlier days with food logged yet.</Text>
      ) : (
        <NavGroup>
          {(days || []).map((d) => (
            <NavRow
              key={d.entry_date}
              icon="calendar-outline"
              label={friendlyDate(d.entry_date)}
              sub={copyDayMeta(d, energyUnit, figuresWithheld || hidden)}
              haptic={false}
              onPress={() => onPick?.(d.entry_date)}
            />
          ))}
        </NavGroup>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: {
    paddingHorizontal: spacing.sm, paddingTop: spacing.xs, paddingBottom: spacing.sm,
  },
  empty: {
    ...type.bodySm, color: colors.textMuted,
    paddingHorizontal: spacing.sm, paddingBottom: spacing.md,
  },
});

// The tree's frozen-plus-live pattern: colour- and type-bearing keys only.
function buildLiveStyles(t) {
  return {
    empty: { ...t.type.bodySm, color: t.colors.textMuted },
  };
}
