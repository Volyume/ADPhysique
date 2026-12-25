import { View, StyleSheet, Share, Platform, Linking } from 'react-native';
import Text from '../components/Text';
import Constants from 'expo-constants';
import * as Clipboard from 'expo-clipboard';
import { spacing } from '../styles/theme';
import { designRole } from '../styles/designRole';
import Press from '../components/Press';
import useTheme from '../hooks/useTheme';
import { useFeedback } from '../components/FeedbackSheet';
import { useToast } from '../components/Toast';
import { SettingsPage, SettingRow, settingsStyles, useSettingsStyles } from '../components/SettingsPrimitives';
import { TAGLINE, SUPPORT_EMAIL } from '../lib/brand';

// Help & about: FAQ, feedback, email, store rating, credits, and the build footer.
//
// EP-21/P-09 (docs audit 2026-07-12, lead ruling D-EP21): in a production
// build the version row must not advertise DebugLog at all -- the old
// accessibility label literally said "press and hold for debug logs", which
// made the app look like a test build and pointed every screen-reader user
// at sync diagnostics, crash traces and raw log entries. DebugLog stays
// reachable for support, but ONLY via an unadvertised, deliberate gesture:
// 7 taps on the version VALUE within 3 seconds (Android "build number"
// dev-options style -- see handleVersionTap below). The long-press path
// still exists but only in __DEV__, purely as a developer convenience.
const DEBUG_TAP_COUNT = 7;
const DEBUG_TAP_WINDOW_MS = 3000;
// Module-level (not component state/useRef): this is a support gesture, not
// render-affecting UI state, and a plain module variable avoids the
// SettingsFaqScreen.test.js jest.resetModules() + dynamic require() pitfall
// documented in that file (a hook picks up a second, freshly-required React
// copy whose dispatcher was never set, throwing "Cannot read properties of
// null (reading 'useRef')"). Matches the existing module-level mutable
// state precedent in src/lib/sync/runner.js.
let debugTapTimestamps = [];
// Pending debounced share (see the version-row onPress). Module-level for the
// same reason as debugTapTimestamps above.
let debugShareTimer = null;

/** A blank message to support in the phone's mail app; with no mail app, the address is copied instead. */
async function emailSupport(toast) {
  try {
    await Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Volyume help')}`);
  } catch (_) {
    try {
      await Clipboard.setStringAsync(SUPPORT_EMAIL);
      toast?.show(`Could not open your mail app. Address copied: ${SUPPORT_EMAIL}`);
    } catch (__) {
      toast?.show(`Could not open your mail app. You can write to ${SUPPORT_EMAIL}.`, { variant: 'error' });
    }
  }
}

