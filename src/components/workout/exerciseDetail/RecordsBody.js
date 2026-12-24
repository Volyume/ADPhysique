/**
 * RecordsBody: the Records tab of the full-screen exercise detail (LOC-960,
 * plan D10, the owner's design page 05).
 *
 * A Lifetime | 3 months choice; four compact cards in two rows (heaviest lift,
 * best at the current weight, estimated 1RM with "calculated, not a tested
 * maximum", best session volume; the cards adapt for assistance machines and
 * for reps-only, timed and distance exercises); "Personal bests by reps" from
 * `repRecords` (the prescribed rep range first, "All reps" for the rest, each
 * row opening the workout that set it); "Best reps by weight" folded away; and
 * "Manage records" at the foot. After a reset the tab says "Records since
 * <date>". Every figure comes from `buildExerciseHistory`, the one records
 * function, so this tab can never disagree with the card or the PR check.
 */
import { View } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import InfoTooltip from '../../InfoTooltip';
import { GLOSSARY } from '../../../lib/coachGlossary';
import ChipRow from '../../ChipRow';
import { redesignTokens as pv } from '../../../styles/theme';
import { formatSeconds } from '../../../lib/workoutHelpers';
import { keepRangeTogether } from '../../../lib/displayFormat';
import { repRecordRows, recordHighlights } from '../../../lib/exerciseDetailModel';
import { recordLinesWithBefore } from '../session/recordFeedback';
import {
  Panel, Hairline, Section, Figure, trim, weightText, setText, useLargeText,
} from './parts';

export const NO_RECORDS_TEXT = 'No records yet for this exercise';

// The record the logger just earned is outlined in ink, as a focused set is in History: a border, never a
// colour alone, and a spoken "New record" so a screen reader says it too.
const HIGHLIGHT_BORDER = { borderRadius: pv.round.panel, borderWidth: pv.color.selectedEdge, borderColor: pv.color.selectedEdgeColor };
// A highlighted rep row keeps its figures in their columns: the outline sits outside them, in the page margin.
const HIGHLIGHT_ROW = { ...HIGHLIGHT_BORDER, marginHorizontal: -(pv.color.selectedEdge + pv.space.sm), paddingHorizontal: pv.space.sm };
const NO_BORDER = { borderRadius: pv.round.panel, borderWidth: 2, borderColor: 'transparent' };
// Design pass round 2 (2026-12-19): the card's outline (drawn or transparent) sits outside the card, so the card's
// panel and its text keep the page's edges (24 and 40 at 412); the transparent ring pushed both 2 px in.
const OUTSIDE = (w) => ({ margin: -w });

function RecordCard({ label, value, date, testID, highlighted = false }) {
  return (
    <View style={[{ flexGrow: 1, flexBasis: 0 }, highlighted ? [HIGHLIGHT_BORDER, OUTSIDE(pv.color.selectedEdge)] : [NO_BORDER, OUTSIDE(2)]]} testID={testID} accessible accessibilityLabel={`${highlighted ? 'New record. ' : ''}${label}. ${value.spoken}${date ? `. ${date}` : ''}`}>
      {/* Design audit 2026-12-19 (#68): the panel fills its cell, so the two cards of a row are one height. */}
      <Panel style={{ flexGrow: 1, paddingVertical: pv.space.sm }}>
        <Type role="detailSmall" tone="muted">{label}</Type>
        <View style={{ marginTop: 2 }}>
          {value.node}
        </View>
        {date ? <Type role="detailSmall" tone="muted" style={{ marginTop: 2 }}>{date}</Type> : null}
        {highlighted ? <Type role="detailSmall" style={{ marginTop: 2 }} testID={`${testID}-reason`}>New record</Type> : null}
      </Panel>
    </View>
  );
}

const NONE = { node: <Type role="label" tone="muted">None yet</Type>, spoken: 'None yet' };

function figureValue(text, spoken) {
  return { node: <Figure text={text} role="bigCompact" />, spoken: spoken || text };
}

