/**
 * Piece 2b, lane "settings" (LOC-767): the Settings landing and its pages,
 * Notification settings, Coaching reminders, Import, Debug log and the Privacy
 * policy, drawn in the stage 2 kit. Every string is the current screen's own
 * (source named at the top of each file in ./settings/). Settings sits in the
 * Coach stack (RootNavigator registers it there), so every frame carries the
 * Coach tab bar. Routes use the production names. Not drawn here:
 * CommunityPrivacy (Community lane), SettingsDietary and Credits (Nutrition
 * lane), SettingsWorkout and Snapshots (piece 2a): the rows link to them.
 * Sign out, Delete account and Withdraw consent confirms are drawn from
 * useAccountActions.js with the words unchanged (./settings/alerts.js).
 */
import Landing from './settings/Landing';
import Coaching from './settings/Coaching';
import { Display, Units } from './settings/Display';
import Data from './settings/Data';
import Privacy from './settings/Privacy';
import { Account, SignInMethods, SetNewPassword } from './settings/Account';
import Profile from './settings/Profile';
import { About, Faq } from './settings/About';
import { NotificationSettings, CoachingReminders } from './settings/Reminders';
import { Import, DebugLog, PrivacyPolicy } from './settings/Tools';

const frame = (id, title, covers, states, source, route, Component, params, more = {}) => ({
  id, title, covers, states, source, route, Component, params, tab: 'Coach', ...more,
});
const G = ['G'];
const GS = ['G', 'S'];

export const frames = [
  frame('settings-landing', 'Settings: six headings, every page one tap away', ['E8'], ['default'], 'SettingsScreen', 'SettingsScreen', Landing, {}, { flags: G }),
  frame('settings-coaching', 'Settings, Coaching: Calmer coaching, session readiness, tone, autonomy, Show the science', ['E8'], ['default'], 'SettingsCoachingScreen', 'SettingsCoaching', Coaching, {}, { flags: GS, sampleFree: true }),
  frame('settings-display', "Settings, Display: today's options (Appearance, Nutrients shown, Larger text, Higher contrast, Colour-blind safe palette, Reduce motion, Haptics)", ['E8'], ['default'], 'SettingsDisplayScreen', 'SettingsDisplay', Display, {}, { sampleFree: true }),
  frame('settings-units', 'Settings, Units: Body weight and Energy', ['E8'], ['default'], 'SettingsUnitsScreen', 'SettingsUnits', Units, {}, { sampleFree: true }),
  frame('settings-data', 'Settings, Your data: sync line, import, backup, restore a snapshot, export, videos, clear history', ['E8'], ['default'], 'SettingsDataScreen', 'SettingsData', Data, { sync: 'default' }, { flags: G }),
  frame('settings-privacy', 'Settings, Privacy and legal: sharing, App lock, Email, Health-data consent', ['E8'], ['default'], 'SettingsPrivacyScreen', 'SettingsPrivacy', Privacy, {}, { flags: GS, sampleFree: true }),
  frame('settings-privacy-withdraw-confirm', 'Withdraw health-data consent: the first of the two confirms, with the same device-only photos warning and Back up first', ['E8'], ['confirm'], 'SettingsPrivacyScreen', 'SettingsPrivacy', Privacy, { dialog: 'withdraw' }, { flags: GS }),
  frame('settings-account', 'Settings, Account: identity, Sign-in methods, Sign out, Delete account', ['E8'], ['default'], 'SettingsAccountScreen', 'SettingsAccount', Account, {}, { flags: GS }),
  frame('settings-account-sign-out-confirm', 'Sign out confirm (LOC-396 wording): "Sign out?", the photos kept only on this phone with their count, Back up first, Sign out and delete, Cancel', ['E8'], ['confirm'], 'SettingsAccountScreen', 'SettingsAccount', Account, { dialog: 'sign-out' }, { flags: GS }),
  frame('settings-account-sign-out-failed', "Sign out stopped: \"Couldn't sign out safely\" when local photo files could not be removed", ['E8'], ['confirm'], 'SettingsAccountScreen', 'SettingsAccount', Account, { dialog: 'sign-out-failed' }, { flags: GS }),
  frame('settings-account-delete-confirm', 'Delete account confirm, step one: "Delete account?" with the same device-only photos warning and Back up first', ['E8'], ['confirm'], 'SettingsAccountScreen', 'SettingsAccount', Account, { dialog: 'delete' }, { flags: GS }),
  frame('settings-account-delete-confirm-2', 'Delete account confirm, step two: "Are you sure?"', ['E8'], ['confirm'], 'SettingsAccountScreen', 'SettingsAccount', Account, { dialog: 'delete-2' }, { flags: GS }),
  frame('settings-sign-in-methods', 'Settings, Sign-in methods: ways to sign in, one on', ['E8'], ['default'], 'SettingsSignInMethodsScreen', 'SettingsSignInMethods', SignInMethods, {}, { flags: G, sampleFree: true }),
  frame('settings-new-password', 'Set a new password', ['E8'], ['default'], 'SetNewPasswordScreen', 'SetNewPassword', SetNewPassword, {}, { flags: G, sampleFree: true }),
  frame('settings-profile', 'Settings, Profile: picture, name, sex, height, age, diet', ['E8'], ['default'], 'SettingsProfileScreen', 'SettingsProfile', Profile, {}, { flags: GS }),
  frame('settings-about', 'Settings, Help and about', ['E8'], ['default'], 'SettingsAboutScreen', 'SettingsAbout', About, {}),
  frame('settings-faq', 'Help & FAQ: fourteen questions, each opens its answer', ['E8'], ['default'], 'SettingsFaqScreen', 'SettingsFaq', Faq, {}, { sampleFree: true }),
  frame('settings-notifications', 'Notification settings: training, getting started, Community, meals, quiet hours', ['E7'], ['default'], 'NotificationSettingsScreen', 'NotificationSettings', NotificationSettings, {}, { flags: G, sampleFree: true }),
  frame('settings-coaching-reminders', 'Coaching reminders: morning weight, weekly check-in, follow-up, planned meals', ['E7'], ['default'], 'CoachingRemindersScreen', 'CoachingReminders', CoachingReminders, {}, { flags: G, sampleFree: true }),
  frame('settings-import', 'Import history: Hevy and Strong instructions, Pick CSV file', ['E7'], ['default'], 'ImportScreen', 'Import', Import, {}, { flags: G, sampleFree: true }),
  frame('settings-debug-log', 'Debug logs: filters, Share, Sync diag, Clear, empty log', ['E7'], ['default'], 'DebugLogScreen', 'DebugLog', DebugLog, {}, { sampleFree: true }),
  frame('settings-privacy-policy', 'Privacy policy: every section, last updated 17 October 2026', ['E7'], ['default'], 'PrivacyPolicyScreen', 'PrivacyPolicy', PrivacyPolicy, {}, { flags: G, sampleFree: true }),
];

export const routes = {
  tabs: {},
  stack: {
    SettingsScreen: Landing, SettingsCoaching: Coaching, SettingsDisplay: Display, SettingsUnits: Units, SettingsData: Data,
    SettingsPrivacy: Privacy, SettingsAccount: Account, SettingsSignInMethods: SignInMethods, SetNewPassword,
    SettingsProfile: Profile, SettingsAbout: About, SettingsFaq: Faq, NotificationSettings, CoachingReminders,
    Import, DebugLog, PrivacyPolicy,
  },
  full: {},
};

export const journeys = [];
