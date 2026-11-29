/**
 * The boot decision chain (A4), each of its calm states, from
 * src/navigation/RootNavigator.js (the render branches before the navigator):
 *   splash       SplashScreen: a bare background, no logo and no text (D148,
 *                D149 in the code comment). The app has no words to draw, so a
 *                small caption beneath says what the picture is.
 *   retry        classifyAuthBoot 'auth_retry': "Could not check your sign-in",
 *                Try again, Go to sign in (the auth give-up state)
 *   open-failed  dbInitFailed: "Could not open your data" and Try again;
 *                after two failed opens (DB_RESET_OFFER_AFTER_FAILURES 2, localDbReset.js)
 *                "Reset and restore" is offered and opens the app's own confirm
 *                (DB_RESET_COPY, AppAlert), word for word.
 * route.params: { failures?: 1 | 2, dialog?: 'reset' } for open-failed.
 * The preview's Try again takes the person into the app (as a good retry does);
 * Go to sign in has no screen in the preview and is drawn only.
 */
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { PrimaryButton, TextAction } from '../../kit';
import { Alert } from '../settings/common';
import { CentredPage, CentredCopy, Glyph, Stretch } from './common';

const SPLASH_CAPTION = 'The app shows a bare page here, with no logo and no text, until the first screen is ready.';

// RootNavigator.js, the auth_retry and dbInitFailed branches (JSX line breaks read as single spaces).
const RETRY_BODY = 'Nothing has been lost. Volyume could not reach your account just now, and your data is safe on this phone. Check your connection and try again, or sign in again.';
const OPEN_BODY = 'Nothing has been lost. Volyume could not open the data stored on this phone just now. Please try again. If it keeps happening, we have already been told about it.';
// src/lib/localDbReset.js DB_RESET_COPY (confirm and button words).
const RESET = {
  offerButton: 'Reset and restore',
  confirmTitle: "Reset this phone's copy?",
  confirmBody: 'Volyume will remove the data stored on this phone and download everything saved to your account again. Anything changed since it was last saved online cannot be brought back.',
  cancel: 'Cancel',
  confirm: 'Reset and restore',
};

export function Splash() {
  return <CentredPage testID="shell-splash" caption={SPLASH_CAPTION}>{null}</CentredPage>;
}

export function Retry({ navigation }) {
  return (
    <CentredPage testID="shell-boot-retry">
      <Glyph name="cloudOffline" />
      <CentredCopy title="Could not check your sign-in" body={RETRY_BODY} />
      <Stretch><PrimaryButton label="Try again" onPress={() => navigation.navigate('Tabs')} /></Stretch>
      <TextAction label="Go to sign in" icon={null} />
    </CentredPage>
  );
}

export function OpenFailed({ navigation, route }) {
  const p = route?.params || {};
  const offerReset = (p.failures || 1) >= 2;
  const [dialog, setDialog] = useState(p.dialog || null);
  const close = () => setDialog(null);
  const { fontScale } = useWindowDimensions();
  // The dialog grows with the text; the page behind gives it room (the app's own alert scrolls instead).
  return (
    <View style={[{ flex: 1 }, dialog ? { minHeight: 680 * Math.max(1, fontScale) } : null]}>
      <CentredPage testID="shell-boot-open-failed">
        <Glyph name="cloudOffline" />
        <CentredCopy title="Could not open your data" body={OPEN_BODY} />
        <Stretch><PrimaryButton label="Try again" onPress={() => navigation.navigate('Tabs')} /></Stretch>
        {offerReset ? <TextAction label={RESET.offerButton} icon={null} onPress={() => setDialog('reset')} /> : null}
      </CentredPage>
      {dialog === 'reset' ? (
        <Alert
          title={RESET.confirmTitle}
          body={RESET.confirmBody}
          buttons={[
            { text: RESET.cancel, style: 'cancel', onPress: close },
            { text: RESET.confirm, style: 'destructive', onPress: () => { close(); navigation.navigate('Tabs'); } },
          ]}
        />
      ) : null}
    </View>
  );
}