/** The four cards for an exercise kind: [{ key, label, value, date }]. */
export function recordCards({ kind, loadSemantics, records, weightForBest, units }) {
  const r = records || {};
  if (kind === 'reps_only') {
    return [
      { key: 'mostReps', label: 'Most reps in a set', value: r.mostReps ? figureValue(`${r.mostReps.reps} ${r.mostReps.reps === 1 ? 'rep' : 'reps'}`) : NONE, date: r.mostReps?.dateLabel },
      { key: 'bestSessionReps', label: 'Most reps in a workout', value: r.bestSessionReps ? figureValue(`${trim(r.bestSessionReps.value)} reps`) : NONE, date: r.bestSessionReps?.dateLabel },
    ];
  }
  if (kind === 'duration') {
    return [
      { key: 'longestSet', label: 'Longest set', value: r.longestSet ? figureValue(formatSeconds(r.longestSet.reps)) : NONE, date: r.longestSet?.dateLabel },
      { key: 'longestSession', label: 'Longest workout', value: r.longestSession ? figureValue(formatSeconds(r.longestSession.value)) : NONE, date: r.longestSession?.dateLabel },
    ];
  }
  if (kind === 'distance') {
    const metres = units === 'kg' ? 'm' : 'yd';
    return [
      { key: 'farthestSet', label: 'Farthest set', value: r.farthestSet ? figureValue(`${trim(r.farthestSet.weight)} ${metres} · ${formatSeconds(r.farthestSet.reps)}`) : NONE, date: r.farthestSet?.dateLabel },
      { key: 'bestSessionDistance', label: 'Farthest workout', value: r.bestSessionDistance ? figureValue(`${trim(r.bestSessionDistance.value)} ${metres}`) : NONE, date: r.bestSessionDistance?.dateLabel },
    ];
  }
  if (loadSemantics === 'assisted') {
    return [
      { key: 'leastAssistance', label: 'Least assistance', value: r.leastAssistance ? figureValue(setText(r.leastAssistance.weight, r.leastAssistance.reps, units), `${weightText(r.leastAssistance.weight, units)} assistance for ${r.leastAssistance.reps} reps`) : NONE, date: r.leastAssistance?.dateLabel },
      { key: 'mostRepsAtWeight', label: weightForBest ? `Most reps at ${weightText(weightForBest, units)}` : 'Most reps at one assistance', value: r.mostRepsAtWeight ? figureValue(`${r.mostRepsAtWeight.reps} ${r.mostRepsAtWeight.reps === 1 ? 'rep' : 'reps'}`) : NONE, date: r.mostRepsAtWeight?.dateLabel },
      { key: 'mostRepsInSet', label: 'Most reps in a set', value: r.mostRepsInSet ? figureValue(`${r.mostRepsInSet.reps} ${r.mostRepsInSet.reps === 1 ? 'rep' : 'reps'}`) : NONE, date: r.mostRepsInSet?.dateLabel },
      { key: 'bestSessionReps', label: 'Most reps in a workout', value: r.bestSessionReps ? figureValue(`${trim(r.bestSessionReps.value)} reps`) : NONE, date: r.bestSessionReps?.dateLabel },
    ];
  }
  return [
    { key: 'heaviest', label: 'Heaviest lift', value: r.heaviest ? figureValue(setText(r.heaviest.weight, r.heaviest.reps, units), `${weightText(r.heaviest.weight, units)} for ${r.heaviest.reps} reps`) : NONE, date: r.heaviest?.dateLabel },
    { key: 'mostRepsAtWeight', label: weightForBest ? `Best at ${weightText(weightForBest, units)}` : 'Best at your working weight', value: r.mostRepsAtWeight ? figureValue(`${r.mostRepsAtWeight.reps} ${r.mostRepsAtWeight.reps === 1 ? 'rep' : 'reps'}`) : NONE, date: r.mostRepsAtWeight?.dateLabel },
    { key: 'bestEstimatedMax', label: 'Est. max', value: r.bestEstimatedMax ? figureValue(weightText(r.bestEstimatedMax.value, units), `${weightText(r.bestEstimatedMax.value, units)}, estimated`) : NONE, date: r.bestEstimatedMax?.dateLabel },
    { key: 'bestSessionVolume', label: 'Best workout total', value: r.bestSessionVolume ? figureValue(weightText(r.bestSessionVolume.value, units)) : NONE, date: r.bestSessionVolume?.dateLabel },
  ];
}

