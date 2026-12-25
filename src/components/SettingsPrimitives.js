import { cloneElement, createContext, isValidElement, useContext } from 'react';
import { View, StyleSheet, ScrollView, Pressable } from 'react-native';
import Text from './Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NavigationContext, NavigationRouteContext } from '@react-navigation/native';
import useAppStore from '../store/useAppStore';
import Icon from './Icon';
import { colors, fontSize, spacing, radius, type, redesignTokens } from '../styles/theme';
import { holdHyphens } from '../lib/displayFormat';
import { designRole } from '../styles/designRole';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import PressableCard from './PressableCard';
import BackHeader from './BackHeader';
import KeyboardAvoid from './KeyboardAvoid';
import { PageHeader } from './Page';
import SharedSectionHeader from './SectionHeader';
import { touchTarget } from '../styles/layout';

// Shared building blocks for the Settings landing page and its sub-pages.
// Pulled out of the old single-screen Settings so every sub-page renders
// rows and section cards the same way, with one source of truth for the
// row press feel and the accessibility wiring.

// The redesign row is the platform touch target plus a little air (the kit's
// RowLink is 52 dp), written from the token so the 48 dp guard reads it.
const DESIGN_ROW_MIN_HEIGHT = touchTarget.minimum + 4;

export function SettingRow({ icon, label, sub, value, onPress, destructive, rightElement, showArrow = true, accessibilityLabel, stackControl = false }) {
  // CP-10 stage 1: live theme (src/hooks/useTheme.js) instead of the static
  // colors/type imports, so a settings row re-renders correctly on a theme
  // change.
  const t = useTheme();
  // The text size from which a redesign row restacks its control under its words is the shared one.
  const stackAtLargeText = useStackAtLargeText();
  // One press feel app-wide: tappable rows use the PressableCard spring.
  // Rows that are just a label + a Switch (rightElement, no onPress) render
  // as a static View so the row itself isn't "pressable", the Switch is.
  // A switch is 27 dp high, so on a switch row a touch anywhere on the row flips it. The row stays out of the screen
  // reader's order (accessible false): the words and the switch are what it stops on, as before.
  const flips = !onPress && typeof rightElement?.props?.onValueChange === 'function' && !rightElement.props.disabled;
  const Wrapper = onPress ? PressableCard : (flips ? Pressable : View);
  const press = flips ? () => rightElement.props.onValueChange(!rightElement.props.value) : onPress;
  const flipProps = flips ? { accessible: false } : null;
  if (t.redesign) {
    // LOC-742 Step 10 (kit RowLink inside a Panel): a hairline row on the grey
    // panel, the label, its muted detail, the value and chevron. No leading
    // glyph: the approved Settings frames draw none, on the landing or any
    // sub-page, so the row ignores `icon` here (LOC-975, D13); the legacy row
    // below still draws it. At least 52 dp tall, and the words wrap
    // whole at large text. A destructive row keeps the word "delete" or "sign out"
    // carrying the meaning and also wears the error ink on its label (owner order
    // 19 Dec 2026), so a destructive row is not read as a routine one.
    // At large text a row that carries a control or a value drops it under the
    // words (the kit's SwitchRow rule, S2), so the label is never squeezed to
    // a sliver beside it.
    const label_ = designRole('label', destructive ? t.colors.error : t.colors.textPrimary);
    const detail_ = designRole('detail', t.colors.textMuted);
    const value_ = designRole('detail', t.colors.textMuted);
    // `stackControl` (additive, design audit r13 V-107): a row whose words run to several lines puts its control under them at every text size.
    const stacked = (stackAtLargeText || stackControl) && !!(value || rightElement);
    // Usability round one, R2-9 (2026-12-20): at large text a switch row keeps the switch on the title's line (the title wraps
    // beside it) and the description goes under both, so the switch is never 150 dp from its own title. Normal text and the
    // rows that ask for `stackControl` are unchanged.
    const switchBeside = stackAtLargeText && !stackControl && !!rightElement && !value;
    if (switchBeside) {
      return (
        <Wrapper
          style={[styles.designRow, styles.designRowSwitch, { borderTopColor: redesignTokens.color.lineInPanel }]}
          onPress={press}
          {...flipProps}
          accessibilityRole={onPress ? 'button' : 'none'}
          accessibilityLabel={accessibilityLabel ?? label}
        >
          <View style={styles.designSwitchHead}>
            <Text maxFontSizeMultiplier={label_.maxFontSizeMultiplier} style={[label_.style, styles.designText]}>{holdHyphens(label)}</Text>
            <View style={styles.designRightFixed}>
              {isValidElement(rightElement) && rightElement.props.accessibilityLabel == null
                ? cloneElement(rightElement, { accessibilityLabel: label })
                : rightElement}
            </View>
          </View>
          {sub ? <Text maxFontSizeMultiplier={detail_.maxFontSizeMultiplier} style={detail_.style}>{sub}</Text> : null}
        </Wrapper>
      );
    }
    return (
      <Wrapper
        style={[styles.designRow, stacked && styles.designRowStacked, { borderTopColor: redesignTokens.color.lineInPanel }]}
        onPress={press}
        {...flipProps}
        accessibilityRole={onPress ? 'button' : 'none'}
        accessibilityLabel={accessibilityLabel ?? (value ? `${label}: ${value}` : label)}
        // A row that is not a button is not a stop of its own: its words and its control are (below).
        importantForAccessibility={onPress ? undefined : 'no'}
      >
        <View style={[styles.designHead, stacked && styles.designHeadStacked]}>
          {/* A row that is not itself pressable reads its name and detail as one stop, then the control. A label on the
              outer box made a screen reader say the name, then the name again, then the detail. */}
          <View
            style={styles.designText}
            accessible={onPress ? undefined : true}
            accessibilityLabel={onPress ? undefined : [accessibilityLabel ?? label, sub && !accessibilityLabel?.includes(sub) ? sub : null].filter(Boolean).join('. ')}
          >
            <Text maxFontSizeMultiplier={label_.maxFontSizeMultiplier} style={label_.style}>{holdHyphens(label)}</Text>
            {sub ? <Text maxFontSizeMultiplier={detail_.maxFontSizeMultiplier} style={[detail_.style, styles.designSub]}>{sub}</Text> : null}
          </View>
        </View>
        {/* A control (switch, stepper) never shrinks, so it can not sit over the words: the text column takes the rest. */}
        <View style={[styles.settingRight, !!rightElement && !value && styles.designRightFixed, stacked && styles.designRightStacked, stacked && !!rightElement && !value && styles.designRightStackedEnd, stacked && !!value && !rightElement && styles.designRightStackedValue]}>
          {value ? <Text maxFontSizeMultiplier={value_.maxFontSizeMultiplier} style={[value_.style, styles.designValue, stacked && !rightElement && styles.designValueStacked]}>{value}</Text> : null}
          {isValidElement(rightElement) && rightElement.props.accessibilityLabel == null
            ? cloneElement(rightElement, { accessibilityLabel: label })
            : rightElement}
          {showArrow && onPress && !rightElement ? (
            <Icon name="chevron" role="inline" color={t.colors.textMuted} />
          ) : null}
        </View>
      </Wrapper>
    );
  }
  return (
    <Wrapper
      style={[styles.settingRow, { borderBottomColor: t.colors.borderSubtle }]}
      onPress={press}
      {...flipProps}
      accessibilityRole={onPress ? 'button' : 'none'}
      // CC33 R2-13: a pressable row is an accessibility container, so its
      // child Text (the sub) is never spoken - callers whose meaning
      // lives in the sub pass a composed label through this additive
      // override; every existing call site is byte-identical without it.
      accessibilityLabel={accessibilityLabel ?? (value ? `${label}: ${value}` : label)}
    >
      <View
        style={[
          styles.settingIcon,
          { backgroundColor: t.colors.primaryBg },
          destructive && { backgroundColor: t.colors.errorBg },
        ]}
      >
        <Icon name={icon} role="row" color={destructive ? t.colors.error : t.colors.primary} />
      </View>
      {/* Campaign 27 Pillar A (D104): minWidth: 0 added so the label column
          uses the codebase's safe flex:1 + minWidth:0 wrapping idiom. */}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={[
            styles.settingLabel,
            { ...t.type.body, color: t.colors.textPrimary },
            destructive && { color: t.colors.error },
          ]}
        >
          {label}
        </Text>
        {sub ? (
          <Text style={[styles.settingSub, { ...t.type.bodySm, color: t.colors.textMuted }]}>{sub}</Text>
        ) : null}
      </View>
      <View style={styles.settingRight}>
        {value ? (
          <Text style={[styles.settingValue, { fontSize: t.fontSize.sm, color: t.colors.textSecondary }]}>
            {value}
          </Text>
        ) : null}
        {/* A Switch passed as rightElement otherwise announces only its
            on/off state with no context; lend it the row's label. */}
        {isValidElement(rightElement) && rightElement.props.accessibilityLabel == null
          ? cloneElement(rightElement, { accessibilityLabel: label })
          : rightElement}
        {showArrow && onPress && !rightElement ? (
          <Icon name="chevron" role="inline" color={t.colors.textMuted} />
        ) : null}
      </View>
    </Wrapper>
  );
}

