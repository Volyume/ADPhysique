// VolyumeChart, the app's single line/area chart (COMP-019 Stage 1b).
//
// Renders through the hand-rolled SVG engine (react-native-svg + the
// unit-tested maths in ../lib/chartGeometry). On top of that static render it
// adds a tap-and-hold scrub: long-press (300ms) shows a crosshair + tooltip,
// dragging snaps to the nearest point with a selection haptic per point
// (haptics.selection() already no-ops under Reduce Motion, the off-switch the
// proposal requires). No pinch/pan (evidence: windowing > scrubbing > zoom).
//
// With `interactive={false}` (the default) it is a plain static chart, this is
// what the body-metrics, weight-trend and other non-scrub hosts use, so the app
// keeps ONE line-chart engine. (It superseded the old standalone SvgLineChart,
// now removed.)
//
// IMPLEMENTATION NOTE: the COMP-019 blueprint proposed redrawing the line in
// Skia. The chart is static during a scrub (only the crosshair + tooltip move),
// so Skia buys no user-visible benefit for snap-to-point scrubbing while adding
// font/canvas complexity; rendering through the existing SVG engine keeps a
// single chart engine and is the lower-risk path. The interaction (windows,
// scrub, haptics, a11y) is identical to the spec. Swappable to Skia later behind
// this same API if the founder wants UI-thread scrub smoothness.
//
// D214 addendum 4 (Body metrics, lane 7; spec docs/audit/
// progress-recovery-consistency-audit-2026-10-01/04-BODY-METRICS-AUDIT-AND-SPEC.md
// section 3 item 4): ADDITIVE props, each defaulting to the behaviour
// every other host already has. `data[i].t` (epoch ms, on every point) spaces
// the points by TIME rather than by count, so a gap in the log reads as a
// gap; `dots2` draws `data2` as faint dots instead of a line (the weigh-ins
// behind a smoothed trend, no second line); `xTicks` (epoch ms) draws small
// baseline ticks (weekly); `showViewData={false}` drops the "View data"
// button where the host's own list is the text alternative (the chart then
// still speaks ONE summary through `accessibilityLabel`, AX-02); `yTicks`
// (values on the y axis) places the rules at round values inside a fitted
// domain instead of evenly from its minimum; `yAxisWidth` widens the label
// gutter (default 34) for labels such as "82.7 kg".
//
// Data shape: [{ value:number, label?:string, t?:number }]; pass
// `data2` for a faint secondary series (e.g. raw behind a smoothed trend).
// `interactive` enables the scrub; `formatTooltip(index) => { title, sub }` lets
// the host phrase the tooltip from its own (dated) data. `highlightIndices`
// (line variant only) marks personal-best points with a small gold ring, and
// folds "Personal record" into the scrub announcement for a marked point.

import React, { useMemo, useRef, useState } from 'react';
import { View, StyleSheet, AccessibilityInfo, useWindowDimensions, Platform } from 'react-native';
import Text from './Text';
import Svg, {
  Path, Line, Circle, Rect, Text as SvgText, Defs, LinearGradient, Stop,
} from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { colors as theme, withAlpha, alpha, fontSize, fontWeight, spacing, radius, type, fontFamily, redesignTokens, fontScaleCaps } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import {
  plotPoints, linePath, dotsPath, smoothPath, areaPath, ticks, paddedDomain, nearestPointIndex, scale, axisTopPad, AXIS_LABEL_DROP,
} from '../lib/chartGeometry';
import * as haptics from '../lib/haptics';
import Button from './Button';
import { textWidth } from '../lib/textWidth';

// The axis label size before the redesign (the flag off). The redesign reads
// its size from the design role `axisLabel`, never from a number here.
const LEGACY_LABEL_SIZE = 9;

function formatTick(value, span) {
  if (span <= 4) return (Math.round(value * 10) / 10).toString();
  return Math.round(value).toString();
}

