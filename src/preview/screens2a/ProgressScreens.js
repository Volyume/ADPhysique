/**
 * Progress home, Body metrics and Progress photos (LOC-766). The safety gates
 * follow `LOC-754-suggestions.md` S15 and the code it cites:
 *   calm mode alone  -> Bodyweight figure withheld (weightTrend.js CALM_INSIGHT), photos row hidden;
 *   open flag / failed read -> same, with the flag line (bodyMetricsPolicy.js);
 *   Body metrics keeps the person's own data under either withhold (OWN_DATA);
 *   Photos: score, band, change and confidence are one line, "hidden", where the live cells each read "Hidden" (ProgressPhotosScreen.js:1166-1179).
 * Preview only: the screens take the verdict as a prop; they never decide it.
 */
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Svg, { Polyline, Line } from 'react-native-svg';
import { T, pv, Ring, Icon, Panel, RowLink, PrimaryButton, joinSep, barCellWidth } from '../kit';
import { Screen, Blocks } from './parts';
import * as D from './data';
import * as W from '../sampleWorld';

const row = (label, detail, to, extra) => ({ label, detail, to, ...extra });

/**
 * The y-axis ticks: the smallest round step that gives two to five values inside [min, max]. The same rule as
 * `niceAxisTicks` in src/lib/bodyMetricsDisplay.js:306, which the live chart uses (a test holds the two equal).
 */
