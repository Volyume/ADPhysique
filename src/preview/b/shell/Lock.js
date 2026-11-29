/**
 * The biometric app lock (A3, G): components/BiometricLockScreen.js, drawn
 * with the words it has today. The app draws it as an opaque overlay over the
 * mounted tabs (RootNavigator LockedMainTabs), so nothing of the app shows
 * through and the tab bar is covered too. States, from useAppLockGate:
 *   default            "Volyume is locked", the unlock line, the Unlock button
 *   lastFailed         the line "That did not go through. ..."
 *   authenticating     the button reads "Waiting..." and is off
 * route.params: { lastFailed?: boolean, authenticating?: boolean }.
 * The preview's Unlock takes the person into the app (the real build asks the
 * phone for Face ID, a fingerprint or the passcode).
 */
import { PrimaryButton } from '../../kit';
import { CentredPage, CentredCopy, GlyphBadge, Stretch } from './common';

const BODY = 'Unlock with Face ID, your fingerprint, or your device passcode to continue.';
const BODY_FAILED = 'That did not go through. You can try again, or use your device passcode.';

export default function Lock({ navigation, route }) {
  const p = route?.params || {};
  return (
    <CentredPage testID="shell-lock">
      <GlyphBadge name="lock" />
      <CentredCopy title="Volyume is locked" body={p.lastFailed ? BODY_FAILED : BODY} />
      <Stretch>
        <PrimaryButton label={p.authenticating ? 'Waiting...' : 'Unlock'} disabled={!!p.authenticating} onPress={() => navigation.navigate('Tabs')} />
      </Stretch>
    </CentredPage>
  );
}
