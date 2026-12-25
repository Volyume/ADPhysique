/**
 * PrivacyReceipt (blueprint sections 2, 6)
 *
 * The promise the whole feature rests on: nothing about the body, food,
 * scans, injuries, coaching or check-ins ever enters Community.
 *
 * It is shown before anyone joins (the hub hero and the Join screen) and
 * again on the Community privacy screen, so the promise is readable
 * before the decision and after it.
 *
 * Lead visual review 2026-09-06, ruling V9: composes `Card radius="md"
 * padding="md"` (LOC-871: the one grey panel, as the approved screens draw it). Compact by default: a `shield-checkmark-outline`
 * glyph in amber, one `caption` line, and a `tertiary` sm "What is shared"
 * that expands the full "Others can see" / "Never shared" columns in
 * place. Nothing in the list is removed; it is only collapsed until asked
 * for. `inBand` (D221 V1, lane 2B) renders it as a band of plain text for
 * the Community screens. On a narrow width the expanded columns stack rather than truncate.
 */

import { useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Text from '../Text';
import Type from '../Type';
import Ionicons from '@expo/vector-icons/Ionicons';
import Card from '../Card';
import Button from '../Button';
import Band from './Band';
import EntryRow from './EntryRow';
import { useInPage } from './pageContext';
import {
  colors, spacing, type, iconSize, withAlpha, alpha,
} from '../../styles/theme';
import useTheme from '../../hooks/useTheme';

// Fixed copy (blueprint section 2 and docs/community-safety/
// COMMUNITY-RULES.md). It is the notice recorded against
// COMMUNITY_RULES_VERSION, so it changes only with a version bump --
// its SUBSTANCE, never a same-meaning synonym (lead ruling 2026-09-22
// item 8: this list's own "handle" to "username" wording did not need
// one).
// The two discovery lines (blueprint 70 sections 3 and 12; SD-22, SD-31):
// the training profile is on the "Others can see" side because it can be
// shared, and the right-hand column answers the question a band invites
// ("does this say where I am?") before anyone has to ask it.
const SHOWN = [
  'Your username, name and profile photo if you add one',
  'Styles, goal, gym and area you type',
  'Sessions you post, with how many sets of each exercise, and automatic ones only while "Share what I did" is on',
  'Posts you write',
  'Training profile: only the bands you choose',
];
const NEVER = [
  'Bodyweight or body data',
  'Food and nutrition',
  'Progress Scan and progress photos',
  'Injuries, coaching, check-ins',
  'Where you are now, or exact times',
];

/** The one-line compact promise, shown before anyone asks for the list. */
export const PRIVACY_RECEIPT_LINE = 'Nothing about your body, food or coaching is ever shared.';

// Layout breakpoint (not a design token), same threshold and reason as
// PartnerPrivacyReceipt: below this the columns stack so no line truncates.
const STACK_BELOW = 360;

/** A small column title inside the receipt (D221 V2: no uppercase, no amber). */
function ColumnTitle({ children }) {
  const t = useTheme();
  return (
    <Text style={[t.type.bodyStrong, { color: t.colors.textPrimary }]} accessibilityRole="header">
      {children}
    </Text>
  );
}

export default function PrivacyReceipt({ inBand = false }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const stack = width < STACK_BELOW;
  const [expanded, setExpanded] = useState(false);
  const inPage = useInPage();

  // F-345, F-346: on a Community page (inside the kit Page) "What is shared" is a
  // hairline row with a chevron (the approved door), not a bold word inside a
  // box. Same action: it opens the full list in place. A screen not yet on the
  // page keeps the text button it had.
  const expandAction = inBand && inPage ? (
    <EntryRow
      title="What is shared"
      onPress={() => setExpanded(true)}
      accessibilityLabel="What is shared. Expands the full list."
    />
  ) : (
    <Button
      variant="tertiary"
      size="sm"
      fullWidth={false}
      trailingIcon="chevron-down"
      title="What is shared"
      onPress={() => setExpanded(true)}
      accessibilityState={{ expanded }}
      accessibilityLabel="What is shared. Expands the full list."
    />
  );

  const body = (
    <>
      <View style={styles.compact}>
        <Ionicons name="shield-checkmark-outline" size={iconSize.md} color={t.colors.textPrimary} />
        <Type role="detail" style={styles.line}>
          {PRIVACY_RECEIPT_LINE}
        </Type>
      </View>
      {!expanded ? expandAction : (
        <View style={[styles.columns, stack && styles.columnsStack]}>
          <View style={styles.col}>
            <ColumnTitle>Others can see</ColumnTitle>
            {SHOWN.map((line) => (
              <Text key={line} style={[styles.itemLine, { ...t.type.bodySm, color: t.colors.textPrimary }]}>
                {line}
              </Text>
            ))}
          </View>

          {stack
            ? <View style={[styles.ruleH, { backgroundColor: withAlpha(t.colors.border, alpha.strong) }]} />
            : <View style={[styles.ruleV, { backgroundColor: withAlpha(t.colors.border, alpha.strong) }]} />}

          <View style={styles.col}>
            <ColumnTitle>Never shared</ColumnTitle>
            {NEVER.map((line) => (
              <View key={line} style={styles.neverRow}>
                <Ionicons
                  name="lock-closed-outline"
                  size={iconSize.sm}
                  color={t.colors.textSecondary}
                  style={styles.lockIcon}
                />
                <Text style={[styles.neverLine, { ...t.type.bodySm, color: t.colors.textSecondary }]}>
                  {line}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </>
  );

  // D221 V1 (lane 2B): on a Community screen the receipt is a band of plain
  // text; the card form stays for the hero and the onboarding step, which
  // sit on a surface of their own.
  // Design audit 2026-12-19 (#2, #79, #86): on a Community page the receipt is a filled panel like every other
  // section, and carries no bottom padding of its own beyond the panel's, so the gap below it is the page's.
  if (inBand && inPage) return <Band panel style={styles.bandPanel}>{body}</Band>;
  if (inBand) return <Band style={[styles.band, styles.bandGutter]}>{body}</Band>;
  return (
    <Card style={styles.card}>
      {body}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  band: { gap: spacing.sm, paddingVertical: spacing.md },
  // The line sits off the row's hairline as it sits off the panel's top (spacing pass, lead ruling 2026-12-23).
  bandPanel: { gap: spacing.md, paddingTop: spacing.md },
  bandGutter: { paddingHorizontal: spacing.lg },
  compact: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  line: { flex: 1 },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  columnsStack: { flexDirection: 'column' },
  col: { flex: 1, gap: spacing.xs },
  ruleV: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    marginHorizontal: spacing.md,
    backgroundColor: colors.border,
  },
  ruleH: {
    height: StyleSheet.hairlineWidth,
    marginVertical: spacing.md,
    backgroundColor: colors.border,
  },
  itemLine: { ...type.bodySm, color: colors.textPrimary },
  neverRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  lockIcon: { marginTop: spacing.xxs },
  neverLine: { ...type.bodySm, color: colors.textSecondary, flex: 1 },
});
