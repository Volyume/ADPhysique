/**
 * Calm states (S11, S15): loading skeleton, offline notice, failed-save
 * toast, empty state, attention line and calm note. Same parts as the rest of
 * the kit, no shimmer, no red: the design has no alarm colour and the app's
 * voice is calm and plain. Maps to Skeleton.js, Toast.js, EmptyState.js.
 * Copy is passed in; screens take it from the app's own strings.
 */
import { StyleSheet, View } from 'react-native';
import pv from './tokens';
import T from './Type';
import { PrimaryButton } from './Buttons';
import Icon from './Icon';
import Press from './Press';

/** Static skeleton block shaped like what will arrive. `onPanel` uses the in-panel grey. */
export function SkeletonBlock({ width = '100%', height = 14, onPanel, style }) {
  return <View style={[{ width, height, borderRadius: 6, backgroundColor: onPanel ? pv.color.track : pv.color.surface }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
}

/** Skeleton for a panel plus rows, announced once as "Loading". */
export function SkeletonPage() {
  return (
    <View accessible accessibilityLabel="Loading" accessibilityRole="progressbar" testID="skeleton-page">
      <SkeletonBlock width="55%" height={14} />
      <SkeletonBlock width="80%" height={26} style={styles.gap} />
      <SkeletonBlock height={52} style={styles.gap} />
      <View style={[styles.skelPanel, styles.gap]}>
        <SkeletonBlock height={14} onPanel width="60%" />
        <SkeletonBlock height={14} onPanel style={styles.gapSm} />
        <SkeletonBlock height={14} onPanel width="75%" style={styles.gapSm} />
      </View>
      {[0, 1, 2].map((i) => <SkeletonBlock key={i} height={44} style={styles.gap} />)}
    </View>
  );
}

/** One muted line under the header: for example "Offline. Changes are saved on this phone." */
export function OfflineNotice({ children }) {
  return (
    <View accessibilityRole="text" accessibilityLiveRegion="polite" style={styles.notice} testID="offline-notice">
      <T role="detailSmall" tone="muted">{children}</T>
    </View>
  );
}

/** Failed-save toast: ink background, white text, placed by the caller above the tab bar. */
export function Toast({ message }) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles.toast} testID="toast">
      <T role="sub" tone="onInk">{message}</T>
    </View>
  );
}

/** Empty state: page title, one plain line, one primary action (the prototype's "Choose your programme"). */
export function EmptyBlock({ title, sub, actionLabel, onAction }) {
  return (
    <View style={styles.empty} testID="empty-block">
      <T role="pageTitle" accessibilityRole="header">{title}</T>
      <T role="sub" tone="muted" style={styles.emptySub}>{sub}</T>
      {actionLabel ? <View style={styles.emptyAction}><PrimaryButton label={actionLabel} onPress={onAction} /></View> : null}
    </View>
  );
}

/**
 * Attention line ("Check-in due", "Your plan can be updated"): a plain row, the same pattern Coach uses for an open
 * check-in (LOC-768 round 2, item 28). No fill and no underlined link: the words carry the meaning, the action sits
 * at the right with a chevron, and two hairlines mark the row off from the screen (LOC-768 round 3, item 46).
 */
export function AttentionLine({ children, actionLabel, onAction }) {
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={actionLabel ? `${children}. ${actionLabel}` : String(children)}
      onPress={onAction}
      style={styles.attention}
      pressedStyle={styles.attentionPressed}
      testID="attention-line"
    >
      <T role="sub" style={styles.attentionText}>{children}</T>
      {actionLabel ? (
        <View style={styles.attentionAction}>
          <T role="action">{actionLabel}</T>
          <Icon name="chevron" size={17} color={pv.color.muted} />
        </View>
      ) : null}
    </Press>
  );
}

/** Calm note on the grey panel: used where a figure or section is withheld (calm mode, open ED flag). */
export function CalmNote({ title, children }) {
  return (
    <View style={styles.calm} testID="calm-note">
      {title ? <T role="label">{title}</T> : null}
      <T role="detail" tone="muted" style={title ? styles.calmBody : null}>{children}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: 14 },
  gapSm: { marginTop: 10 },
  skelPanel: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, padding: 14 },
  notice: { paddingVertical: 8 },
  toast: { backgroundColor: pv.color.ink, borderRadius: pv.round.button, paddingVertical: 12, paddingHorizontal: 16 },
  empty: { paddingTop: 13 },
  emptySub: { marginTop: 8 },
  emptyAction: { marginTop: 18 },
  attention: { minHeight: 52, paddingVertical: 9, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 10, borderTopWidth: StyleSheet.hairlineWidth * 2, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderColor: pv.color.line },
  attentionPressed: { opacity: 0.7 },
  attentionText: { flexShrink: 1 },
  attentionAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  calm: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, paddingVertical: 12, paddingHorizontal: 14 },
  calmBody: { marginTop: 3 },
});