// The group label over a set of Settings rows is the shared SectionHeader in its `group` variant
// (the muted eyebrow, a heading to a screen reader); this is its one Settings spelling (LOC-975, D3).
export function SectionHeader({ title }) {
  return <SharedSectionHeader variant="group" title={title} />;
}

// Standard page chrome for a Settings sub-page. Pass `title` to render the
// canonical BackHeader (chevron + centred title) in place of the old stack
// header; the SafeAreaView then owns the top inset too, since no native bar
// is left to claim it. Screens not yet converted omit `title` and keep
// relying on the stack header, so this stays a no-op for them.
// `scrollRef` (additive, 2026-09-03, D133): Injuries and limitations scrolls to the
// card the add wizard just made, so a flow ends on the thing it created.
// Where a test stands in for the navigation library these contexts are absent, which reads as "no tab bar".
const NoContext = createContext(undefined);
// VolyumeTabBar hides over a running workout for these two; the page then owns the bottom inset again.
const FULL_SCREEN_OVER_WORKOUT = ['ManageRecords', 'AllRecords'];

/** Is the tab band drawn under this page? It owns the system bottom inset wherever it is. */
function useTabBarBelow() {
  const navigation = useContext(NavigationContext ?? NoContext);
  const route = useContext(NavigationRouteContext ?? NoContext);
  const liveWorkout = useAppStore((s) => !!s.activeWorkout);
  if (navigation?.getParent?.()?.getState?.()?.type !== 'tab') return false;
  return !(liveWorkout && FULL_SCREEN_OVER_WORKOUT.includes(route?.name));
}

