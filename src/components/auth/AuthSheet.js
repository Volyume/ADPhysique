import { useState, useRef, useEffect } from 'react';
import { View, StyleSheet, Linking } from 'react-native';
import Text from '../Text';
import DismissButton from '../DismissButton';
import Icon from '../Icon';
import Press from '../Press';
import { colors, fontSize, radius, spacing, type } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import BottomSheet from '../BottomSheet';
import OAuthButtons, { ACCOUNT_LABEL_CAP } from './OAuthButtons';
import TextField from '../TextField';
import Button from '../Button';
import ButtonPair from '../ButtonPair';
import PrivacyPolicyBody from '../PrivacyPolicyBody';
import { signInWithGoogle, signInWithApple, signInWithEmail, signUpWithEmail, resendSignupEmail, resetPassword } from '../../lib/supabase';
import openMailApp from '../../lib/openMailApp';
import { audit } from '../../lib/observability';
import { useToast } from '../Toast';
import { authErrorMessage, isDuplicateSignup, isNetworkFailure, isInvalidEmailError, looksLikeEmail, AUTH_COPY } from '../../lib/authErrorCopy';
import { touchTarget } from '../../styles/layout';
import { MEMBER_EMAIL_SIGNUP_NOTICE } from '../../lib/memberEmail/copy';
import { noteSignInIntent } from '../../lib/signInIntent';

const TERMS_URL = 'https://volyume.app/terms/';


