/**
 * Goal and phase setup (ProGoalSetupScreen), its summary (GoalChangeSummaryScreen)
 * and Goal lock (GoalLockConsentScreen), drawn from the current renders and
 * source (./data.js). The calorie and macro figures on the summary are the
 * recorded result for the persona; nothing is computed here. Goal lock is
 * locked copy (COACHING_VOICE_SYNTHESIS_LOCKED Surface 4) and is not reworded.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { T, Page, Panel, SectionHead, PrimaryButton, SecondaryButton, Icon, pv } from '../../kit';
import { BackHeader, ValueBox, RadioOption } from './common';
import { GOAL as G, CHANGE as C, LOCK as L } from './data';

export function ProGoalSetup({ navigation }) {
  const [approach, setApproach] = useState('optimised');
  return (
    <Page header={<BackHeader title={G.title} navigation={navigation} />}>
      <T role="label" style={styles.label}>{G.focusLabel}</T>
      <T role="detail" tone="muted" style={styles.sub}>{G.focusSub}</T>
      <View style={styles.field}><ValueBox value={G.focus} chevron /></View>

      <T role="label" style={styles.labelGap}>{G.setupLabel}</T>
      <T role="detail" tone="muted" style={styles.sub}>{G.setupSub}</T>
      <View style={styles.field}><SecondaryButton label={G.adjust} onPress={() => navigation.navigate('PlanUpdate')} /></View>

      <T role="label" style={styles.labelGap}>{G.proteinLabel}</T>
      <T role="detail" tone="muted" style={styles.sub}>{G.proteinSub}</T>
      {G.approaches.map(([key, name, range, detail]) => (
        <RadioOption
          key={key}
          label={name}
          tag={key === 'optimised' ? `${range}, ${G.suggested}` : range}
          detail={detail}
          selected={approach === key}
          onPress={() => setApproach(key)}
        />
      ))}

      <T role="detail" tone="muted" style={styles.note}>{G.weightNote}</T>
      <T role="detail" tone="muted" style={styles.noteTight}>{G.changeNote}</T>
      <View style={styles.cta}><PrimaryButton label={G.save} onPress={() => navigation.navigate('GoalChangeSummary')} /></View>
    </Page>
  );
}

function ChangeCard({ icon, title, prev, next, reason }) {
  return (
    <Panel style={styles.card}>
      <View style={styles.cardHead}>
        <Icon name={icon} size={18} color={pv.color.muted} />
        <T role="label">{title}</T>
      </View>
      <View style={styles.diff} accessible accessibilityLabel={`${title}, was ${prev}, now ${next}`}>
        <T role="sub" tone="muted" style={styles.struck}>{prev}</T>
        <Icon name="chevron" size={14} color={pv.color.muted} />
        <T role="valueSmall">{next}</T>
      </View>
      <T role="detail" tone="muted" style={styles.reason}>{reason}</T>
    </Panel>
  );
}

export function GoalChangeSummary({ navigation }) {
  const done = () => navigation.popToTop();
  return (
    <Page header={<BackHeader title={C.title} navigation={navigation} onBack={done} />}>
      <Panel style={styles.hero}>
        <View style={styles.heroHead}>
          <Icon name="check" size={22} />
          <T role="section" accessibilityRole="header" style={styles.heroTitle}>{C.hero}</T>
        </View>
        <T role="sub" tone="muted" style={styles.reason}>{C.heroBody}</T>
      </Panel>

      <View style={styles.section}>
        <SectionHead title={C.trainingLabel} />
        <ChangeCard icon="coach" title={C.phaseTitle} prev={C.phasePrev} next={C.phaseNext} reason={C.phaseReason} />
      </View>

      <View style={styles.section}>
        <SectionHead title={C.nutritionLabel} />
        <ChangeCard icon="nutrition" title={C.kcalTitle} prev={C.kcalPrev} next={C.kcalNext} reason={C.kcalReason} />
        <Panel style={styles.card}>
          <View style={styles.cardHead}>
            <Icon name="nutrition" size={18} color={pv.color.muted} />
            <T role="label">{C.macrosTitle}</T>
          </View>
          {C.macros.map(([name, prev, next, delta]) => (
            <View key={name} style={styles.macro} accessible accessibilityLabel={next ? `${name}, was ${prev}, now ${next}, ${delta}` : `${name}, ${prev}`}>
              <T role="label" tone="muted" style={styles.macroName}>{name}</T>
              <View style={styles.macroValue}>
                {next ? <T role="detail" tone="muted" style={styles.struck}>{prev}</T> : null}
                <T role="valueSmall">{next || prev}</T>
                {delta ? <T role="detail" tone="muted">{delta}</T> : null}
              </View>
            </View>
          ))}
        </Panel>
      </View>

      <View style={styles.section}>
        <SectionHead title={C.nextLabel} />
        <Panel style={styles.card}>
          {C.next.map((t, i) => (
            <View key={t} style={[styles.bullet, i > 0 && styles.bulletGap]}>
              <View style={styles.dot} />
              <T role="sub" style={styles.bulletText}>{t}</T>
            </View>
          ))}
        </Panel>
      </View>

      <View style={styles.cta}><PrimaryButton label={C.done} onPress={done} /></View>
    </Page>
  );
}

export function GoalLockConsent({ navigation }) {
  const [choice, setChoice] = useState('standard');
  return (
    <Page header={<BackHeader title={L.title} navigation={navigation} sample={false} />}>
      <T role="section" accessibilityRole="header">{L.heading}</T>
      <T role="body" tone="muted" style={styles.para}>{L.body1}</T>
      <T role="body" tone="muted" style={styles.para}>{L.body2}</T>
      <T role="label" style={styles.labelGap}>{L.confirm}</T>
      <View accessibilityRole="radiogroup" accessibilityLabel="Confirm your experience with aggressive cuts">
        <RadioOption label={L.advanced} selected={choice === 'advanced'} onPress={() => setChoice('advanced')} />
        <RadioOption label={L.standard} selected={choice === 'standard'} onPress={() => setChoice('standard')} />
      </View>
      <T role="body" tone="muted" style={styles.para}>{L.never}</T>
      <T role="detail" tone="muted" style={styles.noteTight}>{L.note}</T>
      <View style={styles.cta}><PrimaryButton label={L.save} disabled={!choice} onPress={() => navigation.goBack()} /></View>
    </Page>
  );
}

const styles = StyleSheet.create({
  label: { marginTop: 4 },
  labelGap: { marginTop: 24 },
  sub: { marginTop: 3 },
  field: { marginTop: 10 },
  note: { marginTop: 22 },
  noteTight: { marginTop: 12 },
  cta: { marginTop: 22 },
  para: { marginTop: 12 },
  hero: { marginTop: 8, paddingVertical: 14 },
  heroHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroTitle: { flexShrink: 1 },
  reason: { marginTop: 6 },
  section: { marginTop: 22 },
  card: { marginTop: 10, paddingVertical: 14 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  diff: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, marginTop: 8 },
  struck: { textDecorationLine: 'line-through' },
  macro: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 10, paddingTop: 12 },
  macroName: { flexShrink: 1 },
  macroValue: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6, justifyContent: 'flex-end', flexShrink: 1 },
  bullet: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  bulletGap: { marginTop: 12 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: pv.color.ink, marginTop: 8 },
  bulletText: { flex: 1, minWidth: 0 },
});
