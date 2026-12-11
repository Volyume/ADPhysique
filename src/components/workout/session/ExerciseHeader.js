/**
 * ExerciseHeader
 *
 * The focused exercise's heading as the owner's design draws it (LOC-960 piece 2,
 * plan D4, PDF page 02; it replaces the LOC-863 header of piece 6 of LOC-855):
 * the exercise name as a page title that wraps (never fit-scaled, F-198), the
 * prescription under it ("3 sets · 8-10 reps"), then
 *
 *   - three labelled buttons, Guide, History and Records, in place of the
 *     "More" menu: the three things people reach for are named, not hidden;
 *   - a two-cell strip under them: "Estimated 1RM" (opens Records) and "Last
 *     session · best set" (opens that exact session in History). Each cell is
 *     left out when there is nothing true to show.
 *
 * The menu control that remains at the end of the name line is a discreet
 * icon-only overflow for the genuinely rare actions (film a set, remove a set,
 * warm-ups, rest timer, previous exercise, the full list). Swap exercise and Notes
 * sit on the "+ Add set" row under the set table, not here.
 *
 * This reverses two earlier rulings, by the owner's design, recorded in the
 * LOC-960 plan (D4, D5): the 8 Oct 2026 toolbar ruling (the History shortcut
 * leaves the card) and the rule that no estimate appears beside the logging
 * table. The estimate comes from the records function (exerciseHistory, the last
 * eligible session) and is labelled "Estimated" wherever it shows.
 *
 * Presentation only: every action is a callback the screen owns.
 *
 * Props
 *   name         the exercise name
 *   groupLabel   "Superset", "Giant set" or "Circuit", a caption under the name
 *   prescription the eyebrow text, already joined ("3 sets · 8-10 reps"), or null
 *   strip        { estimateText, bestText, onEstimate, onBest } or null for no strip
 *   onPressName  a tap on the name opens the Guide; when the name is cut, the tap
 *                shows the whole name instead (ClampedName's own control)
 *   onGuide, onHistory, onRecords  open the exercise detail on that tab
 *   onMenu       opens the exercise menu (volyume-section-more)
 *   menuHint     a one-word cue beside the menu glyph while the first-use
 *                logging help has never been opened
 *   skipped      a time-crunch skip: "Left out for time" under the name
 */
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import Button from '../../Button';
import ClampedName from '../../ClampedName';
import useTheme from '../../../hooks/useTheme';
import { redesignTokens } from '../../../styles/theme';

const pv = redesignTokens;
// From 1.3x text the buttons and the strip stack (the app's own switch point, LabelValueRow STACK_AT_FONT_SCALE).
const STACK_AT_FONT_SCALE = 1.3;

function StripCell({ label, value, onPress, testID, accessibilityLabel, stacked }) {
  return (
    <Press
      label={accessibilityLabel}
      onPress={onPress}
      testID={testID}
      style={[styles.cell, stacked ? null : styles.cellGrow]}
    >
      <View style={styles.cellText}>
        <Type role="detailSmall" tone="muted">{label}</Type>
        <Type role="value" numberOfLines={2}>{value}</Type>
      </View>
      <Icon name="chevron" role="inline" />
    </Press>
  );
}

