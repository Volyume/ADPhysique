/**
 * Weekly check-in (WeeklyCheckInScreen, the quick check-in). One component,
 * two states from `route.params.state`: 'form' (nothing chosen yet, the
 * submit button waits) and 'confirm' (answers chosen, submitted, and the
 * permission prompt the app can show before it opens the coaching decision).
 *
 * Safety (LOC-768 round 2, item 6), read from WeeklyCheckInScreen.js. `route.params.safety`:
 *  - 'flag'      open ED flag, failed read or unknown state: the trend weight is dropped from the Weight
 *                row (:1580, `withholdWeight` = safetyState.js withholdsWeightFigures); calm alone keeps it.
 *  - 'calm'      calm mode: judgement words and ticks drop (:1561, :1573, `quiet`); the persona's summary
 *                has none to drop, so the page reads as normal.
 *  - 'screening' a positive screening score: the screen reads no screening score at all (no `scoff` in
 *                the file), so nothing differs.
 * The "Daily weight reminders" prompt is drawn the same in all four, because the code gives it no safety
 * gate: it opens when the phone's notification permission is 'undetermined' (:1086-1104) and asks only for
 * that permission. The reminder itself is a separate, gated notification; the prompt is not.
 * The answers are local state, so the clickable preview works end to end.
 * Not drawn: the four-step wizard behind "Add more detail" and the cycle
 * question (neither is part of this picture).
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { T, Page, Panel, PrimaryButton, TextAction } from '../../kit';
import { BackHeader, ScaleRow, Dialog } from './common';
import { CHECKIN as C } from './data';

// The confirm frame shows chosen answers. Energy and soreness are the values the
// coaching decision reads back ("Good", "Mild"); the eating answer matches 1 of 7 days logged.
const CHOSEN = { energy: 4, soreness: 2, eat: 'untracked' };

function Section({ label, hint, children }) {
  return (
    <View style={styles.section}>
      <T role="label">{label}</T>
      {hint ? <T role="detail" tone="muted" style={styles.hint}>{hint}</T> : null}
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

export default function CheckIn({ navigation, route }) {
  const state = route?.params?.state || 'form';
  const chosen = state === 'confirm';
  const summary = route?.params?.safety === 'flag' ? [C.summary[0], C.weightRowWithheld] : C.summary;
  const [energy, setEnergy] = useState(chosen ? CHOSEN.energy : null);
  const [soreness, setSoreness] = useState(chosen ? CHOSEN.soreness : null);
  const [eat, setEat] = useState(chosen ? CHOSEN.eat : null);
  const [asking, setAsking] = useState(chosen);
  const [scanDismissed, setScanDismissed] = useState(chosen);

  const canSubmit = energy != null && soreness != null && eat != null;
  const hint = energy == null || soreness == null ? C.hintScales : C.hintEat;
  const goCoach = () => navigation.navigate('CoachOutput');

  return (
    <View style={styles.fill}>
      <Page header={<BackHeader title="Weekly check-in" navigation={navigation} />}>
        <T role="label" tone="muted" style={styles.week}>{C.week}</T>

        {!scanDismissed ? (
          <Panel style={styles.scan}>
            <T role="label">{C.scanTitle}</T>
            <T role="detail" tone="muted" style={styles.scanBody}>{C.scanBody}</T>
            <View style={styles.scanActions}>
              <TextAction label="Do a scan" icon={null} onPress={() => navigation.navigate('ProgressPhotos')} />
              <TextAction label="Not now" icon={null} onPress={() => setScanDismissed(true)} />
            </View>
          </Panel>
        ) : null}

        <T role="section" accessibilityRole="header" style={styles.heading}>{C.heading}</T>
        <T role="sub" tone="muted" style={styles.sub}>{C.sub}</T>

        <Panel style={styles.summary}>
          {summary.map(([k, v]) => (
            <View key={k} style={styles.summaryRow} accessible accessibilityLabel={`${k}, ${v}`}>
              <T role="label" style={styles.summaryKey}>{k}</T>
              <T role="detail" tone="muted" style={styles.summaryValue}>{v}</T>
            </View>
          ))}
          <T role="detailSmall" tone="muted" style={styles.provenance}>{C.provenance}</T>
        </Panel>

        <Section label={C.energyLabel}><ScaleRow options={C.energy} selected={energy} onSelect={setEnergy} /></Section>
        <Section label={C.sorenessLabel}><ScaleRow options={C.soreness} selected={soreness} onSelect={setSoreness} /></Section>
        <Section label={C.eatLabel} hint={C.eatHint}><ScaleRow options={C.eat} selected={eat} onSelect={setEat} withNumbers={false} /></Section>

        <View style={styles.cta}>
          <PrimaryButton label={C.cta} disabled={!canSubmit} onPress={() => { if (canSubmit) setAsking(true); }} />
        </View>
        {!canSubmit ? <T role="detail" tone="muted" style={styles.ctaHint} accessibilityLiveRegion="polite">{hint}</T> : null}
      </Page>
      {asking ? (
        <Dialog
          title={C.dialogTitle}
          body={C.dialogBody}
          primary={{ label: C.dialogYes, onPress: goCoach }}
          secondary={{ label: C.dialogNo, onPress: goCoach }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  week: { marginTop: 4 },
  scan: { paddingVertical: 12, marginTop: 14 },
  scanBody: { marginTop: 4 },
  scanActions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, marginTop: 4 },
  heading: { marginTop: 18 },
  sub: { marginTop: 4 },
  summary: { marginTop: 14, paddingVertical: 8 },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 12, paddingVertical: 6 },
  summaryKey: { flexShrink: 0 },
  summaryValue: { flexShrink: 1, textAlign: 'right' },
  provenance: { paddingTop: 4, paddingBottom: 6 },
  section: { marginTop: 22 },
  hint: { marginTop: 3 },
  sectionBody: { marginTop: 10 },
  cta: { marginTop: 26 },
  ctaHint: { marginTop: 10, textAlign: 'center' },
});