export default function SettingsAboutScreen({ navigation }) {
  const feedback = useFeedback();
  const toast = useToast();
  // CP-10 stage 3: live theme (src/hooks/useTheme.js) so this screen's own
  // footer text/version and the shared section card follow a theme change.
  const t = useTheme();
  const live = useSettingsStyles();
  // Design-system check (LOC-870): the app name, version and tagline read the
  // approved type roles, not literal sizes and weights.
  const nameRole = designRole('pageTitle', t.colors.textPrimary);
  const versionRole = designRole('detail', t.colors.textMuted);

  return (
    <SettingsPage title="Help and about">
      <View style={[settingsStyles.section, live.section]}>
        <SettingRow
          icon="help-circle-outline"
          label="Help and FAQ"
          sub="Common questions, answered offline"
          onPress={() => navigation.navigate('SettingsFaq')}
        />
        <SettingRow
          icon="chatbubble-ellipses-outline"
          label="Send feedback"
          sub="Tell Volyume how it is going. Adding a note is optional."
          onPress={() => feedback?.open({ trigger: 'settings' })}
        />
        <SettingRow
          icon="mail-outline"
          label="Email us"
          sub="Write to the Volyume team"
          onPress={() => emailSupport(toast)}
        />
        <SettingRow
          icon="star-outline"
          label="Rate Volyume"
          sub="A rating helps other lifters find it"
          onPress={() => {
            // Founder 2026-07-09: this row previously tried the in-app review
            // sheet first, but Google's API is allowed to silently decline
            // (quota, eligibility, or any build not installed via the Play
            // Store), which made the row do nothing at all. The in-app sheet
            // is for unprompted organic moments (src/lib/storeReview.js); an
            // explicit "Rate Volyume" tap goes straight to the store page.
            // Platform-specific: iOS must never open a Play URL (it lands on
            // a dead page); send it to the App Store review deep link,
            // falling back to the https App Store URL.
            if (Platform.OS === 'ios') {
              const APPLE_APP_ID = '6777083702';
              const appStore = `apps.apple.com/app/id${APPLE_APP_ID}?action=write-review`;
              Linking.openURL(`itms-apps://${appStore}`).catch(() => Linking.openURL(`https://${appStore}`).catch(() => {}));
              return;
            }
            const pkg = Constants.expoConfig?.android?.package || 'app.volyume';
            const web = `https://play.google.com/store/apps/details?id=${pkg}`;
            Linking.openURL(`market://details?id=${pkg}`).catch(() => Linking.openURL(web).catch(() => {}));
          }}
        />
        <SettingRow
          icon="information-circle-outline"
          label="Credits"
          sub="Open Food Facts, CoFID, USDA attribution"
          onPress={() => navigation.navigate('Credits')}
        />
      </View>

      <View style={styles.about}>
        <View style={styles.appNameRow}>
          <Text maxFontSizeMultiplier={nameRole.maxFontSizeMultiplier} style={nameRole.style}>Volyume</Text>
        </View>
        <Press
          visual={20}
          onPress={() => {
            // EP-21/P-09: count taps on the version value first. 7 taps
            // inside DEBUG_TAP_WINDOW_MS reaches DebugLog (support-only,
            // never advertised in copy or accessibility). Anything short of
            // that falls through to the normal, advertised action: sharing
            // the build identifier. No expo-clipboard dependency exists in
            // this codebase, so this keeps the pre-existing share action as
            // the production tap affordance rather than a true "copy"
            // (flagged to the founder; see the handover report).
            const now = Date.now();
            const recent = debugTapTimestamps.filter(ts => now - ts < DEBUG_TAP_WINDOW_MS);
            recent.push(now);
            debugTapTimestamps = recent;
            if (recent.length >= DEBUG_TAP_COUNT) {
              debugTapTimestamps = [];
              if (debugShareTimer) { clearTimeout(debugShareTimer); debugShareTimer = null; }
              navigation.navigate('DebugLog');
              return;
            }
            // Defer the share by a beat. Firing it synchronously would open
            // the native share sheet on the FIRST tap, and that modal then
            // swallows taps 2-7 -- making the support gesture unreachable at
            // any normal tapping speed. Debouncing means a rapid 7-tap run
            // keeps cancelling the pending share and only ever navigates,
            // while a lone tap still shares (just a beat later).
            // The identifier is built now, at the tap, so the timer below
            // does nothing but share it.
            const v = Constants.expoConfig?.version ?? '1.2.0';
            // C7 release audit F-6: the config buildNumber is INERT on
            // iOS (EAS appVersionSource=remote governs real builds) and
            // was ~4 versions stale here. nativeBuildVersion is the
            // build the user is actually running, on both platforms.
            let Application = null;
            // eslint-disable-next-line global-require
            try { Application = require('expo-application'); } catch (_) { /* fall back to config */ }
            const code = Application?.nativeBuildVersion
              ?? (Platform.OS === 'ios'
                ? Constants.expoConfig?.ios?.buildNumber
                : Constants.expoConfig?.android?.versionCode);
            const env = __DEV__ ? 'dev' : 'release';
            const id = `Volyume v${v} (${Platform.OS} ${code ?? '?'}, ${env})`;
            if (debugShareTimer) clearTimeout(debugShareTimer);
            debugShareTimer = setTimeout(() => {
              debugShareTimer = null;
              // Gone from this screen inside the beat (back, or on to another
              // page): no share sheet over wherever the person is now. Asked
              // of the navigator rather than held in a hook, for the reason
              // given above debugTapTimestamps.
              if (typeof navigation?.isFocused === 'function' && !navigation.isFocused()) return;
              Share.share({ message: id }).catch(() => {});
            }, 400);
          }}
          onLongPress={__DEV__ ? () => navigation.navigate('DebugLog') : undefined}
          delayLongPress={600}
          label="App version. Tap to share the build identifier."
        >
          <Text maxFontSizeMultiplier={versionRole.maxFontSizeMultiplier} style={versionRole.style}>
            v{Constants.expoConfig?.version ?? '1.2.0'}
            {' '}
            ({Platform.OS === 'ios'
              ? Constants.expoConfig?.ios?.buildNumber
              : Constants.expoConfig?.android?.versionCode})
          </Text>
        </Press>
        <Text maxFontSizeMultiplier={versionRole.maxFontSizeMultiplier} style={versionRole.style}>{TAGLINE}</Text>
      </View>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  about: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
  },
  appNameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
