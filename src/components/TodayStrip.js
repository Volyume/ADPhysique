/**
 * TodayStrip, COMP-027 Part B
 *
 * The top Home strip is the morning-weight card. It does one job well:
 * show today's weigh-in state and let the user log or edit it quickly.
 * Meal logging lives in its own flow, not in this premium slot (cardio
 * logging itself is retired, D95).
 *
 * Weight data and persistence stay owned by HomeScreen. This component owns
 * only the draft input, parsing, and the compact visual states.
 *
 * Founder device report (2026-10-02, the second time this symptom reached a
 * build): typing the morning weight dropped the Android keyboard after EVERY
 * digit. Root cause here, not in the screen: the three rows below were
 * declared as COMPONENTS inside this function and rendered as <WeightInputRow
 * />, so each keystroke's re-render made a new function identity, React saw
 * a different element type, unmounted the row and remounted the TextInput,
 * and the IME closed with it. They are plain render helpers now, called as
 * functions, so the TextInput keeps one identity across keystrokes (pinned
 * by TodayStrip.inputFocusStability.test.js and the repo-wide
 * innerComponentRemount guard). Never declare a component inside a render.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import Button from './Button';
import BottomSheet from './BottomSheet';
import { ToastSlot } from './toastSlot';
import { useBodySide } from './Page';
import TextField from './TextField';
import Stepper from './Stepper';
import SegmentedControl from './SegmentedControl';
import { colors, spacing, radius, type, redesignTokens } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import Icon from './Icon';
import Press from './Press';
import useTheme from '../hooks/useTheme';
import * as haptics from '../lib/haptics';
import { unitLabel } from '../lib/format';
import { appAlert } from './AppAlert';
import PromptCard from './PromptCard';
import { useToast } from './Toast';
import useAppStore from '../store/useAppStore';
import { logError } from '../lib/errorLog';
import { shouldOfferWeighInReminder, snoozeWeighInOffer, turnOnWeighInReminder } from '../lib/weighInReminderOffer';
import { TodayPanel, TodayRow, TodayTextAction, DesignText } from './home/TodayDesign';
import {
  BODY_WEIGHT_MIN_KG, BODY_WEIGHT_MAX_KG, BODY_WEIGHT_RANGE_MESSAGE, weighInPlausibility, plausibilityMessage,
} from '../lib/bodyMetricValidate';
import {
  stoneLbsToKg,
  parseBodyWeightToKg,
  kgToStoneLbsStrings,
  kgToLbs,
  formatBodyWeightShort,
} from '../lib/units';
import { formInUnit } from '../lib/bodyMetricsDisplay';
import useHideNumbers from '../hooks/useHideNumbers';
import { coverFigures, shown } from '../lib/hideNumbers';

// The same three units, order and names as the Body metrics weigh-in.
const WEIGHT_UNIT_OPTIONS = [
  { value: 'kg', label: 'kg', accessibilityLabel: 'Kilograms' },
  { value: 'lbs', label: 'lb', accessibilityLabel: 'Pounds' },
  { value: 'st', label: 'st', accessibilityLabel: 'Stones and pounds' },
];

export default function TodayStrip({
  bwu = 'st',
  todayWeight = null,
  lastWeightKg = null,
  // D214 addendum 4 (Body metrics, lane 7): the last real weigh-in, which the
  // plausibility prompt compares a typed weight with. Separate from
  // lastWeightKg (the prefill, which may be the profile's setup weight) so
  // the prompt never calls a setup figure "your last weigh-in".
  lastWeighInKg = null,
  // Under an open flag, calm mode or a failed read (Home's own formula) the
  // plausibility prompt carries no figure and no direction.
  withholdFigures = false,
  // D228 item 2, tier c (founder 2026-10-15): false under Home's own withhold
  // (an open flag, calm mode, a SCOFF score of 2 or more, a failed read, or no
  // facts at all), and the box then opens EMPTY instead of carrying the last
  // weight in. Defaults to true so every other caller is unchanged. It is the
  // LAST weight that is held back; editing today's own entry still shows it.
  prefillLastWeight = true,
  savingWeight = false,
  onLogWeight,
  onOpenTrend,
  openWeightSignal = null,
  // LOC-742 Step 4: on the redesigned Today the rows sit in a grey panel the
  // screen owns (the Nutrition row shares it), so the strip draws its rows
  // without its own panel.
  asRows = false,
}) {
  // CP-10 stage 3 (theming batch 2): live theme, same append-after pattern
  // as batch 1. `styles` stays frozen; `live` carries the colour-bearing
  // keys only. Captured by closure in the nested WeightInputRow/
  // WeightLogged/WeightEmpty helpers below (unchanged decomposition).
  const t = useTheme();
  const live = {
    card: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    metricIcon: { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    cellLabel: { ...t.type.caption, color: t.colors.textMuted },
    cellValue: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    loggedPill: { borderColor: t.colors.success, backgroundColor: t.colors.surface2 },
    loggedPillText: { ...t.type.caption, color: t.colors.textPrimary },
    logPrompt: { ...t.type.label, color: t.colors.textPrimary },
    unit: { ...t.type.caption, color: t.colors.textMuted },
    unitText: { ...t.type.bodySm, color: t.colors.textSecondary },
    logBtnText: { ...t.type.label, color: t.colors.textPrimary },
  };
  // "Hide numbers" covers what the row, the box and the messages show; the reminder offer below still reads the withhold alone.
  const hidden = useHideNumbers();
  const hideFigures = hidden || withholdFigures;
  const [weightInput, setWeightInput] = useState('');
  const [weightInputSt, setWeightInputSt] = useState('');
  const [weightInputStLbs, setWeightInputStLbs] = useState('');
  const [editing, setEditing] = useState(false);
  const [showUnits, setShowUnits] = useState(false);
  const setBodyWeightUnits = useAppStore((s) => s.setBodyWeightUnits);
  // F4-5: the morning weigh-in reminder offer, asked after a saved weigh-in (lib/weighInReminderOffer.js decides).
  const [offerCheck, setOfferCheck] = useState(0);
  const [reminderOffer, setReminderOffer] = useState(false);
  const toast = useToast();
  const sheetSide = useBodySide();
  const offerUserId = useAppStore((s) => s.user?.id);
  const offerScoff = useAppStore((s) => s.userProfile?.scoffScore);
  useEffect(() => {
    if (!offerCheck) return undefined;
    let alive = true;
    shouldOfferWeighInReminder({ userId: offerUserId, scoffScore: offerScoff })
      .then((yes) => { if (alive) setReminderOffer(yes); })
      .catch(() => {});
    return () => { alive = false; };
  }, [offerCheck, offerUserId, offerScoff]);
  // Under any later withhold the card goes at once (fail closed).
  useEffect(() => { if (withholdFigures) setReminderOffer(false); }, [withholdFigures]);
  const turnOnReminder = async () => {
    haptics.selection();
    setReminderOffer(false);
    try {
      const on = await turnOnWeighInReminder(offerUserId);
      if (on) toast?.show?.('Reminder on. You can change the time in Reminders.', { variant: 'success' });
    } catch (e) {
      logError('TodayStrip.turnOnReminder', e);
    }
  };
  // The offer sits in the weigh-in panel under the row, so its copy starts on the row title's edge: the row's icon and
  // the gap after it (the row's icon keeps its size at large text).
  const reminderInset = redesignTokens.iconRole.row + redesignTokens.space.md;
  const reminderCard = reminderOffer ? (
    <PromptCard
      flush
      insetLeft={reminderInset}
      line="Get a reminder to weigh in each morning?"
      actionLabel="Turn on reminder"
      actionKind="button"
      actionAccessibilityLabel="Turn on morning weigh-in reminder"
      accessibilityLabel="Get a reminder to weigh in each morning?"
      onAction={turnOnReminder}
      onDismiss={() => { setReminderOffer(false); snoozeWeighInOffer(offerUserId); }}
      dismissLabel="Not now"
      testID="today-weighin-reminder-offer"
    />
  ) : null;
  // F3-1 (N-019, 2026-12-20): 0 = today, -1 = yesterday. The sheet's one quiet date control; a save on
  // "Yesterday" goes through the same weigh-in write with that day's time, and nothing else changes.
  const [dayOffset, setDayOffset] = useState(0);
  const poundsRef = useRef(null);
  // F-094: a stone and pounds weigh-in is one flow. Two digits of stone (the
  // reading is never over 99) move the cursor to the pounds field, so the
  // person types "12" then "7" and never taps between two boxes.
  const onStoneChange = useCallback((text) => {
    const digits = String(text).replace(/[^0-9]/g, '');
    setWeightInputSt(digits);
    if (digits.length >= 2) poundsRef.current?.focus?.();
  }, []);

  const setDraftFromKg = useCallback((kg) => {
    if (!kg || kg <= 0) return;
    if (bwu === 'st') {
      const { stoneStr, lbsStr } = kgToStoneLbsStrings(kg);
      setWeightInputSt(stoneStr);
      setWeightInputStLbs(lbsStr);
    } else if (bwu === 'lbs') {
      setWeightInput(String(Math.round(kgToLbs(kg) * 10) / 10));
    } else {
      setWeightInput(String(Math.round(kg * 10) / 10));
    }
  }, [bwu]);

  const prefills = prefillLastWeight && !hidden;
  const hasDraft = !!(weightInput || weightInputSt);
  const prefilledRef = useRef(false);

  useEffect(() => {
    if (editing && !hasDraft && !prefilledRef.current) {
      prefilledRef.current = true;
      if (hidden) return; // "Hide numbers": an empty box, never a filled-in figure
      // Under Home's own withhold neither today's reading nor the last one is put
      // in the box (F-093: the Edit on a logged row must not show a withheld figure).
      const own = withholdFigures ? null : todayWeight;
      setDraftFromKg(own || (prefillLastWeight ? lastWeightKg : null));
    }
    if (!editing) prefilledRef.current = false;
  }, [editing, hasDraft, todayWeight, lastWeightKg, prefillLastWeight, withholdFigures, hidden, setDraftFromKg]);

  useEffect(() => {
    if (openWeightSignal) setEditing(true);
  }, [openWeightSignal]);

  const submitWeight = useCallback(() => {
    let kg;
    if (bwu === 'st') {
      if (!weightInputSt) return;
      kg = stoneLbsToKg(weightInputSt, weightInputStLbs || '0');
    } else {
      kg = parseBodyWeightToKg(weightInput, bwu);
    }
    // D214 addendum 4: the form's own 20 kg floor, not just "above zero".
    if (!kg || isNaN(kg) || kg < BODY_WEIGHT_MIN_KG || kg > BODY_WEIGHT_MAX_KG) {
      // Said, never swallowed: the form's own words for its range (review S10).
      appAlert('Is that weight right?', BODY_WEIGHT_RANGE_MESSAGE);
      return;
    }
    const commit = () => {
      if (dayOffset === -1) onLogWeight?.(kg, { dayOffset: -1 });
      else onLogWeight?.(kg);
      // F4-5: a saved weigh-in is the moment the one morning-reminder offer may be made (it decides for itself).
      setOfferCheck((n) => n + 1);
      setDayOffset(0);
      setWeightInput('');
      setWeightInputSt('');
      setWeightInputStLbs('');
      setShowUnits(false);
      setEditing(false);
    };
    // The same plausibility rule as the Body metrics form: more than 5% or
    // 5 kg from the last weigh-in is asked about before it is saved. The draft
    // stays in the field until the person confirms (or changes it).
    if (weighInPlausibility(kg, lastWeighInKg).implausible) {
      appAlert(
        'Check this weigh-in',
        coverFigures(hidden, plausibilityMessage({ kg, lastKg: lastWeighInKg, bwu, withholdFigures })),
        [
          { text: 'Change it', style: 'cancel' },
          { text: 'Save anyway', onPress: commit },
        ],
      );
      return;
    }
    commit();
  }, [bwu, weightInput, weightInputSt, weightInputStLbs, onLogWeight, lastWeighInKg, withholdFigures, hidden, dayOffset]);

  const startEdit = useCallback(() => setEditing(true), []);
  const cancelEdit = useCallback(() => {
    setShowUnits(false);
    setDayOffset(0);
    setWeightInput('');
    setWeightInputSt('');
    setWeightInputStLbs('');
    setEditing(false);
  }, []);

  // F3-1: moving to the other day drops today's own reading from the box (it is not that day's weight).
  const onDayChange = (next) => {
    setDayOffset(next);
    if (todayWeight != null) { setWeightInput(''); setWeightInputSt(''); setWeightInputStLbs(''); }
  };
  // F3-1: -0.1 / +0.1 in the person's unit. Never under the withhold (there is no figure to step from),
  // and a no-op while the box is empty. Stones keep their two fields and the auto-advance.
  const stepDraft = (next) => {
    if (!hasDraft) return;
    setWeightInput(String(Math.round(next * 10) / 10));
  };
  const draftNumber = Number(String(weightInput).replace(',', '.'));
  const showStepper = bwu !== 'st' && !withholdFigures;

  // The unit tapped beside a weight box: the same setting Settings > Units writes, as on Body metrics. Only what is
  // already in the box is written again in the new unit (an unchanged last weigh-in from its stored kilograms).
  const changeWeightUnit = (next) => {
    setShowUnits(false);
    if (next === bwu) return;
    const storedKg = hideFigures ? null : (todayWeight || lastWeightKg);
    const draft = formInUnit(
      { body_weight: weightInput, body_weight_st: weightInputSt, body_weight_st_lbs: weightInputStLbs },
      { from: bwu, to: next, entry: storedKg ? { body_weight: storedKg } : null },
    );
    setWeightInput(draft.body_weight);
    setWeightInputSt(draft.body_weight_st);
    setWeightInputStLbs(draft.body_weight_st_lbs);
    setBodyWeightUnits(next);
  };

  // The unit word and its chevron, the Body metrics weigh-in's own control.
  function renderUnitButton(unit) {
    return (
      <Press
        style={styles.unitSwitch}
        onPress={() => setShowUnits((open) => !open)}
        label={`Weight unit ${unit}. Change the unit.`}
        accessibilityState={{ expanded: showUnits }}
      >
        <Text style={live.unitText}>{unit}</Text>
        <Icon name={showUnits ? 'chevron-up' : 'chevron-down'} role="inline" color={t.colors.textSecondary} />
      </Press>
    );
  }

  function renderWeightInputRow() {
    return (
      <View style={styles.inputRow}>
        {bwu === 'st' ? (
          <View style={styles.stFields}>
            <TextField
              accessibilityLabel="Morning weight in stones"
              containerStyle={styles.weightFieldContainer}
              fieldStyle={styles.weightField}
              inputStyle={styles.weightInput}
              value={weightInputSt}
              onChangeText={onStoneChange}
              returnKeyType="next"
              placeholder="12"
              placeholderTextColor={t.colors.textMuted}
              keyboardType="number-pad"
              maxLength={2}
              autoFocus
              selectTextOnFocus
            />
            {renderUnitButton('st')}
            <TextField
              accessibilityLabel="Morning weight remaining pounds"
              ref={poundsRef}
              containerStyle={styles.weightFieldContainer}
              fieldStyle={styles.weightField}
              inputStyle={styles.weightInput}
              value={weightInputStLbs}
              onChangeText={setWeightInputStLbs}
              placeholder="7"
              placeholderTextColor={t.colors.textMuted}
              keyboardType="decimal-pad"
              maxLength={4}
            />
            {renderUnitButton('lb')}
          </View>
        ) : (
          <View style={styles.kgField}>
            {(() => {
              const field = (
                <TextField
                  accessibilityLabel={`Morning weight in ${unitLabel(bwu)}`}
                  containerStyle={styles.weightFieldContainer}
                  fieldStyle={styles.weightField}
                  inputStyle={styles.weightInput}
                  value={weightInput}
                  onChangeText={setWeightInput}
                  placeholder={unitLabel(bwu)}
                  placeholderTextColor={t.colors.textMuted}
                  keyboardType="decimal-pad"
                  autoFocus
                  selectTextOnFocus
                />
              );
              return showStepper ? (
                <Stepper
                  value={Number.isFinite(draftNumber) ? draftNumber : 0}
                  onChange={stepDraft}
                  min={1}
                  max={999}
                  step={0.1}
                  label="weight"
                  decreaseLabel={`Decrease weight by 0.1 ${unitLabel(bwu)}`}
                  increaseLabel={`Increase weight by 0.1 ${unitLabel(bwu)}`}
                  centre={field}
                  style={styles.stepperRow}
                />
              ) : field;
            })()}
            {renderUnitButton(unitLabel(bwu))}
          </View>
        )}
      </View>
    );
  }

  function renderWeightLogged() {
    const hasTrendDoor = typeof onOpenTrend === 'function';
    return (
      <TouchableOpacity
        style={styles.metricRow}
        onPress={hasTrendDoor ? onOpenTrend : startEdit}
        onLongPress={startEdit}
        delayLongPress={300}
        accessibilityRole="button"
        accessibilityLabel={hasTrendDoor
          ? `Weight ${shown(hidden, `${formatBodyWeightShort(todayWeight, bwu)} `, '')}logged today. Tap to see your trend, long press to edit.`
          : `Weight ${shown(hidden, `${formatBodyWeightShort(todayWeight, bwu)} `, '')}logged today. Tap to edit.`}
      >
        <View style={styles.metricLeft}>
          <View style={[styles.metricIcon, live.metricIcon]}>
            <Ionicons name="scale-outline" size={16} color={t.colors.textPrimary} />
          </View>
          <View style={styles.metricCopy}>
            <Text style={[styles.cellLabel, live.cellLabel]}>Morning weight</Text>
            <Text style={[styles.cellValue, live.cellValue]} numberOfLines={1}>{shown(hidden, formatBodyWeightShort(todayWeight, bwu), 'Logged today')}</Text>
          </View>
        </View>
        <View style={[styles.loggedPill, live.loggedPill]}>
          <Ionicons name="checkmark-circle" size={14} color={t.colors.success} />
          <Text style={[styles.loggedPillText, live.loggedPillText]}>Logged</Text>
        </View>
      </TouchableOpacity>
    );
  }

  function renderWeightEmpty() {
    return (
      <TouchableOpacity
        style={styles.metricRow}
        // Close-review nit (R9): the nested Log Button self-ticks on press;
        // a tap on the rest of the row must feel the same - one control,
        // one beat.
        onPress={() => { haptics.selection(); startEdit(); }}
        accessibilityRole="button"
        accessibilityLabel="Log morning weight"
      >
        <View style={styles.metricLeft}>
          <View style={[styles.metricIcon, live.metricIcon]}>
            <Ionicons name="scale-outline" size={16} color={t.colors.textPrimary} />
          </View>
          <View style={styles.metricCopy}>
            <Text style={[styles.cellLabel, live.cellLabel]}>Morning weight</Text>
            <Text style={[styles.logPrompt, live.logPrompt]} numberOfLines={1}>Not logged yet</Text>
          </View>
        </View>
        {/* C5-P37-01 (D96, applied by the lead at the Wave D/E landing): this
            was the first primary-filled button on a day-0 Home, rendered
            ABOVE the session hero's "Start workout" - two CTAs of the same
            visual weight with the lower-priority one first. Secondary weight
            keeps the row whole-tappable and the habit intact while the
            session hero owns the single primary action. */}
        <Button
          variant="secondary"
          size="sm"
          fullWidth={false}
          title="Log"
          onPress={startEdit}
          accessibilityLabel="Log morning weight"
          style={styles.metricAction}
        />
      </TouchableOpacity>
    );
  }

  // The sheet: the title, one plain line, the entry with the last weight in it (empty when Home withholds it),
  // and one "Save weight" action. It closes on the backdrop, a swipe or the back button, which cancels the draft.
  const carriesLast = todayWeight == null && prefills && lastWeightKg;
  const ownHidden = todayWeight != null && hideFigures;
  const sheet = (
    <BottomSheet visible={editing} onClose={cancelEdit} keyboardAvoiding accessibilityLabel="Morning weight">
      <View style={styles.designEdit} testID="today-weight-sheet">
        <DesignText role="sheetTitle" accessibilityRole="header">Morning weight</DesignText>
        <DesignText role="sub" muted>{dayOffset === -1 ? "Log yesterday's weight." : "Log today's weight."}</DesignText>
        <SegmentedControl
          options={[{ label: 'Today', value: 0 }, { label: 'Yesterday', value: -1 }]}
          value={dayOffset}
          onChange={onDayChange}
          accessibilityLabel="Day of this weigh-in"
        />
        {/* Design audit r8 V-005: the entry has a visible field label. */}
        <DesignText role="label">Weight</DesignText>
        {renderWeightInputRow()}
        {showUnits ? (
          <SegmentedControl
            options={WEIGHT_UNIT_OPTIONS}
            value={bwu}
            onChange={changeWeightUnit}
            accessibilityLabel="Body weight unit"
          />
        ) : null}
        {todayWeight == null || ownHidden ? (
          <DesignText role="detail" muted>{carriesLast ? "Last weigh-in. Change it to today's reading." : "Enter today's weight."}</DesignText>
        ) : null}
        {/* A toast still up from another screen is drawn above the button, never over it. */}
        <View>
          {/* The toast pads itself by the page side, which the sheet has already done. */}
          <View style={{ marginHorizontal: -sheetSide }}>
            <ToastSlot inline />
          </View>
          <Button
            title="Save weight"
            tick
            style={(!hasDraft || savingWeight) && styles.logBtnDisabled}
            onPress={submitWeight}
            disabled={!hasDraft || savingWeight}
            disabledReason={!hasDraft && !savingWeight ? 'Enter a weight to save' : undefined}
            accessibilityLabel="Save weight"
            accessibilityState={{ disabled: !hasDraft || savingWeight }}
          />
        </View>
      </View>
    </BottomSheet>
  );

  if (t.redesign) {
    // LOC-742 Step 4 (the approved Morning weight row on the grey panel), with the entry in the frame's
    // Morning weight sheet (LOC-855 ruling Q3, R216, R225, R228, R235, R287): "Log weight" and "Edit" open the
    // sheet, and no entry box stands on Today. The behaviour is the legacy strip's: the same draft, the same
    // plausibility prompt, the same prefill rule (`prefillLastWeight`) and the same save path. The TextField
    // inside the sheet picks gorhom's own input (BottomSheet's context), so the keyboard keeps one identity.
    // Under Home's own withhold (`withholdFigures`: calm mode, an open flag, a positive screening score or a
    // failed read) the row carries no "not logged" prompt line (S15, the silent weigh-in line).
    const Wrap = asRows ? View : TodayPanel;
    const wrapProps = { testID: 'today-weigh-in' };
    let row;
    if (todayWeight != null) {
      // F-093: the row stays once the weight is in, with its own Edit, so a
      // wrong reading is fixed here and not four taps away on Body metrics. The
      // figure is withheld exactly as the weekly pane withholds it (calm mode, an
      // open flag, a positive screening score, a failed read): the row then only
      // says it is logged. The trend is one tap away under "View progress".
      const figure = formatBodyWeightShort(todayWeight, bwu);
      const detail = hideFigures ? 'Logged today' : figure;
      row = (
        <TodayRow
          first
          inPanel
          chevron={false}
          leadingIcon="weight"
          label="Morning weight"
          detail={detail}
          trailing={<TodayTextAction label="Edit" icon={null} onPress={() => { haptics.selection(); startEdit(); }} accessibilityLabel={hideFigures ? 'Edit morning weight' : `Edit morning weight, ${figure}`} testID="today-weight-edit" />}
          testID="today-weight-logged"
        />
      );
    } else {
      row = (
        <TodayRow
          first
          inPanel
          chevron={false}
          leadingIcon="weight"
          label="Morning weight"
          detail={withholdFigures ? undefined : 'Not logged today'}
          trailing={<TodayTextAction label="Log weight" onPress={() => { haptics.selection(); startEdit(); }} accessibilityLabel="Log morning weight" />}
        />
      );
    }
    return (
      <>
        <Wrap {...wrapProps}>{row}</Wrap>
        {reminderCard}
        {sheet}
      </>
    );
  }

  // The flag-off layout enters the weight in the same Morning weight sheet (LOC-855 Q3, CEO ruling C: the
  // inline entry box goes on this path too).
  return (
    <>
      <View style={[styles.card, live.card]}>
        {todayWeight != null ? renderWeightLogged() : renderWeightEmpty()}
      </View>
      {sheet}
    </>
  );
}