// One precision for a whole scale (LOC-867, F-098): a scale that reads "82 kg" beside "82.2 kg" mixes precisions, so
// when any label of the set needs a decimal every label of the set carries one.
function axisLabelFormatter(values, span) {
  const needsDecimal = values.some((tv) => formatTick(tv, span).includes('.'));
  return (tv) => (needsDecimal ? (Math.round(tv * 10) / 10).toFixed(1) : formatTick(tv, span));
}

// D214 addendum 4: points placed by their own time (`t`, epoch ms) between the
// first and last of them, y by value on the same domain plotPoints uses. A
// series whose points do not all carry a finite `t` falls back to the count
// spacing every other host has.
function hasTimes(items) {
  return Array.isArray(items) && items.length >= 2 && items.every((d) => d && Number.isFinite(d.t));
}
function plotPointsByTime(items, box, min, max) {
  const t0 = items[0].t;
  const t1 = items[items.length - 1].t;
  const r2 = (n) => Math.round(n * 100) / 100;
  return items.map((d) => ({
    x: r2(box.left + (t1 === t0 ? box.width / 2 : ((d.t - t0) / (t1 - t0)) * box.width)),
    y: r2(box.top + box.height - scale(d.value, min, max, 0, box.height)),
  }));
}

// AX-02 (launch accessibility audit): the adjustable increment/decrement
// pair a screen-reader user drives with a swipe up/down once the chart is
// focused, same idiom as ProgressPhotoViewer.js's stage accessibilityActions.
// Module-scope so it's a stable reference across renders.
const CHART_A11Y_ACTIONS = [
  { name: 'increment', label: 'Next point' },
  { name: 'decrement', label: 'Previous point' },
];