export function axisTicks(min, max) {
  if (!(Number(max) > Number(min))) return [];
  for (const step of [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50]) {
    const first = Math.ceil(min / step - 1e-9) * step;
    const out = [];
    for (let v = first; v <= max + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
    if (out.length >= 2 && out.length <= 5) return out;
  }
  return [];
}

/**
 * Line chart drawn from tokens: ink line, amber marker on the latest point, a y scale in `unit` and dates (or
 * session names) under the first and last point, as the live trend chart has (BodyMetricsScreen.js:1286-1350).
 * Without the labels the line reads as decoration (LOC-768 item 20). Points are plain sample values.
 *
 * The y labels sit in a gutter to the left of the plot, at every text size, as the live chart's do
 * (VolyumeChart `yAxisWidth={chart.gutter}`, BodyMetricsScreen.js:1316-1319, the gutter sized to its longest label by
 * `axisGutterWidth`, src/lib/bodyMetricsDisplay.js:317-321). A label is never drawn over the plot, so the line cannot
 * run through one (LOC-768 round 3b, item 57; round 3's labels-inside-the-plot at large text was the cause). The gutter
 * is as wide as the longest label needs at the text size (`barCellWidth`) and the plot takes the rest.
 *
 * `domain` fixes the axis (a chart that starts at zero), `ticks` names the labelled values and `target` draws a faint
 * flat rule, as the live calorie and protein charts do (FoodInsightsScreen.js:487-512, 612-640).
 * @param {{ points?: number[], height?: number, unit?: string, xLabels?: [string, string], domain?: { min: number, max: number }, ticks?: number[], target?: number, summaryLabel?: string, formatTick?: (n: number) => string }} props
 */
/**
 * The live charts draw a dot on every point when a series has six or fewer (FoodInsightsScreen.js:501 and :622,
 * `showDots={...Line.length <= 6}`, dotRadius 3, filled in the line's colour) and none otherwise; they mark no "latest"
 * point (components/VolyumeChart.js:452 draws the dots, and only the scrubbed point is ever emphasised).
 */
export const CHART_DOT_MAX_POINTS = 6;
export const CHART_DOT_RADIUS = 3;

export function LineChart({ points = W.INCLINE.e1rmSeries, height: baseHeight = 120, unit = 'kg', xLabels, domain, ticks: fixedTicks, target, summaryLabel, formatTick }) {
  const { fontScale } = useWindowDimensions();
  // The scale's labels grow with the text, so the chart grows too and five of them never overlap.
  const height = Math.round(baseHeight * Math.min(Math.max(fontScale, 1), 1.6));
  const w = 300;
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const pad = Math.max(0.1, (hi - lo) * 0.15);
  const min = domain ? domain.min : lo - pad;
  const max = domain ? domain.max : hi + pad;
  // The plot's top and bottom margins hold half a label, so the highest and lowest labels sit level with their rules.
  const labelHeight = Math.round(pv.text.detailSmall.lineHeight * Math.min(Math.max(fontScale, 1), pv.text.detailSmall.cap));
  const m = Math.max(8, Math.ceil(labelHeight / 2));
  const yAt = (v) => height - m - ((v - min) / (max - min)) * (height - 2 * m);
  const xy = points.map((p, i) => [8 + (i * (w - 16)) / (points.length - 1), yAt(p)]);
  const showDots = points.length <= CHART_DOT_MAX_POINTS;
  const ticks = fixedTicks || axisTicks(min, max);
  const tickText = (t) => `${formatTick ? formatTick(t) : t}${unit ? ` ${unit}` : ''}`;
  const gutter = barCellWidth(ticks.map(tickText), 'detailSmall', fontScale) + 8;
  const labelTop = (t) => Math.min(Math.max(yAt(t) - labelHeight / 2, 0), height - labelHeight);
  const summary = summaryLabel || (xLabels ? `Trend chart, ${points.length} points from ${xLabels[0]} to ${xLabels[1]}, latest ${points[points.length - 1]} ${unit}` : `Trend chart, latest ${points[points.length - 1]} ${unit}`);
  return (
    <View accessibilityLabel={summary} accessible testID="trend-chart" style={{ marginTop: 8, backgroundColor: pv.color.surface, borderRadius: pv.round.panel, padding: 8 }}>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: gutter, height }} testID="chart-y-scale">
          {ticks.map((t) => <T key={t} role="detailSmall" tone="muted" numberOfLines={1} style={{ position: 'absolute', right: 6, top: labelTop(t) }}>{tickText(t)}</T>)}
        </View>
        <View style={{ flex: 1 }} testID="chart-plot">
          <Svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none">
            {ticks.map((t) => <Line key={t} x1={0} x2={w} y1={yAt(t)} y2={yAt(t)} stroke={pv.color.line} strokeWidth={1} />)}
            {target != null ? <Line x1={0} x2={w} y1={yAt(target)} y2={yAt(target)} stroke={pv.color.outlineQuiet} strokeWidth={1.5} /> : null}
            <Polyline points={xy.map((p) => p.join(',')).join(' ')} fill="none" stroke={pv.color.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
          {/* Dots are drawn over the plot, not in it: the plot is stretched to its width, which would squash a circle into an ellipse. */}
          {showDots ? xy.map(([x, y], i) => (
            <View
              key={i}
              testID="chart-dot"
              style={{ position: 'absolute', left: `${(x / w) * 100}%`, top: y - CHART_DOT_RADIUS, width: CHART_DOT_RADIUS * 2, height: CHART_DOT_RADIUS * 2, marginLeft: -CHART_DOT_RADIUS, borderRadius: CHART_DOT_RADIUS, backgroundColor: pv.color.ink }}
            />
          )) : null}
        </View>
      </View>
      {xLabels ? (
        <View testID="chart-x-dates" style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: gutter, marginTop: 4 }}>
          <T role="detailSmall" tone="muted">{xLabels[0]}</T>
          <T role="detailSmall" tone="muted">{xLabels[1]}</T>
        </View>
      ) : null}
    </View>
  );
}

/** One week of weigh-ins as the live History draws it (BodyMetricsScreen.js:1477-1530): a header, then a row per weigh-in. */
function WeekGroup({ g, withhold }) {
  return (
    <View style={{ marginTop: 8 }} testID="history-week">
      <Panel>
        <T role="detail" tone="muted" style={{ paddingVertical: 10 }}>{W.weekGroupHeader(g, { withhold })}</T>
        {g.entries.map((e) => <RowLink key={e.at} inPanel label={W.weighInRowTitle(e)} />)}
      </Panel>
    </View>
  );
}

/**
 * Calm mode asks for a gentle re-confirmation once per app session before Body metrics opens
 * (BodyMetricsScreen.js:925-950): a leaf, "A gentle pause", the line below, Continue and the helpline.
 * An open flag alone has no pause.
 */
