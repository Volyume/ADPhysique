/**
 * ProgressStrip (design ruling
 * `docs/community-product-audit-2026-09-07/60-DESIGN-PROGRESS-COMMUNITY.md`
 * section 4, D4; presentation `52-research-community-presentation.md`
 * Part C D4)
 *
 * One horizontal strip under the caller's own profile header: sessions
 * this week, current streak, weeks consistent in the last 12, plus the
 * 8-week mini bar row underneath. No card wrapper (V19: no `h1`/`h2`,
 * `label`-weight numbers), tappable to open the Following board.
 *
 * The mini bars read `counters.c_weeks_history` (lead ruling: added to
 * the counter set alongside the other seven, computed in
 * `computeConsistency`, sent under the same `share_consistency` consent).
 * Tokens only -- no axis, no legend. Bar height is proportional to the
 * MAX of the eight values, so the tallest bar is always full height.
 *
 * Founder defect 2026-09-14 ("the graph isn't even under what it is
 * meant"): the bars were a centred row of 6 dp columns, so eight weeks of
 * history sat under the MIDDLE cell and read as belonging to "weeks
 * streak"; and a zero week drew at `hairlineWidth` in `borderSubtle`,
 * invisible on the dark ground, so eight weeks showed as five bars. The
 * bars are now a named footer band of the whole strip: a hairline above
 * it, a "Last 8 weeks" caption, and eight equal columns spanning the
 * strip's full width, each bar filling its column, with a 2 dp floor in
 * `border` so a zero week is a visible empty week.
 *
 * migrate_172 (blueprint section 4, CR-05): a fourth cell, "N PRs in 4
 * weeks", renders only once `counters.c_prs_4w` is a real number -- absent
 * (undefined) until the migration is applied server-side, and null for a
 * profile owner who shares consistency but not what they did (the extra
 * gate this one counter alone carries: SD rulings, "a PR is a moment,
 * never a table" -- a count only, no exercise, no weight, no reps).
 */

import { View, StyleSheet, Pressable } from 'react-native';
import Text from '../Text';
import Type from '../Type';
import useTheme from '../../hooks/useTheme';
import { spacing, colors, radius } from '../../styles/theme';
import { useInPage } from './pageContext';

const BAR_MAX_HEIGHT = 24;
// Inside a Community band (visual law V11) the bars stand 32 dp tall.
const BAND_BAR_MAX_HEIGHT = 32;
// A zero week is a real week with nothing in it, so it draws as a visible
// floor rather than a hairline nobody can see (founder defect 2026-09-14).
const BAR_MIN_HEIGHT = 2;

function FigureRow({ t, value, label, gutter }) {
  return (
    <View style={[styles.figureRow, { borderTopColor: t.colors.borderSubtle, paddingHorizontal: gutter }]}>
      <Text style={[t.type.body, styles.figureLabel, { color: t.colors.textPrimary }]}>{label}</Text>
      <Text style={[t.type.num('bodyStrong'), { color: t.colors.textPrimary }]}>{value}</Text>
    </View>
  );
}

function Cell({
  t, value, label, isLast, lead,
}) {
  return (
    <View
      style={[
        styles.cell,
        !isLast && { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: t.colors.borderSubtle },
      ]}
    >
      {/* Q6 recommendation, founder order 2026-09-22 item 8: the ONE
          figure that steps up on this strip is sessions this week, the
          screen's own result, so only the leading cell passes `lead`. */}
      <Text style={[styles.value, t.type.num(lead ? 'title' : 'label'), { color: t.colors.textPrimary }]}>{value}</Text>
      <Type role="detailSmall" tone="muted" style={styles.label}>{label}</Type>
    </View>
  );
}