const styles = StyleSheet.create({
  designEdit: { paddingVertical: spacing.sm, gap: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    // R9/D70 (design-cohesion sweep): app-wide card class is radius.lg
    // (16px, FOOD-DESIGN-STANDARD.md section 2); this strip's compact
    // padding/gap stays as-is, the density is deliberate.
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  metricRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  metricLeft: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  metricIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricCopy: { flex: 1, minWidth: 0, gap: spacing.xxs },
  cellLabel: {
    ...type.caption,
    color: colors.textMuted,
  },
  cellValue: {
    ...type.bodyStrong,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  loggedPill: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    // R2 (2026-07-11): badge/pill class -> radius.full (FOOD-DESIGN-STANDARD.md
    // section 4). The strip's OTHER inner sm radii (metricIcon/weightField/
    // logBtn) are a recorded density decision and stay radius.sm.
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.success,
    backgroundColor: colors.surface2,
    paddingHorizontal: spacing.sm,
  },
  loggedPillText: { ...type.caption, color: colors.textPrimary },
  logPrompt: { ...type.label, color: colors.textPrimary },
  // R9/D70: fill/radius/label now come from the shared <Button
  // variant="primary">; the compact strip keeps its own minHeight/vertical
  // padding so the pill stays this row's height, not Button's roomier default.
  metricAction: {
    minHeight: 30,
    paddingVertical: spacing.xs,
    // Founder device screenshot (Today truth repair): the Log button sat
    // ABOVE the row's icon/text instead of level with them. Button applies
    // `alignSelf: fullWidth ? 'stretch' : 'flex-start'`, and this button is
    // fullWidth={false} - so its own alignSelf overrode metricRow's
    // alignItems: 'center' and pinned it to the top of the row. In the
    // not-logged state metricCopy is three lines tall (label + prompt + the
    // two-line why caption), so the gap was plainly visible. Re-asserting
    // centre here restores the shared row alignment; size, behaviour and
    // labels are untouched.
    alignSelf: 'center',
  },
  editHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stFields: { flexDirection: 'row', gap: spacing.xs, alignItems: 'center', flex: 1 },
  // 'center', not 'baseline': the unit label ("kg"/"lbs") sits beside a
  // bordered TextField box, and baseline resolves to the input's text baseline
  // (below the box's optical centre), leaving the unit floating low. Matches
  // the sibling stFields row and HeightFeetInchesField's box+unit pairing.
  stepperRow: { flex: 1 },
  kgField: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flex: 1 },
  weightFieldContainer: {
    flex: 1,
    minWidth: 64,
  },
  weightField: {
    borderRadius: radius.md,
    // 48 (spacing.xxxl, as AppAlert's buttons use) for a comfortable touch
    // target on the one field a daily weigh-in is typed into.
    minHeight: spacing.xxxl,
  },
  weightInput: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...type.bodyStrong,
    minWidth: 64,
    fontVariant: ['tabular-nums'],
  },
  unit: { ...type.caption, color: colors.textMuted },
  // The unit beside its box is a full-size control that changes the unit, as on the Body metrics weigh-in (it
  // replaces the plain word inside the field, design audit 2026-12-19 #9).
  unitSwitch: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
    minHeight: touchTarget.minimum, minWidth: touchTarget.minimum,
  },
  logBtn: {
    borderRadius: radius.sm,
    minWidth: 76,
    // Match the weight input's minHeight (48) so the button and the field it
    // sits beside are the same height and align in the row, rather than the
    // button reading short next to the taller box.
    minHeight: spacing.xxxl,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    // Same fullWidth={false} alignSelf override as metricAction above: the
    // shared Button pins itself to flex-start, which beats inputRow's
    // alignItems: 'center'. Matching heights hid it here while the stones
    // variant (two stacked fields) exposed it; centre it explicitly so the
    // button can never drift from the field it sits beside.
    alignSelf: 'center',
  },
  logBtnDisabled: { opacity: 0.5 },
  // D153 (founder device report 2026-09-06): this label carried the dark
  // on-amber colour from before the D148 hierarchy; on the raised charcoal
  // primary it was dark on dark, so the Log button read as an empty shell.
  logBtnText: { ...type.label, color: colors.textPrimary },
});