// AuthSheet (D145, third pass, founder direction 2026-09-04): the account
// step is a bottom sheet over the approved Welcome screen, not a route of
// its own. Welcome sells; this converts. It holds ONLY the task: a compact
// heading, one line, the provider button, email, the mode switch and the
// policy link. No mark, no artwork, no second pitch. The email form opens
// inside the same sheet with a way back to the options. Every handler
// below is the former LoginScreen's, moved verbatim: any session it makes
// (OAuth or email) is picked up by RootNavigator's onAuthStateChange
// exactly as before. Log keys keep the LoginScreen.* names so Sentry
// history stays continuous.
export default function AuthSheet({ visible, initialMode = 'signup', onClose }) {
  // Sign in with Apple/Google, PLUS an email + password option (founder
  // 2026-07-21, for App Review demo accounts and users who prefer email). The
  // account type makes no difference downstream: any Supabase session (OAuth or
  // email) is picked up by RootNavigator's onAuthStateChange, which drives all
  // new-account routing (restoreSessionFromCloud + refreshTierFromCloud),
  // cross-user wipe, and the Article 9 consent gate identically. No anonymous
  // mode (IDENTITY_AND_OWNERSHIP_LOCKED.md rule 1).
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const oauthInFlightRef = useRef(false);
  // Email + password form state. `mode` toggles the same form between signing
  // in to an existing account and creating a new one.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // E-1 (D96): Welcome's hero CTA can open this screen straight into
  // create-account mode, passing { intent: 'pro_signup' } (the param name
  // stays; the app has no Pro tier any more, only the "open in create-account
  // mode" behaviour it carries). The form used to open in sign-in mode
  // regardless, so a brand-new user typed a new password into a button that
  // said "Sign in" and was told their details were wrong for an account that
  // did not exist yet. Reading the param makes the CTA land on the form it
  // promised; "Already have an account?" navigates without it and still
  // opens sign-in. The toggle below switches either way, as before.
  const [emailMode, setEmailMode] = useState(initialMode);
  // The email + password fields sit behind a "Continue with email" secondary
  // button in create-account mode (a lightweight, OAuth-first account step);
  // sign-in mode keeps them visible immediately, since a returning user
  // already knows what they want. Switching mode re-collapses into create-
  // account's default and always re-opens for sign-in.
  const [emailFormOpen, setEmailFormOpen] = useState(emailMode !== 'signup');
  const [emailSubmitting, setEmailSubmitting] = useState(false);
  // E-8 / E-2 / E-3 (D96): outcomes the user has to ACT on (confirm your
  // email, this address already has an account, we have sent a reset link)
  // lived in a toast that was long gone by the time they came back from
  // their inbox, leaving a bare form with no memory of what happened. They
  // persist here instead, on the form, dismissible. Transient failures keep
  // the toast.
  const [notice, setNotice] = useState(null); // { text } | null
  // F-456 (LOC-872): after an email sign-up that needs confirming, the form
  // stays in sign-in mode (the next thing the person does is sign in), but the
  // sheet must not greet someone who has just made an account with "Welcome
  // back". This flag gives that one state its own heading. It never changes
  // the mode, and it clears on any mode switch and on every fresh open.
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [resetSubmitting, setResetSubmitting] = useState(false);
  // A5 (pre-release sweep 2026-07-27): the password field had no show/hide
  // toggle. The sheet draws it here, fix-in-place per the blast-radius ruling
  // (the old unused shared email and password fields component was deleted, LOC-874).
  const [showPassword, setShowPassword] = useState(false);
  // F-027: the sheet has two pages. 'policy' shows the privacy policy inside the
  // same sheet, so reading it never closes the sheet or loses what was typed:
  // email, password, mode and the open email form all live up here, not in the
  // form's own children, and the form page comes back exactly as it was left.
  const [page, setPage] = useState('form'); // 'form' | 'policy'
  // A1 (UX audit, 2026-12-23): a missing field is marked where it is, with the
  // words under it, not only in a toast. Cleared as soon as the person types.
  const [emailError, setEmailError] = useState(null);
  const [passwordError, setPasswordError] = useState(null);
  const passwordRef = useRef(null);
  // CP-10 batch F (2026-07-11): live theme (src/hooks/useTheme.js). This
  // screen never renders a FlatList/FlashList/SectionList row (a single
  // ScrollView), so an unmemoised call matches AddCustomFoodScreen's own
  // precedent (batch D).
  const t = useTheme();
  const live = buildLiveStyles(t);

  // Each open starts clean in the mode the caller asked for: Welcome's Get
  // started opens create-account with the fields collapsed; its Sign in
  // opens sign-in with the fields visible.
  useEffect(() => {
    if (!visible) return;
    setEmailMode(initialMode);
    setEmailFormOpen(initialMode !== 'signup');
    setNotice(null);
    setAwaitingConfirmation(false);
    setShowPassword(false);
    setEmailError(null);
    setPasswordError(null);
    setPage('form');
  }, [visible, initialMode]);

  async function handleOAuth(provider) {
    // VOLYUME-2B: under Fabric the native Apple button can fire onPress twice
    // per tap, so two authorization requests raced -- the second always died
    // with Apple error 1000 and logged a sign-in error against every
    // successful sign-in. A ref is synchronous where `loading` state is not,
    // so the duplicate invocation exits before it touches anything.
    if (oauthInFlightRef.current) return;
    oauthInFlightRef.current = true;
    audit('auth.signin.attempt', { method: provider });
    noteSignInIntent(emailMode);
    // Disable both buttons while the OAuth dialog is up. The actual sign-in
    // completion is handled by RootNavigator's onAuthStateChange listener
    // once the deep-link redirect comes back into App.js.
    const { logInfo, logError } = require('../../lib/errorLog');
    logInfo('LoginScreen.oauth.begin', `provider=${provider}`);
    setLoading(true);
    try {
      const fn = provider === 'google' ? signInWithGoogle : signInWithApple;
      const result = await fn();
      if (result?.cancelled) {
        // A7: a cancelled OAuth dialog (user backed out) used to fall into
        // the silent else below with no feedback at all.
        logInfo('LoginScreen.oauth.cancelled', `provider=${provider}`);
        toast.show('Sign-in was cancelled.', { variant: 'info' });
      } else if (result?.error) {
        // Re-triage 2026-08-01 (VOLYUME-2B residue): apple_device_state is a
        // KNOWN device condition (iCloud not signed in / Apple ID needs
        // attention) with its own remedy toast below - the user is told exactly
        // what to do and nothing in our code failed. Logging it as an error
        // kept a diagnosed, handled state open in Sentry. Real provider
        // failures keep the error level.
        // Sentry VOLYUME-3K: Google Play services failing on the phone
        // (google_device_state) is the same kind of known device condition.
        if (result.error.code === 'apple_device_state' || result.error.code === 'google_device_state') {
          logInfo('LoginScreen.oauth.deviceState', `provider=${provider}`, { code: result.error.code });
        } else {
          logError('LoginScreen.oauth.providerError', result.error, { provider });
        }
        // FR-2: never show raw provider/SDK error text at the user's very
        // first touchpoint. The real error is already captured above by
        // logError; the user only ever sees one calm fallback sentence
        // (same fix pattern as L01-B35).
        // VOLYUME-18 (2026-07-12): Apple's error 1000 means the device
        // could not complete the request (usually iCloud sign-in state),
        // so retrying alone never helps. Show the actual remedy, still in
        // our own calm words, never the raw SDK text.
        // E-5 (D96): a connection failure is not a mystery. authErrorCopy
        // names connectivity when the provider's message is network-shaped
        // and falls back to the same calm sentence otherwise, so the raw
        // SDK text still never reaches the user.
        if (result.error.code === 'apple_device_state') {
          toast.show('Apple could not finish sign-in. Check you are signed in to iCloud in your phone Settings, then try again.', { variant: 'error' });
        } else if (result.error.code === 'google_device_state') {
          toast.show('Google could not finish sign-in on this phone. Try again, or sign in with your email instead.', { variant: 'error' });
        } else {
          toast.show(authErrorMessage(result.error), { variant: 'error' });
        }
      } else {
        // Success is fully driven by onAuthStateChange, log so the
        // upstream SIGNED_IN event can be correlated to this initiation.
        logInfo('LoginScreen.oauth.dialogReturned', `provider=${provider}, awaiting SIGNED_IN`);
      }
    } catch (e) {
      logError('LoginScreen.oauth.threw', e, { provider });
      // EP-18/UI-07: a thrown exception (native-bridge failure, browser-
      // launch failure, malformed config) used to leave the button dimming
      // then quietly returning to idle with no explanation, at the app's
      // very first touchpoint. Show the same calm fallback sentence as the
      // resolved-error branch above (same fix pattern as ProUpgradeScreen's
      // oauth.threw catch). E-5: a thrown network error names connectivity.
      toast.show(authErrorMessage(e), { variant: 'error' });
    } finally {
      oauthInFlightRef.current = false;
      setLoading(false);
    }
  }

  async function handleEmailAuth() {
    const e = email.trim();
    if (!e || !password) {
      const words = 'Enter your email and password.';
      setEmailError(e ? null : words);
      setPasswordError(e ? words : null);
      return;
    }
    // A new account only: an address no confirmation email could reach is caught here, on the Email field, before
    // anything is sent. The provider accepts it, and the person would wait for an email that never comes.
    if (emailMode === 'signup' && !looksLikeEmail(e)) {
      setEmailError(AUTH_COPY.invalidEmail);
      setPasswordError(null);
      return;
    }
    setEmailError(null);
    setPasswordError(null);
    audit('auth.signin.attempt', { method: emailMode === 'signup' ? 'email_signup' : 'email' });
    noteSignInIntent(emailMode);
    const { logInfo, logError } = require('../../lib/errorLog');
    logInfo('LoginScreen.email.begin', `mode=${emailMode}`);
    // A mistyped password is ordinary use, not a defect (2026-09-06, Sentry
    // VOLYUME-2Z): 13 events of "AuthApiError: Invalid login credentials"
    // arrived as ERRORS from the line below. Supabase answers a wrong
    // email/password pair with exactly this 400, so it is logged at info --
    // still in the ring buffer (Settings -> Debug logs) and still on the
    // Sentry breadcrumb trail for any real error that follows, just not an
    // issue of its own. Every OTHER provider error keeps its error level, and
    // what the user sees is unchanged either way.
    const isBadCredentials = (err) => err?.status === 400
      && /invalid login credentials/i.test(String(err?.message ?? ''));
    // Re-triage 2026-09-08: the SAME "not a defect" reasoning applies to two
    // more provider errors this scope still logged as ERRORS, both reusing
    // the SAME issue bucket VOLYUME-2Z once the credentials case was fixed.
    // Narrow match on purpose (not authErrorCopy's broader /confirm/i,
    // which also matches unrelated text) - only the exact Supabase string
    // for an unconfirmed email downgrades here.
    const isUnconfirmedEmail = (err) => /email not confirmed/i.test(String(err?.message ?? ''));
    setEmailSubmitting(true);
    setNotice(null);
    try {
      const fn = emailMode === 'signup' ? signUpWithEmail : signInWithEmail;
      const { data, error } = await fn(e, password);
      if (error) {
        const msg = authErrorMessage(error);
        if (emailMode === 'signup' && msg === AUTH_COPY.duplicate && !(error.status >= 500)) {
          // VOLYUME-3X: a known account is an expected sign-up response.
          logInfo('LoginScreen.email.providerError', 'duplicate signup', { mode: emailMode });
        } else if (isBadCredentials(error)) {
          logInfo('LoginScreen.email.providerError', 'invalid login credentials', { mode: emailMode });
        } else if (isUnconfirmedEmail(error)) {
          // Sentry VOLYUME-2Z (regrouped): the person has not clicked their
          // confirmation link yet - a real, expected account state, not a
          // bug. authErrorMessage already shows them AUTH_COPY.unconfirmed
          // below either way.
          logInfo('LoginScreen.email.providerError', 'email not confirmed', { mode: emailMode });
        } else if (isInvalidEmailError(error)) {
          // Sentry VOLYUME-2Z (2026-10-17): the address's format was refused,
          // a typing slip. authErrorMessage shows AUTH_COPY.invalidEmail.
          logInfo('LoginScreen.email.providerError', 'invalid email format', { mode: emailMode });
        } else if (isNetworkFailure(error)) {
          // Sentry VOLYUME-31: the device's connection, not the app.
          // authErrorMessage already shows AUTH_COPY.network below either way.
          logInfo('LoginScreen.email.providerError', 'network failure', { mode: emailMode });
        } else {
          logError('LoginScreen.email.providerError', error, { mode: emailMode });
        }
        // Calm, plain wording (never the raw SDK string) mapped from the
        // common Supabase auth errors; anything else gets the safe fallback.
        // The mapping moved to lib/authErrorCopy so the network case (E-5)
        // and the duplicate case (E-2) read the same everywhere.
        if (msg === AUTH_COPY.duplicate) {
          // The account exists: this is guidance to act on, not a blip, so it
          // stays on screen beside the form it applies to.
          setNotice({ text: AUTH_COPY.duplicate });
          setEmailMode('signin');
          return;
        }
        toast.show(msg, { variant: 'error' });
        return;
      }
      // Sign-up with email confirmation ON returns a user but no session yet.
      if (emailMode === 'signup' && data?.user && !data?.session) {
        // E-2 (D96): with enumeration protection on, an EXISTING address comes
        // back through this same branch (user, no session, empty identities)
        // and Supabase sends no email at all. Promising a confirmation here
        // left returning users waiting for mail that never arrives, so the
        // duplicate signal gets the honest "sign in instead" guidance.
        if (isDuplicateSignup(data)) {
          logInfo('LoginScreen.email.duplicateAddress', 'signup returned an existing identity');
          setNotice({ text: AUTH_COPY.duplicate });
          setEmailMode('signin');
          return;
        }
        setNotice({ text: AUTH_COPY.unconfirmed, confirm: true });
        setEmailMode('signin');
        setAwaitingConfirmation(true);
        return;
      }
      // A session is present: RootNavigator's onAuthStateChange takes over and
      // routes exactly as it does for an OAuth sign-in.
      logInfo('LoginScreen.email.sessionReturned', `mode=${emailMode}, awaiting SIGNED_IN`);
      // The address, said back once: with no confirmation email a typing slip would otherwise go unseen.
      // The consent screen comes next, and its Back signs out.
      if (emailMode === 'signup' && data?.session) {
        toast.show(`Account created for ${e}. If that is not your email, tap Back and start again.`, { variant: 'success', duration: 8000 });
      }
    } catch (err) {
      logError('LoginScreen.email.threw', err, { mode: emailMode });
      toast.show(authErrorMessage(err), { variant: 'error' });
    } finally {
      setEmailSubmitting(false);
    }
  }

  // F-025: the confirmation notice's two actions. Open mail takes the person
  // to their inbox; Send again re-sends the link (30 second wait between sends,
  // so the button cannot be used to flood an inbox).
  const [resendWaitUntil, setResendWaitUntil] = useState(0);
  const [resending, setResending] = useState(false);
  // A2: during the wait the control is off and says so, never a silent no-op.
  const resendWaiting = resendWaitUntil > 0;
  useEffect(() => {
    if (!resendWaitUntil) return undefined;
    const id = setTimeout(() => setResendWaitUntil(0), Math.max(0, resendWaitUntil - Date.now()));
    return () => clearTimeout(id);
  }, [resendWaitUntil]);
  async function handleOpenMail() {
    audit('auth.confirm.openMail.tap');
    const opened = await openMailApp();
    if (!opened) toast.show('Open your mail app to find the message.', { variant: 'info' });
  }
  async function handleResendConfirmation() {
    const e = email.trim();
    if (!e || resending || Date.now() < resendWaitUntil) return;
    audit('auth.confirm.resend.tap');
    setResending(true);
    try {
      const { error } = await resendSignupEmail(e);
      if (error) {
        toast.show(authErrorMessage(error), { variant: 'error' });
        return;
      }
      setResendWaitUntil(Date.now() + 30000);
      toast.show('Sent again. Check your inbox and your spam folder.', { variant: 'success' });
    } catch (err) {
      // eslint-disable-next-line global-require
      require('../../lib/errorLog').logError('LoginScreen.email.resend', err, {});
      toast.show(authErrorMessage(err), { variant: 'error' });
    } finally {
      setResending(false);
    }
  }

  // E-3 (D96): there was no password reset anywhere in the app. resetPassword()
  // existed in lib/supabase and nothing called it, so an email/password user
  // who forgot their password on day 2 had no route back to the only identity
  // the app allows (no anonymous mode, IDENTITY_AND_OWNERSHIP_LOCKED.md). This
  // is the request half only: Supabase mails the recovery link, the link comes
  // back through the existing volyume:// deep-link handler in App.js, and no
  // new screen, dependency or linking config is involved.
  async function handleForgotPassword() {
    const e = email.trim();
    if (!e) {
      setEmailError('Enter your email above first, then tap Forgot password.');
      return;
    }
    const { logInfo, logError } = require('../../lib/errorLog');
    logInfo('LoginScreen.reset.begin', 'password reset requested');
    setResetSubmitting(true);
    setNotice(null);
    try {
      const { error } = await resetPassword(e);
      if (error) {
        logError('LoginScreen.reset.providerError', error, {});
        toast.show(authErrorMessage(error), { variant: 'error' });
        return;
      }
      // Deliberately conditional: Supabase answers a reset for an unknown
      // address exactly as it answers a known one (enumeration protection),
      // so promising "we have sent you an email" would be a claim we cannot
      // make. Same honesty as the duplicate-signup wording above.
      setNotice({
        text: 'If that email has an account, we have sent a link to get back in. Open it on this phone, then come back here. If it is not in your inbox, look in your spam or junk folder.',
      });
    } catch (err) {
      logError('LoginScreen.reset.threw', err, {});
      toast.show(authErrorMessage(err), { variant: 'error' });
    } finally {
      setResetSubmitting(false);
    }
  }

  // Switching mode also resets the collapse: signup starts collapsed behind
  // "Continue with email" every time it is entered, sign-in is always open.
  function switchEmailMode(next) {
    setEmailMode(next);
    setEmailError(null);
    setPasswordError(null);
    setEmailFormOpen(next !== 'signup');
    setAwaitingConfirmation(false);
  }

  const fieldsOpen = emailMode === 'signin' || emailFormOpen;

  // F-027: the policy is a second page of this sheet (the sheet is a portal
  // above the navigator, so a pushed screen could not sit over it, and closing
  // it to navigate threw the open form away). Nothing is closed or navigated.
  function openPolicy() {
    setPage('policy');
  }

  function openTerms() {
    Linking.openURL(TERMS_URL).catch(() => {
      toast.show('Could not open the terms just now.', { variant: 'error' });
    });
  }

  if (page === 'policy') {
    return (
      <BottomSheet
        visible={visible}
        onClose={onClose}
        scroll
        accessibilityLabel="Privacy policy"
      >
        <View style={styles.content}>
          <Button
            variant="tertiary"
            size="sm"
            fullWidth={false}
            icon="chevron-back"
            title="Back"
            accessibilityLabel={emailMode === 'signup' ? 'Back to creating your account' : 'Back to signing in'}
            onPress={() => setPage('form')}
          />
          <Text style={[styles.heading, live.heading]} accessibilityRole="header">Privacy policy</Text>
          <PrivacyPolicyBody />
        </View>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      keyboardAvoiding
      scroll
      accessibilityLabel={emailMode === 'signup' ? 'Create your account' : (awaitingConfirmation ? 'Check your email' : 'Sign in')}
    >
      <View style={styles.content}>
        {/* Inside the email form, a way back to the provider choice, so the
            sheet never has to be dismissed to change one's mind. */}
        {emailMode === 'signup' && emailFormOpen ? (
          <Press
            label="Back to sign-up options"
            onPress={() => setEmailFormOpen(false)}
            style={styles.backRow}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="chevron-back" role="inline" color={t.colors.textSecondary} />
            <Text style={[styles.backText, live.backText]}>Back</Text>
          </Press>
        ) : null}

        {/* Compact heading: materially smaller than Welcome's headline, one
            line under it. E-7 (D96) is still honoured here, on the surface
            that asks; the full data story stays in the Article 9 gate. */}
        <View style={styles.headingBlock}>
          <Text style={[styles.heading, live.heading]} accessibilityRole="header">
            {emailMode === 'signup' ? 'Create your account' : (awaitingConfirmation ? 'Check your email' : 'Welcome back')}
          </Text>
          <Text style={[styles.support, live.support]}>
            {emailMode === 'signup'
              ? 'Keep your training, nutrition and progress synced across devices.'
              : (awaitingConfirmation
                ? `Open the link we sent to ${email.trim() || 'your email'}, then sign in here.`
                : 'Sign in to pick up where you left off.')}
          </Text>
        </View>

        {/* E-8 / E-2 / E-3: the persistent outcome state. Survives leaving
            the app for the inbox and coming back, which a toast cannot. Usability round one (X10-006, 2026-12-20): it
            is the first thing under the title, above the member notice and the provider buttons, so the outcome the
            person has to act on (check your email) is read first and never sits below the form. */}
        {notice ? (
          <View style={[styles.notice, live.notice]} accessibilityLiveRegion="polite">
            <Icon name="mail-outline" role="inline" color={t.colors.textSecondary} />
            <Text style={[styles.noticeText, live.noticeText]}>{notice.text}</Text>
            <DismissButton onPress={() => setNotice(null)} label="Dismiss this message" />
          </View>
        ) : null}
        {notice?.confirm ? (
          // Design audit nine: the two actions are one pair of outlined buttons, equal halves, stacked at large text
          // (a text action beside a small outlined one sat at different heights).
          <ButtonPair
            equal
            primary={<Button variant="secondary" icon="mail-outline" title="Open mail" onPress={handleOpenMail} accessibilityLabel="Open your mail app" />}
            secondary={(
              <Button
                variant="secondary"
                title={resending ? 'Sending...' : 'Send again'}
                onPress={handleResendConfirmation}
                disabled={resending || resendWaiting || !email.trim()}
                accessibilityLabel="Send the confirmation email again"
              />
            )}
          />
        ) : null}
        {notice?.confirm && resendWaiting ? (
          <Text style={[styles.oauthWaiting, live.oauthWaiting]} accessibilityLiveRegion="polite">
            Sent. You can send again in 30 seconds.
          </Text>
        ) : null}

        {/* Design round 4 (2026-12-20, Z-025): the notice is read BEFORE the buttons that create the account, not after them. */}
        {/* Member email notice (founder 2026-10-17): information at account
            creation, not a checkbox and not a consent. Create-account mode
            only, which is where Apple, Google and email sign-up all sit.
            It lives here, never on the Article 9 health consent screen or
            attached to its action. */}
        {emailMode === 'signup' ? (
          <Text style={[styles.emailNotice, live.emailNotice]} testID="member-email-signup-notice">
            {MEMBER_EMAIL_SIGNUP_NOTICE}
          </Text>
        ) : null}

        {/* Provider sign-in: Apple and Google on both platforms. Hidden while the email form
            is open in create-account mode; the sheet then holds the form. */}
        {!(emailMode === 'signup' && emailFormOpen) ? (
          <OAuthButtons
            onApple={() => handleOAuth('apple')}
            onGoogle={() => handleOAuth('google')}
            disabled={loading}
            raised
            style={styles.oauth}
          />
        ) : null}
        {/* Founder ruling (Batch 4, item 2): no remote switch and no account
            merge on sign-in; Supabase joins a same verified email, and this
            line covers the rest. Sign-in mode only. */}
        {emailMode === 'signin' && !awaitingConfirmation ? (
          <Text style={[styles.oauthWaiting, live.oauthWaiting]}>
            Sign in the same way you signed up.
          </Text>
        ) : null}
        {/* A7: a calm caption names what is in progress while the provider
            dialog is up. AX-08: announced (polite live region) and marked
            busy for screen readers. */}
        {loading ? (
          <Text
            style={[styles.oauthWaiting, live.oauthWaiting]}
            accessibilityLiveRegion="polite"
            accessibilityState={{ busy: true }}
          >
            Waiting for Google or Apple…
          </Text>
        ) : null}

        {/* Email + password (founder 2026-07-21, for App Review demo accounts and
            people who prefer email). F-026 (owner decision 11 Dec 2026): Apple
            and Google come first and email sits beneath them. Create-account
            mode keeps the fields behind a "Continue with email" and opens them
            in place; sign-in shows them at once. */}
        <View style={styles.emailForm}>
          {fieldsOpen ? (
            <>
              <TextField
                label="Email"
                size="sm"
                value={email}
                onChangeText={(value) => { setEmail(value); setEmailError(null); }}
                error={emailError}
                accessibilityLabel="Email address"
                placeholder="Email address"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                editable={!emailSubmitting}
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                blurOnSubmit={false}
              />
              <TextField
                ref={passwordRef}
                label="Password"
                size="sm"
                value={password}
                onChangeText={(value) => { setPassword(value); setPasswordError(null); }}
                error={passwordError}
                accessibilityLabel="Password"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={emailMode === 'signup' ? 'new-password' : 'current-password'}
                textContentType={emailMode === 'signup' ? 'newPassword' : 'password'}
                returnKeyType="go"
                onSubmitEditing={handleEmailAuth}
                editable={!emailSubmitting}
                trailing={(
                  <Press
                    label={showPassword ? 'Hide password' : 'Show password'}
                    style={styles.eyeTarget}
                    onPress={() => setShowPassword(v => !v)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Icon name={showPassword ? 'eye-off-outline' : 'eye-outline'} role="row" color={t.colors.textMuted} />
                  </Press>
                )}
              />
            </>
          ) : null}
          {/* F-026: Apple and Google lead, so while the fields are closed this entry
              button is the quietest of the three (design round 5, V5-002, 2026-12-20: Google and email are the same outline button with a leading icon; Apple keeps its own style). Once the fields are open it is the
              sheet's one main button (F-449) and submits them, so the sheet never shows two. */}
          <Button variant={fieldsOpen ? 'emphatic' : 'outline'}
            labelScaleCap={ACCOUNT_LABEL_CAP}
            icon={fieldsOpen ? undefined : 'mail-outline'}
            title={fieldsOpen ? (emailMode === 'signup' ? 'Create account' : 'Sign in') : 'Continue with email'}
            onPress={fieldsOpen ? handleEmailAuth : () => setEmailFormOpen(true)}
            loading={fieldsOpen && emailSubmitting}
            disabled={fieldsOpen && (loading || emailSubmitting)}
            disabledReason={fieldsOpen && loading ? 'Finishing your sign-in' : undefined}
            accessibilityLabel={fieldsOpen ? (emailMode === 'signup' ? 'Create account with email' : 'Sign in with email') : 'Continue with email'}
          />
          {/* E-3: sign-in mode only. Creating an account has no password to
              recover yet, so the link would be noise there. */}
          {emailMode === 'signin' ? (
            <Press
              label="Send a link to get back into your account"
              onPress={handleForgotPassword}
              disabled={resetSubmitting || emailSubmitting}
              accessibilityState={{ disabled: resetSubmitting || emailSubmitting, busy: resetSubmitting }}
              style={styles.textAction}
            >
              <Text style={[styles.textActionAccent, live.textActionAccent]}>
                {resetSubmitting ? 'Sending…' : 'Forgot your password?'}
              </Text>
            </Press>
          ) : null}
          {/* Design round 3 (2026-12-20, X-043): the same face as the first screen's "Already have an account? Sign in": the kit tertiary button. */}
          <Button
            variant="tertiary"
            title={emailMode === 'signup' ? 'Already have an account? Sign in' : 'New here? Create an account'}
            accessibilityLabel={emailMode === 'signup' ? 'Switch to signing in' : 'Switch to creating an account'}
            onPress={() => switchEmailMode(emailMode === 'signup' ? 'signin' : 'signup')}
          />
        </View>

        {/* A passive line and two links: nothing to tick and nothing in the way. The policy opens inside the sheet;
            the terms are a page on the site. */}
        <View>
          <Text style={[styles.legalText, live.legalText, styles.legalLine]}>By continuing you agree to the Terms and Privacy Policy.</Text>
          <View style={styles.legalLinks}>
            <Press label="Terms of use" accessibilityRole="link" onPress={openTerms} style={styles.legal}>
              <Text style={[styles.legalText, live.legalText]}>Terms of use</Text>
            </Press>
            <Press label="Privacy policy" accessibilityRole="link" onPress={openPolicy} style={styles.legal}>
              <Text style={[styles.legalText, live.legalText]}>Privacy policy</Text>
            </Press>
          </View>
        </View>

        {/* "Continue without an account" removed per
            IDENTITY_AND_OWNERSHIP_LOCKED.md decision 1 (no anonymous mode). */}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingTop: spacing.xs },
  backRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: spacing.xl, gap: spacing.xxs },
  backText: { ...type.label, color: colors.textSecondary },
  headingBlock: { gap: spacing.xs, paddingBottom: spacing.xs },
  heading: { ...type.h2, fontSize: fontSize.xl, lineHeight: Math.round(fontSize.xl * 1.35), color: colors.textPrimary },
  support: { ...type.bodySm, color: colors.textSecondary },
  oauthWaiting: { ...type.bodySm, color: colors.textSecondary, textAlign: 'center' },
  notice: {
    flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
    padding: spacing.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle, backgroundColor: colors.surface2,
  },
  noticeText: { ...type.bodySm, flex: 1, color: colors.textSecondary },
  emailForm: { gap: spacing.md },
  // Audit #102: one 12 gap through Apple, Google and email (the sheet's own gap);
  // it was 8, then 28 where the block's trailing margin stacked on it.
  oauth: { gap: spacing.md, marginBottom: 0 },
  // Text actions: no pill, a full touch target, the accent only on the verb.
  textAction: { minHeight: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },
  textActionLabel: { ...type.bodySm, color: colors.textSecondary, textAlign: 'center' },
  textActionAccent: { ...type.bodyStrong, fontSize: fontSize.sm, color: colors.primary },
  emailNotice: { ...type.bodySm, color: colors.textMuted, textAlign: 'center' },
  legal: { minHeight: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },
  legalText: { ...type.bodySm, color: colors.textMuted },
  legalLine: { textAlign: 'center' },
  legalLinks: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
  eyeTarget: {
    minWidth: touchTarget.minimum, minHeight: touchTarget.minimum,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs,
  },
});

// Live-theme mirror of the colour/type-bearing keys above (CP-10 pattern).
function buildLiveStyles(t) {
  return {
    backText: { ...t.type.label, color: t.colors.textSecondary },
    heading: { ...t.type.h2, fontSize: t.fontSize.xl, lineHeight: Math.round(t.fontSize.xl * 1.35), color: t.colors.textPrimary },
    support: { ...t.type.bodySm, color: t.colors.textSecondary },
    oauthWaiting: { ...t.type.bodySm, color: t.colors.textSecondary },
    notice: { borderColor: t.colors.border, backgroundColor: t.colors.surface2 },
    noticeText: { ...t.type.bodySm, color: t.colors.textSecondary },
    textActionLabel: { ...t.type.bodySm, color: t.colors.textSecondary },
    textActionAccent: { ...t.type.bodyStrong, fontSize: t.fontSize.sm, color: t.colors.primary },
    emailNotice: { ...t.type.bodySm, color: t.colors.textMuted },
    legalText: { ...t.type.bodySm, color: t.colors.textMuted },
  };
}
