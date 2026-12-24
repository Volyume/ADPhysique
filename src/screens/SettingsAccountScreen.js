import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/useAppStore';
import useAccountActions from '../hooks/useAccountActions';
import { useToast } from '../components/Toast';
import { readEmailUnconfirmed, sendConfirmEmail } from '../lib/accountProof';
import { countDeviceOnlyMedia, signOutRowNote } from '../lib/deviceOnlyMedia';
import { SettingsPage, SectionHeader, SettingRow, settingsStyles as styles, useSettingsStyles } from '../components/SettingsPrimitives';

// Account: identity, and the two destructive account actions (sign out,
// delete) kept together at the bottom. Volyume is fully free (founder
// ruling): no tier, no subscription, no upgrade path, so this screen carries
// no Plan section any more.
export default function SettingsAccountScreen({ navigation }) {
  const { user } = useAppStore(
    useShallow(s => ({ user: s.user })),
  );
  const {
    signingOut, deletingAccount, backingUp, handleSignOut, handleDeleteAccount,
  } = useAccountActions();
  // P0-1 (A-10): the Sign out row's standing line says the data is safe,
  // which is untrue while photos, scans or videos exist only on this phone.
  // Read the shared count on mount and on every return to this page.
  // undefined = not read yet: until the count has come back the row makes no
  // claim about the data being safe (null = read, nothing device-only).
  const [signOutNote, setSignOutNote] = useState(undefined);
  // Shown only once known to be unconfirmed.
  const [unconfirmed, setUnconfirmed] = useState(false);
  const userId = user?.id ?? null;
  useEffect(() => {
    let live = true;
    const refresh = () => {
      // A failed read is not "none": signOutRowNote(null) says what MAY be lost.
      countDeviceOnlyMedia(userId)
        .then((counts) => { if (live) setSignOutNote(signOutRowNote(counts)); })
        .catch(() => { if (live) setSignOutNote(signOutRowNote(null)); });
      // The link may just have been opened.
      readEmailUnconfirmed().then((v) => { if (live) setUnconfirmed(v); }).catch(() => {});
    };
    refresh();
    const unsubscribe = navigation?.addListener?.('focus', refresh);
    return () => {
      live = false;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [userId, navigation]);
  const toast = useToast();
  const [sendingLink, setSendingLink] = useState(false);
  async function handleConfirmEmail() {
    setSendingLink(true);
    const { text, variant } = await sendConfirmEmail(user.email);
    setSendingLink(false);
    toast.show(text, { variant });
  }
  // CP-10 stage 3: live theme override, see SettingsPrimitives.js.
  const live = useSettingsStyles();

  return (
    <SettingsPage title="Account">
      <SectionHeader title="Identity" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="person-circle-outline"
          label={user?.email || 'Signed in'}
          showArrow={false}
        />
        {unconfirmed && user?.email ? (
          <SettingRow
            icon="mail-outline"
            label={sendingLink ? 'Sending the link...' : 'Confirm your email'}
            sub="So you can recover your account. Tap to send the link again."
            showArrow={false}
            onPress={sendingLink ? undefined : handleConfirmEmail}
          />
        ) : null}
      </View>

      <SectionHeader title="Sign in" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="key-outline"
          label="Sign-in methods"
          sub="Add or remove Apple, Google or email."
          onPress={() => navigation?.navigate?.('SettingsSignInMethods')}
        />
      </View>

      {/* Sign out and delete account, isolated below identity so a
          destructive tap is never next to a routine action. */}
      <SectionHeader title="Account access" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="log-out-outline"
          label={backingUp ? 'Backing up...' : signingOut ? 'Signing out...' : 'Sign out'}
          sub={signOutNote === undefined ? 'Ends this session.' : (signOutNote ?? 'Ends this session after your local data is safe.')}
          onPress={signingOut || backingUp ? undefined : handleSignOut}
        />
      </View>

      {/* Design audit r8 V-110: the destructive row is its own panel under its own heading, not beside Sign out. */}
      <SectionHeader title="Leaving Volyume" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="trash-outline"
          label={deletingAccount ? 'Deleting account...' : 'Delete account'}
          sub="Permanently removes your account, app data and Community profile. Withdrawing consent in Privacy and legal does the same."
          destructive
          onPress={deletingAccount || backingUp ? undefined : handleDeleteAccount}
        />
      </View>
    </SettingsPage>
  );
}
