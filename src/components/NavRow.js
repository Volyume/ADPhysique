/**
 * NavRow and NavGroup: the grouped list of tappable rows the Coach tab (YouScreen)
 * has always used, extracted so the Progress doors (D214 lane 3) read the same
 * component (the Volume heatmap's "Volume targets" door it was first shared
 * with is gone: the editor was removed, D219, founder answer 2026-10-05).
 *
 * Moved from YouScreen.js: same selection haptic, same layout. D214 (plan
 * 7.0 rule 3, "amber only on an action, at most one per screen, never on a
 * fact"; D174's "accent as decoration" ruling): the icon tile is INK now
 * (`surface2` behind a `textSecondary` glyph) rather than amber on
 * `primaryBg`, so a list of five doors no longer carries five accents and
 * the one amber on a screen stays its one action. The spoken label carries
 * the `sub` line too, so a gate such as "N sessions to go" is read aloud.
 * The frozen `styles` block carries
 * layout and tokens at rest; `buildLiveStyles` mirrors only its colour- and
 * type-bearing keys so the row follows a theme change with no restart (the
 * tree's frozen-plus-live pattern).
 */
import { createContext, useContext, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from './Text';
import Icon from './Icon';
import { colors, spacing, radius, type, redesignTokens } from '../styles/theme';
import { holdHyphens } from '../lib/displayFormat';
import { designRole } from '../styles/designRole';
import useTheme from '../hooks/useTheme';
import * as haptics from '../lib/haptics';
import PressableCard from './PressableCard';
import Press from './Press';
import TextBesideAction from './TextBesideAction';
import Button from './Button';
import { SectionLinkFace } from './SectionHeader';
import useStackAtLargeText from '../hooks/useStackAtLargeText';

// CP-10 batch G (2026-07-11): sibling function-component scope (not
// prop-drilled `live`/`t` from YouScreen, matching NutritionTargetsScreen's
// MacroCard/WhySection precedent from batch E), own useTheme() call and the
// shared buildLiveStyles(t) (same `styles` block this component reads).
// FOUNDER DECISION (fully free, no tier split): the `pro` flag (ProBadge +
// "Part of Pro" accessibility suffix) is retired -- no row on this screen
// gates on tier any more.
// True inside a NavGroup: the row then reads the panel's hairline and drops its own first rule.
const NavGroupContext = createContext(false);

export function NavRow({
  icon, label, sub, onPress, haptic = true,
  // LOC-864 (Train, the approved RowLink): `leading` draws a status mark where the glyph sits, `action` is a subdued
  // text action on the row's own end (a SIBLING of the pressable body, never nested: AX-11), `chevron={false}` drops
  // the chevron, `first` drops the top hairline of the first row in a list or panel, `inPanel` reads the panel's
  // hairline, `expanded` marks a row that opens a list in place. An absent `icon` draws no glyph, as the approved Manage programme rows do.
  // `actionKind`: 'button' (default) is an action that does something in place, drawn as the kit's compact outlined
  // button ("Repeat"); 'link' is a word that goes somewhere, drawn as the kit's link with its chevron ("Options").
  leading, action, onAction, actionKind = 'button', chevron = true, first = false, inPanel: inPanelProp = false, expanded,
  // LOC-866: a spoken name that says more than "label. sub" (a decision row names the week it opens).
  accessibilityLabel,
  // The unread mark (components/Indicators), drawn just before the chevron.
  mark,
  // Design round 3 (2026-12-20, X-015): an optional long-press (a row's menu), so the row needs no trailing text link.
  onLongPress,
  // A row's swipe actions as accessibility actions (src/components/SwipeActionsRow.js); absent, nothing changes.
  accessibilityActions, onAccessibilityAction,
  // Design round 2 (2026-12-19, R3): a row that removes or resets something draws its words in the error ink, so it never
  // reads as an additive door. Additive and optional: absent, nothing changes.
  destructive = false,
  // Design round 5 (V5-016): a row named by the person (a saved workout) shows at most this many lines of its name, then an ellipsis.
  // Round 7 (LQ6-004): at large text the name wraps whole, with no clamp.
  labelLines,
  // R2-5 (usability round one): an optional test handle on the pressable row, additive.
  testID,
  // A row with nothing to open yet: its words only, no chevron and no press state (redesign rows).
  inert = false,
  // A door that is shut for the moment (25 Dec 2026): dimmed and not pressable, and said to be so. Additive and optional.
  disabled = false,
}) {
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const stacked = useStackAtLargeText();
  const grouped = useContext(NavGroupContext);
  const inPanel = inPanelProp || grouped;
  // R9 (D70): the house selection() beat on every nav-row tap, added once
  // here so all consumers gain it together (haptics vocabulary rule;
  // navigation taps are never the ED diary-marking exception).
  // D230 R4: `haptic={false}` is for a row whose tap WRITES the diary (the
  // Diary's copy-from-another-day rows), which keeps the recorded no-haptic
  // exception for diary-marking moments. Absent, every row ticks as before.
  const handlePress = onPress
    ? (haptic ? () => { haptics.selection(); onPress(); } : onPress)
    : onPress;
  if (t.redesign) {
    // LOC-742 Step 2: the approved hairline row (kit RowLink): a plain muted
    // glyph, the label, a muted detail, a chevron, at least 48 dp tall, and
    // the row reflows (text wraps whole) instead of cutting at large text.
    const label_ = designRole('label', t.colors.textPrimary);
    const detail_ = designRole('detail', t.colors.textMuted);
    // Kit fix (tab roots): a trailing action is a compact outlined button, a trailing link is the kit link with its chevron.
    const ruleColour = inPanel ? redesignTokens.color.lineInPanel : t.colors.borderSubtle;
    const body = (
      <>
        {leading || (icon ? <Icon name={icon} role="row" color={t.colors.textMuted} /> : null)}
        <View style={styles.navRowText}>
          <Text numberOfLines={stacked ? undefined : labelLines} maxFontSizeMultiplier={label_.maxFontSizeMultiplier} style={destructive ? [label_.style, { color: t.colors.error }] : label_.style}>{holdHyphens(label)}</Text>
          {sub ? <Text maxFontSizeMultiplier={detail_.maxFontSizeMultiplier} style={[detail_.style, styles.designDetail]}>{sub}</Text> : null}
        </View>
        {/* Design audit 2026-12-19 (#1): a row with its own action draws no chevron. Inside the body it sat left of
            the action, 92 px off every other row's chevron column; the action is the row's end mark. */}
        {/* Usability round two (X10-004): a row that opens in place (`expanded` given) draws the disclosure form, down when closed and up when open. */}
        {mark}
        {chevron && !action && !inert ? <Icon name={expanded == null ? 'chevron' : (expanded ? 'chevron-up' : 'chevron-down')} role="inline" color={t.colors.textMuted} /> : null}
      </>
    );
    const rowStyle = [styles.designRow, grouped && styles.designRowGrouped, first ? styles.designRowFirst : { borderTopColor: ruleColour }];
    if (action) {
      // The action is the row's own sibling control: the body opens the row, the action does the one thing named.
      // LOC-1017 (T1): at large text it drops under the body, at its full width (TextBesideAction, the one switch).
      return (
        <TextBesideAction
          style={[styles.designRowAction, grouped && styles.designRowGrouped, first ? styles.designRowFirst : { borderTopColor: ruleColour }]}
          gap={redesignTokens.space.md - 1}
          action={(
            actionKind === 'link' ? (
              <Press label={`${action} ${label}`} onPress={onAction} visual={20} style={[styles.designAction, styles.designActionLink, stacked && styles.designActionStacked]}>
                <SectionLinkFace label={action} />
              </Press>
            ) : (
              <View style={[styles.designAction, stacked && styles.designActionStacked]}>
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  title={action}
                  onPress={onAction}
                  accessibilityLabel={`${action} ${label}`}
                />
              </View>
            )
          )}
        >
          <PressableCard
            style={styles.designBody}
            onPress={handlePress}
            accessibilityLabel={accessibilityLabel || (sub ? `${label}. ${sub}` : label)}
            accessibilityState={expanded == null ? undefined : { expanded }}
            accessibilityActions={accessibilityActions}
            onAccessibilityAction={onAccessibilityAction}
          >
            {body}
          </PressableCard>
        </TextBesideAction>
      );
    }
    if (inert) {
      return (
        <View style={rowStyle} testID={testID} accessible accessibilityLabel={accessibilityLabel || (sub ? `${label}. ${sub}` : label)}>
          {body}
        </View>
      );
    }
    return (
      <PressableCard
        style={rowStyle}
        testID={testID}
        onPress={handlePress}
        onLongPress={onLongPress}
        disabled={disabled}
        accessibilityLabel={accessibilityLabel || (sub ? `${label}. ${sub}` : label)}
        accessibilityState={disabled ? { disabled, ...(expanded == null ? null : { expanded }) } : expanded == null ? undefined : { expanded }}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={onAccessibilityAction}
      >
        {/* The dim is on the row's contents: PressableCard animates its own opacity over the row's. */}
        {disabled ? <View style={[styles.designBody, styles.designBodyDisabled]}>{body}</View> : body}
      </PressableCard>
    );
  }
  return (
    <PressableCard
      style={[styles.navRow, live.navRow]}
      onPress={handlePress}
      accessibilityLabel={sub ? `${label}. ${sub}` : label}
    >
      <View style={[styles.navRowIcon, live.navRowIcon]}>
        <Icon name={icon} role="row" color={t.colors.textSecondary} />
      </View>
      <View style={styles.navRowText}>
        <View style={styles.navRowLabelRow}>
          <Text style={[styles.navRowLabel, live.navRowLabel]}>{label}</Text>
        </View>
        {sub ? <Text style={[styles.navRowSub, live.navRowSub]}>{sub}</Text> : null}
      </View>
      {mark}
      <Icon name="chevron" role="inline" color={t.colors.textMuted} />
    </PressableCard>
  );
}

/**
 * NavGroup
 *
 * One panel for a run of NavRows (owner order, 19 Dec 2026: rows drawn straight
 * on the page read as loose text, and Train and Coach did not match Settings).
 * The rows share one surface with the panel radius and are separated by the
 * panel's hairline: the same shape as a Settings section
 * (SettingsPrimitives' `section`), so every list of doors in the app is one
 * system. A row inside reads the panel's rule by itself; each rule is pulled
 * up by its own width, so the panel clips the one above the first row.
 */
export function NavGroup({ children, style }) {
  const t = useTheme();
  if (t.redesign) {
    return (
      <NavGroupContext.Provider value>
        {/* Round 2 light audit (U-003): the same 1 px hairline as Card in light only (the edge takes 1 px of the inset). */}
        <View style={[styles.designGroup, { backgroundColor: t.colors.surface }, t.resolvedTheme === 'light' ? { borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, paddingHorizontal: redesignTokens.space.lg - 1 } : null, style]}>{children}</View>
      </NavGroupContext.Provider>
    );
  }
  return (
    <View style={[styles.navGroup, { backgroundColor: t.colors.surface, borderColor: t.colors.borderSubtle }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  navGroup: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    overflow: 'hidden',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  navRowIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRowText: { flex: 1, minWidth: 0 },
  // Redesign: one panel for the run of rows, as a Settings section.
  designGroup: { overflow: 'hidden', borderRadius: redesignTokens.round.panel, paddingHorizontal: redesignTokens.space.lg },
  designRowGrouped: { marginTop: -StyleSheet.hairlineWidth },
  designRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: redesignTokens.space.md - 1,
    minHeight: 52,
    paddingVertical: redesignTokens.space.row,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  // The house disabled look (Button, Chip, HeaderAction and the session sheets' rows).
  designBodyDisabled: { flex: 1, opacity: 0.5 },
  designRowFirst: { borderTopWidth: 0 },
  // The row of a body and its own action: the container is TextBesideAction's (row at rest, column at large text),
  // so it carries only the row's rule and height.
  designRowAction: { minHeight: 52, paddingVertical: redesignTokens.space.row, borderTopWidth: StyleSheet.hairlineWidth },
  designBody: { minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: redesignTokens.space.md - 1 },
  designAction: { justifyContent: 'center', alignItems: 'flex-end', paddingLeft: redesignTokens.space.sm },
  // Design pass round 2 (2026-12-19): the link's words and chevron sit on one line, the chevron on the row's end and
  // centred on it (the Press is a column by default, so the chevron fell under "Options").
  designActionLink: { flexDirection: 'row', alignItems: 'center', columnGap: redesignTokens.space.xs },
  // Under the body the action starts at the body's left edge.
  designActionStacked: { alignItems: 'flex-start', paddingLeft: 0 },
  designDetail: { marginTop: 2 },
  navRowLabelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  navRowLabel: { ...type.bodyStrong, color: colors.textPrimary },
  navRowSub: { ...type.bodySm, color: colors.textSecondary, marginTop: spacing.xxs },
});

// The frozen `styles` block above stays byte-identical to the one YouScreen
// carried. This mirrors ONLY the colour/type-bearing sub-properties at
// identical rest values, so the rows carry no static island under a live
// theme toggle.
function buildLiveStyles(t) {
  return {
    navRow: { borderBottomColor: t.colors.borderSubtle },
    navRowIcon: { backgroundColor: t.colors.surface2 },
    navRowLabel: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    navRowSub: { ...t.type.bodySm, color: t.colors.textSecondary },
  };
}
