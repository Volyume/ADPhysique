/**
 * Settings > Privacy and legal (SettingsPrivacyScreen), render 090. Today's
 * order and words: Share scanned labels with Open Food Facts (off by default),
 * Share usage data (on), Privacy policy, App lock (off by default), Email (News
 * by email and Weekly summary email, on by default), Health-data consent with
 * the "Delete account and withdraw consent" row. Tapping that row opens the
 * app's two-step confirm (alerts.js); route.params.dialog opens it drawn.
 * No sharing choice is added or implied: Community sharing lives in Community
 * privacy, reached from the Settings landing.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Page, Panel, RowLink, T } from '../../kit';
import { BackHeader, SwitchRow, GroupHead, Alert } from './common';
import { ALERTS, alertButtons } from './alerts';

export default function Privacy({ navigation, route }) {
  const [labels, setLabels] = useState(false);
  const [usage, setUsage] = useState(true);
  const [lock, setLock] = useState(false);
  const [email, setEmail] = useState(true);
  const [weekly, setWeekly] = useState(true);
  const [dialog, setDialog] = useState(route?.params?.dialog || null);
  return (
    <View style={styles.fill}>
      <Page header={<BackHeader title="Privacy" navigation={navigation} sample={false} />}>
        <Panel>
          <SwitchRow first label="Share scanned labels with Open Food Facts" sub="Only if switched on: sends the label photo and nutrition details you confirm, so future scans can match it." value={labels} onChange={setLabels} />
          <SwitchRow label="Share usage data" sub="Helps us see which features get used and where the app is slow. Never your training, food, or body data. Turn it off any time." value={usage} onChange={setUsage} />
          <RowLink inPanel label="Privacy policy" onPress={() => navigation.navigate('PrivacyPolicy')} />
        </Panel>
        <GroupHead>App lock</GroupHead>
        <Panel>
          <SwitchRow first label="App lock (Face ID / fingerprint)" sub="Off by default. When on, Volyume asks for Face ID, your fingerprint, or your device passcode every time you open the app or return to it." value={lock} onChange={setLock} />
        </Panel>
        <GroupHead>Email</GroupHead>
        <Panel>
          <SwitchRow first label="News by email" sub="New features, short surveys and your weekly summary. You can turn this off at any time, here or from any email." value={email} onChange={setEmail} />
          <SwitchRow label="Weekly summary email" sub="A short Monday email with how many sessions you trained last week. Never weights, food or body details." value={email && weekly} onChange={setWeekly} disabled={!email} />
        </Panel>
        <GroupHead>Health-data consent</GroupHead>
        <Panel>
          <RowLink
            first
            inPanel
            label="Delete account and withdraw consent"
            detail="Destructive action. This withdraws health-data consent and permanently deletes your Volyume account, cloud data (including your Community profile and posts) and local data."
            trailing={<T role="detail" tone="muted">Delete account</T>}
            accessibilityLabel="Delete account and withdraw consent"
            onPress={() => setDialog('withdraw')}
          />
        </Panel>
      </Page>
      {dialog ? <Alert title={ALERTS[dialog].title} body={ALERTS[dialog].body} buttons={alertButtons(dialog, setDialog)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
