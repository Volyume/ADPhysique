import { useState, useMemo } from 'react';
import { appAlert } from '../components/AppAlert';
import { View, StyleSheet, ScrollView, Platform } from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import { colors, fontSize, spacing, type, redesignTokens } from '../styles/theme';
import { designRole } from '../styles/designRole';
import useTheme from '../hooks/useTheme';
import Button from '../components/Button';
import Press from '../components/Press';
import { BackLink } from '../components/ScreenHeader';
import Icon from '../components/Icon';
import useAppStore from '../store/useAppStore';
import useAccountActions from '../hooks/useAccountActions';
import { getSupabaseClient } from '../lib/supabase';
import { logError, logInfo } from '../lib/errorLog';
import { isLocalDbEncrypted } from '../lib/database';
import { audit } from '../lib/observability';
import { touchTarget } from '../styles/layout';

/**
 * Article 9 health-data consent screen.
 *
 * Locked copy in docs/PRIVACY_CONSENT_LOCKED.md. Shown to every
 * signed-in user who hasn't yet granted explicit consent to Volyume
 * using their health and nutrition data. Blocks the rest of the app
 * until they tap "Agree and continue" under the agreement sentence.
 *
 * Founder decision 2026-12-23 (D257), seen on the emulator pass: "I don't
 * think I want a tick box and forcing users to scroll down and find it
 * [...] can't we have it so they can click Continue if they agree, without
 * forcing them to scroll down and find the box to allow the button?" The
 * tick box is gone. The agreement sentence and its button sit together in
 * the fixed footer, always on screen. The button's own words say "Agree",
 * so the tap is still an express statement of consent (Article 9(2)(a));
 * a bare "Continue" would not be. Nothing is recorded before that tap and
 * there is still no other way into the app.
 *
 * On consent: calls record_health_consent(true) on Supabase which
 * updates users_profile.health_data_consent AND appends a row to
 * consent_log (audit trail). Local AsyncStorage caches the result
 * so the gate doesn't query cloud on every boot.
 */

const CONSENT_KEY_PFX = '@volyume_health_consent_';

// Version of the on-screen consent text the user is shown. Pinned in the
// audit trail (Art 7(1) / EDPB: the record should capture which consent copy
// was presented, not just the app version). Bump this whenever the consent
// body copy changes, or the words on the control that gives consent do
// (2026-12-23: the tick box and "Continue" became "Agree and continue";
// 2026-12-25: the pregnancy and weight-loss medicine answers joined the list). PRIVACY_CONSENT_LOCKED.md prints this screen's copy
// verbatim under the same version stamp (reconciled 2026-08-10, FQ-5 item 2:
// the shipped screen is the canonical record). Version comparisons gate
// nothing at runtime - the stamp records which text was agreed to.
const CONSENT_VERSION = '2026-12-25';

