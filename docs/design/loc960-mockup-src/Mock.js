// LOC-969 revision 2: the six core screens, composed from the app's own components.
// Nothing here ships. Every piece is a real component (Type, Icon, Press, Button, SegmentedControl,
// VolyumeChart, Stepper, Switch) styled by the redesign tokens; only the arrangement is new.
import { useState } from 'react';
import { View, ScrollView, Switch, useWindowDimensions } from 'react-native';
import Type from '../../../src/components/Type';
import Icon from '../../../src/components/Icon';
import Press from '../../../src/components/Press';
import Button from '../../../src/components/Button';
import Numeral from '../../../src/components/Numeral';
import DisplayFigure from '../../../src/components/DisplayFigure';
import ClampedName from '../../../src/components/ClampedName';
import SegmentedControl from '../../../src/components/SegmentedControl';
import VolyumeChart from '../../../src/components/VolyumeChart';
import NumericStepper from '../../../src/components/Stepper';
import useTheme from '../../../src/hooks/useTheme';
import { redesignTokens as pv } from '../../../src/styles/theme';
import * as D from './data';

const cfg = () => global.__LOC969__ || {};
const noop = () => {};
// From 1.3x text the layouts stack (the app's own switch point, LabelValueRow STACK_AT_FONT_SCALE).
function useLarge() { const { fontScale } = useWindowDimensions(); return fontScale >= 1.3; }

function Panel({ children, style }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.colors.surface, borderRadius: pv.round.panel, padding: pv.space.md }, style]}>{children}</View>;
}
function Hairline() { const t = useTheme(); return <View style={{ height: 1, backgroundColor: t.colors.borderSubtle }} />; }
function Figure({ w, r, role = 'bigCompact', unit = 'kg' }) {
  // the app's own lockups: DisplayFigure for a hero figure, Numeral for an inline one
  const text = `${w} ${unit}${r != null ? ` × ${r}` : ''}`;
  if (role === 'bigCompact') return <DisplayFigure role="bigCompact">{text}</DisplayFigure>;
  return <Numeral compact={role === 'valueSmall'}>{text}</Numeral>;
}
const kgText = (n) => `${Math.round(n * 10) / 10}`;

