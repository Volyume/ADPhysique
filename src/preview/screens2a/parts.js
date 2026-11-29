/**
 * 2a building helpers (LOC-766). Compositions of the piece 1 kit and its
 * tokens only: no colour, size or face is written here that `pv` does not
 * already name. `Screen` is one frame (header, scrolling body, optional
 * bottom sheet, toast, mini bar and tab bar); `Blocks` turns a list of plain
 * block descriptions into kit components, so a screen is mostly data.
 */
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  T, pv, ScreenHeader, Eyebrow, SectionHead, Panel, RowLink, PrimaryButton, SecondaryButton, TextAction, Ring,
  SegmentBar, TabBar, SheetSurface, SheetChoice, Toast, OfflineNotice, AttentionLine, CalmNote, ClampedName,
  SkeletonPage, EmptyBlock, Icon, Divider, SegmentedSwitch, SEP, barCellWidth,
} from '../kit';
import * as W from '../sampleWorld';

/** Left-pointing chevron, drawn as its own path so it does not depend on a style transform (the kit's chevron points right). */
function BackChevron({ size = 20, color }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no">
      <Path d="m15 6-6 6 6 6" />
    </Svg>
  );
}

/** Back chevron + title row for pushed screens (the app's own back affordance, drawn once). */
function BackBar({ onBack, label }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label || 'Back'} onPress={onBack} hitSlop={pv.hit.slop(44)} style={styles.back}>
      <BackChevron color={pv.color.muted} />
      <T role="link" tone="muted">{label || 'Back'}</T>
    </Pressable>
  );
}

/**
 * One frame. `tab` shows the tab bar with that tab active (harness frames; in the
 * preview app the navigator draws it). `sheet` = { title, children } draws a bottom
 * sheet over a scrim. `mini` draws the active-session bar above the tab bar.
 * `titleLines` lets a long screen title wrap so the whole title is read (item 37); no `title`
 * draws no header (the logger draws its own bar first). `footer` is pinned under the scrolling
 * body, so something that appears mid-task (the rest timer, a keyboard) moves nothing above it.
 */