function GentlePause({ onContinue }) {
  return (
    <View testID="gentle-pause" style={{ alignItems: 'center', backgroundColor: pv.color.surface, borderRadius: pv.round.panel, padding: 22, marginTop: 14 }}>
      <Icon name="leaf" size={32} color={pv.color.muted} />
      <T role="section" accessibilityRole="header" style={{ marginTop: 10, textAlign: 'center' }}>A gentle pause</T>
      <T role="body" tone="muted" style={{ marginTop: 8, textAlign: 'center' }}>{D.CODE.gentlePause}</T>
      <View style={{ alignSelf: 'stretch', marginTop: 16 }}><PrimaryButton label="Continue" onPress={onContinue} /></View>
      <T role="detail" tone="muted" style={{ marginTop: 14, textAlign: 'center' }}>{D.CODE.helpline}</T>
    </View>
  );
}

/** The approved "Personal best" card: the label, the lift, its best set and "reps" (Approved-Progress.png). */
function PersonalBest({ lift, go }) {
  return (
    <View style={{ marginTop: 14 }}>
      <Panel>
        <T role="detail" tone="muted" style={{ paddingTop: 10 }}>Personal best</T>
        <RowLink first inPanel label={lift.name} detail={`${lift.best} reps`} onPress={go ? () => go('ExerciseProgress') : undefined} />
      </Panel>
    </View>
  );
}

/**
 * @param {{ safety?: 'normal'|'calm'|'flag', state?: 'default'|'loading', navigation?: any, tab?: string }} props
 */
export function ProgressHome({ safety = 'normal', state = 'default', navigation, tab }) {
  const go = navigation ? (to) => navigation.navigate(to) : undefined;
  const withheld = safety !== 'normal';
  const bodyLine = safety === 'calm' ? D.CODE.calmInsight : D.CODE.flagLine;
  if (state === 'loading') return <Screen title="Progress" tab={tab}><Blocks blocks={[{ t: 'skeleton' }]} /></Screen>;
  return (
    <Screen title="Progress" tab={tab}>
      <Blocks go={go} blocks={[
        { t: 'section', title: 'Strength', link: 'View exercises', to: 'LiftProgress', top: 6 },
        { t: 'custom', node: (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 6 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T role="big">{W.STRENGTH_TEXT}</T>
              <T role="label" style={{ marginTop: 4 }}>Exercises getting stronger</T>
              <T role="detail" tone="muted" style={{ marginTop: 3 }}>Exercises where your best set improved in the last 30 days</T>
            </View>
            <Ring value={W.STRENGTH.improved} max={W.STRENGTH.tracked} size={64} />
          </View>
        ) },
        { t: 'custom', node: <PersonalBest lift={D.LIFTS[0]} go={go} /> },
        { t: 'rule' },
        { t: 'section', title: 'Bodyweight', link: 'View trend', to: 'BodyMetrics', top: 0 },
        withheld
          ? { t: 'note', title: 'Body metrics', text: bodyLine }
          : { t: 'custom', node: (
            <View style={{ marginTop: 6 }}>
              <T role="big">{D.load(D.BODY.kg)}</T>
              <T role="detail" tone="muted" style={{ marginTop: 3 }}>Current trend</T>
              <T role="body" tone="muted" style={{ marginTop: 8 }}>{`${D.BODY.weighIns} weigh-ins logged in the last 2 weeks. Log two more to assess your weight trend.`}</T>
            </View>
          ) },
        { t: 'action', label: 'Log weight', top: 4 },
        { t: 'rule' },
        { t: 'section', title: 'Training this week', link: 'View volume', top: 0 },
        { t: 'stats', items: [{ value: `${W.THIS_WEEK_TRAINING.sessions} of ${W.WEEK.perWeek}`, label: 'Workouts done', ring: [W.THIS_WEEK_TRAINING.sessions, W.WEEK.perWeek] }, { value: String(W.THIS_WEEK_TRAINING.sets), label: `Sets across ${W.MUSCLES_TRAINED_THIS_WEEK} muscles` }] },
        { t: 'rule' },
        withheld ? null : { t: 'rows', rows: [row('Progress photos', joinSep(`${W.PHOTO_SETS.length} sets`, `latest ${W.PHOTO_SETS[0].label}`), 'ProgressPhotos', { icon: 'camera' })] },
        { t: 'rows', rows: [row('Recovery', `${W.STILL_RECOVERING} muscles still recovering`, 'Recovery', { icon: 'coach' })], top: withheld ? 0 : 0 },
      ]} />
    </Screen>
  );
}

