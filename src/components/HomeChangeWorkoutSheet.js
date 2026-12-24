import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
// The list inside the sheet is gesture-handler's: react-native's own lost every
// drag to the sheet's pan gesture and could not be scrolled (2026-12-24).
import { ScrollView } from 'react-native-gesture-handler';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fontSize, fontWeight, spacing, radius, withAlpha, alpha, type, iconSize, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import SectionLabel from './SectionLabel';
import BottomSheet from './BottomSheet';
import { TodayRow, DesignText } from './home/TodayDesign';
import { joinSep, plural } from '../lib/displayFormat';
import useAppStore from '../store/useAppStore';
import { appAlert } from './AppAlert';
import { refuseStartWhileLive } from '../lib/sessionStart';
import { openLiveWorkout } from '../navigation/navigateCrossTab';

// Extracted from HomeScreen.js (behaviour-preserving decomposition).
//
// The Home "Change workout" / workout-options sheet: view the planned
// workout, start a blank session, or pick a different day from the active
// plan. Callback props (onClose, onSelectOverride) mirror the setState
// calls the JSX used to make directly, so behaviour is unchanged.
//
// D36a (item 17 modal tails, 2026-07-10): migrated off a hand-rolled Modal
// onto the shared BottomSheet chrome. BottomSheet owns the backdrop, drag
// handle, and bottom-inset padding itself, so `insetsBottom` (previously
// threaded in from HomeScreen's useSafeAreaInsets) is no longer accepted --
// see HomeScreen.js's call site, which now omits it.
function HomeChangeWorkoutSheet({
  visible, onClose, activePlan, displayWorkout, planAllWorkouts, nextWorkout,
  exerciseCounts, selectedWorkoutOverride, onSelectOverride, navigation,
  // Founder device order 2026-09-08: the standalone "Skip this workout
  // this time" text link under the hero's buttons read badly on its own;
  // it now lives here as one more workout option, beside "View workout"
  // and "Build a workout". `onSkip` is omitted entirely (row does not
  // render) when there is no outstanding required session to skip - same
  // gating HomeScreen.js applied to the old standalone link.
  onSkip, skipAccessibilityLabel,
}) {
  // CP-10 stage 3 (theming batch 2): live theme, same append-after pattern
  // as batch 1. `styles` stays frozen; `live` carries the colour-bearing
  // keys only.
  const t = useTheme();
  // F-006 (release audit): a blank start while a workout is running would replace and orphan it, so it asks first,
  // exactly as "Start a blank workout" on Today and Train does (sessionStart.refuseStartWhileLive).
  const activeWorkout = useAppStore((s) => s.activeWorkout);
  const startBlank = () => {
    onClose();
    if (refuseStartWhileLive({ activeWorkout, alert: appAlert, openLive: () => openLiveWorkout(navigation) })) return;
    navigation.navigate('BuildWorkout');
  };
  const live = {
    sheetTitle: { ...t.type.h3, color: t.colors.textPrimary },
    sheetSub: { fontSize: t.fontSize.sm, color: t.colors.textMuted },
    sheetActionIcon: { backgroundColor: t.colors.primaryBg },
    sheetActionTitle: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    sheetActionSub: { ...t.type.caption, color: t.colors.textSecondary },
    pickerRow: { borderBottomColor: t.colors.borderSubtle },
    pickerRowActive: { backgroundColor: t.colors.primaryBg },
    dayBadge: { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    dayBadgeActive: { backgroundColor: t.colors.primaryBg, borderColor: withAlpha(t.colors.primary, alpha.strong) },
    dayNum: { fontSize: t.fontSize.xs, color: t.colors.textSecondary },
    dayNumActive: { color: t.colors.primary },
    pickerName: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    pickerMeta: { ...t.type.caption, color: t.colors.textMuted },
    nextBadge: { backgroundColor: t.colors.primaryBg, borderColor: withAlpha(t.colors.primary, alpha.edge) },
    nextBadgeText: { fontSize: t.fontSize.xs, color: t.colors.primary },
    sheetCancelText: { ...t.type.body, color: t.colors.textSecondary },
  };
  if (t.redesign) {
    // Required here, on the redesigned path only, so the legacy sheet does not
    // load react-native-svg (the approved status mark lives with the rings).
    const { StatusMark } = require('./Indicators'); // eslint-disable-line global-require
    // LOC-742 Step 4 (S6, the approved Workout options sheet): the title, the
    // plan name, then plain hairline rows (a muted glyph, the words, a
    // chevron), and the plan's own sessions as a choice with the approved next
    // marker. Every action, its label and its navigation are the legacy
    // sheet's; "Next up" is also written, so the amber marker never carries it.
    const go = (fn) => () => { fn(); };
    return (
      <BottomSheet visible={visible} onClose={onClose} accessibilityLabel="Workout options">
        <DesignText role="sheetTitle" accessibilityRole="header">Workout options</DesignText>
        {activePlan ? <DesignText role="sub" muted style={styles.designSub}>{activePlan.name}</DesignText> : null}
        <ScrollView style={styles.pickerScroll} showsVerticalScrollIndicator={false}>
          {displayWorkout?.routine?.id ? (
            <TodayRow
              first
              leadingIcon="reader-outline"
              label="View workout"
              detail="Review the exercises before you start."
              accessibilityLabel={`View ${displayWorkout?.routine?.name || 'workout'} before starting`}
              onPress={go(() => {
                onClose();
                navigation.navigate('PlansTab', {
                  screen: 'RoutineDetail',
                  params: { routineId: displayWorkout.routine.id },
                  initial: false,
                });
              })}
            />
          ) : null}
          <TodayRow
            first={!displayWorkout?.routine?.id}
            leadingIcon="add-circle-outline"
            label="Build a workout"
            detail="Pick the exercises first. Your plan does not change."
            accessibilityLabel="Build a workout"
            onPress={go(startBlank)}
          />
          {onSkip ? (
            <TodayRow
              leadingIcon="play-skip-forward-outline"
              label="Skip this workout"
              detail="Just this once, not the whole plan."
              accessibilityLabel={skipAccessibilityLabel || 'Skip this workout this time'}
              onPress={go(() => { onSkip(); onClose(); })}
            />
          ) : null}
          {planAllWorkouts.length > 0 ? (
            <SectionLabel tone="muted" style={styles.sheetSectionLabel}>Choose a different workout</SectionLabel>
          ) : null}
          {planAllWorkouts.map((routine, i) => {
            // "Next up" marks PROGRAMME order (nextWorkout.idx), whatever
            // session is displayed; the displayed one carries the tick.
            const isNext = i === nextWorkout?.idx;
            const isSel = selectedWorkoutOverride ? selectedWorkoutOverride.idx === i : isNext;
            const count = exerciseCounts[routine.id];
            return (
              <TodayRow
                key={routine.id ?? i}
                first={i === 0}
                leading={<StatusMark state={isNext ? 'next' : 'todo'} size={24} />}
                label={routine.name}
                detail={joinSep(`Day ${i + 1}`, count ? `${count} ${plural(count, 'exercise')}` : null, isNext ? 'Next up' : null)}
                chevron={false}
                trailing={isSel ? <Ionicons name="checkmark" size={20} color={t.colors.textPrimary} /> : null}
                accessibilityLabel={`Day ${i + 1}, ${routine.name}`}
                accessibilityState={{ selected: isSel }}
                onPress={go(() => {
                  onSelectOverride(
                    i === nextWorkout?.idx ? null : { routine, total: planAllWorkouts.length, idx: i },
                  );
                  onClose();
                })}
              />
            );
          })}
        </ScrollView>
        <TouchableOpacity style={styles.sheetCancel} onPress={onClose} accessibilityRole="button" accessibilityLabel="Cancel">
          <DesignText role="action">Cancel</DesignText>
        </TouchableOpacity>
      </BottomSheet>
    );
  }
  return (
    <BottomSheet visible={visible} onClose={onClose} accessibilityLabel="Workout options">
        <Text style={[styles.sheetTitle, live.sheetTitle]}>Workout options</Text>
        {activePlan && <Text style={[styles.sheetSub, live.sheetSub]}>{activePlan.name}</Text>}
        {/* Fixed title/sub above, fixed Cancel below, scrollable picker list
            in between -- same three-region layout the old Modal had, kept
            deliberately rather than letting BottomSheet's own `scroll` prop
            put Cancel inside the scroll area. */}
        <ScrollView style={styles.pickerScroll} showsVerticalScrollIndicator={false}>
          {displayWorkout?.routine?.id ? (
            <TouchableOpacity
              style={styles.sheetActionRow}
              onPress={() => {
                onClose();
                navigation.navigate('PlansTab', {
                  screen: 'RoutineDetail',
                  params: { routineId: displayWorkout.routine.id },
                  initial: false,
                });
              }}
              accessibilityRole="button"
              accessibilityLabel={`View ${displayWorkout?.routine?.name || 'workout'} before starting`}
            >
              <View style={[styles.sheetActionIcon, live.sheetActionIcon]}>
                <Ionicons name="reader-outline" size={18} color={t.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sheetActionTitle, live.sheetActionTitle]}>View workout</Text>
                <Text style={[styles.sheetActionSub, live.sheetActionSub]}>Review the exercises before you start.</Text>
              </View>
              <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textMuted} />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            style={styles.sheetActionRow}
            onPress={startBlank}
            accessibilityRole="button"
            accessibilityLabel="Build a workout"
          >
            <View style={[styles.sheetActionIcon, live.sheetActionIcon]}>
              <Ionicons name="add-circle-outline" size={18} color={t.colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sheetActionTitle, live.sheetActionTitle]}>Build a workout</Text>
              <Text style={[styles.sheetActionSub, live.sheetActionSub]}>Pick the exercises first. Your plan does not change.</Text>
            </View>
            <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textMuted} />
          </TouchableOpacity>
          {onSkip ? (
            <TouchableOpacity
              style={styles.sheetActionRow}
              onPress={() => { onSkip(); onClose(); }}
              accessibilityRole="button"
              accessibilityLabel={skipAccessibilityLabel || 'Skip this workout this time'}
            >
              <View style={[styles.sheetActionIcon, live.sheetActionIcon]}>
                <Ionicons name="play-skip-forward-outline" size={18} color={t.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sheetActionTitle, live.sheetActionTitle]}>Skip this workout</Text>
                <Text style={[styles.sheetActionSub, live.sheetActionSub]}>Just this once, not the whole plan.</Text>
              </View>
              <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textMuted} />
            </TouchableOpacity>
          ) : null}
          {planAllWorkouts.length > 0 ? (
            <SectionLabel tone="muted" style={styles.sheetSectionLabel}>Choose a different workout</SectionLabel>
          ) : null}
          {planAllWorkouts.map((routine, i) => {
            // "Next up" always marks PROGRAMME order (nextWorkout.idx), whatever
            // session is currently displayed (Opus review finding 24). The
            // highlighted row is the displayed one. D219: this list is a plain
            // choice (founder Q2): the plan's sessions in the plan's order,
            // each with its exercise count, no readiness line, no verdict and
            // no ranking; the plan's own next session is the default.
            const isNext = i === nextWorkout?.idx;
            const isSel = selectedWorkoutOverride ? selectedWorkoutOverride.idx === i : isNext;
            return (
              <TouchableOpacity
                key={routine.id ?? i}
                style={[styles.pickerRow, live.pickerRow, isSel && [styles.pickerRowActive, live.pickerRowActive]]}
                onPress={() => {
                  onSelectOverride(
                    i === nextWorkout?.idx ? null : { routine, total: planAllWorkouts.length, idx: i },
                  );
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel={`Day ${i + 1}, ${routine.name}`}
                accessibilityState={{ selected: isSel }}
              >
                <View style={[styles.dayBadge, live.dayBadge, isSel && [styles.dayBadgeActive, live.dayBadgeActive]]}>
                  <Text style={[styles.dayNum, live.dayNum, isSel && [styles.dayNumActive, live.dayNumActive]]}>
                    D{i + 1}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.pickerName, live.pickerName]} numberOfLines={1}>{routine.name}</Text>
                  {exerciseCounts[routine.id] ? (
                    <Text style={[styles.pickerMeta, live.pickerMeta]}>{exerciseCounts[routine.id]} {plural(exerciseCounts[routine.id], 'exercise')}</Text>
                  ) : null}
                </View>
                {isNext && (
                  <View style={[styles.nextBadge, live.nextBadge]}>
                    <Text style={[styles.nextBadgeText, live.nextBadgeText]}>Next up</Text>
                  </View>
                )}
                {isSel && <Ionicons name="checkmark-circle" size={20} color={t.colors.primary} />}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <TouchableOpacity style={styles.sheetCancel} onPress={onClose} accessibilityRole="button" accessibilityLabel="Cancel">
          <Text style={[styles.sheetCancelText, live.sheetCancelText]}>Cancel</Text>
        </TouchableOpacity>
    </BottomSheet>
  );
}

export default React.memo(HomeChangeWorkoutSheet);

const styles = StyleSheet.create({
  // BottomSheet supplies the backdrop, panel chrome and drag handle now
  // (D36a migration) -- only the content-level styles below remain.
  pickerScroll: { flexShrink: 1, minHeight: 0 },
  designSub: { marginTop: 4, marginBottom: spacing.md },
  sheetTitle: {
    ...type.h3,
    color: colors.textPrimary, marginBottom: spacing.xs,
  },
  sheetSub: { fontSize: fontSize.sm, color: colors.textMuted, marginBottom: spacing.lg },
  sheetActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    marginBottom: spacing.xs,
  },
  sheetActionIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryBg,
  },
  sheetActionTitle: { ...type.bodyStrong, color: colors.textPrimary },
  sheetActionSub: { ...type.caption, color: colors.textSecondary, marginTop: 2 },
  sheetSectionLabel: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  pickerRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle,
  },
  pickerRowActive: {
    backgroundColor: colors.primaryBg,
    marginHorizontal: -spacing.xl,
    paddingHorizontal: spacing.xl,
  },
  dayBadge: {
    width: 40, height: 40, borderRadius: radius.xl, backgroundColor: colors.surface2,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border,
  },
  dayBadgeActive: { backgroundColor: colors.primaryBg, borderColor: withAlpha(colors.primary, alpha.strong) },
  dayNum: { fontSize: fontSize.xs, fontFamily: fontFamily.bold, fontWeight: fontWeight.bold, color: colors.textSecondary },
  dayNumActive: { color: colors.primary },
  pickerName: { ...type.bodyStrong, color: colors.textPrimary },
  pickerMeta: { ...type.caption, color: colors.textMuted, marginTop: spacing.xxs },
  nextBadge: {
    backgroundColor: colors.primaryBg, borderRadius: radius.full,
    paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs,
    borderWidth: 1, borderColor: withAlpha(colors.primary, alpha.edge),
  },
  nextBadgeText: { fontSize: fontSize.xs, color: colors.primary, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold },
  sheetCancel: { marginTop: spacing.lg, alignItems: 'center', paddingVertical: spacing.md },
  sheetCancelText: { ...type.body, color: colors.textSecondary },
});