export function Screen({ title, titleLines = 3, date, trailing, back, onBack, children, tab, mini, footer, sheet, dialog, toast, offline, tabDots, testID, scroll = true }) {
  const { width } = useWindowDimensions();
  const side = pv.space.pageSide(width);
  return (
    <View style={styles.frame} testID={testID}>
      {back ? <View style={{ paddingHorizontal: side }}><BackBar onBack={onBack} label={back === true ? 'Back' : back} /></View> : null}
      {title == null ? null : <ScreenHeader title={title} titleLines={titleLines} date={date} trailing={trailing} />}
      {offline ? <View style={{ paddingHorizontal: side }}><OfflineNotice>Offline. Changes are saved on this phone.</OfflineNotice></View> : null}
      {scroll ? (
        <ScrollView style={styles.body} contentContainerStyle={{ paddingHorizontal: side, paddingTop: 10, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>{children}</ScrollView>
      ) : <View style={[styles.body, { paddingHorizontal: side, paddingTop: 10 }]}>{children}</View>}
      {footer ? <View testID="screen-footer">{footer}</View> : null}
      {toast ? <View style={[styles.toastWrap, { paddingHorizontal: side }]}><Toast message={toast} /></View> : null}
      {mini ? <MiniBar {...mini} /> : null}
      {tab ? <TabBar active={tab} onSelect={() => {}} dots={tabDots} /> : null}
      {dialog ? (
        <View style={[styles.scrim, styles.dialogScrim]} pointerEvents="box-none">
          <View style={[styles.dialog, { marginHorizontal: side }]} accessibilityViewIsModal accessibilityRole="alert">
            <T role="sheetTitle" accessibilityRole="header">{dialog.title}</T>
            <T role="body" tone="muted" style={{ marginTop: 8 }}>{dialog.text}</T>
            <View style={styles.dialogActions}>
              {dialog.actions.map((a) => (
                <Pressable key={a.label} accessibilityRole="button" accessibilityLabel={a.label} onPress={a.onPress} style={[styles.dialogBtn, a.primary && styles.dialogBtnPrimary]}>
                  <T role="action" tone={a.primary ? 'onInk' : 'ink'}>{a.label}</T>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      ) : null}
      {sheet ? (
        <View style={styles.scrim} pointerEvents="box-none">
          <View style={styles.scrimFill} />
          <SheetSurface title={sheet.title} onClose={sheet.onClose || (() => {})}>{sheet.children}</SheetSurface>
        </View>
      ) : null}
    </View>
  );
}

/** Active-session mini bar: exercise name or rest countdown, tap returns to the workout. */
export function MiniBar({ name, detail, onPress }) {
  const { width } = useWindowDimensions();
  const side = pv.space.pageSide(width);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Workout in progress. ${name}. ${detail}. Return to your workout`} onPress={onPress} style={[styles.mini, { marginHorizontal: side }]}>
      <Icon name="play" size={18} color={pv.color.amber} />
      <View style={styles.miniCopy}>
        <T role="label" tone="onInk" numberOfLines={1}>{name}</T>
        <T role="detail" tone="onInk" numberOfLines={1}>{detail}</T>
      </View>
      <Icon name="chevron" size={17} color={pv.color.onInk} />
    </Pressable>
  );
}

const GAP = { sm: 8, md: 14, lg: 22 };

function RowSet({ rows, inPanel, go }) {
  return rows.map((r, i) => (
    <RowLink
      key={`${r.label}-${i}`}
      first={i === 0}
      inPanel={inPanel}
      leadingIcon={r.icon}
      leading={r.leading}
      label={r.label}
      detail={r.detail}
      trailing={r.action ? <TextAction label={r.action} icon={r.actionIcon === undefined ? 'plus' : r.actionIcon} /> : undefined}
      chevron={!r.action}
      onPress={r.to && go ? () => go(r.to) : undefined}
      testID={r.testID}
    />
  ));
}

/**
 * A time-range choice (exercise progress, Volume): the kit's own selector, so the chosen range reads as chosen (ink
 * label, amber underline) and cannot be mistaken for the block-progress bar (LOC-768 round 3, item 49). It holds its
 * choice locally, like the preview's other controls.
 */
export function RangeSelect({ options, value }) {
  const [on, setOn] = useState(value);
  return <View testID="range-select"><SegmentedSwitch options={options} value={on} onChange={setOn} /></View>;
}

/**
 * The colour each tone paints, as one ordered run of the kit's greys: low is the lightest, very high the darkest. The
 * live screen paints four hues (src/lib/volumeJudgement.js:111-118); the preview's palette has none, so the order carries
 * the colour and the words beside it carry the meaning, which is why the legend and every group heading print them.
 */
const TONE_FILL = { below: pv.color.outlineQuiet, building: pv.color.outline, growth: pv.color.muted, beyond: pv.color.ink };
const setsWords = (n) => (n === 1 ? '1 set' : `${n} sets`);

/**
 * The Volume figure's ONE legend: the four tones in the live words, then "No sets" (BodyDiagramHeatmap.js:300-309,
 * drawn through LegendRow.js:84-118, spoken as one "Key: ..." group). The swatches wrap, so it holds at large text.
 */
export function VolumeLegend() {
  const items = [
    ...Object.keys(W.VOLUME_TONE_WORDS).map((tone) => ({ key: tone, label: W.VOLUME_TONE_WORDS[tone], fill: TONE_FILL[tone] })),
    { key: 'none', label: 'No sets', fill: null },
  ];
  return (
    <View style={styles.legend} accessible accessibilityRole="text" accessibilityLabel={`Key: ${items.map((i) => i.label).join(', ')}`} testID="volume-legend">
      {items.map((i) => (
        <View key={i.key} style={styles.legendItem}>
          <View style={[styles.legendSwatch, i.fill ? { backgroundColor: i.fill } : styles.legendSwatchNone]} />
          <T role="detail" tone="muted">{i.label}</T>
        </View>
      ))}
    </View>
  );
}

/**
 * A band heading with its count: "Usual range for growth · 1", spoken as "Usual range for growth, 1 muscle"
 * (VolumeHeatmapScreen.js:775-788).
 */
export function VolumeGroupHead({ label, tone, count }) {
  return (
    <View style={styles.volHead} accessible accessibilityRole="header" accessibilityLabel={`${label}, ${count === 1 ? '1 muscle' : `${count} muscles`}`} testID="volume-group-head">
      <View style={[styles.volDot, { backgroundColor: TONE_FILL[tone] }]} />
      <T role="eyebrow" tone="muted">{`${label}${SEP}${count}`}</T>
    </View>
  );
}

/**
 * One muscle's week on the Volume screen: name, the figure, and the range bar the live row draws (item 52,
 * VolumeHeatmapScreen.js:860-868, RangeBar.js). Drawn from `pv` tokens only: track, studied range, the zone the plan
 * aims at, the muscle's sets as a bullet in its tone, and a tick at the end. The row is one control that speaks the figure
 * and its band word, because the bar is hidden from screen readers (VolumeHeatmapScreen.js:493-498, 834).
 */
export function VolumeRow({ name, sets, bar, band, tone, first }) {
  const pct = (v) => `${Math.min(100, Math.max(0, (v / bar.max) * 100))}%`;
  const layer = (from, to, extra) => ({ position: 'absolute', top: 0, bottom: 0, left: pct(from), width: pct(to - from), ...extra });
  return (
    <View style={[styles.volRow, !first && styles.volRule]} accessible accessibilityLabel={`${name}: ${setsWords(sets)} so far this week, ${band}`} testID="volume-row">
      <T role="label">{name}</T>
      <T role="detail" tone="muted" style={styles.volFigure}>{`${setsWords(sets)} so far this week`}</T>
      <View style={styles.volBox} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="range-bar">
        <View style={styles.volTrack}>
          <View style={layer(bar.rangeStart, bar.rangeEnd, { backgroundColor: pv.color.outlineQuiet })} />
          <View style={layer(bar.bandStart, bar.bandEnd, { backgroundColor: pv.color.outline })} />
          <View style={[styles.volFill, { width: pct(bar.value), backgroundColor: TONE_FILL[tone] }]} />
        </View>
        <View style={styles.volTick} />
      </View>
    </View>
  );
}

/** The Volume rows grouped under their band headings with counts (VolumeHeatmapScreen.js:766-801). */
export function VolumeGroups({ groups }) {
  return groups.map((g) => (
    <View key={g.group} style={styles.volGroup} testID="volume-group">
      <VolumeGroupHead label={g.label} tone={g.tone} count={g.muscles.length} />
      {g.muscles.map((m, j) => <VolumeRow key={m.name} first={j === 0} name={m.name} sets={m.sets} bar={W.volumeBarFor(m.name, m.sets)} band={g.label} tone={g.tone} />)}
    </View>
  ));
}

/**
 * One bullet: the dot in a column as wide as the dot is drawn (LOC-768 round 3d, LOC-800: a fixed 10 px column left the
 * glyph 7 px past its box at 2.0x), then the text, which takes the rest of the row.
 * @param {{ text: string }} props
 */
function Bullet({ text }) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.bullet}>
      <T role="body" style={{ width: barCellWidth(['•'], 'body', fontScale) }}>{'•'}</T>
      <T role="body" style={styles.bulletText}>{text}</T>
    </View>
  );
}

/** Figures side by side; stacked one per row at large text (the kit's 1.3 rule) so labels never collide. */
export function Stats({ items, top }) {
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= 1.3;
  return (
    <View style={[styles.stats, { marginTop: top }]}>
      {items.map((s, j) => (
        <View key={s.label} style={[styles.stat, stacked ? styles.statFull : null, j > 0 && !stacked && styles.statRule]}>
          {s.ring ? <Ring value={s.ring[0]} max={s.ring[1]} startTick={s.ring[0] === 0} /> : null}
          <View style={styles.statCopy}>
            <T role="value">{s.value}</T>
            <T role="detail" tone="muted">{s.label}</T>
          </View>
        </View>
      ))}
    </View>
  );
}

/** Render block descriptions with the kit. Unknown block types throw, so a typo is loud. */
export function Blocks({ blocks, go }) {
  return blocks.filter(Boolean).map((b, i) => {
    const key = `${b.t}-${i}`;
    switch (b.t) {
      case 'gap': return <View key={key} style={{ height: b.h || GAP.md }} />;
      case 'rule': return <View key={key} style={{ marginVertical: b.h || GAP.md }}><Divider /></View>;
      case 'eyebrow': return <Eyebrow key={key}>{b.text}</Eyebrow>;
      case 'subject': return <View key={key} style={{ marginTop: 2 }}><ClampedName name={b.text} siblings={b.siblings} role={b.role || 'subject'} lines={b.lines || 2} /></View>;
      case 'title': return <T key={key} role={b.role || 'pageTitle'} accessibilityRole="header" style={{ marginTop: b.top || 0 }}>{b.text}</T>;
      case 'sub': return <T key={key} role="sub" tone="muted" style={{ marginTop: 3 }}>{b.text}</T>;
      case 'body': return <T key={key} role="body" tone={b.tone || 'ink'} style={{ marginTop: b.top ?? 8 }}>{b.text}</T>;
      case 'detail': return <T key={key} role="detail" tone="muted" style={{ marginTop: b.top ?? 6 }}>{b.text}</T>;
      case 'primary': return <View key={key} style={{ marginTop: b.top ?? GAP.md }}><PrimaryButton label={b.label} icon={b.icon} disabled={b.disabled} onPress={b.to && go ? () => go(b.to) : undefined} /></View>;
      case 'secondary': return <View key={key} style={{ marginTop: b.top ?? GAP.sm }}><SecondaryButton label={b.label} icon={b.icon} onPress={b.to && go ? () => go(b.to) : undefined} style={{ alignSelf: 'stretch' }} /></View>;
      case 'buttons': return (
        <View key={key} style={[styles.buttons, { marginTop: b.top ?? GAP.md }]}>
          <View style={styles.grow}><PrimaryButton label={b.primary.label} icon={b.primary.icon} onPress={b.primary.to && go ? () => go(b.primary.to) : undefined} /></View>
          <SecondaryButton label={b.secondary.label} icon={b.secondary.icon} onPress={b.secondary.to && go ? () => go(b.secondary.to) : undefined} style={{ minWidth: 100, flexShrink: 0 }} />
        </View>
      );
      case 'action': return <View key={key} style={{ marginTop: b.top ?? 6, alignSelf: 'flex-start' }}><TextAction label={b.label} icon={b.icon === undefined ? 'plus' : b.icon} onPress={b.to && go ? () => go(b.to) : undefined} /></View>;
      case 'section': return <View key={key} style={{ marginTop: b.top ?? GAP.lg }}><SectionHead title={b.title} linkLabel={b.link} onLinkPress={b.to && go ? () => go(b.to) : undefined} /></View>;
      case 'panel': return <View key={key} style={{ marginTop: b.top ?? GAP.md }}><Panel><RowSet rows={b.rows} inPanel go={go} /></Panel></View>;
      case 'rows': return <View key={key} style={{ marginTop: b.top ?? GAP.sm }}><RowSet rows={b.rows} go={go} /></View>;
      case 'stats': return <Stats key={key} items={b.items} top={b.top ?? GAP.sm} />;
      case 'segbar': return <View key={key} style={{ marginTop: b.top ?? 4 }}><SegmentBar total={b.total} done={b.done} current={b.current !== false} /></View>;
      case 'note': return <View key={key} style={{ marginTop: b.top ?? GAP.md }}><CalmNote title={b.title}>{b.text}</CalmNote></View>;
      case 'range': return <View key={key} style={{ marginTop: b.top ?? GAP.sm }}><RangeSelect options={b.options} value={b.value} /></View>;
      case 'volumeLegend': return <View key={key} style={{ marginTop: b.top ?? GAP.sm }}><VolumeLegend /></View>;
      case 'volumeGroups': return <View key={key} style={{ marginTop: b.top ?? GAP.sm }}><VolumeGroups groups={b.groups} /></View>;
      case 'attention': return <View key={key} style={{ marginTop: b.top ?? GAP.md }}><AttentionLine actionLabel={b.action}>{b.text}</AttentionLine></View>;
      case 'toast': return <View key={key} style={{ marginTop: b.top ?? GAP.md }}><Toast message={b.text} /></View>;
      case 'skeleton': return <SkeletonPage key={key} />;
      case 'empty': return <EmptyBlock key={key} title={b.title} sub={b.sub} actionLabel={b.action} onAction={b.to && go ? () => go(b.to) : undefined} />;
      case 'bullets': return (
        <View key={key} style={{ marginTop: b.top ?? 8, gap: 6 }}>
          {b.items.map((it) => (
            <Bullet key={it} text={it} />
          ))}
        </View>
      );
      case 'fields': return (
        <View key={key} style={{ marginTop: b.top ?? GAP.sm }}>
          {b.rows.map((r, j) => (
            <View key={r.label} style={[styles.field, j > 0 && styles.fieldRule]}>
              <T role="detail" tone="muted">{r.label}</T>
              <T role="label" style={{ marginTop: 2 }}>{r.value}</T>
              {r.hint ? <T role="detail" tone="muted" style={{ marginTop: 2 }}>{r.hint}</T> : null}
            </View>
          ))}
        </View>
      );
      case 'switches': return (
        <View key={key} style={{ marginTop: b.top ?? GAP.sm }}>
          {b.rows.map((r, j) => (
            <View key={r.label} style={[styles.switchRow, j > 0 && styles.fieldRule]}>
              <View style={styles.switchCopy}>
                <T role="label">{r.label}</T>
                {r.detail ? <T role="detail" tone="muted">{r.detail}</T> : null}
              </View>
              <Toggle on={r.on} />
            </View>
          ))}
        </View>
      );
      case 'choices': return (
        <View key={key} style={{ marginTop: b.top ?? GAP.sm }}>
          {b.options.map((o, j) => (
            <View key={o.label} style={[styles.choice, j > 0 && styles.fieldRule]}>
              <View style={[styles.radio, o.on && styles.radioOn]}>{o.on ? <View style={styles.radioDot} /> : null}</View>
              <View style={styles.switchCopy}>
                <T role="label">{o.label}</T>
                {o.detail ? <T role="detail" tone="muted">{o.detail}</T> : null}
              </View>
            </View>
          ))}
        </View>
      );
      case 'steps': return (
        <View key={key} style={{ marginTop: b.top ?? GAP.sm }}>
          <SegmentBar total={b.total} done={b.done} current={false} />
          <T role="detail" tone="muted" style={{ marginTop: 6 }}>{`Step ${b.done} of ${b.total}`}</T>
        </View>
      );
      case 'custom': return <View key={key}>{b.node}</View>;
      default: throw new Error(`screens2a Blocks: unknown block type ${b.t}`);
    }
  });
}

/** Switch drawn from tokens (ink track when on, grey when off). Presentational. */
export function Toggle({ on }) {
  return (
    <View accessibilityRole="switch" accessibilityState={{ checked: !!on }} style={[styles.toggle, on && styles.toggleOn]}>
      <View style={[styles.knob, on && styles.knobOn]} />
    </View>
  );
}

/** A sheet body of named choices with an optional line under each. */
export function SheetRows({ rows, go }) {
  return rows.map((r, i) => (
    <View key={r.label}>
      <SheetChoice first={i === 0} label={r.label} onPress={r.onPress || (r.to && go ? () => go(r.to) : undefined)} />
      {r.detail ? <T role="detail" tone="muted" style={styles.sheetDetail}>{r.detail}</T> : null}
    </View>
  ));
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 12, height: 12, borderRadius: 3 },
  legendSwatchNone: { borderWidth: 1, borderColor: pv.color.outline },
  volGroup: { marginBottom: 14 },
  volHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  volDot: { width: 8, height: 8, borderRadius: 4 },
  volRow: { paddingVertical: 11 },
  volRule: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: pv.color.line },
  volFigure: { marginTop: 2 },
  volBox: { height: 14, marginTop: 8, width: '100%' },
  volTrack: { position: 'absolute', left: 0, right: 0, top: 3, height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: pv.color.track },
  volFill: { position: 'absolute', left: 0, top: 2, height: 4, borderRadius: 2, backgroundColor: pv.color.ink },
  volTick: { position: 'absolute', right: 0, top: 0, width: 2, height: 14, borderRadius: 1, backgroundColor: pv.color.outline },
  frame: { flex: 1, backgroundColor: pv.color.paper },
  body: { flex: 1 },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' },
  toastWrap: { paddingBottom: 10 },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: pv.color.ink, borderRadius: pv.round.button, paddingVertical: 10, paddingHorizontal: 14, marginBottom: 8 },
  miniCopy: { flex: 1, minWidth: 0 },
  scrim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end', backgroundColor: pv.color.scrim },
  scrimFill: { flex: 1 },
  dialogScrim: { justifyContent: 'center' },
  dialog: { backgroundColor: pv.color.paper, borderRadius: pv.round.sheet, padding: 22 },
  dialogActions: { marginTop: 18, gap: 8 },
  dialogBtn: { minHeight: 48, borderRadius: pv.round.button, borderWidth: 1, borderColor: pv.color.outline, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  dialogBtnPrimary: { backgroundColor: pv.color.ink, borderColor: pv.color.ink },
  buttons: { flexDirection: 'row', gap: 8 },
  grow: { flex: 1 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  stat: { flex: 1, minWidth: 140, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 8 },
  statFull: { flexBasis: '100%', minWidth: 0 },
  statRule: { borderLeftWidth: 1, borderLeftColor: pv.color.line, paddingLeft: 14 },
  statCopy: { flexShrink: 1 },
  bullet: { flexDirection: 'row', gap: 8 },
  bulletText: { flex: 1 },
  field: { paddingVertical: 10 },
  fieldRule: { borderTopWidth: 1, borderTopColor: pv.color.line },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8 },
  switchCopy: { flex: 1, minWidth: 0 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: pv.color.outline, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: pv.color.ink },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: pv.color.ink },
  toggle: { width: 46, height: 28, borderRadius: 14, backgroundColor: pv.color.track, justifyContent: 'center', paddingHorizontal: 3 },
  toggleOn: { backgroundColor: pv.color.ink },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: pv.color.paper },
  knobOn: { alignSelf: 'flex-end' },
  sheetDetail: { marginTop: -4, marginBottom: 8 },
});