// `keepTapsWithKeyboard` (additive, F-037): the Settings search field keeps its
// keyboard up while the results show, and without this the first tap on a
// result only dismissed the keyboard. Off for every other page.
export function SettingsPage({ title, children, scrollRef, keepTapsWithKeyboard = false }) {
  // CP-10 stage 3: live theme (src/hooks/useTheme.js) for the page
  // background, so every SettingsPage-hosted sub-screen's backdrop follows a
  // theme change instead of staying on the frozen boot-time colour while its
  // own (now-migrated) content flips live.
  const live = useSettingsStyles();
  // D104-2 phase 2c padding sweep (2026-10-09): the page gutter follows t.screenPadding.
  const t = useTheme();
  // Claiming the bottom inset under the tab band counted it twice: a blank strip the content was cut off above.
  const bottomEdge = useTabBarBelow() ? [] : ['bottom'];
  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={title ? ['top', ...bottomEdge] : bottomEdge}>
      {/* The header takes the page side, the number the rows under it use (t.screenPadding is the page token), so the two share one edge (LOC-975, D12). */}
      {title ? <PageHeader><BackHeader title={title} /></PageHeader> : null}
      {/* L03-C5 (2026-07-09 design audit): SettingsProfileScreen's first-name
          TextField has no keyboard avoidance; standardise on the app's
          keyboard avoidance here in the shared page chrome (KeyboardAvoid: on
          Android the age box on Profile sat behind the keyboard) so it covers
          every SettingsPage sub-page consistently. A no-op for sub-pages
          with no text input. */}
      <KeyboardAvoid style={styles.keyboardAvoid}>
        <ScrollView ref={scrollRef} keyboardShouldPersistTaps={keepTapsWithKeyboard ? 'handled' : undefined} contentContainerStyle={[styles.content, { paddingHorizontal: t.screenPadding }]}>{children}</ScrollView>
      </KeyboardAvoid>
    </SafeAreaView>
  );
}