export default function Article9ConsentScreen({ navigation }) {
  const { user, healthConsentGranted } = useAppStore(s => ({
    user: s.user,
    healthConsentGranted: s.healthConsentGranted,
  }));
  // CP-10 batch G lane 1 (2026-07-11): live theme (src/hooks/useTheme.js).
  // Colours only -- the consent gate logic, ordering and every word of the
  // locked copy below (docs/PRIVACY_CONSENT_LOCKED.md) are untouched, and no
  // style change here affects a touch target or the visibility of any
  // consent control.
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const [busy, setBusy] = useState(false);
  // OB-6 (audit 02): the quiet "What if I don't agree?" affordance below the
  // actions. Purely additive: the consent copy above is compliance-locked and
  // untouched, and the gate itself is not weakened, reordered or skippable.
  const [declineInfoOpen, setDeclineInfoOpen] = useState(false);
  const { signingOut, deletingAccount, handleSignOut, handleDeleteAccount } = useAccountActions();

  async function handleContinue() {
    if (busy) return;
    audit('consent.article9.continue.tap');
    setBusy(true);
    try {
      const sb = getSupabaseClient();
      if (!sb) throw new Error('Cloud client unavailable');
      // Make sure a profile row exists first. A brand-new account may not
      // have one yet, and record_health_consent is an UPDATE, so without the
      // row the consent audit write silently matches nothing. (This also
      // used to be what start_cascade needed; that call is gone with the
      // trial - see the note further down.)
      if (user?.id) {
        try {
          await sb.from('users_profile').upsert({ id: user.id }, { onConflict: 'id' });
        } catch (e) {
          logError('Article9.ensureProfileRow', e, { uid: user?.id });
        }
      }
      const { error } = await sb.rpc('record_health_consent', {
        _granted: true,
        _app_version: Application.nativeApplicationVersion ?? null,
        _platform: Platform.OS,
      });
      // The cloud RPC is the source of truth for the audit log, but
      // network failure or a missing RPC (cloud migration not yet
      // applied) must not strand the user on this screen. Local
      // consent is still recorded so they can proceed. The cloud
      // sync layer will reconcile when the RPC + connectivity are
      // both available; until then the local flag governs gating.
      if (error) {
        logError('Article9.consent.cloudFailed', error, { uid: user?.id });
        // Don't lose the audit evidence: queue the consent so the next sync
        // retries record_health_consent once the RPC + connectivity are both
        // available (founder decision 2026-06-18). The local flag below still
        // lets the user proceed now.
        try {
          // eslint-disable-next-line global-require
          const { queuePendingConsent } = require('../lib/consent/pendingConsent');
          queuePendingConsent({
            userId: user?.id ?? null,
            granted: true,
            appVersion: Application.nativeApplicationVersion ?? null,
            platform: Platform.OS,
            consentVersion: CONSENT_VERSION,
          }).catch(() => {});
        } catch (_) { /* tolerate */ }
      }
      if (user?.id) {
        await AsyncStorage.setItem(`${CONSENT_KEY_PFX}${user.id}`, 'true');
      }
      logInfo('Article9.consent.granted', `uid=${user?.id ?? 'unknown'}`, {
        cloudRecorded: !error,
      });
      // Funnel telemetry: the legal evidence row lives in consent_log
      // via record_health_consent; this event is the dashboard
      // counterpart so the consent rate can be tracked over time.
      if (user?.id) {
        try {
          // eslint-disable-next-line global-require
          const { track } = require('../lib/engineTelemetry');
          track(user.id, 'article9_consent_recorded', {
            granted: true,
            cloudRecorded: !error,
            consentVersion: CONSENT_VERSION,
            appVersion: Application.nativeApplicationVersion ?? null,
            platform: Platform.OS,
          }).catch(() => {});
        } catch (_) {}
      }
      // CONSENT NEVER STARTS A TRIAL (founder decision 2026-09-03, fully-free
      // product). Article 9 consent used to be the moment start_cascade
      // granted the 14-day trial, and a failed grant was queued for retry
      // (FQ-6.1). Volyume has no trial and no paywall now: every signed-in
      // user resolves to full access via src/lib/proGate.js
      // (FULL_ACCESS_FOR_ALL), so there is nothing to grant, nothing to
      // queue and nothing to catch up on. The consent record itself - the
      // cloud RPC, the fail-closed local flag, the pending-consent queue,
      // the article9_consent_recorded telemetry and the navigation below -
      // is unchanged; this screen remains the un-skippable health-data gate.
      healthConsentGranted?.();
      // F2 (audit SC-1): the sign-in cloud restore is consent-gated
      // (fail closed), so for a user who granted consent on THIS screen it
      // never ran. Kick one now that the store carries consent === true;
      // the runner's lock makes any overlapping trigger a harmless skip.
      if (user?.id) {
        try {
          // eslint-disable-next-line global-require
          const { syncAll } = require('../lib/sync');
          // eslint-disable-next-line global-require
          const store = require('../store/useAppStore').default;
          store.getState().markCloudSyncing?.();
          syncAll({ userId: user.id, localUserId: user.id, triggeredBy: 'manual' })
            .then(() => store.getState().markCloudSyncComplete?.())
            .catch((e2) => store.getState().markCloudSyncError?.(e2?.message));
        } catch (_) { /* the next foreground sync covers it */ }
      }
    } catch (e) {
      logError('Article9.consent.failed', e, { uid: user?.id });
      appAlert(
        'Could not save',
        'We could not record your consent. Check your connection and try again.',
      );
      setBusy(false);
    }
  }

  function openPrivacyPolicy() {
    // Show the policy in-app (native screen with its own BackHeader) instead of
    // bouncing to the system browser mid-consent.
    navigation?.navigate('PrivacyPolicy');
  }

  // HONEST STORAGE COPY (adversarial audit 2026-08-26, finding 10).
  //
  // This line sits inside the Article 9 consent gate, which is the one place in
  // the app where an inaccurate statement is legally load-bearing. It claimed
  // encrypted local storage unconditionally.
  //
  // The database does not always get to be encrypted. dbCrypto opens it
  // plaintext, deliberately and by design, when SQLCipher is unavailable, when
  // the key cannot be read, or when the plaintext-to-encrypted migration fails
  // (F-002) - because bricking the app or losing the user's training history
  // would be worse. That decision stands and is not changed here. What was
  // wrong is that isLocalDbEncrypted() was written to keep this copy honest and
  // had no callers at all, so the screen went on making a claim the app already
  // knew might be false.
  //
  // null means the database has not been opened yet, which is not the same as
  // "not encrypted": only an explicit false changes what the user is told.
  const dbEncrypted = isLocalDbEncrypted();
  const rowLabel = designRole('label', t.colors.textPrimary);
  // Both branches keep "Progress photo image files stay on this device"
  // contiguous on one line: privacyTruth.guard.test.js reads this file as text
  // and checks for that exact sentence, and splitting it across a concatenation
  // broke a privacy invariant that was doing its job.
  const PHOTO_SENTENCE = 'Progress photo image files stay on this device unless you choose to share or export them';
  const storageLine = dbEncrypted === false
    // eslint-disable-next-line max-len
    ? `On your phone, in this app's private storage. Your device could not set up the extra layer of encryption Volyume normally adds, so your data is protected by your device's own security rather than by that layer. ${PHOTO_SENTENCE}`
    : `On your phone, in encrypted local storage. ${PHOTO_SENTENCE}`;

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      {/* F-021 (owner decision 11 Dec 2026): a back arrow. There is no screen
          beneath this one, so it cannot go back into the app and it cannot skip
          the gate: it is the same exit as "What if I do not agree?" below, the
          existing sign-out (with its own confirmation). It calls no navigation
          function and records nothing. */}
      <View style={{ paddingHorizontal: t.screenPadding }}>
        <BackLink
          label="Back"
          spoken="Back to sign in. Signs you out so you can decide later."
          onPress={signingOut ? undefined : handleSignOut}
        />
      </View>
      <ScrollView style={styles.scrollArea} contentContainerStyle={[styles.scroll, { paddingHorizontal: t.screenPadding }]} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, live.title]}>Health and nutrition data consent</Text>

        {/* F-021: a plain one-line summary above the full wording. It is not
            part of the consent text (CONSENT_VERSION covers the words below);
            every claim in it is stated again, in full, further down. */}
        <View style={[styles.summaryPanel, live.summaryPanel]}>
          <Text style={[styles.summaryText, live.summaryText]}>
            In short: this lets Volyume use your health and food logs to coach you. Your photo files stay on this phone unless you share or export them, nothing is sold, and you can withdraw at any time. The full wording is below.
          </Text>
        </View>

        <Text style={[styles.body, live.body]}>
          Volyume uses your health and food logs to help guide training, nutrition, and recovery. Under UK and EU data law, we need your explicit consent to use this data.
        </Text>

        <Text style={[styles.subhead, live.subhead]}>What Volyume looks at:</Text>
        <BulletList items={[
          'Your weight and how it changes over time',
          'Your body fat percentage and lean mass when you enter them',
          'Everything you log to your food diary',
          'Your weekly check-ins, including energy, recovery, and how you feel',
          'The screening questions you answer about eating habits',
          'Whether you are pregnant or have recently given birth, if you choose to say',
          'Whether you take a prescribed weight-loss medicine, if you choose to say',
          'Progress photos you choose to take, plus photo quality, result confidence, leanness band, Volyume Score and progress change when you use photo analysis',
        ]} />

        <Text style={[styles.body, live.body]}>
          Volyume Score is a simple progress read, not a medical measure, DEXA scan, diagnosis, or medical advice. It may abstain or ask for a retake when photo quality is poor.
        </Text>

        {/* FQ-5 items 4+5 (D96, founder-approved wording): transmission is
            disclosed under a transmission heading, not inside the on-device
            reads list, and the blocks run looks-at, leaves-phone, never-do,
            safety check. Same sentences; grouping and order only. */}
        <Text style={[styles.subhead, live.subhead]}>What leaves your phone:</Text>
        <BulletList items={[
          'Anonymous measurement numbers from photo analysis (never the photos, never your name or account) to keep scoring accurate for every body type',
        ]} />

        <Text style={[styles.subhead, live.subhead]}>What we never do with it:</Text>
        <BulletList items={[
          'Never sell it',
          'Never share it with advertisers',
          'Never use your photos or health data for advertising or third-party model training',
        ]} />

        <Text style={[styles.subhead, live.subhead]}>A safety check that runs in the background:</Text>
        <Text style={[styles.body, live.body]}>
          Volyume checks your weight trend, energy, and food logs together for signs of under-fuelling or disordered eating. If a concerning pattern shows up, it pauses your calorie changes and points you to support.
        </Text>

        <Text style={[styles.subhead, live.subhead]}>Where it lives:</Text>
        <BulletList items={[
          storageLine,
          'In Supabase in the EU region for cloud-backed account data, with row-level security so only you and the team supporting your account can see it',
          'If you delete your account, cloud removal starts immediately, this device is wiped, and backup copies are purged within 30 days',
        ]} />

        {/* Art 7(3): the user must be informed of the right to withdraw BEFORE
            giving consent, and withdrawal must be as easy as giving it. */}
        <Text style={[styles.withdrawNote, live.withdrawNote]}>
          You can withdraw this consent at any time in Settings {'>'} Privacy and legal. Because Volyume cannot run health-data coaching without it, withdrawing means closing your account and deleting your data, the same as the choice below.
        </Text>

        {/* The two ways to read on or step away, as hairline rows on one panel. */}
        <View style={[styles.rowsPanel, live.rowsPanel]}>
          <Press
            label="Read the full privacy policy"
            accessibilityRole="link"
            onPress={openPrivacyPolicy}
            style={styles.panelRow}
          >
            <Icon name="document-text-outline" role="row" color={t.colors.textMuted} />
            <Text maxFontSizeMultiplier={rowLabel.maxFontSizeMultiplier} style={[rowLabel.style, styles.panelRowText]}>Read the full privacy policy</Text>
            <Icon name="chevron" role="inline" color={t.colors.textMuted} />
          </Press>

          {/* OB-6: a factual exit affordance for a hesitant user, whose only
              option used to be killing the app. One quiet row that expands a
              short explanation with a sign-out (and delete) route. Additive
              only: it rewords none of the locked consent copy above, and the
              gate stays un-skippable. */}
          <Press
            label="What if I do not agree?"
            onPress={() => {
              if (!declineInfoOpen) audit('consent.article9.declineInfo.open');
              setDeclineInfoOpen(v => !v);
            }}
            accessibilityState={{ expanded: declineInfoOpen }}
            style={[styles.panelRow, styles.panelRowRule]}
          >
            <Icon name="help-circle-outline" role="row" color={t.colors.textMuted} />
            <Text maxFontSizeMultiplier={rowLabel.maxFontSizeMultiplier} style={[rowLabel.style, styles.panelRowText]}>What if I do not agree?</Text>
            <Icon name={declineInfoOpen ? 'chevron-up' : 'chevron-down'} role="inline" color={t.colors.textMuted} />
          </Press>
        </View>

        {declineInfoOpen ? (
          <View style={[styles.declineBox, live.declineBox]}>
            <Text style={[styles.declineBody, live.declineBody]}>
              Without this consent, Volyume cannot process your health data, so the app cannot be used. Nothing is processed until you agree. Your options are to agree, sign out and decide later, or delete your account and any data already stored.
            </Text>
            <Button
              variant="secondary"
              icon="log-out-outline"
              title={signingOut ? 'Signing out...' : 'Sign out'}
              onPress={signingOut ? undefined : handleSignOut}
              disabled={signingOut}
              accessibilityLabel={signingOut ? 'Signing out' : 'Sign out'}
            />
            <Button
              variant="secondary"
              icon="trash-outline"
              title={deletingAccount ? 'Deleting account...' : 'Delete my account'}
              onPress={deletingAccount ? undefined : handleDeleteAccount}
              disabled={deletingAccount}
              accessibilityLabel={deletingAccount ? 'Deleting account' : 'Delete my account'}
            />
          </View>
        ) : null}
      </ScrollView>

      {/* The agreement and its button, in a fixed footer under the scroll area: on screen however long the
          consent text is, with nothing to find first (D257, 2026-12-23). The sentence is the consent statement,
          word for word as it was beside the tick box; the button under it is the act of agreeing. Nothing is
          recorded until the tap, and there is still no way past this screen (the back arrow above is the
          sign-out exit, not a route into the app). */}
      <View style={[styles.footer, live.footer, { paddingHorizontal: t.screenPadding }]}>
        <Text style={[styles.agreement, live.agreement]}>
          I agree to Volyume using my health and nutrition data to coach me.
        </Text>
        <Button
          variant="emphatic"
          title="Agree and continue"
          onPress={handleContinue}
          // While the consent is being saved the shared working state shows (a spinner, not pressable).
          loading={busy}
          // Spoken with the statement: someone who lands on the button by touch hears what they are agreeing to.
          accessibilityLabel={busy ? 'Saving' : 'Agree and continue. I agree to Volyume using my health and nutrition data to coach me.'}
        />
      </View>
    </SafeAreaView>
  );
}

