/**
 * ScreenHeader
 *
 * Unified top-of-screen header used by Today, Train, Eat, Progress and
 * Coach. Renders the page title on the left and the compact Volyume V on
 * the right. Full wordmarks stay reserved for splash/login/hero moments;
 * repeated app chrome uses the V so the page title remains the readable
 * anchor.
 *
 * The title is `h1` (32px InterDisplay-Bold). It had drifted to `h3` (20px
 * Inter-Medium), which left the five tab roots with no typographic anchor:
 * the page's own name rendered SMALLER than the card titles beneath it and
 * smaller than the 34px brand chip beside it, so nothing on the screen
 * ranked first. h1 is the app's existing screen-title size and sits in the
 * band Android's large top app bar (28sp) and iOS's large title (34pt) use.
 *
 * Constants:
 *   - BRAND_BOX (34): matches the compact Eat header treatment and gives
 *     the transparent V a consistent black backing on every tab screen. At
 *     h1 the chip finally reads as secondary to the title, not as the
 *     largest mark in the row.
 *   - BRAND_ICON_HEIGHT (19): keeps the V optically aligned with the title
 *     without dominating the row.
 *   - paddingBottom keeps the same airy gap below the header that
 *     the previous design used.
 *
 * AX-07 (launch accessibility audit, 2026-07-12): the title always carries
 * accessibilityRole="header" -- it is the screen's primary heading on every
 * tab screen that uses this chrome, so VoiceOver/TalkBack heading
 * navigation can land on it directly.
 */

import { View, StyleSheet } from 'react-native';
import Text from './Text';
import { spacing, circle, hitSlop } from '../styles/theme';
import Icon from './Icon';
import Press from './Press';
import { useHeaderSide, useStackHeaderSide } from './Page';
import { touchTarget } from '../styles/layout';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import { VolyumeIcon } from './BrandMark';
import Svg, { Path } from 'react-native-svg';
import { designRole } from '../styles/designRole';
import { holdHyphens } from '../lib/displayFormat';
import { useNavigation, useRoute } from '@react-navigation/native';
import { backLabelFor } from '../navigation/backLabel';
import { currentTabName } from '../hooks/useReturnToTab';

// The approved BackBar draws its own left chevron at 20 (the kit's `chevron` points right and its icon roles are
// 16/22/24/32), muted, stroke 1.7, beside the muted `link` label (loc742-samples parts.js BackChevron/BackBar).
const BACK_CHEVRON_SIZE = 20;
const BACK_CHEVRON_STROKE = 1.7;

