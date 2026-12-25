/**
 * RecentSessionCard - THE session row: one finished session as a hairline row,
 * drawn the same on Train (Recent sessions) and on All sessions (LOC-868, piece
 * 11, F-231). The routine's name (else the session's own name, else "Session")
 * is the title; under it one line of facts joined with the one separator; the
 * person's own word for how hard it was; a note icon when the session has
 * notes; a chevron. Tap opens the read-only Workout Summary. Moved out of
 * AnalyticsScreen.js under D231 so Train draws the same rows.
 *
 * The row is flat: a hairline above it (none on the first row of a list, as the
 * approved RowLink), no card, no border, no button on it. It is the approved
 * two lines and a chevron: the title, then the date and facts. A row never
 * carries a chevron AND a second trailing control (the approved kit's rule,
 * LOC-768 item 7; LOC-976 D9), and it does not list the session's exercises
 * (the summary it opens does).
 *
 *   `onOptions` (All sessions): the screen's options menu (Repeat, Delete), opened by a hold on the row and by the screen reader's
 *   "Options" action. It used to be a "..." control beside the chevron.
 *   `onRepeat` (Train only, on the most recent row): a "Repeat" text action under
 *   the row, doing what the Today last-session row's Repeat did. It is a SIBLING
 *   of the pressable summary area, never nested in it (AX-11 law: one touchable
 *   never inside another).
 *
 * The facts line is `date · minutes` (Train passes only the workout). Given
 * `stats` (All sessions: the session report's counts) it also prints the
 * working sets, once, and "No sets logged" for a
 * session with none (src/lib/historyGroups.js, `sessionFactParts`).
 *
 * At the phone's largest text size the text wraps whole and the row grows; no
 * height is fixed on text.
 */
import { View, StyleSheet } from 'react-native';
import Type from './Type';
import Icon from './Icon';
import Press from './Press';
import Button from './Button';
import useTheme from '../hooks/useTheme';
import { redesignTokens } from '../styles/theme';
import { safeDate, safeFormatDate } from '../lib/safeFormat';
import { SEP } from '../lib/displayFormat';
import { workoutMinutes } from '../lib/format';
import { sessionFactParts } from '../lib/historyGroups';

// The person's own word for a session's difficulty (1 to 5), the words the
// Workout Summary rates it in; the spoken label carries "4 of 5" (D214, PR-1).
const DIFFICULTY_WORDS = ['', 'Very Easy', 'Easy', 'Moderate', 'Hard', 'Brutal'];

/**
 * @param {{
 *   workout: object,
 *   onPress?: Function,
 *   onRepeat?: Function|null,
 *   onOptions?: Function|null,
 *   stats?: { setCount?: number, workingSetCount?: number, tonnage?: number }|null,
 *   atMs?: number|null,
 *   first?: boolean,
 * }} props
 */
export default function RecentSessionCard({
  workout, onPress, onRepeat = null, onOptions = null, stats = null, atMs = null, first = false,
  swipeA11y = null,
}) {
  const t = useTheme();
  // D214 (PR-9): the routine's name, else the session's own `name`, else
  // "Session", the order Home's last-session card read. `name` is overwritten
  // at finish with an exercise-derived summary, so it is only the right title
  // for a session with no routine; every session used to read "Session" here.
  const title = workout.routineName || workout.name || 'Workout';
  // History's rows carry `workout.title`, which names a blank workout by what was done and when (historyWorkoutTitle).
  const heading = workout.title || title;
  const at = atMs ?? workout.startedAt ?? workout.createdAt ?? workout.created_at ?? 0;
  // D214 (PR-1): the difficulty is rated 1 to 5, so the row prints the
  // person's own word ("Hard") and the spoken label carries "4 of 5", never
  // "/10". A value outside 1 to 5 draws nothing rather than a wrong word.
  const diff = Number(workout.sessionDifficulty);
  const diffWord = Number.isInteger(diff) && diff >= 1 && diff <= 5 ? DIFFICULTY_WORDS[diff] : null;
  const factParts = stats
    ? sessionFactParts({ durationMinutes: workout.durationMinutes, ...stats })
    : [workoutMinutes(workout.durationMinutes)].filter(Boolean);
  const facts = factParts.join(SEP);
  const hasNotes = typeof workout.notes === 'string' && workout.notes.trim().length > 0;
  const dateText = at && safeDate(at) ? safeFormatDate(at, 'EEE d MMM') : '';
  const base = diffWord
    ? `View summary for ${heading}, difficulty ${diffWord}, ${diff} of 5`
    : `View summary for ${heading}`;
  const accessibilityLabel = stats ? `${base}, ${[dateText, ...factParts].filter(Boolean).join(', ')}${hasNotes ? ', has notes' : ''}` : base;

  // The row's swipe actions (Edit, Delete) as accessibility actions too, beside Options (src/components/SwipeActionsRow.js).
  const a11yActions = [
    ...(onOptions ? [{ name: 'options', label: `Options for ${heading}` }] : []),
    ...(swipeA11y?.accessibilityActions ?? []),
  ];
  const onA11yAction = (e) => {
    if (onOptions && e?.nativeEvent?.actionName === 'options') { onOptions(); return; }
    swipeA11y?.onAccessibilityAction?.(e);
  };

  const line = (
    <View style={styles.line}>
      <Press
        label={accessibilityLabel}
        onPress={onPress}
        onLongPress={onOptions || undefined}
        accessibilityActions={a11yActions.length ? a11yActions : undefined}
        onAccessibilityAction={a11yActions.length ? onA11yAction : undefined}
        style={styles.main}
      >
        <View style={styles.text}>
          <Type role="label" numberOfLines={2}>{heading}</Type>
          <Type role="detail" tone="muted" style={styles.tabular}>
            {at && safeDate(at) ? safeFormatDate(at, 'EEE d MMM') : ''}
            {facts ? `${at && safeDate(at) ? SEP : ''}${facts}` : ''}
          </Type>
        </View>
        {diffWord ? <Type role="detail" tone="muted" testID="session-difficulty-chip">{diffWord}</Type> : null}
        {hasNotes ? <Icon name="document-text-outline" role="inline" color={t.colors.textMuted} /> : null}
        <Icon name="chevron" role="inline" color={t.colors.textMuted} />
      </Press>
    </View>
  );

  const edge = first ? styles.rowFirst : { borderTopColor: t.colors.borderSubtle };
  if (!onRepeat) return <View style={[styles.row, edge]}>{line}</View>;
  return (
    <View style={[styles.row, edge]} testID="recent-session-newest">
      {line}
      <View style={styles.repeatRow}>
        <Button
          variant="tertiary"
          size="sm"
          fullWidth={false}
          title="Repeat"
          icon="refresh-outline"
          hitSlop={8}
          onPress={onRepeat}
          accessibilityLabel="Repeat last workout"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderTopWidth: StyleSheet.hairlineWidth },
  rowFirst: { borderTopWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center' },
  main: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    gap: redesignTokens.space.md,
    minHeight: 52, paddingVertical: redesignTokens.space.sm,
  },
  text: { flex: 1, minWidth: 0, gap: redesignTokens.space.hair },
  tabular: { fontVariant: ['tabular-nums'] },
  repeatRow: { alignItems: 'flex-start', paddingBottom: redesignTokens.space.sm },
});
