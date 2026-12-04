/**
 * RecentSessionCard - THE session row: one finished session as a hairline row,
 * drawn the same on Train (Recent sessions) and on All sessions (LOC-868, piece
 * 11, F-231). The routine's name (else the session's own name, else "Session")
 * is the title; under it one line of facts joined with the one separator; the
 * person's own word for how hard it was; a note icon when the session has
 * notes; a chevron. Tap opens the read-only Workout Summary. Moved out of
 * AnalyticsScreen.js under D231 so Train draws the same rows.
 *
 * The row is flat: a hairline above it, no card, no border, no button on it.
 * What used to be buttons on every card sits behind ONE named control:
 *
 *   `onOptions` (All sessions): a 48 dp "options" control at the row's end that
 *   opens the screen's menu (Repeat as-is, View in Plans, Delete).
 *   `onRepeat` (Train only, on the most recent row): a "Repeat" text action under
 *   the row, doing what the Today last-session row's Repeat did.
 *
 * Both are SIBLINGS of the pressable summary area, never nested in it (AX-11
 * law: one touchable never inside another).
 *
 * The facts line is `date · minutes` (Train passes only the workout). Given
 * `stats` (All sessions: the session report's counts) it also prints the
 * working sets and the load lifted, each once, and "No sets logged" for a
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
import { touchTarget } from '../styles/layout';
import { safeDate, safeFormatDate } from '../lib/safeFormat';
import { SEP } from '../lib/displayFormat';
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
 *   units?: string,
 *   exerciseNames?: string[]|null,
 *   atMs?: number|null,
 * }} props
 */
export default function RecentSessionCard({
  workout, onPress, onRepeat = null, onOptions = null, stats = null, units = 'kg', exerciseNames = null, atMs = null,
}) {
  const t = useTheme();
  // D214 (PR-9): the routine's name, else the session's own `name`, else
  // "Session", the order Home's last-session card read. `name` is overwritten
  // at finish with an exercise-derived summary, so it is only the right title
  // for a session with no routine; every session used to read "Session" here.
  const title = workout.routineName || workout.name || 'Session';
  const at = atMs ?? workout.startedAt ?? workout.createdAt ?? workout.created_at ?? 0;
  // D214 (PR-1): the difficulty is rated 1 to 5, so the row prints the
  // person's own word ("Hard") and the spoken label carries "4 of 5", never
  // "/10". A value outside 1 to 5 draws nothing rather than a wrong word.
  const diff = Number(workout.sessionDifficulty);
  const diffWord = Number.isInteger(diff) && diff >= 1 && diff <= 5 ? DIFFICULTY_WORDS[diff] : null;
  const factParts = stats
    ? sessionFactParts({ durationMinutes: workout.durationMinutes, ...stats }, units)
    : (workout.durationMinutes ? [`${workout.durationMinutes} min`] : []);
  const facts = factParts.join(SEP);
  const hasNotes = typeof workout.notes === 'string' && workout.notes.trim().length > 0;
  const dateText = at && safeDate(at) ? safeFormatDate(at, 'EEE d MMM') : '';
  // A fact is said once: the names line is left out when the title already is
  // those names (a session with no routine is titled with its exercises).
  const namesLine = namesWorthPrinting(title, exerciseNames);

  const base = diffWord
    ? `View summary for ${title}, difficulty ${diffWord}, ${diff} of 5`
    : `View summary for ${title}`;
  const accessibilityLabel = stats ? `${base}, ${[dateText, ...factParts].filter(Boolean).join(', ')}${hasNotes ? ', has notes' : ''}` : base;

  const line = (
    <View style={styles.line}>
      <Press label={accessibilityLabel} onPress={onPress} style={styles.main}>
        <View style={styles.text}>
          <Type role="label" numberOfLines={2}>{title}</Type>
          <Type role="detail" tone="muted" style={styles.tabular}>
            {at && safeDate(at) ? safeFormatDate(at, 'EEE d MMM') : ''}
            {facts ? `${at && safeDate(at) ? SEP : ''}${facts}` : ''}
          </Type>
          {namesLine ? <Type role="detail" tone="muted" numberOfLines={2}>{namesLine}</Type> : null}
        </View>
        {diffWord ? <Type role="detail" tone="muted" testID="session-difficulty-chip">{diffWord}</Type> : null}
        {hasNotes ? <Icon name="document-text-outline" role="inline" color={t.colors.textMuted} /> : null}
        <Icon name="chevron" role="inline" color={t.colors.textMuted} />
      </Press>
      {onOptions ? (
        <Press label={`Options for ${title}${dateText ? `, ${dateText}` : ''}`} onPress={onOptions} style={styles.options}>
          <Icon name="more" role="control" color={t.colors.textSecondary} />
        </Press>
      ) : null}
    </View>
  );

  const edge = { borderTopColor: t.colors.borderSubtle };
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
          accessibilityLabel="Repeat last session"
        />
      </View>
    </View>
  );
}

/** The exercise names as one line, or null when there are none or the title already says them. */
function namesWorthPrinting(title, names) {
  if (!Array.isArray(names) || names.length === 0) return null;
  const joined = names.join(', ');
  const asTitle = String(title).toLowerCase();
  if (asTitle === joined.toLowerCase()) return null;
  if (names.every((n) => asTitle.includes(String(n).toLowerCase()))) return null;
  return joined;
}

const styles = StyleSheet.create({
  row: { borderTopWidth: StyleSheet.hairlineWidth * 2 },
  line: { flexDirection: 'row', alignItems: 'center' },
  main: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    gap: redesignTokens.space.md,
    minHeight: 52, paddingVertical: redesignTokens.space.sm,
  },
  text: { flex: 1, minWidth: 0, gap: redesignTokens.space.hair },
  tabular: { fontVariant: ['tabular-nums'] },
  options: { width: touchTarget.minimum, minHeight: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },
  repeatRow: { alignItems: 'flex-start', paddingBottom: redesignTokens.space.sm },
});