export function BackChevron({ color }) {
  return (
    <Svg
      width={BACK_CHEVRON_SIZE}
      height={BACK_CHEVRON_SIZE}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={BACK_CHEVRON_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Path d="m15 6-6 6 6 6" />
    </Svg>
  );
}

const BRAND_BOX = 34;
const BRAND_ICON_HEIGHT = 19;

function HeaderBrandMark({ backgroundColor }) {
  return (
    <View style={[styles.brandMark, { backgroundColor }]}>
      <VolyumeIcon size={BRAND_ICON_HEIGHT} />
    </View>
  );
}

/**
 * LOC-861 (piece 4, F-128, F-129): ONE header family. `variant` picks the
 * member; the title is printed once, here, as the screen's heading, and a body
 * heading that says the same words is the duplicate F-129 counted.
 *   tab    (default) a tab root: large title, optional date and trailing node.
 *   stack  a pushed screen: back chevron row, then the title (BackHeader).
 *   sheet  a modal or sheet: the left title, an optional header action and a 48 dp close (ModalHeader);
 *          the old look keeps its centred title.
 * BackHeader and ModalHeader are thin wrappers over `stack` and `sheet`; they
 * keep their props so their many call sites do not change. The stack and sheet
 * headers pad their sides by one rule (`useStackHeaderSide`): the page-side
 * token (24, or 16 at 360 and under) with the redesign on, whether inside a
 * `Page` (its `header` prop), inside a `PageHeader`, or bare, so a header and
 * the content under it (which reads the same token through `t.screenPadding` or
 * `usePageSide()`) share one edge and no screen needs a wrapper to line up. The
 * old look keeps its fixed 16 (`spacing.lg`).
 * A tab header has no
 * settings gear or other trailing control of its own (F-337): Settings has the
 * one door, a row on Coach.
 */
/**
 * The words beside the back chevron: the previous route's screen name, from the navigator the screen sits in
 * (LOC-976, D10). Outside a navigator (an isolated mount) there is nothing to read and the label is "Back".
 */
function useBackLabel() {
  let navigation = null;
  let route = null;
  // Deliberate single-hook guard, as BackHeader's: the call order is the same for any one mount, and the hooks
  // throw outside a navigation container.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  try { navigation = useNavigation(); route = useRoute(); } catch (_) { navigation = null; route = null; }
  try {
    return backLabelFor(navigation?.getState?.(), route?.key, {
      returnToTab: route?.params?.returnToTab, currentTab: currentTabName(navigation),
    });
  } catch (_) { return 'Back'; }
}

// The one back link: muted 20 px chevron and the `link` label in a 48 dp row.
// Screens that draw their own header (the exercise detail) use this so the
// link cannot drift from the stack header's.
export function BackLink({ label, spoken, onPress, testID }) {
  const t = useTheme();
  const link_ = designRole('link', t.colors.textMuted);
  return (
    <Press label={spoken} onPress={onPress} hitSlop={hitSlop} style={styles.backTarget} testID={testID}>
      <BackChevron color={t.colors.textMuted} />
      <Text maxFontSizeMultiplier={link_.maxFontSizeMultiplier} style={link_.style}>{label}</Text>
    </Press>
  );
}

// Round 2 (M-012): a title never breaks after a hyphen ("Weekly check-/in"). The U+2011 non-breaking hyphen is in every
// Inter face the app ships (checked in the font tables), so it draws the same as "-"; the spoken title is the original.
// The swap is displayFormat's holdHyphens (round 3, N-005: letters and digits).

export function StackHeader({ title, onBack, right, backLabel }) {
  const t = useTheme();
  const side = useStackHeaderSide();
  const title_ = designRole('pageTitle', t.colors.textPrimary);
  const derived = useBackLabel();
  const label = backLabel || derived;
  return (
    <View style={[styles.stackHeader, { paddingHorizontal: side }]}>
      <View style={styles.stackRow}>
        <BackLink label={label} spoken={label === 'Back' ? 'Go back' : `Back to ${label}`} onPress={onBack} />
        <View style={styles.stackRight}>{right ?? null}</View>
      </View>
      <Text
        style={[title_.style, styles.stackTitle]}
        maxFontSizeMultiplier={title_.maxFontSizeMultiplier}
        accessibilityRole="header"
        accessibilityLabel={typeof title === 'string' ? title : undefined}
      >
        {holdHyphens(title)}
      </Text>
    </View>
  );
}

export function SheetHeader({ title, onClose, closePosition = 'right', rightAccessory = null, titleAlign = 'center' }) {
  const t = useTheme();
  const side = useStackHeaderSide();
  const stackAtLarge = useStackAtLargeText();
  // LOC-882 D3 (R143): the approved Add food frame draws the sheet title large and left-aligned with the close
  // cross at the right and no rule under the bar (the kit's ModalBar). Design audit 2026-12-19 (#43, #44): that is
  // now every redesigned sheet header (six sibling modals drew a centred 17 px title over a hairline beside it), and
  // a header action (`rightAccessory`: Save, New recipe) sits just before the cross on the same row, never on a row
  // of its own. `titleAlign` is still accepted; under the redesign it changes nothing.
  if (t.redesign) {
    void titleAlign;
    const lead_ = designRole('pageTitle', t.colors.textPrimary);
    if (stackAtLarge && rightAccessory) {
      // Round 2 (M-020): at large text the title and the cross share the first row and the header's action drops to a row
      // of its own at the right, so a short title ("New recipe") is not squeezed onto two lines beside Save.
      return (
        <View style={[styles.sheetHeaderLarge, { paddingHorizontal: side }]}>
          <View style={styles.sheetHeaderLeft}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={lead_.maxFontSizeMultiplier} style={[lead_.style, styles.sheetTitleLeft]}>
              {title}
            </Text>
            <Press label="Close" onPress={onClose} hitSlop={hitSlop} style={styles.side}>
              <Icon name="close" role="control" color={t.colors.textPrimary} />
            </Press>
          </View>
          <View style={styles.sheetActionLarge}>{rightAccessory}</View>
        </View>
      );
    }
    return (
      <View style={[styles.sheetHeaderLeft, { paddingHorizontal: side }]}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={lead_.maxFontSizeMultiplier} style={[lead_.style, styles.sheetTitleLeft]}>
          {title}
        </Text>
        {rightAccessory ? <View style={[styles.side, styles.sideGrows]}>{rightAccessory}</View> : null}
        <Press label="Close" onPress={onClose} hitSlop={hitSlop} style={styles.side}>
          <Icon name="close" role="control" color={t.colors.textPrimary} />
        </Press>
      </View>
    );
  }
  // The redesign never shrinks a label: a text action in the slot ("Save") at the
  // largest text size is wider than the fixed slot, so the slot is a floor, not a width.
  const sideStyle = t.redesign ? [styles.side, styles.sideGrows] : styles.side;
  const closeButton = (
    <Press label="Close" onPress={onClose} hitSlop={hitSlop} style={styles.side}>
      <Icon name="close" role="control" color={t.colors.textPrimary} />
    </Press>
  );
  const rightSlot = rightAccessory ? <View style={sideStyle}>{rightAccessory}</View> : <View style={styles.side} />;
  return (
    <View style={[styles.sheetHeader, { borderBottomColor: t.colors.borderSubtle, paddingHorizontal: side }]}>
      {closePosition === 'left' ? closeButton : <View style={styles.side} />}
      <Text style={[styles.sheetTitle, { ...t.type.title, color: t.colors.textPrimary }]} numberOfLines={2}>
        {title}
      </Text>
      {closePosition === 'left' ? rightSlot : closeButton}
    </View>
  );
}

export default function ScreenHeader({ title, subtitle, right, date, variant = 'tab', onBack, onClose, closePosition, rightAccessory, backLabel, titleAlign }) {
  // A tab header inside a Page pads its sides by the page token, so the title and the content under it
  // share one edge (LOC-866); outside a Page it has no side padding, as it always drew.
  const pageSide = useHeaderSide(0);
  // CP-10 stage 1: live theme instead of the static colors/type imports, so
  // this shared tab-screen header re-renders correctly on a theme change.
  const t = useTheme();
  if (variant === 'stack') return <StackHeader title={title} onBack={onBack} right={right} backLabel={backLabel} />;
  if (variant === 'sheet') return <SheetHeader title={title} onClose={onClose} closePosition={closePosition} rightAccessory={rightAccessory} titleAlign={titleAlign} />;
  if (t.redesign) {
    // LOC-742 Step 2 (kit ScreenHeader): the screen title in its own role
    // (25 semibold, follows the phone's text size to 2.0x and wraps rather than crowding the date), an optional
    // muted date and the caller's own trailing control. The compact V chip is
    // not part of the approved header. A long title wraps to a second line
    // rather than being cut, so the whole title is read.
    const title_ = designRole('screenTitle', t.colors.textPrimary);
    const date_ = designRole('link', t.colors.textMuted);
    const sub_ = designRole('sub', t.colors.textMuted);
    return (
      <View style={[styles.designWrap, { paddingHorizontal: pageSide }]}>
        <View style={styles.designRow}>
          <View style={styles.designTitleBox} testID="screen-header-title-box">
            <Text
              accessibilityRole="header"
              numberOfLines={2}
              maxFontSizeMultiplier={title_.maxFontSizeMultiplier}
              style={title_.style}
              accessibilityLabel={typeof title === 'string' ? title : undefined}
            >
              {holdHyphens(title)}
            </Text>
          </View>
          <View style={styles.designExtras} testID="screen-header-extras">
            {date ? <Text maxFontSizeMultiplier={date_.maxFontSizeMultiplier} style={[date_.style, styles.noShrink]}>{date}</Text> : null}
            {right}
          </View>
        </View>
        {subtitle ? <Text maxFontSizeMultiplier={sub_.maxFontSizeMultiplier} style={sub_.style}>{subtitle}</Text> : null}
      </View>
    );
  }
  return (
    <View style={styles.wrap}>
      <View style={styles.titleRow}>
        <Text
          style={[styles.title, { ...t.type.h1, color: t.colors.textPrimary }]}
          numberOfLines={2}
          accessibilityRole="header"
        >
          {title}
        </Text>
        <View style={styles.right}>
          {right ?? <HeaderBrandMark backgroundColor={t.colors.chipInk} />}
        </View>
      </View>
      {subtitle ? (
        <Text style={[styles.subtitle, { ...t.type.bodySm, color: t.colors.textMuted }]} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

// Layout-only (theme-invariant): text colour / type role / brand-mark
// backing colour now come from the live theme per-render above (CP-10
// stage 1) so ScreenHeader follows a theme flip with no restart.
const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xxs,
    paddingBottom: spacing.xs,
  },
  // The redesign's tab title adds no space below itself: the one gap between the title and the first block
  // is `redesignTokens.space.tabTitleToContent`, set by the screen (owner order 18 Dec 2026).
  designWrap: {
    gap: spacing.xxs,
  },
  titleRow: {
    flexDirection: 'row',
    // Align to title baseline rather than block centre so a header with
    // a subtitle below doesn't push the wordmark off-axis.
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  title: {
    flex: 1,
  },
  right: {
    marginLeft: spacing.sm,
  },
  // LOC-882 (R240, R244): the row wraps, so at 360 wide and 2.0x text the date drops under a title that
  // would otherwise be squeezed to "Toda"; the title keeps its natural width (basis auto) and only shrinks
  // when it alone is wider than the row.
  // The title's position never depends on what sits beside it: the row aligns its children to the top, the
  // title box is always at least 48 tall with the title centred in it, and the extras (Today's date and people
  // icon) are held to the same 48, so they cannot make the row, and so the title, taller or lower on any
  // tab, device or text size (owner polish 18 Dec 2026: Today sat about 7 pt lower than the other four).
  designRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  designExtras: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginLeft: 'auto', height: 48, overflow: 'visible' },
  designTitleBox: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', maxWidth: '100%', minHeight: 48, justifyContent: 'center' },
  noShrink: { flexShrink: 0 },
  brandMark: {
    width: BRAND_BOX,
    height: BRAND_BOX,
    borderRadius: circle(BRAND_BOX),
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {},
  stackHeader: { paddingTop: 2, paddingBottom: spacing.sm },
  stackRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: touchTarget.minimum },
  stackTitle: { marginTop: 2 },
  stackRight: { minWidth: touchTarget.minimum, alignItems: 'flex-end', justifyContent: 'center' },
  backTarget: { minWidth: touchTarget.minimum, minHeight: touchTarget.minimum, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: spacing.xxs, flexShrink: 1 },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  side: { width: touchTarget.minimum, minHeight: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },
  sideGrows: { width: undefined, minWidth: touchTarget.minimum },
  sheetTitle: { flex: 1, textAlign: 'center', marginHorizontal: spacing.sm },
  sheetHeaderLeft: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, minHeight: touchTarget.minimum, paddingTop: spacing.xxs },
  sheetTitleLeft: { flex: 1, minWidth: 0 },
  sheetHeaderLarge: { gap: spacing.xxs },
  sheetActionLarge: { alignItems: 'flex-end', minHeight: touchTarget.minimum, justifyContent: 'center' },
});
