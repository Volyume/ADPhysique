/**
 * GymSummary (discovery blueprint
 * `docs/social-discovery-2026-09-06/70-DISCOVERY-BLUEPRINT.md` section 8;
 * SD-27, SD-31)
 *
 * The summary at the top of a gym page: how many lifters list it, how
 * many of them you follow, what they train, when they usually train, and
 * how many are open to training together.
 *
 * A gym page is a noticeboard, not a room (SD-27). Nothing here is live,
 * nothing is precise, and nothing says who is there now: the time line
 * reads "6 usually train evenings", which is a band about a group, never
 * an observation about a person (SD-31). The phrase itself is built
 * server-side so every surface says it the same way.
 *
 * D221 V1 (lane 2B): plain content for the band the page puts it in, not a
 * card.
 *
 * Props:
 *   summary  the payload from `gymSummary(key)`
 *   label    fallback label when the summary has none yet
 *   countLine  an honest line that replaces the plain "N lifters" count
 *   hideTitle  draw the lines without the gym's name, for a page whose header
 *              already prints it (F-350). Default false: the name is drawn.
 *
 * A count of zero is never written ("0 lifters"): the count line is left out
 * (F-350). A `countLine` the page passes is always written.
 */

import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import Chip from '../Chip';
import { spacing, type, colors } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';

/** "12 lifters" / "1 lifter" (blueprint section 6 wording). */
export function memberLine(count) {
  const n = Number(count) || 0;
  return n === 1 ? '1 lifter' : `${n} lifters`;
}

/**
 * The lines under the count, in the order the page reads them. Only the
 * true ones: a zero is left out rather than stated as "0 you follow".
 */
export function summaryLines(summary) {
  const out = [];
  const following = Number(summary?.following_count) || 0;
  if (following > 0) out.push(`${following} you follow`);
  for (const row of Array.isArray(summary?.by_time_band) ? summary.by_time_band : []) {
    const n = Number(row?.count) || 0;
    if (n > 0 && row?.label) out.push(`${n} ${row.label}`);
  }
  const partners = Number(summary?.open_to_partner_count) || 0;
  if (partners > 0) {
    out.push(partners === 1
      ? '1 open to training together'
      : `${partners} open to training together`);
  }
  return out;
}

export default function GymSummary({
  summary, label = null, countLine = null, hideTitle = false,
}) {
  const t = useTheme();
  if (!summary) return null;

  const title = summary.label || label || 'This gym';
  const countText = countLine || (Number(summary.count) > 0 ? memberLine(summary.count) : null);
  const lines = summaryLines(summary);
  const styleRows = (Array.isArray(summary.by_style) ? summary.by_style : [])
    .filter((row) => row?.label && Number(row.count) > 0);

  return (
    <View style={styles.card}>
      {hideTitle ? null : (
        <Text style={[styles.title, { ...t.type.bodyStrong, color: t.colors.textPrimary }]}>
          {title}
        </Text>
      )}
      {countText ? (
        <Text style={[styles.count, { ...t.type.bodySm, color: t.colors.textSecondary }]}>
          {/* `countLine` (26-EARLY-DAYS-SPEC.md 1.3): the summary's count
              excludes the caller, so the page passes an honest line for a
              gym the reader belongs to ("Just you so far"). */}
          {countText}
        </Text>
      ) : null}
      {lines.map((line) => (
        <Text key={line} style={[styles.line, { ...t.type.bodySm, color: t.colors.textSecondary }]}>
          {line}
        </Text>
      ))}
      {styleRows.length ? (
        <View style={styles.chips}>
          {styleRows.map((row) => (
            <Chip
              key={row.key ?? row.label}
              label={`${row.label} · ${Number(row.count)}`}
              accessibilityRole="text"
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
  title: { ...type.bodyStrong, color: colors.textPrimary },
  count: { ...type.bodySm, color: colors.textSecondary },
  line: { ...type.bodySm, color: colors.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2, marginTop: spacing.xs },
});
