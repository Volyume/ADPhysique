/**
 * CalorieBankSheet, "Plan this week" (CB-1, D252).
 * Source: docs/ultimate-audit-2026-06-13/pass4-blueprint-calorie-banking.md.
 *
 * Two modes behind one segmented control: "Training days" (the person ticks the
 * days they train this week; those rise and the rest days give it back) and
 * "One bigger day". Both are one plan per week; setting one replaces the other.
 *
 * In "One bigger day": pick a day in the week and how much to bump it; the rest of the week gives up
 * an equal share so the WEEKLY TOTAL stays the same. All the safety maths
 * (floors, band cap, refusal) live in lib/food/calorieBank, this sheet only
 * previews the result and hands a valid plan back to the caller to persist. The
 * caller is responsible for only opening this when banking is allowed (no carb
 * cycle / refeed / floored target / open ED-pattern flag).
 *
 * Voice: British English, plain, no "cheat day"/"binge"/"save up" language,
 * and no collaborative "we" (the person is the one planning the day).
 *
 * House parts (D230 food level-up, R4 and 4.9): the day chips are the house
 * `Chip` (48 dp; single-select radio for the bigger day, checkbox for
 * training days), the amount is the house `Stepper`,
 * "Plan it" / "Set training days" is the house `Button`, and the rules sit under the house
 * `CollapsibleSection` ("How this works") instead of standing on the sheet
 * (R3: explanation is on demand). The bigger day's floors, band cap,
 * `planCalorieBank` maths, ERROR_COPY's reasons and `onApply` payload are
 * exactly as they were (R24).
 */
import { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import BottomSheet from '../BottomSheet';
import SectionLabel from '../SectionLabel';
import Chip from '../Chip';
import Stepper from '../Stepper';
import Button from '../Button';
import SegmentedControl from '../SegmentedControl';
import CollapsibleSection from '../CollapsibleSection';
import { colors, fontSize, fontWeight, spacing, radius, type, fontFamily } from '../../styles/theme';
import { touchTarget } from '../../styles/layout';
import useTheme from '../../hooks/useTheme';
import { formatEnergy, energyUnitLabel } from '../../lib/format';
import useAppStore from '../../store/useAppStore';
import {
  planCalorieBank, maxApplicableBumpKcal, BANK_RULES,
  planHigherDays, maxApplicableHigherDaysBumpKcal, bankPurpose, bankHigherDays,
  TRAINING_RULES, listDayLabels, MAX_BANK_DELTA_KCAL,
} from '../../lib/food/calorieBank';
import useHideNumbers from '../../hooks/useHideNumbers';

const BUMP_STEP = 50;
const DEFAULT_BUMP = 150;

const ERROR_COPY = {
  floor: 'That would take one of your days below your safe minimum, so that much cannot be moved. Try a smaller amount.',
  no_room: 'This day is already at the top of its range, so there is nothing extra to add.',
  too_small: 'Pick a little more to plan a higher-calorie day.',
  invalid_input: 'That day could not be planned. Try a different day.',
};

const TRAINING_ERROR_COPY = {
  no_rest_day: 'Leave at least one day as a rest day, so there is a day to make room.',
  floor: 'That would take a rest day below your safe minimum, so that much cannot be moved. Try a smaller amount or fewer training days.',
  no_room: 'Your training days are already at the top of their range, so there is nothing extra to add.',
  too_small: 'With this many training days there is not enough room to add a meaningful amount. Try fewer training days.',
  invalid_input: 'Those days could not be planned. Try again.',
};

const MODE_OPTIONS = [
  { label: 'Training days', value: 'training' },
  { label: 'One bigger day', value: 'bigger' },
];

// The mode the sheet opens in: what is already planned, else the caller's ask.
const openingMode = (existingBank, initialMode) => (
  existingBank ? bankPurpose(existingBank) : (initialMode ?? 'training')
);

// The days already set as training days that can still be chosen.
const openingDays = (existingBank, weekDates) => (
  existingBank && bankPurpose(existingBank) === 'training'
    ? bankHigherDays(existingBank).filter((d) => weekDates.includes(d))
    : []
);

export default function CalorieBankSheet({
  visible,
  onClose,
  weekDates = [],
  weekStartKey = null,
  defaultBigDay,
  baseTargetKcal,
  floorKcal,
  bandMaxKcal,
  existingBank = null,
  onApply,
  onClear,
  dayLabel = (d) => d,
  initialMode,
}) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const live = buildLiveStyles(t);
  const [bigDay, setBigDay] = useState(defaultBigDay);
  const [requestedBump, setRequestedBump] = useState(DEFAULT_BUMP);
  // The four rules are collapsed each time the sheet opens (R3: on demand).
  const [rulesOpen, setRulesOpen] = useState(false);
  const [mode, setMode] = useState(() => openingMode(existingBank, initialMode));
  const [trainingDays, setTrainingDays] = useState(() => openingDays(existingBank, weekDates));
  // Each mode keeps its own amount, so a training ceiling never lowers the bigger day's.
  const [trainingBump, setTrainingBump] = useState(DEFAULT_BUMP);
  const training = mode === 'training';

  // Energy DISPLAY unit (kcal | kj). Display-only: every kcal value here (bump,
  // step, floors, band, plan deltas) stays kcal and is fed to the engine in
  // kcal; only read-only PREVIEW energy numbers convert. The "+extra" stepper
  // control itself stays kcal (it is the user's chosen kcal bump, persisted as
  // perDayDeltaKcal), like the QuickAdd kcal input.
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');

  // Reset the controls each time the sheet opens for a day.
  useEffect(() => {
    if (visible) {
      setBigDay(defaultBigDay);
      setRequestedBump(DEFAULT_BUMP);
      setRulesOpen(false);
      setMode(openingMode(existingBank, initialMode));
      setTrainingDays(openingDays(existingBank, weekDates));
      setTrainingBump(DEFAULT_BUMP);
    }
    // Read at the moment of opening only: a later change to the plan or the
    // week must not wipe what the person is choosing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, defaultBigDay]);

  const perDayBaseKcal = useMemo(() => {
    const m = {};
    weekDates.forEach((d) => { m[d] = baseTargetKcal; });
    return m;
  }, [weekDates, baseTargetKcal]);

  const plan = useMemo(() => planCalorieBank({
    perDayBaseKcal, bigDayKey: bigDay, requestedBumpKcal: requestedBump, floorKcal, bandMaxKcal,
  }), [perDayBaseKcal, bigDay, requestedBump, floorKcal, bandMaxKcal]);

  // The day's real headroom: the most planCalorieBank could apply. The stepper
  // ceiling is the largest round step at or below it, so every increment changes
  // the plan and the preview never freezes above an invisible cap. Falls back to
  // one step when there is no room (the plan then shows its refusal copy).
  const maxBump = useMemo(() => maxApplicableBumpKcal({
    perDayBaseKcal, bigDayKey: bigDay, floorKcal, bandMaxKcal,
  }), [perDayBaseKcal, bigDay, floorKcal, bandMaxKcal]);
  const stepMax = Math.max(BUMP_STEP, Math.floor(maxBump / BUMP_STEP) * BUMP_STEP);

  // Keep the chosen amount within the current day's ceiling (it can shrink when
  // the big day changes). Only ever lowers the value.
  useEffect(() => {
    setRequestedBump((b) => Math.min(b, stepMax));
  }, [stepMax]);

  // Training days, in week order. A day that has left the week drops out.
  const picked = useMemo(() => weekDates.filter((d) => trainingDays.includes(d)), [weekDates, trainingDays]);
  const trainingPlan = useMemo(() => planHigherDays({
    perDayBaseKcal, bigDayKeys: picked, requestedBumpKcal: trainingBump, floorKcal, bandMaxKcal,
  }), [perDayBaseKcal, picked, trainingBump, floorKcal, bandMaxKcal]);
  const trainingMax = useMemo(() => maxApplicableHigherDaysBumpKcal({
    perDayBaseKcal, bigDayKeys: picked, floorKcal, bandMaxKcal,
  }), [perDayBaseKcal, picked, floorKcal, bandMaxKcal]);
  // With no day ticked there is no ceiling to read yet, so the amount is left alone.
  const trainingStepMax = picked.length
    ? Math.max(BUMP_STEP, Math.floor(trainingMax / BUMP_STEP) * BUMP_STEP)
    : MAX_BANK_DELTA_KCAL;
  useEffect(() => {
    setTrainingBump((b) => Math.min(b, trainingStepMax));
  }, [trainingStepMax, trainingBump]);

  const toggleDay = (d) => setTrainingDays((days) => (
    days.includes(d) ? days.filter((x) => x !== d) : [...days, d]
  ));

  const restCount = weekDates.length - picked.length;
  const trainingKcal = (baseTargetKcal || 0) + trainingPlan.appliedBumpKcal;
  const restKcal = (baseTargetKcal || 0)
    - (restCount > 0 ? Math.round((trainingPlan.appliedBumpKcal * picked.length) / restCount) : 0);
  const hidden = useHideNumbers();
  const energy = (kcal) => `${formatEnergy(kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`;
  const canApply = training ? trainingPlan.ok : plan.ok;

  const others = Math.max(1, weekDates.length - 1);
  const bigNewKcal = (baseTargetKcal || 0) + (plan.ok ? plan.appliedBumpKcal : 0);
  const perOther = plan.ok ? Math.round(plan.appliedBumpKcal / others) : 0;

  const apply = () => {
    if (training) {
      if (!trainingPlan.ok) return;
      onApply?.({
        weekStartKey: weekStartKey ?? weekDates[0] ?? picked[0],
        purpose: 'training',
        bigDayKey: picked[0],
        bigDayKeys: picked,
        perDayDeltaKcal: trainingPlan.perDayDeltaKcal,
        appliedAt: Date.now(),
      });
      return;
    }
    if (!plan.ok) return;
    onApply?.({
      weekStartKey: weekStartKey ?? weekDates[0] ?? bigDay,
      bigDayKey: bigDay,
      perDayDeltaKcal: plan.perDayDeltaKcal,
      appliedAt: Date.now(),
    });
  };

  const existingTraining = !!existingBank && bankPurpose(existingBank) === 'training';

  let outcome;
  if (weekDates.length === 0) {
    // Founder ruling 2026-10-16: only today onwards can be used, so a week
    // that has already passed has no day left to plan.
    outcome = (
      <Text style={[styles.error, live.error]}>
        This week has already passed. You can plan one for this week or a later one.
      </Text>
    );
  } else if (weekDates.length < 2) {
    // Only one day left (today is Sunday): no other day to make room.
    outcome = (
      <Text style={[styles.error, live.error]}>
        {training
          ? 'Today is the last day of this week, so there is no rest day to make room. You can set training days from Monday.'
          : 'Today is the last day of this week, so there is no other day to make room. You can plan one from Monday.'}
      </Text>
    );
  } else if (training && picked.length === 0) {
    outcome = <Text style={[styles.intro, live.intro, styles.hint]}>Pick the days you are training.</Text>;
  } else if (hidden && canApply) {
    outcome = <Text style={[styles.preview, live.preview]}>Your weekly total stays the same.</Text>;
  } else if (training && trainingPlan.ok) {
    outcome = (
      <Text style={[styles.preview, live.preview]}>
        {picked.length === 1 ? 'Your training day' : 'Training days'}: {energy(trainingKcal)}. {restCount === 1 ? 'Your rest day' : 'Rest days'}: about {energy(restKcal)}. Your weekly total stays the same.
      </Text>
    );
  } else if (training) {
    outcome = (
      <Text style={[styles.error, live.error]}>{TRAINING_ERROR_COPY[trainingPlan.reason] ?? TRAINING_ERROR_COPY.invalid_input}</Text>
    );
  } else if (plan.ok) {
    outcome = (
      <Text style={[styles.preview, live.preview]}>
        {/* R15 number grammar (food Diary audit 2026-10-16, item 12): the
            figures carry thousands grouping ("2,800 kcal"). Display only:
            every figure is the same plan value it was. */}
        {dayLabel(bigDay)}: {formatEnergy(bigNewKcal, energyUnit)} {energyUnitLabel(energyUnit)}. {others === 1 ? 'The other day drops' : `The other ${others} days drop`} by about {formatEnergy(perOther, energyUnit)} {energyUnitLabel(energyUnit)}{others === 1 ? '' : ' each'}. Your weekly total stays the same.
      </Text>
    );
  } else {
    outcome = <Text style={[styles.error, live.error]}>{ERROR_COPY[plan.reason] ?? ERROR_COPY.invalid_input}</Text>;
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} accessibilityLabel="Plan this week">
      <Text accessibilityRole="header" style={[styles.title, live.title]}>Plan this week</Text>
      <View style={styles.modes}>
        <SegmentedControl
          options={MODE_OPTIONS}
          value={mode}
          onChange={setMode}
          accessibilityLabel="What to plan"
        />
      </View>
      <Text style={[styles.intro, live.intro]}>
        {training
          ? 'Pick the days you are training this week. Those days get more food and your rest days make room for it.'
          : 'Pick a day to eat more on, and the rest of the week makes room for it.'}
      </Text>
      {/* Campaign 17B job 6: the four things the old copy left the user to
          assume. Comprehension only - the maths is unchanged. R3 (D230): they
          now sit under a collapsed row, shown when the person asks. */}
      <View style={styles.rules}>
        <CollapsibleSection title="How this works" open={rulesOpen} onToggle={() => setRulesOpen((o) => !o)}>
          {(training ? TRAINING_RULES : BANK_RULES).map((line) => (
            <Text key={line} style={[styles.ruleLine, live.ruleLine]}>{line}</Text>
          ))}
        </CollapsibleSection>
      </View>

      {existingBank ? (
        <View style={[styles.activeRow, live.activeRow]}>
          <Text style={[styles.activeText, live.activeText]} numberOfLines={existingTraining ? undefined : 2}>
            {existingTraining
              ? `Training days are set for ${listDayLabels(bankHigherDays(existingBank).map((d) => dayLabel(d)))}.`
              : `A higher-calorie day is planned for ${dayLabel(existingBank.bigDayKey)}.`}
          </Text>
          {/* Re-pinned 2026-12-20: no bare text controls (lane T): an in-place action is the compact outlined button. */}
          <Button
            title="Clear"
            variant="secondary"
            size="sm"
            fullWidth={false}
            onPress={onClear}
            accessibilityLabel={existingTraining ? 'Clear the planned training days' : 'Clear the planned higher-calorie day'}
          />
        </View>
      ) : null}

      {/* Review finding 8: with no other day to make room, the controls are
          not shown; only the line saying why. */}
      {weekDates.length >= 2 && training ? (
      <>
      <SectionLabel style={styles.sectionLabel}>Training days this week</SectionLabel>
      <View style={styles.dayChips} accessibilityLabel="Training days this week">
        {weekDates.map((d) => (
          <Chip
            key={d}
            label={dayLabel(d)}
            selected={picked.includes(d)}
            onPress={() => toggleDay(d)}
            accessibilityRole="checkbox"
            style={styles.dayChip}
          />
        ))}
      </View>

      <SectionLabel style={styles.sectionLabel}>How much extra on a training day</SectionLabel>
      <Stepper
        value={trainingBump}
        onChange={setTrainingBump}
        min={BUMP_STEP}
        max={trainingStepMax}
        step={BUMP_STEP}
        unit="kcal"
        formatValue={(v) => `+${v}`}
        label="Extra calories"
        decreaseLabel="Less"
        increaseLabel="More"
        valueLabel={`${trainingBump} kcal extra on a training day`}
        style={styles.stepper}
      />
      </>
      ) : null}

      {weekDates.length >= 2 && !training ? (
      <>
      <SectionLabel style={styles.sectionLabel}>Higher-calorie day</SectionLabel>
      <View style={styles.dayChips} accessibilityRole="radiogroup" accessibilityLabel="Higher-calorie day">
        {weekDates.map((d) => (
          <Chip
            key={d}
            label={dayLabel(d)}
            selected={d === bigDay}
            onPress={() => setBigDay(d)}
            accessibilityRole="radio"
            style={styles.dayChip}
          />
        ))}
      </View>

      <SectionLabel style={styles.sectionLabel}>How much extra</SectionLabel>
      <Stepper
        value={requestedBump}
        onChange={setRequestedBump}
        min={BUMP_STEP}
        max={stepMax}
        step={BUMP_STEP}
        unit="kcal"
        formatValue={(v) => `+${v}`}
        label="Extra calories"
        decreaseLabel="Less"
        increaseLabel="More"
        valueLabel={`${requestedBump} kcal extra`}
        style={styles.stepper}
      />
      </>
      ) : null}

      {outcome}

      <Button
        title={training ? 'Set training days' : 'Plan it'}
        variant="primary"
        onPress={apply}
        disabled={!canApply}
        disabledReason={canApply ? undefined
          : weekDates.length < 2 ? 'Not enough days left this week'
            : training && picked.length === 0 ? 'Pick a training day first'
              : 'This cannot be set. The note above says why.'}
        accessibilityLabel={training ? 'Set the training days' : 'Apply the higher-calorie day'}
        style={styles.applyBtn}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.textPrimary, fontSize: fontSize.lg, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold },
  modes: { marginTop: spacing.md, marginBottom: spacing.sm },
  intro: { ...type.bodySm, color: colors.textMuted, marginTop: spacing.xs },
  hint: { marginTop: spacing.lg, textAlign: 'center' },
  // Campaign 17B job 6: what the bank is, and what it is not. Held under the
  // collapsed "How this works" row (R3).
  rules: { marginTop: spacing.md },
  ruleLine: { ...type.bodySm, color: colors.textMuted },
  activeRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.surface2, borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    marginTop: spacing.md, gap: spacing.sm,
  },
  activeText: { flex: 1, color: colors.textSecondary, fontSize: fontSize.sm },
  sectionLabel: {
    marginTop: spacing.lg, marginBottom: spacing.sm,
  },
  dayChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  // The house Chip is 44 dp on iOS by default; the day chips are the one-tap
  // control of this sheet, so they take the 48 dp platform minimum everywhere.
  dayChip: { minHeight: touchTarget.minimum },
  stepper: { alignSelf: 'center' },
  preview: {
    ...type.bodySm,
    color: colors.textSecondary,
    marginTop: spacing.lg, textAlign: 'center',
  },
  error: {
    ...type.bodySm,
    color: colors.warning,
    marginTop: spacing.lg, textAlign: 'center',
  },
  applyBtn: { marginTop: spacing.lg },
});

// CP-10 theming batch (component sweep, 2026-07-10): live override for the
// frozen `styles` block above, same "frozen base + live override" pattern as
// BillingPeriodSelector.js's buildLiveStyles. rules/sectionLabel/dayChips/
// dayChip/stepper/applyBtn have no colour tokens (the chips, stepper and
// button are house parts that follow the live theme themselves).
function buildLiveStyles(t) {
  return {
    title: { color: t.colors.textPrimary },
    intro: { color: t.colors.textMuted },
    ruleLine: { color: t.colors.textMuted },
    activeRow: { backgroundColor: t.colors.surface2 },
    activeText: { color: t.colors.textSecondary },
    preview: { color: t.colors.textSecondary },
    error: { color: t.colors.warning },
  };
}
