/**
 * VolyumeTabBar, the E15 tab-bar elevation (greenlit 2026-07-02; design in
 * audit/e15-signature-elements.md §2), designed together with
 * ActiveSessionMiniBar as the shared bottom band.
 *
 * Anchored, not floating (blur is banned by the Android-first material rule;
 * a floating dock steals the reclaimed edge-to-edge list height). The
 * elevation is earned through motion and material:
 *   - a sliding amber cushion behind the active icon AND its label, a
 *     UI-thread spring (motion.springs.settle) keyed to state.index;
 *   - an icon settle-scale (1 -> 1.06 -> 1, springs.press/release) on focus,
 *     pairing with the M1 selection haptic that still fires through the
 *     navigator's screenListeners (tab presses are emitted exactly like the
 *     stock bar, so the NAV-5 re-tap-to-root listeners keep working too);
 *   - under Reduce Motion the pill jumps instantly and icons do not scale.
 *
 * While ActiveWorkout is focused the whole band returns null, logging gets
 * the full screen, and the mini-bar is absent because you are ON the session
 * screen. On any other tab mid-session the mini-bar docks directly above
 * this bar. Hide-on-scroll deliberately not implemented (jittery on
 * mid-range Android, unpredictable mid-set); no centre action button (the
 * log-food candidate was Pro-gated when this was written, and a paywalled
 * centre button violated the free/pro exposure rule; the product is fully
 * free now, so that reason no longer applies, and the bar has no centre
 * button today).
 *
 * T2 (world-class-audit-2026-07-03/05-cohesion.md #4), durability fix under
 * Item 6 (D141): the Coach tab (where CoachOutput is registered, see
 * RootNavigator's ProfileStack) carries a small amber dot when there is an
 * unseen weekly coach review. Sourced from the store's hasUnseenCoachChange
 * flag, which HomeScreen now derives from a durable per-user "last viewed"
 * marker (src/lib/home/unseenCoachChange.js) rather than a 7-day mirror of
 * its own banner -- the badge no longer expires on a clock and no longer
 * clears when the Home banner's own dismiss X is tapped, only when the
 * review is actually opened (CoachOutputScreen writes the marker). Amber,
 * not red: the theme defines no alarm-dot treatment, and amber matches the
 * calm coach-update treatment rather than reading as an alarm.
 *
 * D232 (LOC-742 Step 3), redesign flag on: the bar draws only the tabs
 * navigation/shellTabs.js marks `inBar` (Today, Train, Nutrition, Progress,
 * Coach), so the Community route stays registered but has no cell. The active
 * tab is an amber marker over its icon and an ink label (amber is a marker,
 * never text), with no sliding cushion; labels cap at the tab-and-numeral
 * text size (fontScaleCaps.numeral, 1.15) so five labels fit at the largest
 * system text [LOC-1024, F-310: the labels now follow the phone's text size to 2.0x
 * and the bar re-flows to three cells a row once the text is scaled, see
 * `cellsPerRow`]; and the one dot (Coach: a new coaching update) shows only when
 * there is something new, never at zero (suggestion S14). The active label is
 * ink at weight 600 (the design's `tabActive` role, `tab` at 500 otherwise), so
 * colour is never the only cue. While Community is
 * the focused route nothing is highlighted. The Coach dot is the only dot on
 * the bar; Community's new-activity dot moved to Today's people icon. The
 * flag-off bar is unchanged.
 */
