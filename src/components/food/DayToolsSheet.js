/**
 * DayToolsSheet: the Diary's "Day tools" sheet (the options button beside
 * the day pager), moved out of DiaryScreen.js as a named component (D230 R4,
 * 4.1, 4.7). Its rows are the house NavRow in one NavGroup, the anatomy the
 * Coach and Progress doors use (ink tiles, NavRow.js header), so the sheet
 * carries no amber of its own (D230 R2). The title is a heading (D230 R16).
 *
 * Rows, in order: Copy from another day; Meals (D230 R11: meals per day and
 * their names). D231 (app layout rework, batch 3): Trends and Nutrition
 * targets are not here any more, because each has a home on the screen
 * already (the header's Trends door; the calorie card's target) and a screen
 * has one door to a place. The caller owns every action; this sheet only
 * lays the doors out. F2-6 (usability round one, 2026-12-20): a third row, "Select foods", when the day has foods.
 */
import { StyleSheet } from 'react-native';
import BottomSheet from '../BottomSheet';
import SectionLabel from '../SectionLabel';
import { NavRow, NavGroup } from '../NavRow';
import { spacing } from '../../styles/theme';

export default function DayToolsSheet({
  visible, onClose, onCopyFromDay, onMeals, onSelectFoods,
}) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      scroll
      accessibilityLabel="Diary tools"
    >
      <SectionLabel heading style={styles.title}>Day tools</SectionLabel>
      <NavGroup>
        <NavRow
          icon="copy-outline"
          label="Copy from another day"
          sub="Copy yesterday or another recent day into this one."
          onPress={onCopyFromDay}
        />
        <NavRow
          icon="restaurant-outline"
          label="Meals"
          sub="How many meals your diary shows, and their names."
          onPress={onMeals}
        />
        {/* Usability round one (F2-6, N-014, 2026-12-20): the way into the selection mode a hold on a food row opens
            (move, copy to today, save as a meal, delete). The hold stays. Absent when the day has nothing to select. */}
        {typeof onSelectFoods === 'function' ? (
          <NavRow
            icon="checkmark-circle-outline"
            label="Select foods"
            sub="Move, copy, save as a meal or delete several at once."
            onPress={onSelectFoods}
          />
        ) : null}
      </NavGroup>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: {
    paddingHorizontal: spacing.sm, paddingTop: spacing.xs, paddingBottom: spacing.sm,
  },
});