// CP-10 stage 3 (docs/ux-world-class-audit-2026-07-09/
// CP-10-restart-free-theming-plan.md, Settings-family batch): the unfreeze
// for `settingsStyles`. Stage 1 left this object on the legacy static
// `colors`/`fontSize`/`type` imports deliberately (see the removed note this
// replaces) because SettingRow's own render already overrode every colour
// key it reads with a live value positioned LATER in its style array — the
// same "frozen base + live override appended after it in the array" shape
// Card.js/Button.js/Chip.js use. `useSettingsStyles()` below is that same
// live-override object, generalised so every one of the ~14 Settings
// sub-screens that reads `settingsStyles.section`/`.settingIcon`/
// `.settingLabel`/etc. DIRECTLY (bypassing SettingRow) can append it the
// same way: `style={[settingsStyles.section, live.section]}`. The static
// `settingsStyles` StyleSheet.create below is intentionally left byte-for-
// byte unchanged — at rest (no theme change since boot) the live override
// resolves to the exact same values, so this is a zero-visual-diff addition;
// only a live theme change now reaches these screens' shared chrome.
export function useSettingsStyles() {
  const t = useTheme();
  if (t.redesign) {
    // LOC-742 Step 10: the approved grouping device, the grey panel (the kit
    // Panel: `surface` fill, 12 radius, no border, no shadow). Every Settings
    // page that appends `live.section` to `settingsStyles.section` gets it.
    return {
      safe: { backgroundColor: t.colors.background },
      section: { backgroundColor: t.colors.surface, borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge },
      // Every key the old return overrode is covered, so no caller that layers
      // `[settingsStyles.X, live.X]` falls back to the static dark-palette
      // value captured at import (amber `primaryBg` chips, a dark rule).
      // The row rule is the panel's own hairline (ProfileAvatarPicker row).
      settingRow: { borderBottomColor: redesignTokens.color.lineInPanel },
      // The approved choice block (kit ChoiceBlock) is a title, a muted line
      // and the control: no icon chip. Profile, Dietary needs and the other
      // callers draw the chip with this style, so it is dropped here, once.
      settingIcon: { display: 'none' },
      settingLabel: designRole('label', t.colors.textPrimary).style,
      settingSub: designRole('detail', t.colors.textMuted).style,
      dataPrivacyNote: designRole('detail', t.colors.textMuted).style,
      // Same left edge as the row text above it (the rows pad with lg).
      a11yNote: { ...designRole('detail', t.colors.textMuted).style, paddingHorizontal: redesignTokens.space.lg, paddingBottom: redesignTokens.space.md },
    };
  }
  return {
    safe: { backgroundColor: t.colors.background },
    section: { backgroundColor: t.colors.surface, borderColor: t.colors.borderSubtle },
    settingRow: { borderBottomColor: t.colors.borderSubtle },
    settingIcon: { backgroundColor: t.colors.primaryBg },
    settingLabel: { ...t.type.body, color: t.colors.textPrimary },
    settingSub: { ...t.type.bodySm, color: t.colors.textMuted },
    dataPrivacyNote: { ...t.type.bodySm, color: t.colors.textMuted },
    a11yNote: { ...t.type.bodySm, color: t.colors.textMuted },
  };
}

