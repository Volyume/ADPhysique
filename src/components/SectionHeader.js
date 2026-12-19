/**
 * SectionHeader: the one section heading of the app (LOC-975, D3/P3).
 *
 * Seven screens and components each drew their own heading with its own link: muted with a chevron
 * (Today), muted without one (Train), ink semibold with a chevron (Progress), a Community trailing
 * action and the Settings group label. The approved frames draw one: the 18 semibold title, and at its
 * end one link that is muted, regular weight, with a chevron. This is the only place that decides it.
 * Every screen reads this component; a screen that declares a heading or a link style of its own is
 * what `sectionHeader.guard.test.js` fails on.
 *
 * Props:
 *   title, the heading (announced as one);
 *   linkLabel + onLinkPress, the one optional link (`linkAccessibilityLabel` or `linkHint` say more than
 *     the words, as "View trend. Opens Body metrics");
 *   info, a node drawn between the title and the link (the info glyph of a metric);
 *   variant, `section` (default, the 18 semibold title) or `group` (the same title naming a group of
 *     Settings rows, with the group's spacing; it takes no link);
 *   meta, a trailing read-out at the row's end ("Yesterday"), where a link would sit;
 *   style, the caller's own margin around it.
 * At large text the link drops under the title instead of squeezing it, and keeps a 48 dp hit area.
 */
import { View, StyleSheet } from 'react-native';
import SectionLabel from './SectionLabel';
import Type from './Type';
import Icon from './Icon';
import Press from './Press';
import useTheme from '../hooks/useTheme';
import { spacing } from '../styles/theme';
import { touchTarget } from '../styles/layout';

/**
 * The drawn face of the end-of-heading link: the muted words and the chevron. Callers that need their own Press
 * (a row with siblings that guards pin) wrap this; everyone else uses SectionLink.
 */
export function SectionLinkFace({ label }) {
  const t = useTheme();
  return (
    <>
      <Type role="link" tone="muted">{label}</Type>
      <Icon name="chevron" role="inline" color={t.colors.textMuted} />
    </>
  );
}

/**
 * The end-of-heading link on its own (Today's "Change", Train's "Manage"): drawn exactly as the link a
 * SectionHeader carries, words and chevron, 48 dp to touch.
 * @param {{ label: string, onPress: () => void, accessibilityLabel?: string, accessibilityHint?: string, testID?: string, style?: any }} props
 */
export function SectionLink({ label, onPress, accessibilityLabel, accessibilityHint, testID, style }) {
  return (
    <Press
      label={accessibilityLabel || label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      visual={20}
      style={[styles.link, style]}
      testID={testID}
    >
      <SectionLinkFace label={label} />
    </Press>
  );
}

/**
 * @param {{ title: string, linkLabel?: string, onLinkPress?: () => void, linkAccessibilityLabel?: string,
 *   linkHint?: string, info?: any, meta?: any, variant?: 'section'|'group', style?: any }} props
 */
export default function SectionHeader({ title, linkLabel, onLinkPress, linkAccessibilityLabel, linkHint, info, meta, variant = 'section', style }) {
  if (variant === 'group') {
    // A group label over Settings rows. Design audit 2026-12-19 (#22): it was a 14 px muted eyebrow while every tab
    // root drew its sections in the 18 semibold title, two heading systems one tap apart. It is the same title now,
    // with the group's own spacing and no link.
    return <SectionLabel variant="title" heading style={[styles.title, styles.group, style]}>{title}</SectionLabel>;
  }
  const spoken = linkAccessibilityLabel || (linkHint ? `${linkLabel}. ${linkHint}` : linkLabel);
  return (
    <View style={[styles.head, style]}>
      {/* Design pass round 3 (2026-12-19): the info glyph sits directly after the title on every screen (it was
          pushed to the far right wherever the heading had no link). A trailing read-out ("Yesterday") is `meta`. */}
      <View style={styles.titleGroup}>
        <SectionLabel variant="title" heading style={styles.title}>{title}</SectionLabel>
        {info ?? null}
      </View>
      {meta ?? null}
      {linkLabel && onLinkPress ? (
        <SectionLink label={linkLabel} accessibilityLabel={spoken} onPress={onLinkPress} />
      ) : null}
    </View>
  );
}

const HEAD_LINK_HEIGHT = 28;

const styles = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.md },
  title: { flexShrink: 1 },
  titleGroup: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, columnGap: spacing.xs },
  // The drawn link is 28 tall; Press (visual 20) grows its hit area to 48 dp with a hitSlop, so the heading row
  // no longer carries 20 dp of dead space above and below the title (owner polish 18 Dec 2026).
  link: { minHeight: HEAD_LINK_HEIGHT, minWidth: touchTarget.minimum, flexDirection: 'row', alignItems: 'center', columnGap: spacing.xs, justifyContent: 'center' },
  group: { paddingTop: spacing.lg, paddingBottom: spacing.sm },
});
