/**
 * Layout blocks: Page, ScreenHeader, SectionHead, Panel, RowLink, Divider,
 * Eyebrow. Grouping uses two devices only (the approved rule): the grey Panel
 * for "act or read today", hairline RowLinks for "go somewhere else".
 * Maps to Card.js (Panel), NavRow.js (RowLink), SectionLabel.js (SectionHead),
 * ScreenHeader.js (ScreenHeader).
 */
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import pv from './tokens';
import T from './Type';
import Icon from './Icon';
import { TextLink } from './Buttons';
import { CountBadge } from './Indicators';
import Press from './Press';

/** Scrolling page on white with the approved side padding (24, or 16 at 360 wide and under). */
export function Page({ children, header, footer, testID }) {
  const { width } = useWindowDimensions();
  const side = pv.space.pageSide(width);
  return (
    <View style={styles.page} testID={testID}>
      {header}
      <ScrollView style={footer ? styles.pageScroll : undefined} contentContainerStyle={[styles.pageContent, { paddingHorizontal: side }]} showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}

/**
 * Header: screen title left, optional date and trailing controls right.
 * `trailing` carries the Community entry on Today (see CommunityEntry).
 * The title stops at one line by default (a short title beside the date); a screen whose title
 * can be long passes `titleLines` so the whole title is read (LOC-768 item 37).
 */
export function ScreenHeader({ title, date, trailing, titleLines = 1 }) {
  const { width } = useWindowDimensions();
  const side = pv.space.pageSide(width);
  return (
    <View style={[styles.header, { paddingHorizontal: side }]}>
      <T role="screenTitle" accessibilityRole="header" numberOfLines={titleLines} style={styles.headerTitle}>{title}</T>
      <View style={styles.headerExtras}>
        {date ? <T role="link" tone="muted" style={styles.date}>{date}</T> : null}
        {trailing}
      </View>
    </View>
  );
}

/**
 * The people icon at the top right of Today that opens Community (owner
 * choice: five tabs). A numeric badge appears only when there is something
 * new (S14); never amber, never shown at zero.
 */
export function CommunityEntry({ unread = 0, onPress }) {
  const label = unread > 0 ? `Community, ${unread} new` : 'Community';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={pv.hit.slop(44)} onPress={onPress} style={styles.entry} testID="community-entry">
      <Icon name="community" size={24} />
      {unread > 0 ? <View style={styles.entryBadge}><CountBadge count={unread} /></View> : null}
    </Pressable>
  );
}

/** Eyebrow: the muted line above a subject ("Next workout"). */
export function Eyebrow({ children, ...rest }) {
  return <T role="eyebrow" tone="muted" {...rest}>{children}</T>;
}

/** Section heading with an optional right-aligned link. At large text the link drops under the heading (S2). */
export function SectionHead({ title, linkLabel, onLinkPress, linkAccessibilityLabel }) {
  return (
    <View style={styles.sectionHead}>
      <T role="section" accessibilityRole="header" style={styles.sectionTitle}>{title}</T>
      {linkLabel ? <TextLink label={linkLabel} onPress={onLinkPress} accessibilityLabel={linkAccessibilityLabel} /> : null}
    </View>
  );
}

/** The grey grouped panel. `inset` rows inside it separate with the in-panel hairline. */
export function Panel({ children, style, testID }) {
  return <View style={[styles.panel, style]} testID={testID}>{children}</View>;
}

/**
 * Hairline-separated navigation row: title, muted detail, chevron. `first` drops the top hairline.
 * `leading` is a node drawn in place of the leading icon (a status mark). `chevron={false}` drops the
 * chevron for a row whose one tap target is its trailing action ("+ Log weight"): a row never carries
 * both an action and a chevron (LOC-768 item 7).
 */
export function RowLink({ label, detail, leadingIcon, leading, trailing, chevron = true, onPress, first, inPanel, accessibilityLabel, accessibilityHint, testID }) {
  const { fontScale } = useWindowDimensions();
  // S2: at large text the trailing action drops under the label instead of squeezing it.
  const stacked = Boolean(trailing) && fontScale >= 1.3;
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || (detail ? `${label}, ${detail}` : label)}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      testID={testID}
      style={[styles.row, !first && styles.rowRule, !first && inPanel && styles.rowRuleInPanel]}
      pressedStyle={styles.rowPressed}
    >
      {leading || (leadingIcon ? <Icon name={leadingIcon} size={22} color={pv.color.muted} /> : null)}
      <View style={styles.rowCopy}>
        <T role="label">{label}</T>
        {detail ? <T role="detail" tone="muted" style={styles.rowDetail}>{detail}</T> : null}
        {stacked ? <View style={styles.rowTrailingStack}>{trailing}</View> : null}
      </View>
      {stacked ? null : trailing}
      {chevron ? <Icon name="chevron" size={17} color={pv.color.muted} /> : null}
    </Press>
  );
}

export function Divider({ inPanel }) {
  return <View style={[styles.divider, inPanel && styles.dividerInPanel]} />;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: pv.color.paper },
  // With a pinned footer the scroll area takes the room left (React Native's own ScrollView default, written out), so the footer sits at the foot of the screen in the render too. Pages without a footer are unchanged.
  pageScroll: { flexGrow: 1, flexShrink: 1 },
  pageContent: { paddingTop: 10, paddingBottom: pv.space.xl },
  header: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: pv.space.sm },
  headerTitle: { flexShrink: 1 },
  headerExtras: { flexDirection: 'row', alignItems: 'center', gap: pv.space.sm },
  date: { flexShrink: 0 },
  entry: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  entryBadge: { position: 'absolute', top: 2, right: -2 },
  sectionHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 6, minHeight: 35 },
  sectionTitle: { flexShrink: 1 },
  panel: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, paddingHorizontal: 14, paddingVertical: 2 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 9 },
  rowRule: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: pv.color.line },
  rowRuleInPanel: { borderTopColor: pv.color.lineInPanel },
  rowPressed: { opacity: 0.7 },
  rowCopy: { flex: 1, minWidth: 0 },
  rowDetail: { marginTop: 2 },
  rowTrailingStack: { alignItems: 'flex-start', marginTop: 2 },
  divider: { height: 1, backgroundColor: pv.color.line },
  dividerInPanel: { backgroundColor: pv.color.lineInPanel },
});