// The chip the PDF draws for a selected choice: amber border and tint, semibold ink label, no tick.
function Choice({ label, selected, flex, fit, third, onPress = noop, small }) {
  const t = useTheme();
  return (
    <Press
      label={label}
      accessibilityRole="radio"
      accessibilityState={{ checked: !!selected }}
      onPress={onPress}
      style={{
        flex: flex ? 1 : undefined, ...(fit ? { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' } : {}), ...(third ? { width: '31%' } : {}), minHeight: small ? 40 : 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: pv.space.sm,
        borderRadius: pv.round.button, borderWidth: selected ? 1.5 : 1,
        borderColor: selected ? pv.color.amber : pv.color.outlineQuiet,
        backgroundColor: selected ? pv.color.amberTint : t.colors.background,
      }}
    >
      <Type role={selected ? 'labelStrong' : 'label'} tone={selected ? 'ink' : 'muted'} style={{ textAlign: 'center' }}>{label}</Type>
    </Press>
  );
}

// ───────────────────────── the card (item 1) ─────────────────────────
// Rendered as two fragments that are spliced into the real logger render (HTML level):
// `cardHeader` replaces ExerciseHeader, `cardLower` replaces "+ Add set" and "Next exercise".
function ActionButton({ icon, label, large }) {
  return <View style={{ flex: large ? 0 : 1 }}><Button variant="secondary" size="md" icon={icon} title={label} fullWidth onPress={noop} accessibilityLabel={`${label} for this exercise`} /></View>;
}
function CardHeader() {
  const large = useLarge();
  const side = 0; // the real page already pads its content; the fragment is spliced inside that padding
  return (
    <View style={{ paddingHorizontal: side }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', columnGap: pv.space.sm }}>
        <View style={{ flex: 1, minWidth: 0 }}><ClampedName name="Barbell Row (Bent Over)" role="pageTitle" lines={2} /></View>
        <Press label="More exercise options: film, remove a set, exercise rest, skip" onPress={noop} style={{ minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center', marginRight: -pv.space.md }}><Icon name="more" role="control" /></Press>
      </View>
      <Type role="eyebrow" tone="muted" style={{ marginTop: pv.space.xs }}>Back · Barbell · 3 × 6–10 reps</Type>
      <View style={{ flexDirection: large ? 'column' : 'row', gap: pv.space.sm, marginTop: pv.space.md }}>
        <ActionButton icon="information-circle-outline" label="Guide" large={large} />
        <ActionButton icon="time-outline" label="History" large={large} />
        <ActionButton icon="trophy-outline" label="Records" large={large} />
      </View>
      <Panel style={{ flexDirection: large ? 'column' : 'row', alignItems: large ? 'stretch' : 'center', marginTop: pv.space.md, paddingVertical: pv.space.sm }}>
        <Press label={`Estimated 1RM ${kgText(D.E1RM_LAST)} kilograms. Open records`} onPress={noop} style={{ flex: large ? 0 : 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <Type role="detailSmall" tone="muted">Estimated 1RM</Type>
            <Figure w={kgText(D.E1RM_LAST)} role="value" />
          </View>
          <Icon name="chevron" role="inline" />
        </Press>
        <View style={large ? { height: 1, backgroundColor: pv.color.lineInPanel, marginVertical: pv.space.xs } : { width: 1, alignSelf: 'stretch', backgroundColor: pv.color.lineInPanel, marginHorizontal: pv.space.md }} />
        <Press label="Last session, best set 72.5 kilograms for 8 reps. Open that session" onPress={noop} style={{ flex: large ? 0 : 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <Type role="detailSmall" tone="muted">Last session · best set</Type>
            <Figure w="72.5" r={8} role="value" />
          </View>
          <Icon name="chevron" role="inline" />
        </Press>
      </Panel>
    </View>
  );
}
function TextBtn({ icon, label, grow }) {
  return (
    <Press label={label} onPress={noop} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs, flexGrow: grow ? 1 : 0, justifyContent: 'center' }}>
      {icon ? <Icon name={icon} role="inline" /> : null}
      <Type role="action">{label}</Type>
    </Press>
  );
}
function CardLower() {
  const large = useLarge();
  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: pv.space.md, marginTop: pv.space.sm }}>
        <TextBtn icon="plus" label="Add set" />
        <TextBtn icon="create-outline" label="Notes" />
        <TextBtn icon="swap-horizontal-outline" label="Swap exercise" />
      </View>
      <Panel style={{ marginTop: pv.space.sm }}>
        <Type role="labelStrong">Plan note</Type>
        <Type role="sub" tone="muted" style={{ marginTop: 2 }}>Pull with your elbows and control the lowering.</Type>
      </Panel>
      <View style={{ marginTop: pv.space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: pv.color.outlineQuiet, borderRadius: pv.round.panel, paddingVertical: pv.space.sm, paddingHorizontal: pv.space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: pv.space.md }}>
          <Icon name="time-outline" role="row" />
          <View>
            <Type role="detailSmall" tone="muted">Rest timer</Type>
            <Type role="value">01:24</Type>
          </View>
        </View>
        <TextBtn label="Adjust" />
      </View>
      <View style={{ flexDirection: large ? 'column-reverse' : 'row', gap: pv.space.sm, marginTop: pv.space.lg }}>
        <View style={{ flex: large ? 0 : 1 }}><Button variant="secondary" size="md" title="Previous exercise" fullWidth singleLine onPress={noop} /></View>
        <View style={{ flex: large ? 0 : 1 }}><Button variant="primary" size="md" title="Next exercise" fullWidth singleLine onPress={noop} /></View>
      </View>
    </View>
  );
}

// ───────────────────────── the detail route (items 2 to 4) ─────────────────────────
function DetailFrame({ tab, onTab = noop, children, W, H, title = 'Barbell Row (Bent Over)', meta = 'Back · Barbell', backLabel = 'Workout', showTabs = true }) {
  const t = useTheme();
  const large = useLarge();
  const side = pv.space.pageSide(W);
  return (
    <View style={{ width: W, height: H, backgroundColor: t.colors.background }}>
      <View style={{ paddingHorizontal: side }}>
        <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Press label={`Back to ${backLabel.toLowerCase()}`} onPress={noop} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs, marginLeft: -pv.space.sm, paddingRight: pv.space.md }}>
            <Icon name="chevron-back" role="control" />
            <Type role="label">{backLabel}</Type>
          </Press>
          <Type role="detail" tone="muted" style={{ fontVariant: ['tabular-nums'] }}>12:00</Type>
        </View>
        {large ? null : <ClampedName name={title} role="pageTitle" lines={2} />}
        {large ? null : <Type role="eyebrow" tone="muted" style={{ marginTop: pv.space.xs, marginBottom: pv.space.xs }}>{meta}</Type>}
      </View>
      {showTabs ? (
        <View style={{ paddingHorizontal: side }}>
          <SegmentedControl
            options={[{ label: 'Guide', value: 'guide' }, { label: 'History', value: 'history' }, { label: 'Records', value: 'records' }]}
            value={tab} onChange={onTab} accessibilityLabel="Exercise detail"
          />
        </View>
      ) : null}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: side, paddingTop: pv.space.lg, paddingBottom: pv.space.lg }}>
        {large ? <View style={{ marginBottom: pv.space.md }}><ClampedName name={title} role="pageTitle" lines={4} /><Type role="eyebrow" tone="muted">{meta}</Type></View> : null}
        {children}
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderTopColor: t.colors.borderSubtle, paddingHorizontal: side, paddingVertical: pv.space.sm, flexDirection: large ? 'column' : 'row', alignItems: large ? 'stretch' : 'center', justifyContent: 'space-between', gap: pv.space.sm, backgroundColor: t.colors.background }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: pv.space.md }}>
          <Icon name="time-outline" role="row" />
          <View style={{ flexDirection: large ? 'row' : 'column', alignItems: large ? 'baseline' : 'flex-start', columnGap: pv.space.sm, flexWrap: 'wrap' }}>
            <Type role="detailSmall" tone="muted">Rest remaining</Type>
            <Type role="value">01:24</Type>
          </View>
        </View>
        <Button variant="primary" size="md" title="Return to workout" fullWidth={large} onPress={noop} />
      </View>
    </View>
  );
}

