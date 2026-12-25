/**
 * CommunityAvatar: a member's face wherever Community shows one. Their photo when
 * they have one and this person may see it, drawn over their preset or initial,
 * which is what shows while it loads, offline, and if it cannot be read. The box
 * is the same size either way, so nothing moves.
 *
 * Takes every `ProfileAvatarMark` prop, plus `photo` (a profile card's
 * `avatar_photo`). The server sends null when the viewer may not see it, and
 * checks again when the file is asked for. Someone under 18, or whose age is not
 * known yet, is shown no photo at all (transport `photosAllowed`).
 */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import ProfileAvatarMark from '../ProfileAvatarMark';
import useAppStore from '../../store/useAppStore';
import { loadPhotoAccess, photosAllowed, photoSource } from '../../lib/community/transport';
import { circle, motion, spacing } from '../../styles/theme';

function usePhoto(path) {
  const [held, setHeld] = useState(() => ({ path, source: photoSource(path) }));
  const ready = held.path === path && (!path || !!held.source);
  useEffect(() => {
    if (ready) return undefined;
    let alive = true;
    const show = () => { if (alive) setHeld({ path, source: photoSource(path) }); };
    if (!path || photoSource(path)) show();
    else loadPhotoAccess().then(show).catch(() => { /* the preset or initial stays */ });
    return () => { alive = false; };
  }, [path, ready]);
  return held.path === path && photosAllowed() ? held.source : null;
}

/** @param {{ photo?: string|null, presetKey?: string|null, displayName?: string, size?: number, style?: any }} props */
export default function CommunityAvatar({ photo = null, size = 56, ...mark }) {
  const source = usePhoto(photo);
  const [failed, setFailed] = useState(null);
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion);
  return (
    <View style={{ width: size, height: size }}>
      <ProfileAvatarMark {...mark} size={size} />
      {source && failed !== photo ? (
        <Image
          source={source}
          // A reused row drops the last person's face at once instead of holding it until this one arrives.
          recyclingKey={photo}
          cachePolicy="memory-disk"
          contentFit="cover"
          transition={reduceMotion ? 0 : motion.state}
          style={[styles.photo, { borderRadius: circle(size) }]}
          onError={() => setFailed(photo)}
          testID="community-photo"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Inside the mark's own 2 dp ring, which is what parts one face from the next in a stack.
  photo: { position: 'absolute', top: spacing.xxs, right: spacing.xxs, bottom: spacing.xxs, left: spacing.xxs },
});
