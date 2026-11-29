/**
 * Settings > Help and about (SettingsAboutScreen, render 091) and Help & FAQ
 * (SettingsFaqScreen, render 092; entries in faqText.js, copied from FAQS).
 * About: Help & FAQ, Send feedback, Rate Volyume, Credits, then the app name,
 * version line "v3.4.0 (3357)" and "Your plan adjusts to what you log." as the
 * render shows them. Send feedback and Rate Volyume open the app's feedback
 * sheet and the store, which are not drawn. FAQ: every question closed, each
 * opens its answer; several can be open at once, as today.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Page, Panel, RowLink, T, Icon, pv } from '../../kit';
import Press from '../../kit/Press';
import { BackHeader, Gap } from './common';
import { FAQS } from './faqText';

export function About({ navigation }) {
  return (
    <Page header={<BackHeader title="About" navigation={navigation} />}>
      <Panel>
        <RowLink first inPanel label="Help & FAQ" detail="Common questions, answered offline" onPress={() => navigation.navigate('SettingsFaq')} />
        <RowLink inPanel label="Send feedback" detail="Quick sentiment + optional note" />
        <RowLink inPanel label="Rate Volyume" detail="A rating helps other lifters find it" />
        <RowLink inPanel label="Credits" detail="Open Food Facts, CoFID, USDA attribution" onPress={() => navigation.navigate('Credits')} />
      </Panel>
      <View style={styles.about}>
        <T role="section">Volyume</T>
        <T role="detail" tone="muted" style={styles.line}>v3.4.0 (3357)</T>
        <T role="detail" tone="muted" style={styles.line}>Your plan adjusts to what you log.</T>
      </View>
    </Page>
  );
}

export function Faq({ navigation }) {
  const [open, setOpen] = useState({});
  return (
    <Page header={<BackHeader title="Help & FAQ" navigation={navigation} sample={false} />}>
      <T role="body">Answers to what people ask most. Nothing here needs a connection.</T>
      <Gap n={12} />
      <View style={styles.list}>
        {FAQS.map((f) => {
          const on = !!open[f.key];
          return (
            <Panel key={f.key}>
              <Press
                accessibilityRole="button"
                accessibilityLabel={f.q}
                accessibilityState={{ expanded: on }}
                onPress={() => setOpen((s) => ({ ...s, [f.key]: !s[f.key] }))}
                style={styles.q}
                pressedStyle={styles.pressed}
              >
                <T role="label" style={styles.qText}>{f.q}</T>
                <View style={on ? styles.up : null}><Icon name="chevron" size={17} color={pv.color.muted} /></View>
              </Press>
              {on ? <T role="body" tone="muted" style={styles.a}>{f.a}</T> : null}
            </Panel>
          );
        })}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  about: { alignItems: 'center', marginTop: 28 },
  line: { marginTop: 4, textAlign: 'center' },
  list: { gap: 8 },
  q: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  qText: { flex: 1, minWidth: 0 },
  up: { transform: [{ rotate: '90deg' }] },
  a: { paddingBottom: 14 },
  pressed: { opacity: 0.7 },
});
