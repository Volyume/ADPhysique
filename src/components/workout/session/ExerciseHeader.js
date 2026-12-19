/**
 * ExerciseHeader
 *
 * The focused exercise's heading as the owner's design draws it (LOC-960 piece 2,
 * plan D4, PDF page 02; it replaces the LOC-863 header of piece 6 of LOC-855):
 * the exercise name as a page title that wraps (never fit-scaled, F-198), the
 * prescription under it ("Back · Barbell · 3 × 6–10 reps"), then
 *
 *   - ONE action bar: a horizontally scrolling row of the kit's compact secondary
 *     buttons, Guide, History and Records first, then whatever the screen passes in
 *     `actions` (Notes, Swap, the warm-up action, Film, Why this target, More). Owner
 *     review on the phone, 19 Dec 2026: the bare text links under the table ("Add set
 *     Notes Swap More") and above it ("Add warm-up sets") read as the old design, so
 *     every exercise action is one of these buttons in one place, the way MacroFactor
 *     draws its exercise actions under the name. The row starts on the page side
 *     (`gutter`) and runs to the right screen edge; the buttons never shrink or wrap,
 *     the row scrolls, at every text size;
 *   - a two-cell strip under it: "Best" (the all-time best set by estimated max, with
 *     the estimate as a quiet second line; opens Records) and, until a working set is
 *     logged today, "Last session · best set" (opens that exact session in History);
 *     once one is, "Today" (the best working set so far this session, with its
 *     estimate against the Best figure in words: "new best" only when beaten).
 *     Owner review, 19 Dec 2026: an estimated 1RM on its own told the lifter nothing,
 *     because nothing on the page gave it a reference. Each cell is left out when
 *     there is nothing true to show.
 *
 * There is no menu control on the name line: a bare "..." was not self-explanatory (owner, 2026-12-18).
 *
 * This reverses two earlier rulings, by the owner's design, recorded in the
 * LOC-960 plan (D4, D5): the 8 Oct 2026 toolbar ruling (the History shortcut
 * leaves the card) and the rule that no estimate appears beside the logging
 * table. The estimate comes from the records function (exerciseHistory) and is
 * labelled "Est. max" wherever it shows. It is display only.
 *
 * The action bar and the exercise swipe: the page has a horizontal pan that pages
 * between exercises (useExerciseSwipeGesture). The screen passes `actionBarGesture`,
 * a Gesture.Native() for this scroll view that blocks that pan, so a sideways drag
 * that starts on the bar scrolls the bar and never pages the exercise. Unproven
 * until run on a device: Jest cannot drive gestures.
 *
 * Presentation only: every action is a callback the screen owns.
 *
 * Props
 *   name         the exercise name
 *   groupLabel   "Superset", "Giant set" or "Circuit", a caption under the name
 *   prescription the eyebrow text, already joined ("3 sets · 8-10 reps"), or null
 *   strip        { best, recent } or null for no strip. best: { value, detail, onPress };
 *                recent: { kind: 'today' | 'last', value, detail, onPress }. Either may be null
 *   onPressName  a tap on the name opens the Guide; when the name is cut, the tap
 *                shows the whole name instead (ClampedName's own control)
 *   onGuide, onHistory, onRecords  open the exercise detail on that tab
 *   actions      the rest of the bar, in order: [{ key, title, icon, onPress, testID,
 *                accessibilityLabel, accessibilityHint }]
 *   gutter       the page side, so the bar's first button lines up with the title and
 *                the row can run to the screen edge
 *   actionBarGesture  a gesture-handler gesture to attach to the bar (see above)
 *   skipped      a time-crunch skip: "Left out for time" under the name
 */
import { ScrollView, StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import Button from '../../Button';
import ClampedName from '../../ClampedName';
import useTheme from '../../../hooks/useTheme';
import useStackAtLargeText from '../../../hooks/useStackAtLargeText';
import { redesignTokens } from '../../../styles/theme';

const pv = redesignTokens;

function StripCell({ label, value, detail, onPress, testID, accessibilityLabel, stacked }) {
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
        {detail ? <Type role="detailSmall" tone="muted" testID={testID ? `${testID}-detail` : undefined}>{detail}</Type> : null}
      </View>
      <Icon name="chevron" role="inline" />
    </Press>
  );
}

