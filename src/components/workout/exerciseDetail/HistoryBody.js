/**
 * HistoryBody: the History tab of the full-screen exercise detail (LOC-960,
 * plan D3 and D9, the owner's design page 04).
 *
 * Top to bottom: the last session (each working set as a compact cell: weight,
 * reps, RIR only where the row has it; its note), the session's volume with
 * "% vs prior session" only when both sessions have working sets, the progress
 * chart (the app's one chart engine; a metric choice and a date range, both
 * only with enough sessions; a tap on a point opens that session), then the
 * previous sessions as expandable rows with "Load older sessions" inside the
 * screen.
 *
 * Browsing writes nothing into the logger. A highlighted set always carries a
 * caption saying why; the one control that writes a value is the explicit
 * "Use ... for set N" button, shown only when the person arrived from a LAST
 * value or a rep record AND the logger has an open set to take it.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import Button from '../../Button';
import VolyumeChart from '../../VolyumeChart';
import useTheme from '../../../hooks/useTheme';
import { redesignTokens as pv } from '../../../styles/theme';
import { CHART_RANGES, paddedScale, withEdgeLabels } from '../../../lib/exerciseDetailModel';
import { plural } from '../../../lib/displayFormat';
import {
  Panel, Hairline, Section, Choice, TextBtn, SetCell, Figure, trim, weightText, setText, useLargeText,
} from './parts';

const FIRST_PAGE = 4;
const PAGE = 5;
export const NO_SESSIONS_TEXT = 'No sessions yet for this exercise';

function rowsOf(sets, n) {
  const out = [];
  for (let i = 0; i < sets.length; i += n) out.push(sets.slice(i, i + n));
  return out;
}

function SetGrid({ session, units, focused, large, keyPrefix, inPanel = false }) {
  // Three cells to a row; one cell per set, never clipped: a row wraps to the next.
  const perRow = large ? 1 : 3;
  return (
    <View style={{ gap: pv.space.sm }}>
      {rowsOf(session.sets.map((set, index) => ({ set, index })), perRow).map((row, r) => (
        <View key={`${keyPrefix}-${r}`} style={{ flexDirection: 'row', gap: pv.space.sm }}>
          {row.map(({ set, index }) => (
            <SetCell
              key={`${keyPrefix}-${index}`}
              set={set}
              number={index + 1}
              units={units}
              highlighted={focused?.setIndex === index}
              caption={focused?.setIndex === index ? focused.caption : null}
              testID={`${keyPrefix}-set-${index}`}
              inPanel={inPanel}
            />
          ))}
          {row.length < perRow ? Array.from({ length: perRow - row.length }).map((_, k) => <View key={`pad-${k}`} style={{ flex: 1 }} />) : null}
        </View>
      ))}
    </View>
  );
}

function SessionRow({ session, units, expanded, onToggle, first, focused, onLayoutY }) {
  const best = session.sets.find((s) => s.isBest) || session.sets[0];
  const large = useLargeText();
  const summary = best
    ? `${session.sets.length} ${plural(session.sets.length, 'set')} · best ${setText(best.weight, best.reps, units)}`
    : `${session.sets.length} sets`;
  return (
    <View onLayout={(e) => onLayoutY?.(session.sessionKey, e.nativeEvent.layout.y)} testID={`volyume-history-session-${session.sessionKey}`}>
      {first ? null : <Hairline inPanel />}
      <Press
        label={`${session.dateLabel}, ${summary}. ${expanded ? 'Collapse' : 'Expand'}`}
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: pv.space.xs }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Type role="label">{session.dateLabel}</Type>
          <Type role="detail" tone="muted">{summary}</Type>
        </View>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} role="inline" />
      </Press>
      {expanded ? (
        <View style={{ paddingBottom: pv.space.md }}>
          <SetGrid session={session} units={units} focused={focused} large={large} keyPrefix={`prev-${session.sessionKey}`} inPanel />
          {session.notes.length > 0 ? <Type role="sub" tone="muted" style={{ marginTop: pv.space.sm }}>{session.notes.join(' · ')}</Type> : null}
        </View>
      ) : null}
    </View>
  );
}

export default function HistoryBody({
  history,
  volumeChange = null,
  chart,
  onMetric,
  rangeKey,
  onRange,
  units = 'kg',
  focus = null,
  focusSource = null,
  onUseSet = null,
  useSetNumber = null,
  onScrollToY = null,
}) {
  const t = useTheme();
  const large = useLargeText();
  const { width: windowWidth } = useWindowDimensions();
  const side = pv.space.pageSide(windowWidth);
  const chartWidth = Math.max(240, windowWidth - 2 * side);
  const [rangeOpen, setRangeOpen] = useState(false);
  // The session before the last one opens expanded, as the design shows it.
  const [expanded, setExpanded] = useState(() => new Set(history[1] ? [history[1].sessionKey] : []));
  const [visible, setVisible] = useState(FIRST_PAGE);
  const rowY = useRef({});
  const [pendingScroll, setPendingScroll] = useState(null);

  const last = history[0] || null;
  const previous = history.slice(1);

  // Arriving with a focus on an older session: expand it, widen the list to
  // reach it and scroll to it. A focus on the latest session is on screen already.
  useEffect(() => {
    if (!focus || focus.sessionIndex < 1) return;
    const key = focus.session.sessionKey;
    setExpanded((prev) => new Set(prev).add(key));
    setVisible((v) => Math.max(v, focus.sessionIndex + 1));
    setPendingScroll(key);
  }, [focus]);
  useEffect(() => {
    if (!pendingScroll) return;
    const y = rowY.current[pendingScroll];
    if (y != null) { onScrollToY?.(y); setPendingScroll(null); }
  }, [pendingScroll, expanded, visible, onScrollToY]);

  function onRowLayout(key, y) {
    rowY.current[key] = y;
    if (pendingScroll === key) { onScrollToY?.(y); setPendingScroll(null); }
  }
  function toggle(key) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }
  function openPoint(index) {
    const point = chart?.points?.[index];
    if (!point) return;
    const at = history.findIndex((h) => h.sessionKey === point.sessionKey);
    if (at < 1) { onScrollToY?.(0); return; }
    setExpanded((prev) => new Set(prev).add(point.sessionKey));
    setVisible((v) => Math.max(v, at));
    setPendingScroll(point.sessionKey);
  }

  const chartData = useMemo(() => (chart?.points?.length ? withEdgeLabels(chart.points) : []), [chart]);
  const scale = useMemo(() => paddedScale((chart?.points || []).map((p) => p.value)), [chart]);

  if (!last) {
    return (
      <View testID="volyume-history-empty">
        <Panel>
          <Type role="label">{NO_SESSIONS_TEXT}</Type>
          <Type role="detail" tone="muted" style={{ marginTop: 2 }}>Your sets appear here once you finish a workout with this exercise.</Type>
        </Panel>
      </View>
    );
  }

  const lastFocus = focus && focus.sessionIndex === 0 ? focus : null;
  const useTarget = focus && focus.setIndex != null && onUseSet && (focusSource === 'last' || focusSource === 'record')
    ? focus.session.sets[focus.setIndex] : null;
  const workingCount = last.workingSetCount;
  const rangeLabel = (CHART_RANGES.find((r) => r.key === rangeKey) || CHART_RANGES[0]).label;
  const showChart = chart?.enough && chartData.length >= 2;

  return (
    <View testID="volyume-history-body">
      {useTarget ? (
        <Panel tint style={{ marginBottom: pv.space.lg }} testID="volyume-history-focus">
          <Type role="labelStrong">
            {focusSource === 'record' ? `Your ${useTarget.reps}-rep record was ${setText(useTarget.weight, useTarget.reps, units)}` : `Your last set was ${setText(useTarget.weight, useTarget.reps, units)}`}
          </Type>
          <Type role="sub" style={{ marginTop: 2 }}>{focus.caption}</Type>
          <View style={{ marginTop: pv.space.sm }}>
            <Button
              variant="secondary"
              size="md"
              fullWidth
              title={`Use ${setText(useTarget.weight, useTarget.reps, units)}${useSetNumber ? ` for set ${useSetNumber}` : ''}`}
              accessibilityLabel={`Use ${weightText(useTarget.weight, units)} for ${useTarget.reps} reps${useSetNumber ? ` in set ${useSetNumber}` : ''}`}
              onPress={() => onUseSet({ weight: useTarget.weight, reps: useTarget.reps })}
              testID="volyume-history-use-set"
            />
          </View>
        </Panel>
      ) : null}

      <Section
        title="Last session"
        right={<Type role="detail" tone="muted">{`${last.dateLabel} · ${workingCount} working ${plural(workingCount, 'set')}`}</Type>}
      >
        <View style={{ marginTop: pv.space.xs }}>
          <SetGrid session={last} units={units} focused={lastFocus} large={large} keyPrefix="last" />
        </View>
      </Section>

      {last.notes.length > 0 ? (
        <View style={{ marginTop: pv.space.md }}>
          <Type role="detailSmall" tone="muted">Note</Type>
          <Type role="body" style={{ marginTop: 2 }}>{last.notes.join(' · ')}</Type>
        </View>
      ) : null}

      {last.volume > 0 ? (
        <Panel style={{ marginTop: pv.space.md, flexDirection: large ? 'column' : 'row', alignItems: large ? 'flex-start' : 'center', justifyContent: 'space-between', paddingVertical: pv.space.sm }} testID="volyume-history-volume">
          <View>
            <Type role="detailSmall" tone="muted">Session volume</Type>
            <Figure text={weightText(last.volume, units)} role="value" />
          </View>
          {volumeChange ? (
            <Type
              role="detail"
              style={{ color: t.colors.textSecondary, fontFamily: pv.face.semibold, textAlign: large ? 'left' : 'right', flexShrink: 1 }}
            >
              {`${volumeChange.percent >= 0 ? '+' : '−'}${Math.abs(volumeChange.percent)}% vs prior session`}
            </Type>
          ) : null}
        </Panel>
      ) : null}

      <Section
        title="Progress"
        style={{ marginTop: pv.space.xl }}
        right={showChart || chart?.enough ? (
          <Press
            label={`Date range, ${rangeLabel.toLowerCase()}. Change`}
            onPress={() => setRangeOpen((o) => !o)}
            accessibilityState={{ expanded: rangeOpen }}
            style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs, paddingLeft: pv.space.md }}
            testID="volyume-history-range"
          >
            <Type role="detail" tone="muted">{rangeLabel}</Type>
            <Icon name={rangeOpen ? 'chevron-up' : 'chevron-down'} role="inline" />
          </Press>
        ) : null}
      />
      {rangeOpen ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: pv.space.sm, marginTop: pv.space.xs }} accessibilityRole="radiogroup">
          {CHART_RANGES.map((r) => (
            <Choice key={r.key} label={r.label} selected={r.key === rangeKey} small onPress={() => { onRange(r.key); setRangeOpen(false); }} testID={`volyume-history-range-${r.key}`} />
          ))}
        </View>
      ) : null}
      {!chart?.enough ? (
        <Panel style={{ marginTop: pv.space.xs }} testID="volyume-history-chart-empty">
          <Type role="label">Not enough sessions for a graph yet</Type>
          <Type role="detail" tone="muted" style={{ marginTop: 2 }}>A graph appears once you have three sessions.</Type>
        </Panel>
      ) : (
        <View>
          {chart.metrics.length > 1 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: pv.space.sm, marginTop: pv.space.xs }} accessibilityRole="radiogroup">
              {chart.metrics.map((m) => (
                <Choice key={m.key} label={m.label} selected={m.key === chart.metric} small onPress={() => onMetric(m.key)} testID={`volyume-history-metric-${m.key}`} />
              ))}
            </View>
          ) : null}
          {showChart ? (
            <View style={{ marginTop: pv.space.md }} testID="volyume-history-chart">
              <VolyumeChart
                data={chartData}
                width={chartWidth}
                height={170}
                min={scale.min}
                max={scale.max}
                sections={2}
                showDots
                latestMarker
                interactive
                curved={false}
                showViewData={false}
                onPointPress={openPoint}
                accessibilityLabel={`${chart.metrics.find((m) => m.key === chart.metric)?.label ?? 'Progress'} per session, in ${chart.unit}. Tap a point to open its session.`}
                formatTooltip={(i) => ({ title: chart.points[i]?.label ?? '', sub: `${trim(chart.points[i]?.value)} ${chart.unit}` })}
              />
            </View>
          ) : (
            <Panel style={{ marginTop: pv.space.md }}>
              <Type role="label">Not enough sessions in this date range</Type>
              <Type role="detail" tone="muted" style={{ marginTop: 2 }}>Choose a longer range to see your progress.</Type>
            </Panel>
          )}
          {showChart ? <Type role="detail" tone="muted">{`${chart.unit} · Tap a point to view its session`}</Type> : null}
        </View>
      )}

      {previous.length > 0 ? (
        <View style={{ marginTop: pv.space.xl }}>
          <Section title="Previous sessions" />
          {/* Design pass round 2 (2026-12-19): the sessions are one panel of rows (16 in), parted by its hairline. */}
          <Panel style={{ marginTop: pv.space.sm, paddingVertical: 0 }}>
          {previous.slice(0, visible).map((session, i) => (
            <SessionRow
              key={session.sessionKey}
              session={session}
              units={units}
              first={i === 0}
              expanded={expanded.has(session.sessionKey)}
              onToggle={() => toggle(session.sessionKey)}
              focused={focus && focus.session.sessionKey === session.sessionKey ? focus : null}
              onLayoutY={onRowLayout}
            />
          ))}
          {previous.length > visible ? (
            <View style={{ alignItems: 'flex-start' }}>
              <View style={{ alignSelf: 'stretch' }}><Hairline inPanel /></View>
              <TextBtn label="Load older sessions" onPress={() => setVisible((v) => v + PAGE)} testID="volyume-history-load-older" />
            </View>
          ) : null}
          </Panel>
        </View>
      ) : null}
    </View>
  );
}
