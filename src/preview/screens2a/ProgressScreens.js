/**
 * Progress home, Body metrics and Progress photos (LOC-766). The safety gates
 * follow `LOC-754-suggestions.md` S15 and the code it cites:
 *   calm mode alone  -> Bodyweight figure withheld (weightTrend.js CALM_INSIGHT), photos row hidden;
 *   open flag / failed read -> same, with the flag line (bodyMetricsPolicy.js);
 *   Body metrics keeps the person's own data under either withhold (OWN_DATA);
 *   Photos: score, band, change and confidence read "Hidden" (ProgressPhotosScreen.js).
 * Preview only: the screens take the verdict as a prop; they never decide it.
 */
import { View } from 'react-native';
import Svg, { Polyline, Circle } from 'react-native-svg';
import { T, pv, Ring, joinSep } from '../kit';
import { Screen, Blocks } from './parts';
import * as D from './data';
import * as W from '../sampleWorld';

const row = (label, detail, to, extra) => ({ label, detail, to, ...extra });

/** Line chart drawn from tokens: ink line, amber marker on the latest point. Points are plain sample values. */
export function LineChart({ points = W.INCLINE.e1rmSeries, height = 120 }) {
  const w = 300;
  const min = Math.min(...points) - 1;
  const max = Math.max(...points) + 1;
  const xy = points.map((p, i) => [8 + (i * (w - 16)) / (points.length - 1), height - 8 - ((p - min) / (max - min)) * (height - 16)]);
  const last = xy[xy.length - 1];
  return (
    <View accessibilityLabel="Trend chart" accessible style={{ marginTop: 8, backgroundColor: pv.color.surface, borderRadius: pv.round.panel, padding: 8 }}>
      <Svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none">
        <Polyline points={xy.map((p) => p.join(',')).join(' ')} fill="none" stroke={pv.color.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={last[0]} cy={last[1]} r={4.5} fill={pv.color.amber} stroke={pv.color.ink} strokeWidth={1.5} />
      </Svg>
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
        { t: 'panel', rows: [{ label: 'Leg press', detail: `${D.LIFTS[0].best}`, to: 'ExerciseProgress' }] },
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
        withheld ? null : { t: 'rows', rows: [row('Progress photos', 'Add your first set of photos', 'ProgressPhotos', { icon: 'camera' })] },
        { t: 'rows', rows: [row('Recovery', `${W.STILL_RECOVERING} muscles still recovering`, 'Recovery', { icon: 'coach' })], top: withheld ? 0 : 0 },
      ]} />
    </Screen>
  );
}

/** Body metrics: trend, chart, verdict line (withheld under calm or flag), measurements, history. */
export function BodyMetrics({ safety = 'normal', navigation, tab }) {
  const go = navigation ? (to) => navigation.navigate(to) : undefined;
  const withheld = safety !== 'normal';
  const line = safety === 'calm' ? D.CODE.calmLine : D.CODE.flagLine;
  return (
    <Screen title="Body metrics" back="Progress" tab={tab} onBack={go ? () => go('ProgressRoot') : undefined}>
      <Blocks go={go} blocks={[
        { t: 'eyebrow', text: 'Trend weight' },
        { t: 'title', text: D.load(D.BODY.kg), role: 'big' },
        withheld
          ? { t: 'note', text: line }
          : { t: 'body', text: 'Moving at the planned rate. Your calorie target stays the same.', tone: 'muted' },
        withheld ? null : { t: 'detail', text: `Weighed ${D.BODY.weighIns} mornings in the last 2 weeks` },
        { t: 'custom', node: <LineChart points={W.TREND_SERIES} /> },
        { t: 'action', label: 'Log weight', top: 10 },
        withheld ? null : { t: 'section', title: 'This week' },
        withheld ? null : { t: 'stats', items: [{ value: W.signedKg(W.TREND_WEEK_CHANGE), label: 'Change this week' }, { value: W.signedKg(W.TREND_FORTNIGHT_CHANGE), label: 'Change in 2 weeks' }] },
        { t: 'section', title: 'Measurements' },
        { t: 'rows', rows: W.MEASUREMENTS.map((m) => row(m.name, m.detail)), top: 4 },
        { t: 'action', label: 'Add measurements' },
        { t: 'section', title: 'History' },
        { t: 'rows', rows: [row(W.dayTextAt(0), 'Not logged'), ...W.WEIGH_INS.slice(0, 3).map((w) => row(W.dayTextAt(w.at), D.load(w.kg)))], top: 4 },
      ]} />
    </Screen>
  );
}

/** Progress photos and scans: normal, or hidden (calm, open flag or a failed read: same gate, fails closed). */
export function ProgressPhotos({ hidden = false, navigation, tab }) {
  const go = navigation ? (to) => navigation.navigate(to) : undefined;
  const cells = (v) => [['Score', v ? 'Hidden' : '62'], ['Leanness band', v ? 'Hidden' : 'Lean'], ['Progress change', v ? 'Hidden' : '+2'], ['Confidence', v ? 'Hidden' : 'High']];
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
        { t: 'fields', rows: cells(hidden).map(([label, value]) => ({ label, value })) },
        hidden ? null : { t: 'buttons', primary: { label: 'Compare', icon: 'progress' }, secondary: { label: 'Share' } },
        { t: 'action', label: 'Add a new set', icon: 'camera' },
        { t: 'section', title: 'Earlier sets' },
        { t: 'rows', rows: W.PHOTO_SETS.slice(1).map((p) => row(p.label, p.detail)), top: 4 },
      ]} />
    </Screen>
  );
}
