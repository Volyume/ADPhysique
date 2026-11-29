/**
 * Wellbeing check (WellbeingCheckScreen), Methodology and Coaching setup
 * (ProOnboardingScreen in coaching mode). Wellbeing and Methodology are fixed
 * app copy, unchanged. The wellbeing screen itself holds no calm-mode or
 * Beat UK element today; its result prompt names a GP or dietitian, and the
 * frame 'result' draws that prompt word for word. Coaching setup is drawn
 * without the muscle-map figures (the kit has no body illustration).
 */
import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { T, Page, Panel, PrimaryButton, pv, titleCardWidth } from '../../kit';
import Press from '../../kit/Press';
import { BackHeader, ValueBox, Dialog, Arrow } from './common';
import { WELLBEING as W, METHOD as M, SETUP as S } from './data';

const RESULT_ANSWERS = [true, true, false, false, false];

function YesNo({ question, value, onChange }) {
  return (
    <Panel style={styles.q}>
      <T role="body">{question}</T>
      <View style={styles.yn} accessibilityRole="radiogroup" accessibilityLabel={question}>
        {[[true, 'Yes'], [false, 'No']].map(([v, label]) => {
          const on = value === v;
          return (
            <Press
              key={label}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: on }}
              onPress={() => onChange(v)}
              style={[styles.ynBtn, on ? styles.ynOn : styles.ynOff]}
              pressedStyle={styles.pressed}
            >
              <T role="label" tone={on ? 'onInk' : 'ink'}>{label}</T>
            </Press>
          );
        })}
      </View>
    </Panel>
  );
}

export function WellbeingCheck({ navigation, route }) {
  const result = route?.params?.state === 'result';
  const [answers, setAnswers] = useState(result ? RESULT_ANSWERS : [null, null, null, null, null]);
  const [asking, setAsking] = useState(result);
  const all = answers.every((a) => a !== null);
  const save = () => {
    if (!all) return;
    if (answers.filter((a) => a === true).length >= 2) setAsking(true);
    else navigation.goBack();
  };
  return (
    <View style={styles.fill}>
      <Page header={<BackHeader title={W.title} navigation={navigation} />}>
        <T role="sub" tone="muted">{W.intro}</T>
        {W.questions.map((q, i) => (
          <YesNo key={q} question={q} value={answers[i]} onChange={(v) => setAnswers((a) => a.map((x, j) => (j === i ? v : x)))} />
        ))}
        <View style={styles.cta}><PrimaryButton label={W.save} disabled={!all} onPress={save} /></View>
        {!all ? <T role="detail" tone="muted" style={styles.hint} accessibilityLiveRegion="polite">{W.hint}</T> : null}
        <T role="detail" tone="muted" style={styles.privacy}>{W.privacy}</T>
      </Page>
      {asking ? <Dialog title={W.resultTitle} body={W.resultBody} primary={{ label: W.resultAction, onPress: () => navigation.goBack() }} /> : null}
    </View>
  );
}

export function Methodology({ navigation }) {
  const [open, setOpen] = useState({ inputs: true });
  return (
    <Page header={<BackHeader title={M.title} navigation={navigation} />}>
      <T role="body">{M.intro}</T>
      {M.sections.map(([key, title, body]) => {
        const on = !!open[key];
        return (
          <Panel key={key} style={styles.sect}>
            <Press
              accessibilityRole="button"
              accessibilityLabel={title}
              accessibilityState={{ expanded: on }}
              onPress={() => setOpen((o) => ({ ...o, [key]: !o[key] }))}
              style={styles.sectHead}
              pressedStyle={styles.pressed}
            >
              <T role="label" style={styles.sectTitle}>{title}</T>
              <Arrow dir={on ? 'up' : 'down'} size={18} color={pv.color.muted} />
            </Press>
            {on ? <T role="body" tone="muted" style={styles.sectBody}>{body}</T> : null}
          </Panel>
        );
      })}
      <T role="detail" tone="muted" style={styles.credential}>{M.credential}</T>
    </Page>
  );
}

const STYLE_CARD_BASIS = 140;
const STYLE_CARD_PAD = 12;
const STYLE_CARD_BORDER = 1;

