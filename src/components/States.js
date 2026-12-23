/**
 * Calm states of the approved kit that had no production twin (LOC-861 piece 4):
 * SkeletonPage, OfflineNotice and AttentionLine. Same parts as the rest of the
 * kit, no shimmer, no alarm colour: the design has none and the app's voice is
 * calm and plain. Copy is passed in; screens take it from the app's own
 * strings. Toast, EmptyState and the withheld-figure CalmNote already exist
 * (`Toast.js`, `EmptyState.js`, `progress/ProgressHome.js`).
 *
 * AttentionLine is the approved replacement for a warning-yellow banner
 * (F-316): the words carry the meaning, the action sits at the right with a
 * chevron, two hairlines set the row off, and no colour is the only carrier.
 */
import { SectionLinkFace } from './SectionHeader';
import { StyleSheet, View } from 'react-native';
import Type from './Type';
import Press from './Press';
import { Skeleton } from './Skeleton';
import useTheme from '../hooks/useTheme';
import { redesignTokens } from '../styles/theme';

const S = redesignTokens.space;

/** Skeleton for a title, a panel and rows, announced once as "Loading". */
export function SkeletonPage() {
  const t = useTheme();
  return (
    <View accessible accessibilityLabel="Loading" accessibilityRole="progressbar" testID="skeleton-page" style={styles.page}>
      <Skeleton width="55%" height={14} />
      <Skeleton width="80%" height={26} />
      <Skeleton height={52} />
      <View style={[styles.panel, { backgroundColor: t.colors.surface }]}>
        <Skeleton height={14} width="60%" />
        <Skeleton height={14} />
        <Skeleton height={14} width="75%" />
      </View>
      {[0, 1, 2].map((i) => <Skeleton key={i} height={44} />)}
    </View>
  );
}

/** One muted line under the header: "Offline. Changes are saved on this phone." */
export function OfflineNotice({ children }) {
  return (
    <View accessibilityRole="text" accessibilityLiveRegion="polite" style={styles.notice} testID="offline-notice">
      <Type role="detailSmall" tone="muted">{children}</Type>
    </View>
  );
}

/**
 * "Check-in due", "Your plan can be updated": a plain row with an optional action.
 * @param {{ children: string, actionLabel?: string, onAction?: () => void }} props
 */
/** The spoken name: the sentence, then the action. A sentence that already ends in a stop, question or exclamation mark is not given a second one (a screen reader read "...unless you change it.. Change who sees this"). */
export function attentionLabel(children, actionLabel) {
  const sentence = String(children).trim();
  if (!actionLabel) return sentence;
  return `${sentence}${/[.!?]$/.test(sentence) ? '' : '.'} ${actionLabel}`;
}

// `panel`: on a page whose other blocks are panels, the line is one too (spacing pass, lead ruling 2026-12-23).
export function AttentionLine({ children, actionLabel, onAction, panel = false }) {
  const t = useTheme();
  return (
    <Press
      label={attentionLabel(children, actionLabel)}
      onPress={onAction}
      disabled={!onAction}
      testID="attention-line"
      style={[styles.attention, { borderColor: t.colors.borderSubtle }, panel && [styles.attentionPanel, { backgroundColor: t.colors.surface, borderColor: redesignTokens.color.panelEdge }]]}
    >
      <Type role="sub" style={styles.attentionText}>{children}</Type>
      {actionLabel ? (
        <View style={styles.attentionAction}>
          <SectionLinkFace label={actionLabel} />
        </View>
      ) : null}
    </Press>
  );
}

const styles = StyleSheet.create({
  page: { gap: S.md },
  panel: { borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, padding: S.md, gap: S.sm },
  notice: { paddingVertical: S.sm },
  attention: {
    minHeight: 52,
    paddingVertical: S.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: S.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  attentionPanel: { borderRadius: redesignTokens.round.panel, borderTopWidth: redesignTokens.color.panelEdgeWidth, borderBottomWidth: redesignTokens.color.panelEdgeWidth, borderWidth: redesignTokens.color.panelEdgeWidth, paddingHorizontal: redesignTokens.space.lg, paddingTop: redesignTokens.space.md, paddingBottom: 0 },
  attentionText: { flexShrink: 1 },
  attentionAction: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: S.xs },
});