export default function VolyumeChart({
  data = [],
  data2 = null,
  width = 300,
  height = 120,
  // CP-10 stage 4 (theming, Skia/chart consumers, 2026-07-10): these five
  // colour props were default PARAMETERS reading the frozen module `theme`
  // singleton (already call-time-evaluated, CP-10 plan section 1.4 class 3,
  // but only reflects a theme change if something re-renders this component
  // AFTER a cold-boot re-bake). Defaults removed here; each is resolved
  // below against the live `t` from useTheme() so an omitted prop tracks a
  // live theme flip, same pattern as TextField.js's resolvedPlaceholderColor.
  color,
  color2,
  thickness = 2,
  thickness2 = 1,
  area = false,
  areaTopColor,
  areaBottomColor,
  min: minProp,
  max: maxProp,
  yAxisSuffix = '',
  sections = 0,
  showDots = false,
  // The newest point drawn in the amber marker (the History chart): the line and the other points stay ink.
  latestMarker = false,
  dotRadius = 3,
  curved = true,
  axisColor,
  rulesColor,
  labelColor,
  backgroundColor = 'transparent',
  interactive = false,
  formatTooltip = null,
  accessibilityLabel,
  // AX-02 (launch accessibility audit): a chart-level summary used as the
  // container's accessible name when a host doesn't already pass its own
  // `accessibilityLabel` (that always wins, so existing hosts are unchanged).
  accessibilitySummary,
  // COMP-019 Stage 1b bar variant. variant='bar' renders compact bars (no axes)
  // with per-bar colour from data[i].color; scrub dims the non-active bars and
  // reports the active index via onScrubIndex so a host with no tooltip room
  // (e.g. the 24px per-muscle volume rows) can show the value in its own layout.
  variant = 'line',
  barWidth = null,
  barGap = 2,
  onScrubIndex = null,
  // CP-5 (scorecard): indices into `data` (line variant only) that earned a
  // personal best. Rendered as a small ring-and-dot marker in the gold trophy
  // token (matching the app's existing PR iconography, e.g. ExerciseDetailScreen's
  // "Personal records" card) and folded into the scrub announcement ("Personal
  // best") where the chart already speaks the scrubbed point. No celebratory
  // copy beyond that: training-performance data, not weight/body, so no
  // ED-suppression gating applies (ED-safety note, CP-5).
  highlightIndices = null,
  // D214 addendum 4 (see the header): all four default to the old behaviour.
  dots2 = false,
  dotRadius2 = 2.5,
  xTicks = null,
  showViewData = true,
  yTicks = null,
  yAxisWidth = 34,
  // LOC-960 (D3): a quick tap on the plot (line variant, `interactive`) names
  // the nearest point to the host, `(index) => void`, which opens that point's
  // session. The hold-and-drag scrub keeps working: a tap is shorter than the
  // 300 ms hold, so the two gestures never both fire.
  onPointPress = null,
  // Writes each value-axis label (before `yAxisSuffix`), for a unit that is not one plain number (stones and pounds).
  formatAxisLabel = null,
}) {
  const t = useTheme();
  // CP-10 stage 4: an explicit prop always wins; an omitted prop falls back
  // to the LIVE theme (t.colors.*) instead of the frozen module `theme`
  // singleton, so it tracks a theme flip once this component re-renders.
  const resolvedColor = color ?? t.colors.primary;
  const resolvedColor2 = color2 ?? withAlpha(t.colors.textMuted, alpha.strong);
  const resolvedAxisColor = axisColor ?? t.colors.border;
  const resolvedRulesColor = rulesColor ?? t.colors.border;
  const resolvedLabelColor = labelColor ?? t.colors.textMuted;
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const isBar = variant === 'bar';
  const gradId = useRef(`volyumeFill${Math.random().toString(36).slice(2, 9)}`).current;
  const [activeIndex, setActiveIndex] = useState(-1);
  const activeRef = useRef(-1);
  // AX-02: an explicit accessibilityLabel always wins (unchanged behaviour
  // for existing hosts); accessibilitySummary is the new fallback name.
  const resolvedA11yLabel = accessibilityLabel || accessibilitySummary;
  // AX-02 "View data" text alternative: collapsed by default, revealed on
  // request. Line variant only (see the render below).
  const [showTable, setShowTable] = useState(false);

  const values = useMemo(() => data.map(d => d.value).filter(Number.isFinite), [data]);
  const values2 = useMemo(
    () => (data2 ? data2.map(d => d.value).filter(Number.isFinite) : []),
    [data2],
  );

  const { min, max } = useMemo(() => {
    if (Number.isFinite(minProp) && Number.isFinite(maxProp) && maxProp > minProp) {
      return { min: minProp, max: maxProp };
    }
    return paddedDomain([...values, ...values2]);
  }, [minProp, maxProp, values, values2]);

  const hasYLabels = sections > 0;
  const hasXLabels = data.some(d => d.label);
  // LOC-742 Step 2 (review items 45, 57 and 58): with the redesign on, the
  // value labels sit in a gutter sized from the labels themselves (measured
  // advance widths of the face, lib/textWidth.js), so a wide label such as
  // "82.7 kg" has the room it needs and the line, which is drawn only inside
  // the plot box to the right of it, can never cross it; and the day labels
  // have a row of their own below the plot and skip any label that would run
  // into its neighbour. Off, the gutter is `yAxisWidth` and the label row 16.
  const design = !!t.redesign;
  // Round 7 (LQ6-005, LQ-008): axis and tick words follow the phone's text size up to 1.3, round 8 up to the control cap 1.5 (11 -> 16 px at 2.0x; the gutter is measured and a label that would touch its neighbour is skipped), so they
  // are not specks beside 2x words; at normal text the size is the role's own.
  const { fontScale: phoneFontScale } = useWindowDimensions();
  const axisScale = Math.min(Math.max(Number(phoneFontScale) || 1, 1), fontScaleCaps.control);
  const labelSize = design ? Math.round(redesignTokens.text.axisLabel.fontSize * axisScale) : LEGACY_LABEL_SIZE;
  const gutterWidth = design && hasYLabels
    ? Math.max(
      yAxisWidth,
      Math.ceil(Math.max(0, ...(() => {
        const vals = Array.isArray(yTicks)
          ? yTicks.filter((tv) => Number.isFinite(tv) && tv >= min && tv <= max)
          : ticks(min, max, sections);
        const fmt = formatAxisLabel ?? axisLabelFormatter(vals, max - min);
        return vals.map((tv) => textWidth(`${fmt(tv)}${yAxisSuffix}`, labelSize));
      })())) + 12,
    )
    : yAxisWidth;
  const leftPad = hasYLabels ? gutterWidth : 0;
  const bottomPad = hasXLabels ? (design ? Math.round(22 * axisScale) : 16) : 0;
  const topPad = hasYLabels ? axisTopPad(labelSize) : 4;
  const rightPad = 6;

  const box = {
    left: leftPad,
    top: topPad,
    width: Math.max(1, width - leftPad - rightPad),
    height: Math.max(1, height - topPad - bottomPad),
  };
  const baselineY = box.top + box.height;
  const span = max - min;

  // Bar layout (variant='bar'): 0-based heights, left-aligned, fixed or
  // distributed width. Independent of the line `box`/padded domain.
  const barMax = Math.max(...values, 1);
  const barW = isBar
    ? (barWidth ?? (values.length > 0 ? Math.max(1, (width - barGap * (values.length - 1)) / values.length) : 1))
    : 0;
  const bars = isBar ? values.map((v, i) => {
    const h = v <= 0 ? 2 : Math.max(2, Math.round((v / barMax) * (height - 2)));
    const x = i * (barW + barGap);
    return { x, y: height - h, w: barW, h, cx: x + barW / 2, color: data[i]?.color || resolvedColor };
  }) : [];

  const timeSpaced = !isBar && hasTimes(data) && values.length === data.length;
  const points = isBar
    ? bars.map(b => ({ x: b.cx, y: b.y }))
    : (values.length >= 2
      ? (timeSpaced ? plotPointsByTime(data, box, min, max) : plotPoints(values, box, min, max))
      : []);

  function scrubTo(touchX) {
    if (!points.length) return;
    const idx = nearestPointIndex(points, touchX);
    if (idx !== activeRef.current) {
      activeRef.current = idx;
      setActiveIndex(idx);
      haptics.selection();
      if (onScrubIndex) onScrubIndex(idx);
      if (formatTooltip) {
        // CP-10 stage 4: renamed from `t` to `tt` -- `t` now names the live
        // theme object (`const t = useTheme()`) in this component's scope,
        // and this local would otherwise shadow it. No behaviour change.
        const tt = formatTooltip(idx);
        if (tt) {
          const isPR = Array.isArray(highlightIndices) && highlightIndices.includes(idx);
          const announcement = `${tt.title}${tt.sub ? `, ${tt.sub}` : ''}${isPR ? ', Personal record' : ''}`;
          AccessibilityInfo.announceForAccessibility(announcement);
        }
      }
    }
  }
  function endScrub() {
    activeRef.current = -1;
    setActiveIndex(-1);
    if (onScrubIndex) onScrubIndex(null);
  }

  // AX-02 (launch accessibility audit): "date + value, Personal record" for one
  // point, index into `data` (line variant; `data`/`points` stay index-aligned
  // the same way the existing x-axis label render above already assumes).
  // Prefers the host's own `formatTooltip` (already dated/unit-formatted by
  // the host) and only falls back to the raw point when a host doesn't pass
  // one; `d.date` lets a host supply a full per-point date for this and the
  // "View data" list without changing the sparse `d.label` used for the
  // visual x-axis (unaffected either way).
  function pointCore(idx) {
    if (idx < 0 || idx >= data.length) return '';
    const isPR = Array.isArray(highlightIndices) && highlightIndices.includes(idx);
    if (formatTooltip) {
      const tt = formatTooltip(idx);
      if (tt) return `${tt.title}${tt.sub ? `, ${tt.sub}` : ''}${isPR ? ', Personal record' : ''}`;
    }
    const d = data[idx] || {};
    const dateText = d.date || d.label || '';
    const valueText = Number.isFinite(d.value) ? `${formatTick(d.value, span)}${yAxisSuffix}` : '';
    const parts = [dateText, valueText].filter(Boolean);
    return `${parts.join(', ')}${isPR ? ', Personal record' : ''}`;
  }
  // The series name is folded into the value text itself (not just the
  // container's accessibilityLabel) because TalkBack/VoiceOver commonly only
  // re-speak accessibilityValue, not the label, after an increment/decrement
  // action on an already-focused adjustable control.
  function describePoint(idx) {
    const core = pointCore(idx);
    if (!core) return resolvedA11yLabel || '';
    // Android already reads the label and the value as one description, so the name is not said twice there.
    return resolvedA11yLabel && Platform.OS !== 'android' ? `${resolvedA11yLabel}. ${core}` : core;
  }

  // Line-variant adjustable control: current selection defaults to the most
  // recent point until the user (or the pan scrub) moves it, without
  // changing the sighted default (the crosshair only renders once
  // `activeIndex >= 0`, unchanged below).
  const selectedIndex = activeIndex >= 0 && activeIndex < data.length ? activeIndex : data.length - 1;
  const canAdjust = !isBar && data.length > 1;

  function onChartAccessibilityAction(e) {
    const name = e?.nativeEvent?.actionName;
    if (name !== 'increment' && name !== 'decrement') return;
    if (!points.length) return;
    const current = activeRef.current >= 0 && activeRef.current < points.length
      ? activeRef.current
      : points.length - 1;
    const next = Math.max(0, Math.min(points.length - 1, current + (name === 'increment' ? 1 : -1)));
    activeRef.current = next;
    setActiveIndex(next);
    haptics.selection();
    if (onScrubIndex) onScrubIndex(next);
  }

  // Keep the latest scrub handlers in a ref so the (stable) gesture always calls
  // the CURRENT closure, never a stale `points`/`formatTooltip` captured when
  // the gesture was first built. Assigning in render is the standard latest-ref
  // pattern; it makes the gesture immune to data changes that leave point count
  // and domain unchanged (e.g. an in-place weight edit within the same range).
  const handlersRef = useRef({ scrub: scrubTo, end: endScrub });
  handlersRef.current.scrub = scrubTo;
  handlersRef.current.end = endScrub;
  handlersRef.current.tap = (touchX) => {
    if (!onPointPress || !points.length) return;
    const idx = nearestPointIndex(points, touchX);
    if (idx >= 0 && idx < data.length) onPointPress(idx);
  };

  // Long-press-then-drag so a quick swipe still scrolls the page; only a
  // deliberate hold begins a scrub. Stable (deps []), freshness via the ref.
  const pan = useMemo(() => {
    const onScrub = (x) => handlersRef.current.scrub(x);
    const onEnd = () => handlersRef.current.end();
    return Gesture.Pan()
      .activateAfterLongPress(300)
      .onBegin((e) => { runOnJS(onScrub)(e.x); })
      .onUpdate((e) => { runOnJS(onScrub)(e.x); })
      .onFinalize(() => { runOnJS(onEnd)(); });
  }, []);
  // Built only for a chart whose host listens (the exercise detail's progress chart); every other chart keeps
  // exactly the one gesture it had.
  const hasPointPress = !!onPointPress;
  const tapGesture = useMemo(() => {
    if (!hasPointPress) return null;
    // Made here, on the JS thread, as pan's two are: runOnJS takes only a function that already lives there. One written
    // inside the callback is made on the UI thread, and handing that over ends the app.
    const onTap = (x) => handlersRef.current.tap?.(x);
    return Gesture.Tap()
      .maxDuration(250)
      .onEnd((e, success) => { if (success) runOnJS(onTap)(e.x); });
  }, [hasPointPress]);

  if (values.length < 2) return null;

  // Bar variant render: compact bars, the non-active bars dim while scrubbing.
  // No axes and no overlay tooltip (the host shows the value via onScrubIndex).
  if (isBar) {
    const barChart = (
      <View
        style={{ width, height, backgroundColor }}
        pointerEvents={interactive ? 'auto' : 'none'}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={interactive ? 'Touch and hold, then drag to read each bar.' : undefined}
      >
        {/* AX-02: the container above already carries the accessible name/hint;
            the raw SVG shapes underneath must not also surface as unlabelled
            nodes (bar variant follow-on: adjustable/View data not yet wired
            here, see VolyumeChart.js module doc). */}
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Svg width={width} height={height}>
            {bars.map((b, i) => (
              <Rect
                key={`bar-${i}`}
                x={b.x} y={b.y} width={b.w} height={b.h} rx={2}
                fill={b.color}
                // Bound by bars.length so a stale index (e.g. after the window
                // narrows) dims nothing rather than every bar.
                opacity={activeIndex >= 0 && activeIndex < bars.length && activeIndex !== i ? 0.4 : 1}
              />
            ))}
          </Svg>
        </View>
      </View>
    );
    if (!interactive) return barChart;
    return <GestureDetector gesture={pan}>{barChart}</GestureDetector>;
  }

  const points2 = values2.length >= 2
    ? (hasTimes(data2) && values2.length === data2.length
      ? plotPointsByTime(data2, box, min, max)
      : plotPoints(values2, box, min, max))
    : null;
  // Baseline ticks (weekly), placed on the same time axis as the points.
  const tickXs = timeSpaced && Array.isArray(xTicks)
    ? xTicks
      .filter((tm) => Number.isFinite(tm) && tm >= data[0].t && tm <= data[data.length - 1].t)
      .map((tm) => box.left + (data[data.length - 1].t === data[0].t
        ? box.width / 2
        : ((tm - data[0].t) / (data[data.length - 1].t - data[0].t)) * box.width))
    : [];
  const mainPath = curved ? smoothPath(points) : linePath(points);
  const fillPath = area ? areaPath(points, baselineY, curved) : '';
  const topFill = areaTopColor || withAlpha(resolvedColor, 0.188);
  const botFill = areaBottomColor || withAlpha(resolvedColor, 0.02);
  const tickVals = ticks(min, max, sections);
  // D214 addendum 4: the rules, either the evenly spaced default or the host's
  // own values (those inside the domain).
  const rules = Array.isArray(yTicks)
    ? yTicks
      .filter((tv) => Number.isFinite(tv) && tv >= min && tv <= max)
      .map((tv) => ({ tv, y: baselineY - scale(tv, min, max, 0, box.height) }))
    : tickVals.map((tv, i) => ({ tv, y: baselineY - (box.height * i) / sections }));
  const axisLabel = formatAxisLabel ?? axisLabelFormatter(rules.map((r) => r.tv), span);

  // Redesign: a day label is drawn only if it does not touch the one drawn
  // before it (a 6 px gap), so two labels never overprint each other. The
  // first and last always draw; a middle label that would crowd the last is
  // the one dropped.
  const shownXLabels = new Set();
  if (design && hasXLabels) {
    const last = data.length - 1;
    const span_ = (i) => {
      const w = textWidth(String(data[i].label), labelSize);
      const x = points[i].x;
      if (i === 0) return [x, x + w];
      if (i === last) return [x - w, x];
      return [x - w / 2, x + w / 2];
    };
    const has = (i) => !!(data[i] && data[i].label && points[i]);
    let edge = -Infinity;
    for (let i = 0; i < data.length; i += 1) {
      if (!has(i)) continue;
      const [lo, hi] = span_(i);
      const crowdsLast = i !== last && has(last) && hi > span_(last)[0] - 6;
      if (i === last || i === 0 || (lo >= edge + 6 && !crowdsLast)) { shownXLabels.add(i); edge = hi; }
    }
  }

  const active = activeIndex >= 0 && activeIndex < points.length ? points[activeIndex] : null;
  const tip = active && formatTooltip ? formatTooltip(activeIndex) : null;
  const TIP_W = 132;
  // A longer second line (a date with stones and pounds) widens the card instead of being cut off.
  const tipW = tip?.sub ? Math.min(width, Math.max(TIP_W, Math.ceil(textWidth(tip.sub, t.type?.caption?.fontSize ?? 12)) + 20)) : TIP_W;
  const tipLeft = active ? Math.max(0, Math.min(width - tipW, active.x - tipW / 2)) : 0;

  const chart = (
    <View
      style={{ width, height, backgroundColor, overflow: 'hidden' }}
      pointerEvents={interactive ? 'auto' : 'none'}
      // AX-02 (launch accessibility audit): the chart is a single adjustable
      // control once it carries two or more points, same idiom as
      // ProgressPhotoViewer.js's stage. `accessibilityValue.text` (not just
      // min/max/now) so the spoken announcement carries the actual date,
      // value, series name and Personal-best state, not a bare number.
      accessible
      accessibilityLabel={resolvedA11yLabel}
      accessibilityRole={canAdjust ? 'adjustable' : undefined}
      accessibilityActions={canAdjust ? CHART_A11Y_ACTIONS : undefined}
      onAccessibilityAction={canAdjust ? onChartAccessibilityAction : undefined}
      accessibilityValue={canAdjust ? { text: describePoint(selectedIndex) } : undefined}
      accessibilityHint={interactive ? 'Touch and hold the chart, then drag to read each point.' : undefined}
    >
      {/* AX-02: the point data is now represented via accessibilityValue above
          plus the "View data" list below, so the raw SVG shapes must not
          also surface as unlabelled nodes to a screen reader. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={width} height={height}>
          {area && (
            <Defs>
              <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={topFill} />
                <Stop offset="1" stopColor={botFill} />
              </LinearGradient>
            </Defs>
          )}

          {rules.map(({ tv, y }, i) => {
            return (
              <React.Fragment key={`rule-${i}`}>
                <Line x1={box.left} y1={y} x2={box.left + box.width} y2={y}
                  stroke={resolvedRulesColor} strokeWidth={1} strokeDasharray="3 4" />
                <SvgText x={box.left - 6} y={y + AXIS_LABEL_DROP} fontSize={labelSize} fill={resolvedLabelColor} textAnchor="end">
                  {`${axisLabel(tv)}${yAxisSuffix}`}
                </SvgText>
              </React.Fragment>
            );
          })}

          <Line x1={box.left} y1={baselineY} x2={box.left + box.width} y2={baselineY}
            stroke={resolvedAxisColor} strokeWidth={1} />

          {area && fillPath ? <Path d={fillPath} fill={`url(#${gradId})`} /> : null}

          {points2 && !dots2 ? (
            <Path d={curved ? smoothPath(points2) : linePath(points2)}
              stroke={resolvedColor2} strokeWidth={thickness2} fill="none" />
          ) : null}

          {/* One shape for all the dots. On Android every shape that moves reports its new place on the UI thread, so fifty
              weigh-ins drawn one by one held the page, and the Undo message with it, each time the scale changed. */}
          {points2 && dots2 ? <Path d={dotsPath(points2, dotRadius2)} fill={resolvedColor2} /> : null}

          {tickXs.map((x, i) => (
            <Line key={`tick-${i}`} x1={x} y1={baselineY} x2={x} y2={baselineY + 3}
              stroke={resolvedAxisColor} strokeWidth={1} />
          ))}

          <Path d={mainPath} stroke={resolvedColor} strokeWidth={thickness} fill="none" />

          {showDots && points.map((p, i) => (
            <Circle key={`dot-${i}`} cx={p.x} cy={p.y} r={dotRadius} fill={resolvedColor} />
          ))}
          {latestMarker && points.length ? (
            <Circle testID="chart-latest-marker" cx={points[points.length - 1].x} cy={points[points.length - 1].y} r={dotRadius + 1.5} fill={t.colors.marker} />
          ) : null}

          {/* CP-5 personal-best markers: a ring-and-dot in the gold trophy token,
              bounded by points.length so a stale index (e.g. a narrower window)
              marks nothing rather than the wrong point. */}
          {Array.isArray(highlightIndices) && highlightIndices.map((idx) => {
            const p = idx >= 0 && idx < points.length ? points[idx] : null;
            if (!p) return null;
            return (
              <React.Fragment key={`pr-${idx}`}>
                <Circle cx={p.x} cy={p.y} r={5} fill="none" stroke={t.colors.gold} strokeWidth={1.5} />
                <Circle cx={p.x} cy={p.y} r={1.5} fill={t.colors.gold} />
              </React.Fragment>
            );
          })}

          {/* Scrub crosshair + active point */}
          {active ? (
            <>
              <Line x1={active.x} y1={box.top} x2={active.x} y2={baselineY}
                stroke={resolvedColor} strokeWidth={1} strokeDasharray="2 3" opacity={0.7} />
              <Circle cx={active.x} cy={active.y} r={4} fill={resolvedColor} stroke={t.colors.surface} strokeWidth={1.5} />
            </>
          ) : null}

          {hasXLabels && data.map((d, i) => {
            if (!d.label || !points[i]) return null;
            const anchor = i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle';
            if (design && !shownXLabels.has(i)) return null;
            return (
              <SvgText key={`xl-${i}`} x={points[i].x} y={height - 5} fontSize={labelSize}
                fill={resolvedLabelColor} textAnchor={anchor}>
                {d.label}
              </SvgText>
            );
          })}
        </Svg>
      </View>

      {/* Tooltip card (RN overlay, easier to style than SVG text) */}
      {tip ? (
        <View style={[styles.tooltip, live.tooltip, { left: tipLeft, width: tipW }]} pointerEvents="none">
          <Text style={[styles.tooltipTitle, live.tooltipTitle]} numberOfLines={1}>{tip.title}</Text>
          {tip.sub ? <Text style={[styles.tooltipSub, live.tooltipSub]} numberOfLines={1}>{tip.sub}</Text> : null}
        </View>
      ) : null}
    </View>
  );

  const gestureWrapped = interactive
    ? <GestureDetector gesture={tapGesture ? Gesture.Exclusive(pan, tapGesture) : pan}>{chart}</GestureDetector>
    : chart;

  // AX-02: the required text alternative for every line chart, collapsed by
  // default so it stays visually unobtrusive. Rows read the same
  // date/value/Personal-best text as the adjustable accessibilityValue above,
  // so a screen-reader user gets an identical account either way.
  return (
    <View>
      {gestureWrapped}
      {showViewData ? (
        <View style={[styles.viewDataWrap, live.viewDataWrap]}>
          <Button
            title={showTable ? 'Hide data' : 'View data'}
            onPress={() => setShowTable(v => !v)}
            variant="tertiary"
            size="sm"
            fullWidth={false}
            trailingIcon={showTable ? 'chevron-up' : 'chevron-down'}
            accessibilityLabel={showTable ? 'Hide chart data' : 'View chart data as a list'}
          />
          {showTable ? (
            <View accessibilityRole="list" style={[styles.dataTable, live.dataTable]}>
              {data.map((d, i) => (
                <Text
                  key={i}
                  accessibilityRole="text"
                  style={[styles.dataRow, live.dataRow]}
                >
                  {pointCore(i)}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tooltip: {
    position: 'absolute',
    top: 2,
    backgroundColor: theme.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  tooltipTitle: { fontSize: fontSize.sm, fontFamily: fontFamily.bold, fontWeight: fontWeight.bold, color: theme.textPrimary },
  tooltipSub: { ...type.caption, color: theme.textSecondary },
  // AX-02 "View data" text alternative.
  viewDataWrap: { marginTop: spacing.xs },
  dataTable: {
    marginTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: theme.border,
    paddingTop: spacing.xs,
  },
  dataRow: { ...type.caption, color: theme.textSecondary, paddingVertical: 2 },
});

// CP-10 stage 4 (theming, Skia/chart consumers, 2026-07-10): live override
// for the tooltip chrome above, same "frozen base + live override" pattern
// as WorkoutSummaryScreen.js's buildLiveStyles -- the component calls
// `const t = useTheme(); const live = buildLiveStyles(t);` and appends
// `live.KEY` after `styles.KEY` in each style array. Only mirrors the
// colour/fontSize sub-properties of the matching frozen style, at identical
// rest values; fontWeight is theme-invariant (not part of useTheme()'s
// returned `t`), so tooltipTitle's fontWeight.bold stays the static import,
// untouched.
function buildLiveStyles(t) {
  return {
    tooltip: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    tooltipTitle: { fontSize: t.fontSize.sm, color: t.colors.textPrimary },
    tooltipSub: { ...t.type.caption, color: t.colors.textSecondary },
    dataTable: { borderTopColor: t.colors.border },
    dataRow: { ...t.type.caption, color: t.colors.textSecondary },
  };
}