import { useEffect, useState } from 'react';
import { View, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Text from './Text';
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring, withSequence,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import useAppStore from '../store/useAppStore';
import ActiveSessionMiniBar from './ActiveSessionMiniBar';
import { colors, radius, spacing, motion, type, fontScaleCaps, redesignTokens, circle } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { REDESIGN_ENABLED } from '../lib/redesign';
import { getShellTabs } from '../navigation/shellTabs';

// Sits behind the ACTIVE ICON AND ITS LABEL as one soft cushion (founder
// review 2026-07-03: a pill behind only the icon left the label hanging
// beneath the highlight and read as unfinished). Width tracks the tab cell,
// inset each side, so the widest label sits comfortably inside;
// the height spans the whole icon-and-label block, and a rounded-rect radius
// (not a full stadium) suits the taller cushion.
const PILL_H_INSET = spacing.sm; // breathing room each side of the cushion
// D221: with six tabs a 360 dp bar gives each cell 60 dp, and "Community" (9
// glyphs at the 11 px caption, about 50 to 56 dp) would sit wider than a
// cushion inset by 8 dp each side (44 dp). Below this cell width the inset
// tightens to 2 dp (cushion 56 dp) so the label still sits on the cushion.
// D231: the bar has five tabs now (72 dp a cell at 360 dp), so the wide inset
// holds on that phone; the narrow rule still covers narrower ones.
const NARROW_CELL = 66;
const PILL_H_INSET_NARROW = spacing.xxs;
const PILL_HEIGHT = 46;
const PILL_TOP = 2;
// D232 marker: a short amber bar over the active tab's icon.
const MARKER_WIDTH = 24;
const MARKER_HEIGHT = 3;
// Route names the redesign shell registers but does not draw.
const HIDDEN_ROUTES = new Set(
  getShellTabs(true).filter((tab) => !tab.inBar).map((tab) => tab.name),
);

// D232: the design's tab label roles, 500 at rest and 600 on the active tab
// (redesignTokens.text.tab / tabActive, Inter 11, capped at 1.15x text).
function designLabelStyle(active) {
  const { fontFamily, fontSize, lineHeight } = active ? redesignTokens.text.tabActive : redesignTokens.text.tab;
  return { fontFamily, fontSize, lineHeight };
}

// LOC-1024 (F-310): navigation text follows the phone's text size to 2.0x. Five
// cells in one row fit "Nutrition" only up to about 1.15x on a 360 dp phone, so
// once the text is scaled past that the bar lays its cells out three to a row
// (two rows, the second centred), each cell wide enough for a 2.0x label.
// Exported for the test.
export const TAB_REFLOW_FONT_SCALE = 1.15;
export const TABS_PER_ROW_SCALED = 3;
export function cellsPerRow(fontScale, count) {
  return (fontScale || 1) > TAB_REFLOW_FONT_SCALE && count > TABS_PER_ROW_SCALED ? TABS_PER_ROW_SCALED : count;
}

// Per-icon micro-response: one settle-scale beat when the tab gains focus.
function TabIcon({ focused, reduceMotion, children }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (!focused || reduceMotion) return;
    scale.value = withSequence(
      withSpring(1.06, motion.springs.press),
      withSpring(1, motion.springs.release),
    );
  }, [focused, reduceMotion, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

// LOC-861 (F-308): the stock content zone is 49 dp, one point over the 48 dp
// target, so a tab was only just reachable. The redesigned bar's zone is 56 dp
// (every tab cell at least 48 high with room to spare, five across at 360 wide);
// the legacy bar keeps the stock 49. Exported for the test.
export const TAB_ZONE = REDESIGN_ENABLED ? 56 : 49;

export default function VolyumeTabBar({ state, descriptors, navigation }) {
  // CP-10 stage 3 (theming batch 2): live theme, same append-after pattern
  // as batch 1. `styles` stays frozen; `live` carries the colour-bearing
  // keys only. `color` (the per-tab icon/label ink) already read the
  // frozen singleton directly at render time (class 3, CP-10 plan section
  // 1.4) -- now reads the live hook instead so it re-renders on a flip.
  const t = useTheme();
  const live = {
    bar: { backgroundColor: t.colors.surfaceElevated, borderTopColor: t.colors.borderSubtle },
    pill: { backgroundColor: t.colors.primaryBg },
    badgeDot: { backgroundColor: t.colors.primaryFill, borderColor: t.colors.surfaceElevated },
    label: { ...t.type.bodySm, fontFamily: t.type.label.fontFamily },
    marker: { backgroundColor: t.colors.marker },
  };
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const reduceMotion = useAppStore((s) => !!s.accessibility?.reduceMotion);
  // T2: unseen weekly coach review, mirrored into the store by HomeScreen and
  // cleared by CoachOutputScreen (see the header comment above).
  const hasUnseenCoachChange = useAppStore((s) => !!s.hasUnseenCoachChange);
  const hasLiveWorkout = useAppStore((s) => !!s.activeWorkout);
  // D221 (spec 2.1/2.5): the Community tab carries the same dot when
  // `community.unseen` is true. A dot only, never a count.
  const hasUnseenCommunity = useAppStore((s) => !!s.community?.unseen);

  // D232: the routes the bar draws, and where the focused one sits among them
  // (-1 while a route the bar does not draw, Community, is focused).
  const barRoutes = REDESIGN_ENABLED
    ? state.routes.filter((r) => !HIDDEN_ROUTES.has(r.name))
    : state.routes;
  const focusedKey = state.routes[state.index]?.key;
  const barIndex = barRoutes.findIndex((r) => r.key === focusedKey);

  const [barWidth, setBarWidth] = useState(0);
  const perRow = REDESIGN_ENABLED ? cellsPerRow(fontScale, barRoutes.length) : barRoutes.length;
  const reflowed = perRow < barRoutes.length;
  const tabWidth = barRoutes.length > 0 ? barWidth / perRow : 0;
  // The cushion is the tab cell minus a small inset each side, so it wraps the
  // icon and the label together rather than just the icon.
  const pillInset = tabWidth > 0 && tabWidth < NARROW_CELL ? PILL_H_INSET_NARROW : PILL_H_INSET;
  const pillWidth = tabWidth > 0 ? Math.max(0, tabWidth - pillInset * 2) : 0;

  const pillX = useSharedValue(0);
  useEffect(() => {
    if (!tabWidth) return;
    const target = Math.max(barIndex, 0) * tabWidth + pillInset;
    pillX.value = reduceMotion ? target : withSpring(target, motion.springs.settle);
  }, [barIndex, tabWidth, pillInset, reduceMotion, pillX]);
  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: pillX.value }] }));

  // Session screen owns the full height: no tab bar, no mini-bar (you are
  // on the screen the mini-bar would return you to). The check must follow
  // every hook above (stable hook order).
  const nested = getFocusedRouteNameFromRoute(state.routes[state.index]);
  // F-244: the Year of lifts / recap story is a full-screen deck with its own close control.
  // The camera is a full-screen surface too (F-428): the tab bar over the viewfinder was in the way of the record button.
  if (nested === 'ActiveWorkout' || nested === 'YearOfLifts' || nested === 'RecapStory' || nested === 'ClipCamera') return null;
  // LOC-970 (plan D1): the exercise detail and Manage records, pushed over a running workout, are full screen with
  // their own "Return to workout" way back. Opened with no workout (Settings > Manage all records) there is nothing
  // to return to, so the tab row stays there.
  if (hasLiveWorkout && (nested === 'WorkoutExerciseDetail' || nested === 'ManageRecords' || nested === 'AllRecords')) return null;

  return (
    <View>
      <ActiveSessionMiniBar navigation={navigation} />
      <View
        // Founder defect (2026-07-12, iOS TestFlight): reproduce the stock
        // BottomTabBar's geometry exactly, which "sat perfectly" on both
        // devices before the E15 custom bar. Stock = a 49pt content zone
        // (@react-navigation/bottom-tabs DEFAULT_TABBAR_HEIGHT) with the
        // icon+label CENTRED in it, plus the system inset as padding below;
        // the bar fill runs edge-to-edge to the physical bottom and only the
        // labels lift above the home indicator. The E15 bar had instead
        // hard-coded a 60pt zone with top-aligned items (justifyContent:
        // 'flex-start'), so it rendered as a tall slab: labels floating in
        // the upper portion, a fat band of bar-colour below them down to the
        // edge -- barely visible over Android's tiny inset, glaring over the
        // iPhone's 34pt home indicator. minHeight (not height) so large
        // system text can still grow the bar rather than clip.
        style={[styles.bar, live.bar, reflowed && styles.barWrapped, { minHeight: TAB_ZONE + insets.bottom, paddingBottom: insets.bottom }]}
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
      >
        {barWidth > 0 && !REDESIGN_ENABLED ? (
          <Animated.View pointerEvents="none" style={[styles.pill, live.pill, { width: pillWidth }, pillStyle]} />
        ) : null}
        {barRoutes.map((route) => {
          const { options } = descriptors[route.key];
          const isFocused = route.key === focusedKey;
          const color = isFocused ? t.colors.primary : t.colors.textMuted;
          const label = options.title ?? route.name;
          // T2: CoachOutput lives in ProfileStack only (RootNavigator), so
          // the Coach tab is the one that carries the unseen-review badge.
          const showCoachBadge = route.name === 'ProfileTab' && hasUnseenCoachChange;
          const showCommunityBadge = route.name === 'CommunityTab' && hasUnseenCommunity;
          const accessibilityLabel = options.tabBarAccessibilityLabel ?? label;

          const onPress = () => {
            // Emitted exactly like the stock bar so the navigator's
            // screenListeners (M1 haptic) and each stack's NAV-5
            // re-tap-to-root listener keep receiving tab presses.
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };
          const onLongPress = () => {
            navigation.emit({ type: 'tabLongPress', target: route.key });
          };

          return (
            <Pressable
              key={route.key}
              style={[styles.item, reflowed && { flexGrow: 0, flexBasis: `${100 / perRow}%`, maxWidth: `${100 / perRow}%` }]}
              onPress={onPress}
              onLongPress={onLongPress}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={showCoachBadge
                ? `${accessibilityLabel}, new coaching update`
                : showCommunityBadge ? `${accessibilityLabel}, something new` : accessibilityLabel}
            >
              {REDESIGN_ENABLED && isFocused ? (
                <View pointerEvents="none" style={[styles.marker, live.marker]} />
              ) : null}
              <View style={styles.iconWrap}>
                <TabIcon focused={isFocused} reduceMotion={reduceMotion}>
                  {options.tabBarIcon
                    ? options.tabBarIcon({ focused: isFocused, color, size: 22 })
                    : null}
                </TabIcon>
                {showCoachBadge || showCommunityBadge ? <View style={[styles.badgeDot, live.badgeDot]} pointerEvents="none" /> : null}
              </View>
              <Text
                style={[styles.label, live.label, REDESIGN_ENABLED ? designLabelStyle(isFocused) : null, { color }]}
                numberOfLines={1}
                maxFontSizeMultiplier={REDESIGN_ENABLED ? (isFocused ? redesignTokens.text.tabActive.cap : redesignTokens.text.tab.cap) : fontScaleCaps.reading}
                adjustsFontSizeToFit={reflowed}
                minimumFontScale={0.8}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceElevated,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderSubtle,
  },
  // LOC-1024 (F-310): scaled text puts the cells three to a row; a short second
  // row is centred so five cells never leave one stranded at the edge.
  barWrapped: { flexWrap: 'wrap', justifyContent: 'center' },
  pill: {
    position: 'absolute',
    top: PILL_TOP, left: 0,
    height: PILL_HEIGHT,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryBg,
  },
  // Centred in the 49pt content zone, matching the stock BottomTabBar the
  // founder's "sat perfectly" build used (the E15 bar top-aligned this,
  // which is what pooled the dead band below the labels on iOS).
  item: { flex: 1, minHeight: TAB_ZONE, alignItems: 'center', justifyContent: 'center', gap: 2 },
  iconWrap: { position: 'relative' },
  // D232: the active tab's amber marker, centred over the icon.
  marker: {
    position: 'absolute',
    top: 0,
    alignSelf: 'center',
    width: MARKER_WIDTH,
    height: MARKER_HEIGHT,
    borderRadius: MARKER_HEIGHT / 2,
  },
  // T2: a calm amber dot, not an alarm-red one (the theme defines no such
  // treatment). It matches the coach-update colour; the hairline border cuts
  // it out from the icon glyph underneath it.
  badgeDot: {
    position: 'absolute',
    top: -spacing.xxs,
    right: -spacing.xxs,
    width: spacing.sm,
    height: spacing.sm,
    borderRadius: circle(spacing.sm),
    backgroundColor: colors.primaryFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.surfaceElevated,
  },
  label: { ...type.bodySm, fontFamily: type.label.fontFamily },
});