export function CoachingSetup({ navigation }) {
  const [style, setStyle] = useState(null);
  const [bring, setBring] = useState([]);
  const { fontScale } = useWindowDimensions();
  // LOC-768 item 62: a style card is never narrower than its title, whatever the text size; cards that no longer fit two to a row go one to a row.
  const cardW = Math.max(STYLE_CARD_BASIS, titleCardWidth(S.styles.map(([n]) => n), 'labelStrong', fontScale, 2 * (STYLE_CARD_PAD + STYLE_CARD_BORDER)));
  const toggle = (m) => setBring((b) => (b.includes(m) ? b.filter((x) => x !== m) : (b.length < 3 ? [...b, m] : b)));
  return (
    <Page header={<BackHeader title={S.title} navigation={navigation} />}>
      <T role="eyebrow" tone="muted">{S.step}</T>
      <T role="sub" tone="muted" style={styles.stepSub}>{S.sub}</T>
      <T role="eyebrow" tone="muted" style={styles.sets}>{S.sets}</T>
      <View style={styles.pills}>
        {S.pills.map((p) => <View key={p} style={styles.pill}><T role="detail">{p}</T></View>)}
      </View>

      <Panel style={styles.card}>
        <T role="label">{S.focusLabel}</T>
        <T role="detail" tone="muted" style={styles.sub}>{S.focusSub}</T>
        <View style={styles.field}><ValueBox value={S.focus} chevron /></View>

        <T role="label" style={styles.gap}>{S.categoryLabel}</T>
        <T role="detail" tone="muted" style={styles.sub}>{S.categorySub}</T>
        <View style={styles.field}><ValueBox value={S.category} chevron /></View>

        <T role="label" style={styles.gap}>{S.styleLabel}</T>
        <T role="detail" tone="muted" style={styles.sub}>{S.styleSub}</T>
        <View style={styles.styles}>
          {S.styles.map(([name, detail]) => {
            const on = style === name;
            return (
              <Press
                key={name}
                accessibilityRole="radio"
                accessibilityLabel={`${name}. ${detail}`}
                accessibilityState={{ selected: on }}
                onPress={() => setStyle(name)}
                style={[styles.styleCard, { flexBasis: cardW, minWidth: cardW }, on ? styles.styleOn : null]}
                pressedStyle={styles.pressed}
              >
                <T role="labelStrong">{name}</T>
                <T role="detail" tone="muted" style={styles.styleDetail}>{detail}</T>
              </Press>
            );
          })}
        </View>

        <T role="label" style={styles.gap}>{`${S.bringLabel} ${S.bringOptional}`}</T>
        <T role="detail" tone="muted" style={styles.sub}>{S.bringSub}</T>
        <View style={styles.chips}>
          {S.muscles.map((m) => {
            const on = bring.includes(m);
            return (
              <Press
                key={m}
                accessibilityRole="button"
                accessibilityLabel={m}
                accessibilityState={{ selected: on }}
                onPress={() => toggle(m)}
                style={[styles.chip, on ? styles.chipOn : styles.chipOff]}
                pressedStyle={styles.pressed}
              >
                <T role="label" tone={on ? 'onInk' : 'ink'}>{m}</T>
              </Press>
            );
          })}
        </View>

        <T role="label" style={styles.gap}>{S.protein}</T>
        <T role="detail" tone="muted" style={styles.sub}>{S.proteinLine}</T>
      </Panel>
      <View style={styles.cta}><PrimaryButton label={S.cont} onPress={() => navigation.navigate('Coach')} /></View>
    </Page>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  q: { marginTop: 14, paddingVertical: 14 },
  yn: { flexDirection: 'row', gap: 10, marginTop: 12 },
  ynBtn: { flex: 1, minHeight: pv.hit.min, alignItems: 'center', justifyContent: 'center', borderRadius: pv.round.button, borderWidth: 1 },
  ynOn: { backgroundColor: pv.color.ink, borderColor: pv.color.ink },
  ynOff: { backgroundColor: pv.color.paper, borderColor: pv.color.outline },
  pressed: { opacity: 0.85 },
  cta: { marginTop: 22 },
  hint: { marginTop: 10, textAlign: 'center' },
  privacy: { marginTop: 18 },
  sect: { marginTop: 10, paddingVertical: 0 },
  sectHead: { minHeight: pv.hit.min, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 10 },
  sectTitle: { flex: 1, minWidth: 0 },
  sectBody: { paddingBottom: 14 },
  credential: { marginTop: 22, textAlign: 'center' },
  stepSub: { marginTop: 4 },
  sets: { marginTop: 16 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  pill: { borderWidth: 1, borderColor: pv.color.outline, borderRadius: pv.round.pill, paddingHorizontal: 12, paddingVertical: 6 },
  card: { marginTop: 18, paddingVertical: 16 },
  sub: { marginTop: 3 },
  field: { marginTop: 10 },
  gap: { marginTop: 22 },
  styles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  styleCard: { flexGrow: 1, borderWidth: STYLE_CARD_BORDER, borderColor: pv.color.outline, borderRadius: pv.round.panel, padding: STYLE_CARD_PAD, backgroundColor: pv.color.paper },
  styleOn: { borderColor: pv.color.ink, backgroundColor: pv.color.surface },
  styleDetail: { marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { minHeight: pv.hit.min, justifyContent: 'center', borderRadius: pv.round.pill, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 6 },
  chipOn: { backgroundColor: pv.color.ink, borderColor: pv.color.ink },
  chipOff: { backgroundColor: pv.color.paper, borderColor: pv.color.outline },
});