/** Body metrics: trend, chart, verdict line (withheld under calm or flag), measurements, history. */
export function BodyMetrics({ safety = 'normal', pause = false, navigation, tab }) {
  const go = navigation ? (to) => navigation.navigate(to) : undefined;
  const withheld = safety !== 'normal';
  const line = safety === 'calm' ? D.CODE.calmLine : D.CODE.flagLine;
  // Calm mode only, once per session, before anything below the header (an open flag alone has no pause).
  const [confirmed, setConfirmed] = useState(!pause);
  if (safety === 'calm' && !confirmed) {
    return (
      <Screen title="Body metrics" back="Progress" tab={tab} onBack={go ? () => go('ProgressRoot') : undefined}>
        <GentlePause onContinue={() => setConfirmed(true)} />
      </Screen>
    );
  }
  return (
    <Screen title="Body metrics" back="Progress" tab={tab} onBack={go ? () => go('ProgressRoot') : undefined}>
      <Blocks go={go} blocks={[
        { t: 'eyebrow', text: 'Trend weight' },
        { t: 'title', text: D.load(D.BODY.kg), role: 'big' },
        withheld
          ? { t: 'note', text: line }
          : { t: 'body', text: 'Moving at the planned rate. Your calorie target stays the same.', tone: 'muted' },
        withheld ? null : { t: 'detail', text: `Weighed ${D.BODY.weighIns} mornings in the last 2 weeks` },
        { t: 'custom', node: <LineChart points={W.TREND_SERIES} xLabels={[W.shortAt(1 - W.TREND_SERIES.length), W.shortAt(0)]} /> },
        { t: 'action', label: 'Log weight', top: 10 },
        withheld ? null : { t: 'section', title: 'This week' },
        withheld ? null : { t: 'stats', items: [{ value: W.signedKg(W.TREND_WEEK_CHANGE), label: 'Change this week' }, { value: W.signedKg(W.TREND_FORTNIGHT_CHANGE), label: 'Change in 2 weeks' }] },
        { t: 'section', title: 'Measurements' },
        { t: 'rows', rows: W.MEASUREMENTS.map((m) => row(m.name, m.detail)), top: 4 },
        { t: 'action', label: 'Add measurements' },
        { t: 'section', title: 'History' },
        ...W.WEIGH_IN_WEEKS.map((g) => ({ t: 'custom', node: <WeekGroup g={g} withhold={withheld} /> })),
      ]} />
    </Screen>
  );
}

/** Progress photos and scans: normal, or hidden (calm, open flag or a failed read: same gate, fails closed). */
export function ProgressPhotos({ hidden = false, navigation, tab }) {
  const go = navigation ? (to) => navigation.navigate(to) : undefined;
  // Under the one gate (calm mode, an open flag or a failed read: `suppressed = photoSuppressed || calm`, ProgressPhotosScreen.js:184)
  // the live screen withholds the four cells and writes the same word, "Hidden", for each (:1166-1179), naming no reason. The
  // preview says it once, in the same word and again naming no reason (LOC-768 round 3, item 53).
  const cells = [['Score', '62'], ['Leanness band', 'Lean'], ['Progress change', '+2'], ['Confidence', 'High']];
  return (
    <Screen title="Progress photos" back="Progress" tab={tab} onBack={go ? () => go('ProgressRoot') : undefined}>
      <Blocks go={go} blocks={[
        { t: 'eyebrow', text: joinSep('Latest set', W.PHOTO_SETS[0].label) },
        { t: 'custom', node: (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            {['Front', 'Side', 'Back'].map((a) => (
              <View key={a} style={{ flex: 1, aspectRatio: 0.75, backgroundColor: pv.color.surface, borderRadius: pv.round.panel, alignItems: 'center', justifyContent: 'center' }}>
                <T role="detail" tone="muted">{a}</T>
              </View>
            ))}
          </View>
        ) },
        hidden
          ? { t: 'note', text: 'The score, leanness, change and confidence figures are hidden.', top: 14 }
          : { t: 'fields', rows: cells.map(([label, value]) => ({ label, value })) },
        hidden ? null : { t: 'buttons', primary: { label: 'Compare', icon: 'progress' }, secondary: { label: 'Share' } },
        { t: 'action', label: 'Add a new set', icon: 'camera' },
        { t: 'section', title: 'Earlier sets' },
        { t: 'rows', rows: W.PHOTO_SETS.slice(1).map((p) => row(p.label, p.detail)), top: 4 },
      ]} />
    </Screen>
  );
}