function Section({ title, right, children, style }) {
  return (
    <View style={style}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 }}>
        <Type role="labelStrong">{title}</Type>
        {right}
      </View>
      {children}
    </View>
  );
}

function GuideBody() {
  const blk = (label, text) => (<View style={{ marginTop: pv.space.lg }}><Type role="labelStrong">{label}</Type><Type role="body" tone="muted" style={{ marginTop: 2 }}>{text}</Type></View>);
  return (
    <View>
      <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: pv.space.sm }}>
        <Icon name="check" role="inline" /><Type role="label">3 sets · 6–10 reps</Type>
      </Panel>
      {blk('Plan note', 'Pull with your elbows and control the lowering.')}
      {blk('Setup', 'Hinge forward with a flat back and let the bar hang under your shoulders.')}
      {blk('Execution', 'Pull it up towards your lower ribs, driving the elbows back, then lower with control.')}
      {blk('Watch', 'Standing up out of the hinge as you pull turns the row into a shrug.')}
    </View>
  );
}

function SetCell({ n, w, r, rir }) {
  return (
    <Panel style={{ flex: 1, paddingVertical: pv.space.sm, paddingHorizontal: pv.space.md }}>
      <Type role="detailSmall" tone="muted">{`Set ${n}`}</Type>
      <Figure w={kgText(w)} role="bigCompact" />
      <Type role="detailSmall" tone="muted">{`${r} reps${rir != null ? ` · RIR ${rir}` : ''}`}</Type>
    </Panel>
  );
}
function SessionRow({ s, expanded, notes, first }) {
  const best = s.sets.find((x) => x.isBest) || s.sets[0];
  return (
    <View>
      {first ? null : <Hairline />}
      <Press label={`${s.dateLabel}, ${s.sets.length} sets, best ${best.weight} kilograms for ${best.reps} reps. ${expanded ? 'Collapse' : 'Expand'}`} onPress={noop} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: pv.space.xs }}>
        <View>
          <Type role="label">{s.dateLabel}</Type>
          <Type role="detail" tone="muted">{`${s.sets.length} sets · best ${best.weight} kg × ${best.reps}`}</Type>
        </View>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} role="inline" />
      </Press>
      {expanded ? (
        <View style={{ paddingBottom: pv.space.md }}>
          <View style={{ flexDirection: 'row', gap: pv.space.sm }}>{s.sets.map((x, i) => <SetCell key={i} n={i + 1} w={x.weight} r={x.reps} />)}</View>
          {notes ? <Type role="sub" tone="muted" style={{ marginTop: pv.space.sm }}>{notes}</Type> : null}
        </View>
      ) : null}
    </View>
  );
}
function chartData(metric, since) {
  const pts = D.sessionSeries(metric, since);
  return pts.map((p, i) => ({ value: p.value, label: (i === 0 || i === pts.length - 1 || i === Math.floor(pts.length / 2)) ? p.label : '' }));
}
function HistoryBody({ W, insufficient, openedFromLast }) {
  const t = useTheme();
  const large = useLarge();
  const side = pv.space.pageSide(W);
  const chartW = W - 2 * side;
  const L = D.LAST;
  const data = chartData('e1rm', D.MONTH_AGO);
  return (
    <View>
      {openedFromLast ? (
        <Panel style={{ backgroundColor: pv.color.amberTint, marginBottom: pv.space.lg }}>
          <Type role="labelStrong">Your last set 2 was 72.5 kg × 8</Type>
          <Type role="sub" style={{ marginTop: 2 }}>It matches set 2 below.</Type>
          <View style={{ marginTop: pv.space.sm }}><Button variant="secondary" size="md" title="Use 72.5 kg × 8 for set 2" fullWidth onPress={noop} /></View>
        </Panel>
      ) : null}
      <Section title="Last session" right={<Type role="detail" tone="muted">{`${L.dateLabel} · ${L.sets.length} working sets`}</Type>}>
        <View style={{ flexDirection: large ? 'column' : 'row', gap: pv.space.sm, marginTop: pv.space.xs }}>
          {L.sets.map((x, i) => (
            <View key={i} style={{ flex: 1, borderRadius: pv.round.panel, ...(openedFromLast && i === 1 ? { borderWidth: 2, borderColor: pv.color.ink } : {}) }}>
              <SetCell n={i + 1} w={x.weight} r={x.reps} />
            </View>
          ))}
        </View>
      </Section>
      <View style={{ marginTop: pv.space.md }}>
        <Type role="detailSmall" tone="muted">Note</Type>
        <Type role="body" style={{ marginTop: 2 }}>{D.NOTES['w-8-14']}</Type>
      </View>
      <Panel style={{ marginTop: pv.space.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: pv.space.sm }}>
        <View>
          <Type role="detailSmall" tone="muted">Session volume</Type>
          <Figure w={D.volume(L).toLocaleString('en-GB')} role="value" />
        </View>
        <Type role="detail" style={{ color: t.colors.success, fontFamily: pv.face.semibold, textAlign: 'right', flexShrink: 1 }}>{`+${D.PCT_VS_PRIOR}% vs prior session`}</Type>
      </Panel>
      <Section title="Progress" style={{ marginTop: pv.space.xl }} right={
        <Press label="Date range, last 3 months" onPress={noop} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs, paddingLeft: pv.space.md }}>
          <Type role="detail" tone="muted">Last 3 months</Type><Icon name="chevron-down" role="inline" />
        </Press>} />
      {insufficient ? (
        <Panel style={{ marginTop: pv.space.xs }}>
          <Type role="label">Not enough sessions for a graph yet</Type>
          <Type role="detail" tone="muted" style={{ marginTop: 2 }}>A graph appears once you have three sessions.</Type>
        </Panel>
      ) : (
        <View>
          <View style={{ flexDirection: 'row', gap: pv.space.sm, marginTop: pv.space.xs }}>
            <Choice label="Estimated 1RM" selected fit small />
            <Choice label="Heaviest" fit small />
            <Choice label="Volume" fit small />
          </View>
          <View style={{ marginTop: pv.space.md }}>
            <VolyumeChart data={data} width={chartW} height={170} min={75} max={95} sections={2} showDots interactive curved={false} showViewData={false} highlightIndices={[data.length - 1]} yAxisSuffix="" accessibilityLabel="Estimated 1RM per session, in kilograms. Tap a point to open its session." />
          </View>
          <Type role="detail" tone="muted">kg · Tap a point to view its session</Type>
        </View>
      )}
      <Section title="Previous sessions" style={{ marginTop: pv.space.xl }} />
      {D.H.history.slice(1, 4).map((s, i) => <SessionRow key={i} s={s} expanded={i === 0} first={i === 0} />)}
      <Hairline />
      <View style={{ alignItems: 'flex-start' }}><TextBtn label="Load older sessions" /></View>
    </View>
  );
}