export default function ExerciseHeader({
  name, groupLabel = null, prescription = null, strip = null, onGuide, onHistory, onRecords, onPressName, skipped = false,
  actions = [], gutter = 0, actionBarGesture = null,
}) {
  const t = useTheme();
  // The strip stacks at the app's one large-text switch; the action bar never does (it scrolls).
  const stacked = useStackAtLargeText();
  const best = strip?.best?.value ? strip.best : null;
  const recent = strip?.recent?.value ? strip.recent : null;
  // One door each (owner, 19 Dec 2026: no duplication): the Best cell opens Records and the Today / Last session cell
  // opens History, so the bar carries those two buttons only while their cell has nothing to show.
  const barActions = [
    onGuide ? { key: 'guide', title: 'Guide', icon: 'information-circle-outline', onPress: onGuide, testID: 'volyume-tool-guide', accessibilityLabel: 'Guide for this exercise' } : null,
    onHistory && !recent ? { key: 'history', title: 'History', icon: 'time-outline', onPress: onHistory, testID: 'volyume-tool-history', accessibilityLabel: 'History of this exercise' } : null,
    onRecords && !best ? { key: 'records', title: 'Records', icon: 'medal-outline', onPress: onRecords, testID: 'volyume-tool-records', accessibilityLabel: 'Records for this exercise' } : null,
    ...(Array.isArray(actions) ? actions : []),
  ].filter(Boolean);
  const today = recent?.kind === 'today';

  // Owner order 19 Dec 2026: the kit's compact secondary size (36 dp drawn, a 48 dp touch area from the button's own
  // hit slop). The row bleeds to both screen edges (negative margin) and pads its content back to the page side.
  const bar = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={[styles.bar, gutter ? { marginHorizontal: -gutter } : null]}
      contentContainerStyle={[styles.barContent, gutter ? { paddingHorizontal: gutter } : null]}
      testID="volyume-action-bar"
    >
      {barActions.map((a) => (
        <View key={a.key} style={styles.barItem}>
          <Button
            variant="secondary"
            size="sm"
            fullWidth={false}
            icon={a.icon}
            title={a.title}
            onPress={a.onPress}
            testID={a.testID}
            accessibilityLabel={a.accessibilityLabel}
            accessibilityHint={a.accessibilityHint}
          />
        </View>
      ))}
    </ScrollView>
  );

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
      </View>
      {groupLabel ? <Type role="detail" tone="muted" style={styles.sub}>{groupLabel}</Type> : null}
      {skipped ? <Type role="detail" tone="muted" style={styles.sub}>Left out for time</Type> : null}
      {prescription ? <Type role="eyebrow" tone="muted" style={styles.sub} testID="volyume-prescription">{prescription}</Type> : null}

      {barActions.length > 0 ? (actionBarGesture ? <GestureDetector gesture={actionBarGesture}>{bar}</GestureDetector> : bar) : null}

      {best || recent ? (
        <View style={[styles.strip, { backgroundColor: t.colors.surface }, stacked ? styles.stripStacked : null]} testID="volyume-record-strip">
          {best ? (
            <StripCell
              label="Best"
              value={best.value}
              detail={best.detail}
              onPress={best.onPress}
              testID="volyume-strip-estimate"
              accessibilityLabel={`Best set, ${best.value}${best.detail ? `. ${best.detail}` : ''}. Open records`}
              stacked={stacked}
            />
          ) : null}
          {best && recent ? <View style={stacked ? styles.dividerAcross : styles.dividerDown} /> : null}
          {recent ? (
            <StripCell
              label={today ? 'Today' : 'Last session · best set'}
              value={recent.value}
              detail={recent.detail}
              onPress={recent.onPress}
              testID={today ? 'volyume-strip-today' : 'volyume-strip-best'}
              accessibilityLabel={today
                ? `Today, best set ${recent.value}${recent.detail ? `. ${recent.detail}` : ''}. Open history`
                : `Last session, best set ${recent.value}. Open that session`}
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
  sub: { marginTop: pv.space.xs },
  bar: { marginTop: pv.space.sm, flexGrow: 0 },
  barContent: { flexDirection: 'row', alignItems: 'center', gap: pv.space.sm },
  // Each button keeps the width its label needs: the row scrolls rather than squeezing or wrapping a label.
  barItem: { flexShrink: 0 },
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
  // Each cell takes the width its label needs and shares what is left (flexBasis auto), so "Last session · best set"
  // stays on one line at 360 as PDF p02 draws it, where equal halves wrapped it (LOC-1100).
  cellGrow: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0 },
  cellText: { flexShrink: 1 },
  dividerDown: { width: 1, alignSelf: 'stretch', backgroundColor: pv.color.lineInPanel, marginHorizontal: pv.space.md },
  dividerAcross: { height: 1, backgroundColor: pv.color.lineInPanel, marginVertical: pv.space.xs },
});
