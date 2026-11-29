/**
 * Coaching decision (CoachOutputScreen) for the persona's week: what the coach
 * saw, the training change with Apply, the nutrition line (no calorie change,
 * so no floor is in play), the week's facts and why. Safety floors and gates
 * are the engine's and are not computed here: this is the recorded output
 * the current render shows. Apply is local state in the preview.
 *
 * The coach note "Your coach learns most from consistency..." is said ONCE EVER, as a small
 * note with a bulb icon above the decision (CoachOutputScreen.js:3183-3190, `showAdherenceWhy`,
 * set from a seen-once flag and never re-shown). `route.params.seen` draws the decision after that
 * first time, without the note; without it the note is drawn as that small line, never as a
 * lead paragraph (LOC-768 round 2, item 29).
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { T, Page, Panel, SectionHead, RowLink, Divider, PrimaryButton, SecondaryButton, Icon, pv } from '../../kit';
import { BackHeader } from './common';
import { DECISION as D } from './data';

function FactRow({ label, value, first }) {
  return (
    <View style={[styles.fact, !first && styles.factRule]} accessible accessibilityLabel={`${label}, ${value}`}>
      <T role="label" tone="muted" style={styles.factKey}>{label}</T>
      <T role="label" style={styles.factValue}>{value}</T>
    </View>
  );
}

export default function Decision({ navigation, route }) {
  const [applied, setApplied] = useState(false);
  const seen = !!route?.params?.seen;
  return (
    <Page header={<BackHeader title="Coaching decision" navigation={navigation} />}>
      {seen ? null : (
        <View style={styles.tip} testID="coach-note" accessible accessibilityLabel={D.tip}>
          <Icon name="bulb" size={16} color={pv.color.muted} />
          <T role="detail" tone="muted" style={styles.tipText}>{D.tip}</T>
        </View>
      )}

      <Panel style={styles.card}>
        <View style={styles.cardBody}>
          <T role="eyebrow" tone="muted">{D.week}</T>
          <T role="section" accessibilityRole="header" style={styles.cardTitle}>{D.trainingTitle}</T>
          <T role="valueSmall" style={styles.change}>{D.change}</T>
          <T role="sub" tone="muted" style={styles.changeWhy}>{D.changeWhy}</T>
          <View style={styles.apply}>
            {applied
              ? <T role="action" accessibilityRole="text" style={styles.applied}>Applied</T>
              : <PrimaryButton label="Apply" onPress={() => setApplied(true)} />}
          </View>
          <Divider inPanel />
          <View style={styles.noteRow}>
            <T role="detail" tone="muted" style={styles.noteText}>{D.planned}</T>
          </View>
          <T role="body" style={styles.summary}>{D.summary}</T>
          <T role="detail" tone="muted" style={styles.note}>{D.applyNote}</T>
          <T role="detail" tone="muted" style={styles.note}>{D.confidence}</T>
        </View>
        <RowLink inPanel label={D.why} onPress={() => navigation.navigate('Methodology')} />
      </Panel>

      <Panel style={styles.card}>
        <View style={styles.cardBody}>
          <T role="section" accessibilityRole="header">{D.nutritionTitle}</T>
          <T role="valueSmall" style={styles.change}>{D.nutritionChange}</T>
          <T role="sub" tone="muted" style={styles.changeWhy}>{D.nutritionWhy}</T>
        </View>
      </Panel>

      <View style={styles.section}>
        <SectionHead title="Your week" />
        <Panel>{D.weekRows.map(([k, v], i) => <FactRow key={k} label={k} value={v} first={i === 0} />)}</Panel>
      </View>

      <View style={styles.section}>
        <SectionHead title="Next" />
        <Panel>
          <View style={styles.next}>
            <Icon name="calendar" size={22} color={pv.color.muted} />
            <View style={styles.nextCopy}>
              <T role="label">{D.nextTitle}</T>
              <T role="detail" tone="muted" style={styles.nextBody}>{D.nextBody}</T>
            </View>
          </View>
        </Panel>
      </View>

      <View style={styles.section}>
        <SectionHead title="Plan ahead" />
        {D.ahead.map(([label, sub, route], i) => (
          <RowLink key={label} first={i === 0} label={label} detail={sub} onPress={() => navigation.navigate(route)} />
        ))}
      </View>

      <View style={styles.done}><SecondaryButton label={D.done} onPress={() => navigation.goBack()} /></View>
      <T role="detailSmall" tone="muted" style={styles.disclaimer}>{D.disclaimer}</T>
    </Page>
  );
}

const styles = StyleSheet.create({
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 4 },
  tipText: { flex: 1, minWidth: 0 },
  card: { marginTop: 16, paddingVertical: 0 },
  cardBody: { paddingVertical: 14 },
  cardTitle: { marginTop: 8 },
  change: { marginTop: 10 },
  changeWhy: { marginTop: 4 },
  apply: { marginTop: 14, marginBottom: 14 },
  applied: { paddingVertical: 14, textAlign: 'center' },
  noteRow: { marginTop: 12 },
  noteText: { flexShrink: 1 },
  summary: { marginTop: 10 },
  note: { marginTop: 8 },
  section: { marginTop: 22 },
  fact: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 12, paddingVertical: 12 },
  factRule: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: pv.color.lineInPanel },
  factKey: { flexShrink: 1 },
  factValue: { flexShrink: 1, textAlign: 'right' },
  next: { flexDirection: 'row', gap: 12, paddingVertical: 12, alignItems: 'flex-start' },
  nextCopy: { flex: 1, minWidth: 0 },
  nextBody: { marginTop: 2 },
  done: { marginTop: 22 },
  disclaimer: { marginTop: 16, textAlign: 'center' },
});