function RecordCard({ label, value, date }) {
  return (
    <Panel style={{ flexGrow: 1, flexBasis: 0, paddingVertical: pv.space.sm }}>
      <Type role="detailSmall" tone="muted">{label}</Type>
      <View style={{ marginTop: 2 }}>{value}</View>
      <Type role="detailSmall" tone="muted" style={{ marginTop: 2 }}>{date}</Type>
    </Panel>
  );
}
function RecordsBody({ scope = 'lifetime', allReps = false, expandedWeights = false, since = null, rule = 'frontier' }) {
  const large = useLarge();
  // After a reset only the sets logged since count (today's set 1 so far); otherwise the scope decides.
  const HH = since ? D.H_SINCE : D.H;
  const pool = since ? D.TODAY_ROWS : D.SETS;
  const from = scope === 'lifetime' ? 0 : D.MONTH_AGO;
  const R = HH.records[scope === 'lifetime' ? 'lifetime' : 'threeMonths'];
  const reps = D.repRecords(pool, from, rule);
  const inRange = reps.filter((r) => r.reps >= 6 && r.reps <= 10);
  const shown = allReps ? reps : inRange;
  const rowsAtWeight = D.repsByWeight(pool, from);
  return (
    <View>
      {since ? (
        <Panel style={{ marginBottom: pv.space.md, backgroundColor: pv.color.amberTint }}>
          <Type role="labelStrong">{`Records since ${since}`}</Type>
          <Type role="detail" style={{ marginTop: 2 }}>Your history is kept. Only sets from this date count.</Type>
        </Panel>
      ) : null}
      <View style={{ flexDirection: 'row', gap: pv.space.sm }}>
        <Choice label="Lifetime" selected={scope === 'lifetime'} flex />
        <Choice label="3 months" selected={scope !== 'lifetime'} flex />
      </View>
      <View style={{ flexDirection: large ? 'column' : 'row', gap: pv.space.sm, marginTop: pv.space.md }}>
        <RecordCard label="Heaviest lift" value={<Figure w={kgText(R.heaviest.weight)} r={R.heaviest.reps} />} date={R.heaviest.dateLabel} />
        <RecordCard label={`Best at ${D.TODAY_WEIGHT} kg`} value={<Type role="bigCompact">{`${R.mostRepsAtWeight.reps} reps`}</Type>} date={R.mostRepsAtWeight.dateLabel} />
      </View>
      <View style={{ flexDirection: large ? 'column' : 'row', gap: pv.space.sm, marginTop: pv.space.sm }}>
        <RecordCard label="Estimated 1RM" value={<Figure w={kgText(R.bestEstimatedMax.value)} />} date={R.bestEstimatedMax.dateLabel} />
        <RecordCard label="Best session volume" value={<Figure w={R.bestSessionVolume.value.toLocaleString('en-GB')} />} date={R.bestSessionVolume.dateLabel} />
      </View>
      <Type role="detailSmall" tone="muted" style={{ marginTop: pv.space.sm }}>Estimated 1RM is calculated, not a tested maximum.</Type>
      <Section title="Personal bests by reps" style={{ marginTop: pv.space.lg }} right={
        <Press label={allReps ? 'Show prescribed rep range only' : 'Show all rep counts'} onPress={noop} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs, paddingLeft: pv.space.md }}>
          <Type role="action">{allReps ? 'Fewer' : 'All reps'}</Type><Icon name={allReps ? 'chevron-up' : 'chevron'} role="inline" />
        </Press>} />
      <Type role="detailSmall" tone="muted">{rule === 'exact' ? 'Alternative: the best weight at exactly each rep count' : (allReps ? 'Every rep count that is not beaten at more reps' : 'Prioritises your current 6–10 rep range')}</Type>
      <View style={{ flexDirection: 'row', paddingTop: pv.space.sm, paddingBottom: pv.space.xs }}>
        <Type role="detailSmall" tone="muted" style={{ width: 56 }}>Reps</Type>
        <Type role="detailSmall" tone="muted" style={{ flex: 1 }}>Best weight</Type>
        <Type role="detailSmall" tone="muted" style={{ width: 72, textAlign: 'right' }}>Date</Type>
        <View style={{ width: 28 }} />
      </View>
      <Hairline />
      {shown.map((r) => (
        <View key={r.reps}>
          <Press label={`${r.reps} reps, ${r.weight} kilograms, ${r.date}. Open that workout`} onPress={noop} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center' }}>
            <Type role="value" style={{ width: 56 }}>{String(r.reps)}</Type>
            <View style={{ flex: 1 }}><Figure w={kgText(r.weight)} role="valueSmall" /></View>
            <Type role="detail" tone="muted" style={{ width: 72, textAlign: 'right' }}>{r.date}</Type>
            <View style={{ width: 28, alignItems: 'flex-end' }}><Icon name="chevron" role="inline" /></View>
          </Press>
          <Hairline />
        </View>
      ))}
      <Press label="Best reps by weight. Expand" onPress={noop} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Type role="labelStrong">Best reps by weight</Type><Icon name={expandedWeights ? 'chevron-up' : 'chevron-down'} role="inline" />
      </Press>
      {expandedWeights ? rowsAtWeight.map((r, i) => (
        <View key={i} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><Figure w={kgText(r.weight)} role="valueSmall" /></View>
          <Type role="label" style={{ width: 70 }}>{`${r.reps} reps`}</Type>
          <Type role="detail" tone="muted" style={{ width: 72, textAlign: 'right' }}>{r.dateLabel}</Type>
        </View>
      )) : null}
      <Hairline />
      <Press label="Manage records" onPress={noop} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Type role="label">Manage records</Type><Icon name="chevron" role="inline" />
      </Press>
    </View>
  );
}
function ManageBody() {
  const row = (title, text, action, disabled) => (
    <View style={{ paddingVertical: pv.space.md }}>
      <Type role="labelStrong">{title}</Type>
      <Type role="sub" tone="muted" style={{ marginTop: 2 }}>{text}</Type>
      <View style={{ marginTop: pv.space.sm }}><Button variant="secondary" size="md" title={action} fullWidth onPress={noop} disabled={disabled} /></View>
    </View>
  );
  return (
    <View>
      <Panel style={{ backgroundColor: pv.color.amberTint }}>
        <Type role="labelStrong">{`Records for this exercise start from ${D.RESET_DATE_LABEL.replace(' ', '\u00a0')}`}</Type>
        <Type role="detail" style={{ marginTop: 2 }}>Your workout history is never deleted by a reset.</Type>
      </Panel>
      {row('Reset records for this exercise', 'Records start again from today. Your history, graphs and sets stay as they are.', 'Reset records')}
      <Hairline />
      {row('View records from before the reset', 'A read-only look at your earlier records. Nothing changes.', 'View earlier records')}
      <Hairline />
      {row('Undo reset', 'Count your earlier sets towards records again.', 'Undo reset')}
    </View>
  );
}