export const settingsStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  keyboardAvoid: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  // Quiet edges (premium UI pass). `border` (#6E6E6E, 3.45:1 on surface) is
  // the WCAG 1.4.11 edge for a CONTROL that needs an identifiable boundary; a
  // settings SECTION is a grouping container and its rows are identified by
  // their own label, icon and chevron, so the strong edge drew a bright grey
  // outline around every group and a bright rule between every row. That is
  // the wireframe look. `borderSubtle` is the token documented for exactly
  // this job ("hairline dividers INSIDE a card") and is what the shared Card
  // primitive already uses for its own edge, so this also makes Settings
  // consistent with every other card surface in the app.
  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    // Explicit platform floor. Padding plus a 34dp icon chip already put
    // this near 66dp, so this is a no-op at rest -- but it makes the touch
    // target a GUARANTEE of the primitive rather than a side effect of its
    // content, which is what lets a surface delegate its rows here and
    // inherit the capability lane's 48dp rule (capabilityTouchTargets.guard).
    minHeight: touchTarget.minimum,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  settingIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: colors.primaryBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingIconDestructive: { backgroundColor: colors.errorBg },
  // Redesign rows. The rule is the TOP edge and each row is pulled up by its
  // own width, so the first row's rule falls outside the panel (the section
  // clips it) and the rest sit as the hairline between rows: no rule above the
  // first row and none below the last, with no knowledge of its position.
  designRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: redesignTokens.space.md,
    minHeight: DESIGN_ROW_MIN_HEIGHT,
    paddingVertical: redesignTokens.space.row,
    paddingHorizontal: redesignTokens.space.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    // Round 8: the pull-up also takes the panel's edge width (1 in light, 0 in dark), so the first row's rule falls outside
    // the border box as well, not on the edge itself (a darker line along the top of the panel).
    marginTop: -(StyleSheet.hairlineWidth + redesignTokens.color.panelEdgeWidth),
  },
  designRowStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 8, paddingBottom: redesignTokens.space.md },
  designRowSwitch: { flexDirection: 'column', alignItems: 'stretch', gap: 4, paddingBottom: redesignTokens.space.md },
  designSwitchHead: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: redesignTokens.space.md },
  designHead: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: redesignTokens.space.md },
  designHeadStacked: { flex: 0, alignSelf: 'stretch' },
  designRightStacked: { alignSelf: 'flex-start', maxWidth: '100%', flexWrap: 'wrap' },
  // Design round 5 (V5-003, 2026-12-20): a control that drops under its words still ends on the row's right edge, where the switches end.
  designRightStackedEnd: { alignSelf: 'flex-end' },
  // Round 7 (LQ6-003): a value dropped under its label reads from the left, whole words, and the chevron stays on the row's right edge.
  designRightStackedValue: { alignSelf: 'stretch', maxWidth: '100%', flexWrap: 'nowrap', justifyContent: 'space-between' },
  designValueStacked: { flex: 1, textAlign: 'left' },
  designRightFixed: { flexShrink: 0 },
  designText: { flex: 1, minWidth: 0 },
  designSub: { marginTop: 2 },
  designValue: { flexShrink: 1, textAlign: 'right' },
  settingLabel: { ...type.body, color: colors.textPrimary },
  settingSub: { ...type.bodySm, color: colors.textMuted, marginTop: spacing.xxs },
  settingLabelDestructive: { color: colors.error },
  settingRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  settingValue: { fontSize: fontSize.sm, color: colors.textSecondary },
  dataPrivacyNote: {
    ...type.bodySm,
    color: colors.textMuted,
    paddingHorizontal: spacing.xs,
    paddingBottom: spacing.sm,
  },
  a11yNote: {
    ...type.bodySm,
    color: colors.textMuted,
    fontStyle: 'italic',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
  },
});

const styles = settingsStyles;
