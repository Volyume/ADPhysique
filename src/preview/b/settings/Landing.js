/**
 * Settings landing (SettingsScreen). Six headings and their rows, labels and
 * sub lines word for word from SettingsScreen.js; the Account sub line is the
 * persona's email from the current render (077-SettingsScreen). The Home screen
 * widget row is the Android one the render shows; it opens the app's own
 * alert. Navigation uses the production route names.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Page, RowLink } from '../../kit';
import { BackHeader, Alert, Group, GroupHead } from './common';

const EMAIL = 'alex@example.com'; // 077-SettingsScreen render: user.email of the persona

const WIDGET_ALERT = {
  title: 'Home screen widget',
  body: "Volyume has two home screen widgets: your next session, and this week's consistency. Long-press an empty spot on your home screen, choose Widgets, then find Volyume to add one.",
};

const SECTIONS = [
  ['Training', [
    ['Coaching', 'Calmer coaching, session readiness and coaching preferences', 'SettingsCoaching'],
    ['Workout', 'Session length, default rest timer and rest alerts', 'SettingsWorkout'],
  ]],
  ['Nutrition', [
    ['Dietary needs', 'Diet, allergies and foods to avoid', 'SettingsDietary'],
  ]],
  ['Reminders', [
    ['Notifications', 'Training reminder, getting-started nudges, welcome-back note, Community alerts, meal-log reminders and quiet hours', 'NotificationSettings'],
    ['Coaching reminders', 'Morning weigh-in, weekly check-in, missed check-in follow-up and planned-meal confirmation', 'CoachingReminders'],
  ]],
  ['Display & accessibility', [
    ['Display', 'Appearance, text size, contrast, colour-blind palette, motion and haptics', 'SettingsDisplay'],
    ['Units', 'Body weight and food energy', 'SettingsUnits'],
    ['Home screen widget', 'Your next session, right on your home screen', null],
  ]],
  ['Privacy & data', [
    ['Your data', 'Sync, backup, import, export', 'SettingsData'],
    ['Privacy and legal', 'Consent, data sharing and policy', 'SettingsPrivacy'],
    ['Community', 'Who can follow you, what you share, and who you have blocked or muted', 'CommunityPrivacy'],
  ]],
  ['Account & help', [
    ['Account', EMAIL, 'SettingsAccount'],
    ['Profile', 'Picture, name, sex, height, age and diet preference', 'SettingsProfile'],
    ['Help and about', 'Feedback, rating, version', 'SettingsAbout'],
  ]],
];

export default function Landing({ navigation }) {
  const [widget, setWidget] = useState(false);
  return (
    <View style={styles.fill}>
      <Page header={<BackHeader title="Settings" navigation={navigation} />}>
        {SECTIONS.map(([title, rows]) => (
          <View key={title}>
            <GroupHead>{title}</GroupHead>
            <Group>
              {rows.map(([label, detail, route], i) => (
                <RowLink
                  key={label}
                  first={i === 0}
                  inPanel
                  label={label}
                  detail={detail}
                  onPress={route ? () => navigation.navigate(route) : () => setWidget(true)}
                />
              ))}
            </Group>
          </View>
        ))}
      </Page>
      {widget ? <Alert title={WIDGET_ALERT.title} body={WIDGET_ALERT.body} buttons={[{ text: 'Got it', onPress: () => setWidget(false) }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