function WeeksHistoryBars({ t, history, band, gutter }) {
  if (!Array.isArray(history) || history.length === 0) return null;
  const values = history.map((v) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0));
  const max = Math.max(0, ...values);
  const barMax = band ? BAND_BAR_MAX_HEIGHT : BAR_MAX_HEIGHT;
  return (
    <View
      style={[styles.footer, band && { paddingHorizontal: gutter }, { borderTopColor: t.colors.borderSubtle }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Type role="detailSmall" tone="muted">Last 8 weeks</Type>
      <View style={[styles.barsRow, band && styles.barsRowBand]}>
        {values.map((v, i) => {
          const height = max > 0 ? Math.max(BAR_MIN_HEIGHT, Math.round((v / max) * barMax)) : BAR_MIN_HEIGHT;
          return (
            // eslint-disable-next-line react/no-array-index-key -- fixed-length, order-stable history, no id of its own
            <View key={i} style={styles.barCol}>
              <View style={[styles.bar, { height, backgroundColor: v > 0 ? t.colors.primary : t.colors.border }]} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

export default function ProgressStrip({ counters, onPress, band = false }) {
  const t = useTheme();
  // Inside the kit page the page's own side padding is the gutter (LOC-871), so a band's rows
  // line up with every other row on the screen; outside one the band keeps its own.
  const gutter = useInPage() ? 0 : spacing.lg;
  if (!counters) return null;
  const sessions = Number(counters.c_sessions_week) || 0;
  const streak = Number(counters.c_weeks_streak) || 0;
  const consistent = Number(counters.c_consistent_weeks_12w) || 0;
  // migrate_172: shown only for a genuine number -- `Number.isFinite` (not
  // a truthy/`|| 0` coercion like the three cells above) so a real 0 still
  // renders as a cell, and null/undefined (not yet applied, or the owner
  // does not share what they did) renders no fourth cell at all.
  const hasPrs = Number.isFinite(counters.c_prs_4w);
  const prs = hasPrs ? counters.c_prs_4w : 0;

  // F9 fix: rendered without onPress (another person's profile has no
  // per-person board to open -- see CommunityProfileScreen.js), this is
  // presentational only. Both the role and the label's call-to-action
  // must say so, never announce a tap that does nothing.
  const suffix = onPress ? ' See boards' : '';
  const prsClause = hasPrs ? `, ${prs} PRs in the last four weeks` : '';
  // The bars carry real information, so the strip's own label says they
  // are there rather than leaving a chart nobody can hear.
  const historyClause = Array.isArray(counters.c_weeks_history) && counters.c_weeks_history.length
    ? ', with the last eight weeks shown as bars'
    : '';

  return (
    <Pressable
      onPress={onPress}
      style={band ? null : [styles.strip, { backgroundColor: t.colors.surface2 }]}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${sessions} ${sessions === 1 ? 'workout' : 'workouts'} this week, ${streak} ${streak === 1 ? 'week' : 'weeks'} in a row, ${consistent} consistent ${consistent === 1 ? 'week' : 'weeks'} in the last 12${prsClause}${historyClause}.${suffix}`}
    >
      {band ? (
        // Founder verdict 2026-10-09 ("the You page is a mess and doesn't
        // fit"): inside a Community card the figures are plain label and
        // figure rows, the way Progress lists its evidence, never four
        // cramped tiles.
        <View>
          <FigureRow t={t} gutter={gutter} value={sessions} label={sessions === 1 ? 'Workout this week' : 'Workouts this week'} />
          <FigureRow t={t} gutter={gutter} value={streak} label={streak === 1 ? 'Week in a row' : 'Weeks in a row'} />
          <FigureRow t={t} gutter={gutter} value={consistent} label="Consistent weeks of the last 12" />
          {hasPrs ? <FigureRow t={t} gutter={gutter} value={prs} label={prs === 1 ? 'PR in the last 4 weeks' : 'PRs in the last 4 weeks'} /> : null}
        </View>
      ) : (
        <View style={styles.cellsRow}>
          <Cell t={t} value={sessions} label={sessions === 1 ? 'workout this week' : 'workouts this week'} lead />
          <Cell t={t} value={streak} label={streak === 1 ? 'week in a row' : 'weeks in a row'} />
          <Cell t={t} value={consistent} label="consistent in 12 weeks" isLast={!hasPrs} />
          {hasPrs ? (
            <Cell t={t} value={prs} label={prs === 1 ? 'PR in 4 weeks' : 'PRs in 4 weeks'} isLast />
          ) : null}
        </View>
      )}
      <WeeksHistoryBars t={t} history={counters.c_weeks_history} band={band} gutter={gutter} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: {
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  cellsRow: { flexDirection: 'row' },
  cell: {
    flex: 1, alignItems: 'center', gap: spacing.xxs, paddingVertical: spacing.md, paddingHorizontal: spacing.xs,
  },
  // The band form: a label and its figure on one row, a hairline above.
  figureRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  figureLabel: { flex: 1 },
  value: { color: colors.textPrimary },
  label: { textAlign: 'center' },
  // The bars are a footer band of the whole strip, not of one cell: a
  // hairline above, its own caption, then eight equal columns edge to edge.
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderSubtle,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs,
    height: BAR_MAX_HEIGHT,
  },
  barsRowBand: { height: BAND_BAR_MAX_HEIGHT },
  barCol: { flex: 1, justifyContent: 'flex-end' },
  bar: { alignSelf: 'stretch', borderRadius: radius.hair },
});