function ManageAllScreen({ W }) {
  const t = useTheme();
  const side = 16;
  const row = (title, text, action) => (
    <View style={{ paddingVertical: pv.space.md }}>
      <Type role="labelStrong">{title}</Type>
      <Type role="sub" tone="muted" style={{ marginTop: 2 }}>{text}</Type>
      <View style={{ marginTop: pv.space.sm }}><Button variant="secondary" size="md" title={action} fullWidth onPress={noop} /></View>
    </View>
  );
  return (
    <View style={{ width: W, flex: 1, backgroundColor: t.colors.background }}>
      <View style={{ paddingHorizontal: side }}>
        <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center' }}>
          <Press label="Back to workout settings" onPress={noop} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs, marginLeft: -pv.space.sm, paddingRight: pv.space.md }}>
            <Icon name="chevron-back" role="control" /><Type role="label">Workout settings</Type>
          </Press>
        </View>
        <Type role="screenTitle" style={{ marginBottom: pv.space.md }}>Manage all records</Type>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: side, paddingBottom: pv.space.lg }}>
        <Panel style={{ backgroundColor: pv.color.amberTint }}>
          <Type role="labelStrong">{`Records for every exercise start from ${D.RESET_DATE_LABEL.replace(' ', '\u00a0')}`}</Type>
          <Type role="detail" style={{ marginTop: 2 }}>Your workout history is never deleted by a reset.</Type>
        </Panel>
        {row('Reset records for every exercise', 'Records start again from today in all exercises. An exercise you reset on its own keeps its own date.', 'Reset all records')}
        <Hairline />
        {row('View records from before the reset', 'A read-only look at earlier records, exercise by exercise. Nothing changes.', 'View earlier records')}
        <Hairline />
        {row('Undo reset for every exercise', 'Count earlier sets towards records again. A later reset of one exercise stays.', 'Undo reset')}
      </ScrollView>
    </View>
  );
}

