/**
 * ProfilePhotoField: add, change or remove your Community profile photo, at the
 * top of Edit profile (owner ruling 2026-12-25). Each takes effect at once, like
 * the picture in Settings, and not with Save. The preset picked under it is what
 * people see without a photo.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Button from '../Button';
import Type from '../Type';
import { appAlert } from '../AppAlert';
import { useToast } from '../Toast';
import CommunityAvatar from './CommunityAvatar';
import { removeProfilePhoto, setProfilePhoto } from '../../lib/community/photo';
import { RESTRICTION_REFUSALS } from '../../lib/community/restriction';
import { pickSquarePhoto } from '../../lib/profileAvatar';
import { logError } from '../../lib/errorLog';
import { spacing } from '../../styles/theme';

const SIZE = 72;

const REFUSALS = {
  ...RESTRICTION_REFUSALS,
  offline: 'You are offline. Try again when you have a connection.',
  rate_limited: 'That is a lot of changes for one day. Try again tomorrow.',
  minor_restricted: 'Profile photos are available to people aged 18 and over.',
};

/**
 * `underReview`: the photo was reported and a moderator has not looked yet. The
 * server gives it to nobody, its owner included, who can still remove it.
 *
 * @param {{ photo: string|null, presetKey: string|null, displayName: string, underReview?: boolean, onChanged: () => any }} props
 */
export default function ProfilePhotoField({ photo, presetKey, displayName, underReview = false, onChanged }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function run(work, done, failed) {
    setBusy(true);
    try {
      if (!(await work())) return;
      await onChanged();
      toast.show(done);
    } catch (e) {
      // A refusal has its own code and line; anything else is a fault worth seeing.
      if (!e?.code) logError('ProfilePhotoField', e);
      toast.show(REFUSALS[e?.code] ?? failed, { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }

  const choose = () => run(async () => {
    const uri = await pickSquarePhoto();
    return uri ? setProfilePhoto(uri, photo) : null;
  }, 'Profile photo updated', 'Could not update your photo just now.');

  const remove = () => appAlert(
    'Remove your profile photo?',
    'It is deleted from Community. People see your avatar instead.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => run(async () => { await removeProfilePhoto(); return true; }, 'Profile photo removed', 'Could not remove your photo just now.'),
      },
    ],
  );

  return (
    <View style={styles.row}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <CommunityAvatar photo={photo} presetKey={presetKey} displayName={displayName} size={SIZE} />
      </View>
      <View style={styles.body}>
        <Type role="detail" tone="muted">
          {underReview
            ? 'Your photo was reported and is hidden while a moderator reviews it. A new one waits for the same review.'
            : 'Shown to people who can see your profile, never on a public link.'}
        </Type>
        <View style={styles.actions}>
          <Button
            variant="secondary"
            size="sm"
            fullWidth={false}
            title={photo ? 'Change photo' : 'Add a photo'}
            loading={busy}
            onPress={choose}
          />
          {photo || underReview ? (
            <Button variant="tertiary" size="sm" fullWidth={false} title="Remove photo" disabled={busy} onPress={remove} />
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginBottom: spacing.lg },
  body: { flex: 1, gap: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
