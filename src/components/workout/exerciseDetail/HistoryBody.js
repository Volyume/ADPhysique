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
import ChipRow from '../../ChipRow';
import Icon from '../../Icon';
import Press from '../../Press';
import Button from '../../Button';
import VolyumeChart from '../../VolyumeChart';
import { AttentionLine } from '../../States';
import SectionHeader from '../../SectionHeader';
import useTheme from '../../../hooks/useTheme';
import { redesignTokens as pv } from '../../../styles/theme';
import { CHART_RANGES, paddedScale, withEdgeLabels } from '../../../lib/exerciseDetailModel';
import { plural } from '../../../lib/displayFormat';
import { lockupSet } from '../../exercise/detailFormat';
import {
  Panel, Hairline, Section, SetCell, Figure, trim, weightText, setText, useLargeText,
} from './parts';

const FIRST_PAGE = 4;
const PAGE = 5;
export const NO_SESSIONS_TEXT = 'No workouts yet for this exercise';

function rowsOf(sets, n) {
  const out = [];
  for (let i = 0; i < sets.length; i += n) out.push(sets.slice(i, i + n));
  return out;
}

function SetGrid({ session, units, focused, large, keyPrefix, inPanel = false, kind = 'weight_reps' }) {
  // Three cells to a row; one cell per set, never clipped: a row wraps to the next.
  const perRow = large ? 1 : 3;
  return (
    <View style={{ gap: pv.space.sm }}>
      {rowsOf(session.sets.map((set, index) => ({ set, index })), perRow).map((row, r) => (
        <View key={`${keyPrefix}-${r}`}>
        <View style={{ flexDirection: 'row', gap: pv.space.sm }}>
          {row.map(({ set, index }) => (
            <SetCell
              key={`${keyPrefix}-${index}`}
              set={set}
              number={index + 1}
              units={units}
              highlighted={focused?.setIndex === index}
              caption={focused?.setIndex === index ? focused.caption : null}
              showCaption={false}
              testID={`${keyPrefix}-set-${index}`}
              inPanel={inPanel}
              kind={kind}
            />
          ))}
          {row.length < perRow ? Array.from({ length: perRow - row.length }).map((_, k) => <View key={`pad-${k}`} style={{ flex: 1 }} />) : null}
        </View>
        {/* Design round 6 (V6-015, 2026-12-20): why a set is outlined is said on a line of its own under its row, the row's whole width,
            not wrapped into the one narrow cell it names. */}
        {/* Round 7 (2026-12-20, V7-008): the caption names the set it describes ("Set 3: Best set"), so it never reads as
            belonging to a neighbour; a caption that already starts with its set ("Set 2 of that session...") is left as it is. */}
        {row.some(({ index }) => focused?.setIndex === index && focused.caption) ? (() => {
          // Round 8 (V7-008): the caption starts at the left edge of the outlined card it names: the cells are (W - 2g) / 3 wide a gap apart,
          // so card n starts at n * (W + g) / 3, drawn as a share of the row plus a fixed gap part. A long caption in the last column,
          // which has no room to wrap in one cell, sits on the row's whole width and ends at that card's right edge instead.
          const col = row.findIndex(({ index }) => focused?.setIndex === index);
          const text = /^Set \d/.test(focused.caption) ? focused.caption : `Set ${focused.setIndex + 1}: ${focused.caption}`;
          const lastCol = perRow > 1 && col === perRow - 1;
          const longLast = lastCol && text.length > 18;
          return (
            <View style={{ flexDirection: 'row', marginTop: pv.space.xs }}>
              {col > 0 && !longLast ? <View style={{ width: `${(col * 100) / perRow}%` }} /> : null}
              {col > 0 && !longLast ? <View style={{ width: (col * pv.space.sm) / perRow }} /> : null}
              <Type role="detailSmall" style={[{ flex: 1, minWidth: 0 }, longLast && { textAlign: 'right' }]}>{text}</Type>
            </View>
          );
        })() : null}
        </View>
      ))}
    </View>
  );
}