// ───────────────────────── Workout settings (item 5) ─────────────────────────
function SettingRowM({ title, sub, right, stackRight }) {
  const large = useLarge();
  const stack = large && stackRight;
  return (
    <View style={{ paddingVertical: pv.space.md }}>
      <View style={{ flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'flex-start' : 'center', justifyContent: 'space-between', columnGap: pv.space.md, rowGap: pv.space.sm }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Type role="label">{title}</Type>
          <Type role="detail" tone="muted" style={{ marginTop: 2 }}>{sub}</Type>
        </View>
        {right}
      </View>
    </View>
  );
}
function SettingsAfter({ W }) {
  const t = useTheme();
  const large = useLarge();
  const side = 16; // the settings page's own side padding (real render, 16 at every width)
  const [min] = useState(60);
  return (
    <View style={{ width: W, flex: 1, backgroundColor: t.colors.background }}>
      <View style={{ paddingHorizontal: side }}>
        <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center' }}>
          <Press label="Back to settings" onPress={noop} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs, marginLeft: -pv.space.sm, paddingRight: pv.space.md }}>
            <Icon name="chevron-back" role="control" /><Type role="label">Settings</Type>
          </Press>
        </View>
        <Type role="screenTitle" style={{ marginBottom: pv.space.md }}>Workout</Type>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: side, paddingBottom: pv.space.lg }}>
        <Panel style={{ padding: pv.space.md }}>
          <Type role="label">Session length</Type>
          <Type role="detail" tone="muted" style={{ marginTop: 2 }}>Your preferred workout duration. Plans and suggestions adapt to this.</Type>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: pv.space.sm, marginTop: pv.space.md }} accessibilityRole="radiogroup">
            {[30, 45, 60, 75, 90].map((m) => <Choice key={m} label={String(m)} selected={m === min} fit={!large} third={large} />)}
          </View>
          <Type role="detailSmall" tone="muted" style={{ textAlign: 'right', marginTop: pv.space.xs }}>Minutes</Type>
        </Panel>
        <Panel style={{ marginTop: pv.space.sm, paddingVertical: 0 }}>
          <SettingRowM stackRight title="Default rest timer" sub="For exercises without a prescribed rest." right={<NumericStepper value={90} onChange={noop} min={30} max={600} step={15} size={large ? 'md' : 'compact'} label="default rest timer" decreaseLabel="Decrease default rest timer" increaseLabel="Increase default rest timer" valueLabel="Default rest timer 1:30" formatValue={() => '1:30'} />} />
          <Hairline />
          <SettingRowM title="Auto-start rest timer" sub="Starts after a set is logged." right={<Switch value onValueChange={noop} trackColor={{ false: t.colors.surface3, true: 'rgba(25,27,30,0.5)' }} thumbColor="#191B1E" />} />
          <Hairline />
          <SettingRowM title="Open rest view after a set" sub="Show the large countdown automatically." right={<Switch value={false} onValueChange={noop} trackColor={{ false: t.colors.surface3, true: 'rgba(25,27,30,0.5)' }} thumbColor="#5C6269" />} />
          <Hairline />
          <SettingRowM title="Rest finished alert" sub="Sound and vibration when rest ends." right={<Switch value onValueChange={noop} trackColor={{ false: t.colors.surface3, true: 'rgba(25,27,30,0.5)' }} thumbColor="#191B1E" />} />
          <Hairline />
          <SettingRowM title="Rest timer sounds" sub="Play countdown and end-of-rest sounds." right={<Switch value onValueChange={noop} trackColor={{ false: t.colors.surface3, true: 'rgba(25,27,30,0.5)' }} thumbColor="#191B1E" />} />
        </Panel>
        <Type role="eyebrow" tone="muted" style={{ marginTop: pv.space.xl, marginBottom: pv.space.xs }}>Personal records</Type>
        <Panel style={{ paddingVertical: 0 }}>
          <Press label="Manage all records" onPress={noop} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Type role="label">Manage all records</Type><Icon name="chevron" role="inline" />
          </Press>
        </Panel>
      </ScrollView>
    </View>
  );
}