// CP-10 batch G lane 1 (2026-07-11): BulletList is a sibling function-
// component scope (not prop-drilled `live`/`t` from Article9ConsentScreen),
// so its own useTheme() call is cleaner than threading two extra props
// through every call site. Same shared buildLiveStyles(t) as the screen.
function BulletList({ items }) {
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  return (
    <View style={styles.bullets}>
      {items.map((text, i) => (
        <View key={i} style={styles.bulletRow}>
          <Text style={[styles.bulletDot, live.bulletDot]}>-</Text>
          <Text verbatim style={[styles.bulletText, live.bulletText]}>{text}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.md },
  title: {
    ...type.h3,
    color: colors.textPrimary,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  body: {
    ...type.body,
    color: colors.textSecondary,
  },
  subhead: {
    ...type.bodyStrong,
    color: colors.textPrimary,
    marginTop: spacing.md,
  },
  bullets: { gap: spacing.xs, marginLeft: spacing.xs },
  bulletRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  bulletDot: {
    color: colors.primary,
    fontSize: fontSize.md,
    lineHeight: 22,
    // A column as wide as the glyph, never narrower: at the phone's largest
    // text size the dash outgrows a fixed 12 and ran 3 px past its box
    // (clip check, LOC-742 Step 10). 12 stays the floor at normal size.
    minWidth: 12,
    flexShrink: 0,
  },
  bulletText: {
    ...type.bodySm,
    flex: 1,
    color: colors.textSecondary,
  },
  scrollArea: { flex: 1 },
  // Design audit 2026-12-19 (round 2, layout only): the kit panel, inset 16 and radius 12, as every other panel.
  summaryPanel: {
    padding: spacing.lg,
    borderRadius: redesignTokens.round.panel,
    backgroundColor: colors.surface,
  },
  summaryText: {
    ...type.bodySm,
    color: colors.textPrimary,
  },
  // The consent statement above its button, in the footer.
  agreement: {
    ...type.bodySm,
    color: colors.textPrimary,
  },
  withdrawNote: {
    ...type.bodySm,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  // One borderless panel holding the two hairline rows (policy, decline help).
  rowsPanel: {
    marginTop: spacing.sm,
    borderRadius: redesignTokens.round.panel,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  panelRow: {
    minHeight: touchTarget.minimum + spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  panelRowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: redesignTokens.color.lineInPanel },
  panelRowText: { flex: 1 },
  // The decline help: a panel of its own, its words then two shared buttons.
  declineBox: {
    backgroundColor: colors.surface,
    borderRadius: redesignTokens.round.panel,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  declineBody: {
    ...type.bodySm,
    color: colors.textSecondary,
  },
  footer: {
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.md,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: redesignTokens.color.lineInPanel,
  },
});

// CP-10 batch G lane 1 (2026-07-11): the frozen `styles` block above stays
// byte-identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, so the
// screen carries no static island under a live theme toggle. Pure layout
// keys (flex/padding/gap/margin/borderRadius/borderWidth/minHeight/opacity,
// no token) are correctly omitted. The consent gate logic, ordering and
// every word of the locked copy (docs/PRIVACY_CONSENT_LOCKED.md) are
// untouched -- colours only.
function buildLiveStyles(t) {
  // Light panel recipe (Card.js): the quiet 1 px edge, taken out of the 16 inset; width is 0 in dark.
  const edge = { borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge };
  return {
    safe: { backgroundColor: t.colors.background },
    title: { ...t.type.h3, color: t.colors.textPrimary },
    body: { ...t.type.body, color: t.colors.textSecondary },
    subhead: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    bulletDot: { color: t.colors.primary, fontSize: t.fontSize.md },
    bulletText: { ...t.type.bodySm, color: t.colors.textSecondary },
    withdrawNote: { ...t.type.bodySm, color: t.colors.textMuted },
    agreement: { ...t.type.bodySm, color: t.colors.textPrimary },
    summaryPanel: { backgroundColor: t.colors.surface, ...edge, padding: spacing.lg - edge.borderWidth },
    summaryText: { ...t.type.bodySm, color: t.colors.textPrimary },
    rowsPanel: { backgroundColor: t.colors.surface, ...edge },
    declineBox: { backgroundColor: t.colors.surface, ...edge, padding: spacing.lg - edge.borderWidth },
    declineBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    footer: { backgroundColor: t.colors.background },
  };
}