function hasAnyRecord(records) {
  return Object.values(records || {}).some(Boolean);
}

export default function RecordsBody({
  model,
  kind = 'weight_reps',
  loadSemantics = 'total',
  scope,
  onScope,
  band = null,
  showAllReps,
  onShowAllReps,
  weightsOpen,
  onWeightsOpen,
  sinceLabel = null,
  viewingBefore = false,
  recordFocus = null,
  units = 'kg',
  onOpenRecord,
  onManage,
  targetSlot = null,
}) {
  const large = useLargeText();
  // Fixed column widths do not grow with the text: at the largest size they widen so a heading never runs into the next and a date never breaks.
  const repsW = large ? 72 : 56;
  const dateW = large ? 104 : 72;
  const scopeKey = scope === 'threeMonths' ? 'threeMonths' : 'lifetime';
  const records = model.records[scopeKey];
  const cards = recordCards({ kind, loadSemantics, records, weightForBest: model.weightForBest, units });
  const assisted = kind === 'weight_reps' && loadSemantics === 'assisted';
  const hasRepTable = kind === 'weight_reps';
  const repRows = repRecordRows(model.repRecords[scopeKey], band, showAllReps);
  const byWeight = scopeKey === 'lifetime' ? model.repsAtWeightLifetime : model.repsAtWeight;
  const empty = !hasAnyRecord(model.records.lifetime) && !hasAnyRecord(model.records.threeMonths);

  // The record line's tap (D4): name every record the set broke and outline each card and the rep row that hold
  // them (LOC-1167), each outline saying why in words (the banner's lines, the card's "New record").
  const hls = recordHighlights(recordFocus);
  const recordLines = hls.length > 0 ? recordLinesWithBefore(recordFocus) : [];
  const cardKeys = new Set(hls.map((h) => h.cardKey));
  // The rep row is marked by its own record (the best weight at this rep count), not borrowed from another one.
  const rowHl = hls.find((h) => h.cardKey === 'repRow') || null;
  const isHighlightedRow = (r) => !!rowHl && rowHl.reps === r.reps && (rowHl.weight == null || rowHl.weight === Number(r.weight));
  const pairs = [];
  for (let i = 0; i < cards.length; i += 2) pairs.push(cards.slice(i, i + 2));

  return (
    <View testID="volyume-records-body">
      {viewingBefore ? (
        <Panel style={{ marginBottom: pv.space.md }} testID="volyume-records-viewing-before">
          <Type role="labelStrong">Viewing records from before the reset</Type>
          <Type role="detail" style={{ marginTop: 2 }}>This is a read-only look. Your current records have not changed.</Type>
        </Panel>
      ) : sinceLabel ? (
        <Panel style={{ marginBottom: pv.space.md }} testID="volyume-records-since">
          <Type role="labelStrong">{`Records since ${sinceLabel}`}</Type>
          <Type role="detail" style={{ marginTop: 2 }}>Your history is kept. Only sets from this date count.</Type>
        </Panel>
      ) : null}

      {recordLines.length > 0 ? (
        <Panel style={{ marginBottom: pv.space.md }} testID="volyume-records-new-record">
          <Type role="labelStrong">{recordLines.length > 1 ? 'New records' : 'New record'}</Type>
          {recordLines.map((line) => <Type key={line} role="detail" style={{ marginTop: 2 }}>{line}</Type>)}
        </Panel>
      ) : null}

      {/* Design audit 2026-12-19 (#69): the same chips as History's range and metric choices, not a second,
          full-width toggle style on the same screen. */}
      {/* D93 (moved from the old Exercise detail): the records carry the one PR definition, one tap from the window choice. */}
      {/* Design audit r8 V-033: the two window chips share the full row (the info control sat beside them and made
          them unequal); it is on the caption line under the figures now. */}
      <ChipRow
        accessibilityLabel="Records window"
        options={[
          { value: 'lifetime', label: 'Lifetime', testID: 'volyume-records-scope-lifetime' },
          { value: 'threeMonths', label: '3 months', testID: 'volyume-records-scope-threeMonths' },
        ]}
        value={scopeKey}
        onChange={onScope}
      />

      {empty ? (
        <Panel style={{ marginTop: pv.space.md }} testID="volyume-records-empty">
          <Type role="label">{NO_RECORDS_TEXT}</Type>
          <Type role="detail" tone="muted" style={{ marginTop: 2 }}>Records appear once you log a working set.</Type>
        </Panel>
      ) : null}

      {pairs.map((pair, i) => (
        <View key={`pair-${i}`} style={{ flexDirection: large ? 'column' : 'row', gap: pv.space.sm, marginTop: i === 0 ? pv.space.md : pv.space.sm }}>
          {pair.map((c) => <RecordCard key={c.key} label={c.label} value={c.value} date={c.date} highlighted={cardKeys.has(c.key)} testID={`volyume-records-card-${c.key}`} />)}
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: pv.space.xs, marginTop: pv.space.sm }}>
        {kind === 'weight_reps' && !assisted ? (
          <Type role="detailSmall" tone="muted" style={{ flexShrink: 1 }}>Estimated max is calculated, not a tested maximum.</Type>
        ) : <View style={{ flex: 1 }} />}
        <InfoTooltip text={GLOSSARY.pr} />
      </View>

      {/* Merge of the two exercise detail screens: the target (set, edit, remove, progress) lives with the records it is measured against. */}
      {targetSlot}

      {hasRepTable ? (
        <>
          <Section
            title="Personal bests by reps"
            style={{ marginTop: pv.space.lg }}
            right={repRows.hasMore || showAllReps ? (
              <Press
                label={showAllReps ? 'Show prescribed rep range only' : 'Show all rep counts'}
                accessibilityState={{ expanded: !!showAllReps }}
                onPress={() => onShowAllReps(!showAllReps)}
                style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs, paddingLeft: pv.space.md }}
                testID="volyume-records-all-reps"
              >
                <Type role="action">{showAllReps ? 'Fewer' : 'All reps'}</Type>
                <Icon name={showAllReps ? 'chevron-up' : 'chevron'} role="inline" />
              </Press>
            ) : null}
          />
          {/* One short line, and only while the list is limited to the range: "All reps" shows every achieved count and
              needs no explaining (owner: minimal explanatory text). */}
          {repRows.rangeLabel && !showAllReps ? (
            <Type role="detailSmall" tone="muted">{keepRangeTogether(`Prioritises your current ${repRows.rangeLabel} rep range`)}</Type>
          ) : null}
          {repRows.rows.length === 0 ? (
            <Type role="detail" tone="muted" style={{ marginTop: pv.space.sm }} testID="volyume-records-reps-empty">
              {repRows.rangeLabel ? keepRangeTogether(`No sets in your ${repRows.rangeLabel} rep range yet.`) : 'No rep records yet.'}
            </Type>
          ) : (
            // Design pass round 2 (2026-12-19): the table is one panel (16 in), its rows parted by the panel's hairline;
            // the rows sat bare on the page.
            <Panel style={{ marginTop: pv.space.sm, paddingVertical: pv.space.xs }}>
              <View style={{ flexDirection: 'row', paddingTop: pv.space.sm, paddingBottom: pv.space.xs }}>
                <Type role="detailSmall" tone="muted" style={{ width: repsW }}>Reps</Type>
                <Type role="detailSmall" tone="muted" style={{ flex: 1 }}>{/* Round 3 (N-008): the one-word header at large text, so it never wraps over two lines. */}
                {large ? (assisted ? 'Assistance' : 'Weight') : (assisted ? 'Least assistance' : 'Best weight')}</Type>
                <Type role="detailSmall" tone="muted" style={{ width: dateW, textAlign: 'right' }}>Date</Type>
                <View style={{ width: 28 }} />
              </View>
              <Hairline inPanel />
              {repRows.rows.map((r, ri) => (
                <View key={r.reps}>
                  <View style={isHighlightedRow(r) ? HIGHLIGHT_ROW : undefined} testID={isHighlightedRow(r) ? 'volyume-records-reps-highlight' : undefined}>
                    <Press
                      label={`${r.reps} ${r.reps === 1 ? 'rep' : 'reps'}, ${weightText(r.weight, units)}${assisted ? ' assistance' : ''}, ${r.dateLabel}. Open that workout`}
                      onPress={() => onOpenRecord(r)}
                      style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center' }}
                      testID={`volyume-records-reps-${r.reps}`}
                    >
                      <Type role="value" style={{ width: repsW }}>{String(r.reps)}</Type>
                      <View style={{ flex: 1 }}><Figure text={weightText(r.weight, units)} role="valueSmall" /></View>
                      <Type role="detail" tone="muted" style={{ width: dateW, textAlign: 'right' }}>{r.dateLabel}</Type>
                      <View style={{ width: 28, alignItems: 'flex-end' }}><Icon name="chevron" role="inline" /></View>
                    </Press>
                    {isHighlightedRow(r) ? <Type role="detailSmall" style={{ paddingBottom: pv.space.xs }} testID="volyume-records-reps-highlight-reason">{`New record: ${assisted ? 'least assistance' : 'best'} at ${r.reps} ${r.reps === 1 ? 'rep' : 'reps'}`}</Type> : null}
                  </View>
                  {ri < repRows.rows.length - 1 ? <Hairline inPanel /> : null}
                </View>
              ))}
            </Panel>
          )}
        </>
      ) : null}

      {/* Design pass round 2: the two doors (best reps by weight, Manage records) are one panel of rows. */}
      <Panel style={{ marginTop: pv.space.xl, paddingVertical: 0 }}>
      {hasRepTable ? (
        <>
          <Press
            label={`${assisted ? 'Best reps at each assistance' : 'Best reps by weight'}. ${weightsOpen ? 'Collapse' : 'Expand'}`}
            accessibilityState={{ expanded: !!weightsOpen }}
            onPress={() => onWeightsOpen(!weightsOpen)}
            style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
            testID="volyume-records-weights-toggle"
          >
            <Type role="labelStrong">{assisted ? 'Best reps at each assistance' : 'Best reps by weight'}</Type>
            <Icon name={weightsOpen ? 'chevron-up' : 'chevron-down'} role="inline" />
          </Press>
          {weightsOpen ? (
            byWeight.length === 0 ? (
              <Type role="detail" tone="muted" testID="volyume-records-weights-empty">Nothing logged in this period.</Type>
            ) : byWeight.map((r) => (
              <View key={r.weight} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center' }} testID={`volyume-records-weight-${r.weight}`}>
                <View style={{ flex: 1 }}><Figure text={weightText(r.weight, units)} role="valueSmall" /></View>
                <Type role="label" style={{ width: repsW + 14 }}>{`${r.reps} reps`}</Type>
                <Type role="detail" tone="muted" style={{ width: dateW, textAlign: 'right' }}>{r.dateLabel}</Type>
              </View>
            ))
          ) : null}
          <Hairline inPanel />
        </>
      ) : null}

      <Press
        label="Manage records"
        onPress={onManage}
        style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        testID="volyume-records-manage"
      >
        <Type role="label">Manage records</Type>
        <Icon name="chevron" role="inline" />
      </Press>
      </Panel>
    </View>
  );
}