export default function ExerciseHeader({
  name, groupLabel = null, prescription = null, strip = null, onGuide, onHistory, onRecords, onPressName, onMenu, menuHint = null, skipped = false,
}) {
  const t = useTheme();
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= STACK_AT_FONT_SCALE;
  const hasButtons = !!(onGuide || onHistory || onRecords);
  const hasBoth = !!(strip && strip.estimateText && strip.bestText);
  return (
    <View testID="volyume-exercise-header">
      <View style={styles.nameLine}>
        <View style={styles.name} testID="volyume-section-name">
          {onPressName ? (
            <Press
              label={`${name}. Exercise guide`}
              accessibilityHint="Opens the exercise guide"
              onPress={onPressName}
              style={styles.namePress}
            >
              <ClampedName name={name} role="pageTitle" lines={2} />
            </Press>
          ) : <ClampedName name={name} role="pageTitle" lines={2} />}
        </View>
        {onMenu ? (
          <Press
            testID="volyume-section-more"
            label={menuHint ? 'More exercise options, including how logging works' : 'More exercise options'}
            accessibilityHint="Film a set, remove a set, add warm-ups, rest timer and more"
            onPress={onMenu}
            visual={24}
            style={styles.menu}
          >
            {menuHint ? <Type role="link" tone="muted">{menuHint}</Type> : null}
            <Icon name="more" role="control" />
          </Press>
        ) : null}
      </View>
      {groupLabel ? <Type role="detail" tone="muted" style={styles.sub}>{groupLabel}</Type> : null}
      {skipped ? <Type role="detail" tone="muted" style={styles.sub}>Left out for time</Type> : null}
      {prescription ? <Type role="eyebrow" tone="muted" style={styles.sub} testID="volyume-prescription">{prescription}</Type> : null}

      {hasButtons ? (
        <View style={[styles.buttons, stacked ? styles.buttonsStacked : null]}>
          {onGuide ? (
            <View style={stacked ? null : styles.buttonCell}>
              <Button variant="secondary" size="md" icon="information-circle-outline" title="Guide" fullWidth onPress={onGuide} testID="volyume-tool-guide" accessibilityLabel="Guide for this exercise" />
            </View>
          ) : null}
          {onHistory ? (
            <View style={stacked ? null : styles.buttonCell}>
              <Button variant="secondary" size="md" icon="time-outline" title="History" fullWidth onPress={onHistory} testID="volyume-tool-history" accessibilityLabel="History of this exercise" />
            </View>
          ) : null}
          {onRecords ? (
            <View style={stacked ? null : styles.buttonCell}>
              <Button variant="secondary" size="md" icon="medal-outline" title="Records" fullWidth onPress={onRecords} testID="volyume-tool-records" accessibilityLabel="Records for this exercise" />
            </View>
          ) : null}
        </View>
      ) : null}

      {strip && (strip.estimateText || strip.bestText) ? (
        <View style={[styles.strip, { backgroundColor: t.colors.surface }, stacked ? styles.stripStacked : null]} testID="volyume-record-strip">
          {strip.estimateText ? (
            <StripCell
              label="Estimated 1RM"
              value={strip.estimateText}
              onPress={strip.onEstimate}
              testID="volyume-strip-estimate"
              accessibilityLabel={`Estimated 1RM ${strip.estimateText}. Open records`}
              stacked={stacked}
            />
          ) : null}
          {hasBoth ? <View style={stacked ? styles.dividerAcross : styles.dividerDown} /> : null}
          {strip.bestText ? (
            <StripCell
              label="Last session · best set"
              value={strip.bestText}
              onPress={strip.onBest}
              testID="volyume-strip-best"
              accessibilityLabel={`Last session, best set ${strip.bestText}. Open that session`}
              stacked={stacked}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  nameLine: { flexDirection: 'row', alignItems: 'flex-start', gap: pv.space.sm },
  name: { flex: 1, minWidth: 0 },
  namePress: { minHeight: 48, justifyContent: 'center' },
  // The trailing control ends ON the page margin, whatever it holds: no negative margin and no minimum width. The 48 dp
  // target comes from the Press hitSlop (`visual`), which grows the touch area and never the layout (LOC-976 D5).
  menu: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs },
  sub: { marginTop: pv.space.xs },
  buttons: { flexDirection: 'row', gap: pv.space.sm, marginTop: pv.space.md },
  buttonsStacked: { flexDirection: 'column' },
  buttonCell: { flex: 1, minWidth: 0 },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: pv.space.md,
    paddingVertical: pv.space.sm,
    paddingHorizontal: pv.space.md,
    borderRadius: pv.round.panel,
  },
  stripStacked: { flexDirection: 'column', alignItems: 'stretch' },
  cell: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: pv.space.sm },
  cellGrow: { flex: 1, minWidth: 0 },
  cellText: { flexShrink: 1 },
  dividerDown: { width: 1, alignSelf: 'stretch', backgroundColor: pv.color.lineInPanel, marginHorizontal: pv.space.md },
  dividerAcross: { height: 1, backgroundColor: pv.color.lineInPanel, marginVertical: pv.space.xs },
});
