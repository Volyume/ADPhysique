import { useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../components/Text';
import Button from '../components/Button';
import TextField from '../components/TextField';
import Icon from '../components/Icon';
import Press from '../components/Press';
import { useToast } from '../components/Toast';
import { SettingsPage } from '../components/SettingsPrimitives';
import SectionHeader from '../components/SectionHeader';
import Card from '../components/Card';
import { updatePassword } from '../lib/supabase';
import { authErrorMessage } from '../lib/authErrorCopy';
import { logError } from '../lib/errorLog';
import { spacing } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import useTheme from '../hooks/useTheme';

// Set a new password. Opened by a password-reset link (RootNavigator, after
// the Article 9 gate and onboarding) and from Account > Sign-in methods. An
// Apple- or Google-only account can use it too: it adds email and password
// as another way in. It signs nobody out and changes no identity.
export const MIN_NEW_PASSWORD_LENGTH = 8;

export default function SetNewPasswordScreen({ navigation }) {
  const t = useTheme();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const confirmRef = useRef(null);
  const [error, setError] = useState(null);
  // F-444: Save waits until both fields have something in them, and says so. The
  // checks that remain (length, match) still answer on the tap with their own words.
  const filled = password.length > 0 && confirm.length > 0;

  async function save() {
    if (saving) return;
    if (password.length < MIN_NEW_PASSWORD_LENGTH) {
      setError(`Use a password of at least ${MIN_NEW_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const { error: err } = await updatePassword(password);
      if (err) {
        logError('SetNewPassword.update', err, {});
        setError(authErrorMessage(err));
        return;
      }
      toast.show('Password saved. You can now sign in with your email too.', { variant: 'success' });
      navigation.goBack();
    } catch (e) {
      logError('SetNewPassword.threw', e, {});
      setError(authErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsPage title="Set a new password" keepTapsWithKeyboard>
      <View style={styles.block}>
        <Text style={{ ...t.type.bodySm, color: t.colors.textSecondary }}>
          Choose a password for your email sign-in. If you usually sign in with Apple or Google, this adds email as another way in.
        </Text>
        {/* Design round 6 (V6-001, 2026-12-20): the two fields are one heading over ONE filled panel. */}
        <View style={styles.group}>
        <SectionHeader title="Password" />
        <Card style={styles.panel}>
        <TextField
          label="New password"
          testID="newPassword"
          accessibilityLabel="New password"
          surface="surface"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          onSubmitEditing={() => confirmRef.current?.focus()}
          blurOnSubmit={false}
          trailing={(
            <Press
              label={showPassword ? 'Hide password' : 'Show password'}
              style={styles.eyeTarget}
              onPress={() => setShowPassword((v) => !v)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Icon name={showPassword ? 'eye-off-outline' : 'eye-outline'} role="row" color={t.colors.textMuted} />
            </Press>
          )}
        />
        <TextField
          label="Confirm new password"
          testID="confirmPassword"
          accessibilityLabel="Confirm new password"
          surface="surface"
          ref={confirmRef}
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={() => { if (filled) save(); }}
        />
        </Card>
        </View>
        {error ? (
          <Text style={{ ...t.type.bodySm, color: t.colors.error }} accessibilityLiveRegion="polite">{error}</Text>
        ) : null}
        <Button
          variant="emphatic"
          title="Save password"
          onPress={save}
          loading={saving}
          disabled={saving || !filled}
          disabledReason={!saving && !filled ? 'Enter and confirm your new password' : undefined}
          accessibilityLabel="Save password"
        />
      </View>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.lg, paddingTop: spacing.md },
  group: { gap: spacing.sm },
  panel: { gap: spacing.lg },
  eyeTarget: {
    minWidth: touchTarget.minimum, minHeight: touchTarget.minimum,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs,
  },
});
