/**
 * Settings > Account, Sign-in methods and Set a new password (SettingsAccountScreen,
 * SettingsSignInMethodsScreen, SetNewPasswordScreen; renders 080, 081, 082).
 * Account: Identity (the persona's email), Sign in > Sign-in methods, Account
 * access with Sign out and Delete account. Tapping either opens the app's own
 * confirm (alerts.js, from useAccountActions.js); route.params.dialog opens it drawn.
 * Sign-in methods: the render shows every method "Off. Tap to add." (the sample
 * session has no sign-in identity); a real account always has one on, so this
 * draws Apple on as the only way in ("On. This is your only way in, so it cannot
 * be removed.", from SettingsSignInMethodsScreen.js) and Google and Email off.
 * Add Email opens Set a new password, as today; adding Apple or Google is the
 * phone's own sign-in and is not drawn.
 * Set a new password: the two fields, the explanation and Save password (8 is
 * MIN_NEW_PASSWORD_LENGTH). The fields are drawn, not editable.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Page, Panel, RowLink, PrimaryButton, T } from '../../kit';
import { BackHeader, GroupHead, Alert, ValueBox, Gap } from './common';
import { ALERTS, alertButtons, signOutRowNote } from './alerts';
import { DEVICE_ONLY_MEDIA } from '../../sampleWorld';

const EMAIL = 'alex@example.com'; // 080-SettingsAccountScreen render: user.email of the persona

export function Account({ navigation, route }) {
  const [dialog, setDialog] = useState(route?.params?.dialog || null);
  return (
    <View style={styles.fill}>
      <Page header={<BackHeader title="Account" navigation={navigation} />}>
        <GroupHead>Identity</GroupHead>
        <Panel>
          <View style={styles.identity} accessible accessibilityLabel={EMAIL}>
            <T role="label">{EMAIL}</T>
          </View>
        </Panel>
        <GroupHead>Sign in</GroupHead>
        <Panel>
          <RowLink first inPanel label="Sign-in methods" detail="Add or remove Apple, Google or email." onPress={() => navigation.navigate('SettingsSignInMethods')} />
        </Panel>
        <GroupHead>Account access</GroupHead>
        <Panel>
          <RowLink first inPanel label="Sign out" detail={signOutRowNote(DEVICE_ONLY_MEDIA)} onPress={() => setDialog('sign-out')} />
          <RowLink inPanel label="Delete account" detail="Permanently removes your account, app data and Community profile." onPress={() => setDialog('delete')} />
        </Panel>
      </Page>
      {dialog ? <Alert title={ALERTS[dialog].title} body={ALERTS[dialog].body} buttons={alertButtons(dialog, setDialog)} /> : null}
    </View>
  );
}

const METHODS = [
  ['apple', 'Apple', 'On. This is your only way in, so it cannot be removed.'],
  ['google', 'Google', 'Off. Tap to add.'],
  ['email', 'Email and password', 'Off. Tap to add.'],
];

export function SignInMethods({ navigation }) {
  return (
    <Page header={<BackHeader title="Sign-in methods" navigation={navigation} />}>
      <GroupHead>Ways to sign in</GroupHead>
      <Panel>
        {METHODS.map(([key, label, sub], i) => (
          <RowLink key={key} first={i === 0} inPanel label={label} detail={sub} onPress={key === 'email' ? () => navigation.navigate('SetNewPassword') : undefined} />
        ))}
      </Panel>
    </Page>
  );
}

export function SetNewPassword({ navigation }) {
  return (
    <Page header={<BackHeader title="Set a new password" navigation={navigation} />}>
      <T role="body" tone="muted">Choose a password for your email sign-in. If you usually sign in with Apple or Google, this adds email as another way in.</T>
      <Gap n={8} />
      <ValueBox label="New password" placeholder="" value="" />
      <Gap n={8} />
      <ValueBox label="Confirm new password" placeholder="" value="" />
      <Gap n={18} />
      <PrimaryButton label="Save password" onPress={() => navigation.goBack()} />
    </Page>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  identity: { minHeight: 52, justifyContent: 'center', paddingVertical: 9 },
});