function SessionRow({ session, units, expanded, onToggle, first, focused, onLayoutY, onOpenSession, kind }) {
  const best = session.sets.find((s) => s.isBest) || session.sets[0];
  const large = useLargeText();
  const summary = best
    ? `${session.sets.length} ${plural(session.sets.length, 'set')} · best ${kind === 'duration' || kind === 'distance' ? lockupSet({ weight: best.weight, reps: best.reps }, { units, exerciseType: kind }) : setText(best.weight, best.reps, units)}`
    : `${session.sets.length} ${plural(session.sets.length, 'set')}`;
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
          <SetGrid session={session} units={units} focused={focused} large={large} keyPrefix={`prev-${session.sessionKey}`} inPanel kind={kind} />
          {session.notes.length > 0 ? <Type role="sub" tone="muted" style={{ marginTop: pv.space.sm }}>{session.notes.join(' · ')}</Type> : null}
          {/* Merge of the two exercise detail screens: the old Progress-side history row opened its session's summary. */}
          {onOpenSession && session.workoutId ? (
            <OpenSessionRow accessibilityLabel={`Open the ${session.dateLabel} workout`} onPress={() => onOpenSession(session.workoutId)} testID={`volyume-history-open-${session.sessionKey}`} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Design round 2 (2026-12-19, W-010/R1): "Open session" and "Load older sessions" are rows of their panel (hairline above,
 * the label, a trailing glyph), not bare centred words. The chevron goes to the session; the down glyph reveals more rows.
 */
function OpenSessionRow({ label = 'Open workout', icon = 'chevron', onPress, accessibilityLabel, testID }) {
  return (
    <View style={{ alignSelf: 'stretch', marginTop: pv.space.xs }}>
      <Hairline inPanel />
      <Press
        label={accessibilityLabel || label}
        onPress={onPress}
        testID={testID}
        style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
      >
        <Type role="label">{label}</Type>
        <Icon name={icon} role="inline" />
      </Press>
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
  loadableWeight = null, // the weight "Use" puts in the box: one the kit can be set to
  useSetNumber = null,
  onScrollToY = null,
  prDates = null,
  takeaway = '',
  plateauText = '',
  sessionCount = 0,
  onOpenSession = null,
  onBuild = null,
  kind = 'weight_reps',
}) {
  const t = useTheme();
  const large = useLargeText();
  const { width: windowWidth } = useWindowDimensions();
  const side = pv.space.pageSide(windowWidth);
  // The chart sits in a filled card (16 in each side).
  const chartWidth = Math.max(220, windowWidth - 2 * side - 2 * pv.space.lg);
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
          {onBuild ? (
            <View style={{ marginTop: pv.space.sm }}>
              <Button variant="secondary" size="md" fullWidth title="Build a workout" accessibilityLabel="Build a workout" onPress={onBuild} testID="volyume-history-build" />
            </View>
          ) : null}
        </Panel>
      </View>
    );
  }

  const lastFocus = focus && focus.sessionIndex === 0 ? focus : null;
  const useTarget = focus && focus.setIndex != null && onUseSet && (focusSource === 'last' || focusSource === 'record')
    ? focus.session.sets[focus.setIndex] : null;
  const useWeight = useTarget && loadableWeight ? loadableWeight(useTarget.weight) : useTarget?.weight;
  const workingCount = last.workingSetCount;
  const rangeLabel = (CHART_RANGES.find((r) => r.key === rangeKey) || CHART_RANGES[0]).label;
  const showChart = chart?.enough && chartData.length >= 2;
  // CP-5 (moved from the old Exercise detail screen): the sessions that earned a personal best are marked on the line.
  const prIndices = prDates && prDates.size > 0 && chart?.points ? chart.points.reduce((acc, p, i) => (prDates.has(p.at) ? [...acc, i] : acc), []) : [];
  const lensNote = chart?.metric === 'volume'
    ? "Total weight moved: each set's weight times reps, added up."
    : chart?.metric === 'e1rm'
      ? 'Estimated from your top set using standard strength formulas. Best for rep ranges 2 to 10.'
      : '';

  return (
    <View testID="volyume-history-body">
      {/* F-241 (moved from the old Exercise detail screen): the title says how long, never "stalled"; the body is the engine's own. */}
      {plateauText ? (
        <View style={{ marginBottom: pv.space.lg }}>
          <AttentionLine>{plateauText}</AttentionLine>
        </View>
      ) : null}
      {useTarget ? (
        <Panel style={{ marginBottom: pv.space.lg }} testID="volyume-history-focus">
          <Type role="labelStrong">
            {focusSource === 'record' ? `Your ${useTarget.reps}-rep record was ${setText(useTarget.weight, useTarget.reps, units)}` : `Your last set was ${setText(useTarget.weight, useTarget.reps, units)}`}
          </Type>
          <Type role="sub" style={{ marginTop: 2 }}>{focus.caption}</Type>
          <View style={{ marginTop: pv.space.sm }}>
            <Button
              variant="secondary"
              size="md"
              fullWidth
              title={`Use ${setText(useWeight, useTarget.reps, units)}${useSetNumber ? ` for set ${useSetNumber}` : ''}`}
              accessibilityLabel={`Use ${weightText(useWeight, units)} for ${useTarget.reps} reps${useSetNumber ? ` in set ${useSetNumber}` : ''}`}
              onPress={() => onUseSet({ weight: useWeight, reps: useTarget.reps })}
              testID="volyume-history-use-set"
            />
          </View>
        </Panel>
      ) : null}

      <Section
        title="Last workout"
        right={large ? null : <Type role="detail" tone="muted">{`${last.dateLabel} · ${workingCount} working ${plural(workingCount, 'set')}`}</Type>}
      >
        {/* Round 2 (M-022): at large text the date and set count sit on their own line under the title, not in a squeezed right column. */}
        {large ? <Type role="detail" tone="muted">{`${last.dateLabel} · ${workingCount} working ${plural(workingCount, 'set')}`}</Type> : null}
        <View style={{ marginTop: pv.space.xs }}>
          <SetGrid session={last} units={units} focused={lastFocus} large={large} keyPrefix="last" kind={kind} />
        </View>
        {onOpenSession && last.workoutId ? (
          <OpenSessionRow accessibilityLabel={`Open the ${last.dateLabel} workout`} onPress={() => onOpenSession(last.workoutId)} testID="volyume-history-open-last" />
        ) : null}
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
            <Type role="detailSmall" tone="muted">Total lifted</Type>
            <Figure text={weightText(last.volume, units)} role="value" />
          </View>
          {volumeChange ? (
            <Type
              role="detail"
              style={{ color: t.colors.textSecondary, fontFamily: pv.face.semibold, textAlign: large ? 'left' : 'right', flexShrink: 1 }}
            >
              {`${volumeChange.percent >= 0 ? '+' : '−'}${Math.abs(volumeChange.percent)}% vs prior workout`}
            </Type>
          ) : null}
        </Panel>
      ) : null}

      <SectionHeader
        title="Progress"
        style={{ marginTop: pv.space.xl }}
        meta={showChart || chart?.enough ? (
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
        <ChipRow
          style={{ marginBottom: pv.space.sm }}
          accessibilityLabel="Date range"
          options={CHART_RANGES.map((r) => ({ value: r.key, label: r.label, testID: `volyume-history-range-${r.key}` }))}
          value={rangeKey}
          onChange={(k) => { onRange(k); setRangeOpen(false); }}
          columns={2}
        />
      ) : null}
      {!chart?.enough ? (
        <Panel testID="volyume-history-chart-empty">
          <Type role="label">Not enough workouts for a graph yet</Type>
          <Type role="detail" tone="muted" style={{ marginTop: 2 }}>A graph appears once you have three workouts.</Type>
        </Panel>
      ) : (
        <View>
          {/* The lenses are one row of equal chips (three for a lift), then one filled card holding the read, the chart and its caption. */}
          {chart.metrics.length > 1 ? (
            <ChipRow
              accessibilityLabel="Progress metric"
              options={chart.metrics.map((m) => ({ value: m.key, label: m.label, testID: `volyume-history-metric-${m.key}` }))}
              value={chart.metric}
              onChange={onMetric}
              columns={chart.metrics.length}
            />
          ) : null}
          <Panel style={{ marginTop: pv.space.sm }}>
            {takeaway ? <Type role="sub" testID="volyume-history-takeaway">{takeaway}</Type> : null}
            {showChart ? (
              <View style={{ marginTop: takeaway ? pv.space.md : 0 }} testID="volyume-history-chart">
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
                  highlightIndices={prIndices}
                  accessibilityLabel={`${chart.metrics.find((m) => m.key === chart.metric)?.label ?? 'Progress'} per workout, in ${chart.unit}. Tap a point to open its workout.`}
                  formatTooltip={(i) => ({ title: chart.points[i]?.label ?? '', sub: `${trim(chart.points[i]?.value)} ${chart.unit}` })}
                />
              </View>
            ) : (
              <>
                <Type role="label">Not enough workouts in this date range</Type>
                <Type role="detail" tone="muted" style={{ marginTop: 2 }}>Choose a longer range to see your progress.</Type>
              </>
            )}
            {showChart ? (
              <Type role="detail" tone="muted" style={{ marginTop: pv.space.sm }}>{`Tap a point to view its workout. Values are in ${chart.unit}${lensNote ? `. ${lensNote}` : ''}`}</Type>
            ) : null}
          </Panel>
        </View>
      )}

      {previous.length > 0 ? (
        <View style={{ marginTop: pv.space.xl }}>
          <SectionHeader title="Previous workouts" meta={sessionCount > 0 ? <Type role="detail" tone="muted" testID="volyume-history-times-logged">{`${sessionCount} ${plural(sessionCount, 'workout')}`}</Type> : null} />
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
              onOpenSession={onOpenSession}
              kind={kind}
            />
          ))}
          {previous.length > visible ? (
            <View style={{ alignItems: 'flex-start' }}>
              <View style={{ alignSelf: 'stretch' }}><Hairline inPanel /></View>
              <OpenSessionRow label="Load older workouts" icon="chevron-down" onPress={() => setVisible((v) => v + PAGE)} testID="volyume-history-load-older" />
            </View>
          ) : null}
          </Panel>
        </View>
      ) : null}
    </View>
  );
}
