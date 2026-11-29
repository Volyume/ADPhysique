/**
 * Import history, Debug logs and Privacy policy (ImportScreen, DebugLogScreen,
 * PrivacyPolicyScreen; renders 094, 097, 096). Fixed app copy.
 * Import: the first state, before a file is chosen (the screen's other states
 * read a chosen file and show its counts, which the persona render does not
 * have, so they are not drawn). Pick CSV file opens the phone's file picker,
 * which is not drawn.
 * Debug logs: the persona's empty log (every count 0, "No entries."). Share,
 * Sync diag and Clear act on the log and do nothing in the preview.
 * Privacy policy: every section and paragraph of the screen, from policyText.js.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Page, Panel, PrimaryButton, SecondaryButton, T } from '../../kit';
import { BackHeader, ChoiceChips, Gap } from './common';
import { POLICY, LAST_UPDATED } from './policyText';

const SOURCES = [
  ['Hevy', 'In Hevy: Profile → Settings → Export Data → Workout history (CSV). The downloaded file is what you pick here.'],
  ['Strong', 'In Strong: Profile → Settings → Export Strong Data. The downloaded file is what you pick here.'],
];

export function Import({ navigation }) {
  return (
    <Page header={<BackHeader title="Import history" navigation={navigation} sample={false} />}>
      <T role="body" tone="muted">Import a workout-history CSV from Hevy or Strong. Sessions, sets, weights and reps all come across; unmatched exercises are created in your library so nothing is lost.</T>
      {SOURCES.map(([name, text]) => (
        <Panel key={name} style={styles.source}>
          <View style={styles.sourceBody}>
            <T role="labelStrong">{name}</T>
            <T role="detail" tone="muted" style={styles.sourceText}>{text}</T>
          </View>
        </Panel>
      ))}
      <Gap n={18} />
      <PrimaryButton label="Pick CSV file" />
    </Page>
  );
}

export function DebugLog({ navigation }) {
  const [filter, setFilter] = useState('all');
  const empty = filter === 'all' ? 'No entries.' : `No ${filter} entries.`;
  return (
    <Page header={<BackHeader title="Debug logs" navigation={navigation} sample={false} />}>
      <ChoiceChips groupLabel="Level" value={filter} onChange={setFilter} options={['all', 'error', 'warn', 'info'].map((l) => [l, `${l} · 0`, `${l}, 0`])} />
      <View style={styles.actions}>
        <View style={styles.action}><SecondaryButton label="Share" accessibilityHint="Share logs" /></View>
        <View style={styles.action}><SecondaryButton label="Sync diag" accessibilityHint="Run sync diagnostics" /></View>
        <View style={styles.action}><SecondaryButton label="Clear" /></View>
      </View>
      <View style={styles.emptyBlock}>
        <T role="section" accessibilityRole="header">{empty}</T>
        <T role="sub" tone="muted" style={styles.emptyText}>Errors caught by handlers will appear here.</T>
      </View>
    </Page>
  );
}

export function PrivacyPolicy({ navigation }) {
  return (
    <Page header={<BackHeader title="Privacy policy" navigation={navigation} sample={false} />}>
      <T role="detail" tone="muted">{`Last updated ${LAST_UPDATED}`}</T>
      {POLICY.map(([title, paras]) => (
        <View key={title} style={styles.section}>
          <T role="section" accessibilityRole="header">{title}</T>
          {paras.map((p) => <T key={p} role="body" tone="muted" style={styles.para}>{p}</T>)}
        </View>
      ))}
    </Page>
  );
}

const styles = StyleSheet.create({
  source: { marginTop: 14, paddingVertical: 12 },
  sourceBody: { paddingVertical: 4 },
  sourceText: { marginTop: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  action: { flexGrow: 1, flexBasis: 100 },
  emptyBlock: { marginTop: 28 },
  emptyText: { marginTop: 6 },
  section: { marginTop: 22 },
  para: { marginTop: 10 },
});