// ───────────────────────── entry ─────────────────────────
export default function Mock() {
  const c = cfg();
  const W = Number(c.W || process.env.PAPER_RENDER_WIDTH || 360);
  const H = Number(c.H || 800);
  switch (c.screen) {
    case 'cardHeader': return <CardHeader />;
    case 'cardLower': return <CardLower />;
    case 'guide': return <DetailFrame W={W} H={H} tab="guide"><GuideBody /></DetailFrame>;
    case 'history': return <DetailFrame W={W} H={H} tab="history"><HistoryBody W={W} /></DetailFrame>;
    case 'historyFromLast': return <DetailFrame W={W} H={H} tab="history"><HistoryBody W={W} openedFromLast /></DetailFrame>;
    case 'historyThin': return <DetailFrame W={W} H={H} tab="history"><HistoryBody W={W} insufficient /></DetailFrame>;
    case 'records': return <DetailFrame W={W} H={H} tab="records"><RecordsBody /></DetailFrame>;
    case 'recordsAll': return <DetailFrame W={W} H={H} tab="records"><RecordsBody allReps expandedWeights /></DetailFrame>;
    case 'recordsExact': return <DetailFrame W={W} H={H} tab="records"><RecordsBody allReps rule="exact" /></DetailFrame>;
    case 'recordsSince': return <DetailFrame W={W} H={H} tab="records"><RecordsBody since={D.RESET_DATE_LABEL} /></DetailFrame>;
    case 'manage': return <DetailFrame W={W} H={H} tab="records" title="Manage records" meta="Barbell Row (Bent Over)" backLabel="Records" showTabs={false}><ManageBody /></DetailFrame>;
    case 'settingsAfter': return <SettingsAfter W={W} />;
    case 'manageAll': return <ManageAllScreen W={W} />;
    default: return <View />;
  }
}
