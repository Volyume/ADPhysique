/**
 * ClipsSheet - "Your videos": a workout's videos, listed so one can be played,
 * kept or deleted (D229 addendum 5, rulings 3 and 6; addendum 15).
 *
 * Used in two places:
 *   - the exercise's three dots menu (Your videos) in the logger, and the
 *     Film action when the workout already holds three videos: Film opens
 *     THIS instead of the camera, so nothing is ever replaced silently and
 *     the person chooses which video to delete;
 *   - the workout history's "Your videos" row, in every state (calm mode and
 *     an open ED flag included): viewing and deleting your own videos is
 *     never withheld.
 *
 * Each row reads "Bench press, set 3, 0:12" (the exercise, the set it was
 * recorded for, the length) with the time it was recorded under it; a video
 * made from the summary reads "After the workout, 0:12". Under that, on a
 * line of their own so a long name is never crushed, sit Play (plays the
 * video, silently, under its row: ClipPlayer, the same frames the share
 * screen draws), Keep (the house Chip; "Kept" when it stays until the person
 * deletes it) and Delete, which asks once ("Delete this video?") before the
 * store removes the file and the row at once. Releasing Keep on a video that
 * is already past the keep window asks first too, because it would go the next
 * time the app opens. The sheet explains nothing beyond that: the privacy line
 * is said once, in the primer, and nowhere else. NO thumbnails: a row of text
 * names what is on the phone, and the video is decoded only when its Play is
 * tapped.
 *
 * Built from named house parts only: BottomSheet, Card, Text, Button, Chip,
 * Toast, the house alert.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { format } from 'date-fns';
import Text from '../Text';
import BottomSheet from '../BottomSheet';
import Card from '../Card';
import Button from '../Button';
import Chip from '../Chip';
import { useToast } from '../Toast';
import { appAlert } from '../AppAlert';
import useTheme from '../../hooks/useTheme';
import { colors, spacing, type } from '../../styles/theme';
import { logError } from '../../lib/errorLog';
import { listClipsForWorkout, deleteClip, setClipKept, getClipsStorage, getKeepDays, isClipPastWindow } from '../../lib/clips/store';
import {
  CLIP_STRINGS,
  clipDisplayName,
  clipRowTitle,
  keepRuleLine,
  stopKeepBody,
  storageLine,
} from '../../lib/clips/rules';
import { plural } from '../../lib/displayFormat';

// The player decodes video through Skia and the worklet runtime: required
// only when a row is played, so the sheet (and the screens that list it)
// keep a light import graph, as HistoryClipsRow does for its body.
function LazyClipPlayer(props) {
  // eslint-disable-next-line global-require
  const ClipPlayer = require('./ClipPlayer').default;
  return <ClipPlayer {...props} />;
}

function secondsSpoken(ms) {
  const s = Math.round(Math.max(0, Number(ms) || 0) / 1000);
  return `${s} ${plural(s, 'second')}`;
}

// `notice` is an optional line shown above the list, used when the sheet opens
// INSTEAD of the camera because the workout is full (CLIP_STRINGS.full).
// `playOnOpenId` (D229 addendum 13, "Watch" on the saved toast): the video
// to start playing as soon as the sheet opens, when it is in the list.
export default function ClipsSheet({ visible, onClose, userId, workoutId, onChanged, notice = null, playOnOpenId = null }) {
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const toast = useToast();
  const [clips, setClips] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState(null);
  // The one video playing under its row, if any.
  const [playingId, setPlayingId] = useState(null);
  // Addendum 15: the size of this workout's videos and the keep rule, said
  // once under the list so the person knows what stays and what clears.
  const [storage, setStorage] = useState(null); // { count, bytes } | null
  const [keepDays, setKeepDays] = useState(null);
  const { width: windowWidth } = useWindowDimensions();
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);

  const load = useCallback(async () => {
    try {
      const rows = await listClipsForWorkout(userId, workoutId);
      if (aliveRef.current) { setClips(rows); setLoaded(true); }
      // The size and the rule, best effort: the list never waits on them.
      getClipsStorage(userId, workoutId)
        .then((s) => { if (aliveRef.current) setStorage(s); })
        .catch((e) => { logError('ClipsSheet.storage', e, { workoutId }); });
      getKeepDays()
        .then((days) => { if (aliveRef.current) setKeepDays(days); })
        .catch(() => { /* the line is omitted; the rule itself is unaffected */ });
      return rows;
    } catch (e) {
      logError('ClipsSheet.load', e, { workoutId });
      if (aliveRef.current) { setClips([]); setLoaded(true); }
      return [];
    }
  }, [userId, workoutId]);

  // Addendum 15: Keep marks a video the sweep never clears; tapping Kept
  // lets it go back to the rule. A video of a PR set is kept by the app and
  // reads "Kept" too; the person can still release it.
  async function toggleKeep(clip) {
    if (busyId) return;
    // Letting go of Keep on a video that is already past the window means it
    // goes the next time the app opens: one plain question first.
    if (clip.keptAt) {
      const past = await isClipPastWindow(clip);
      if (past && aliveRef.current) {
        const days = keepDays ?? (await getKeepDays());
        appAlert(CLIP_STRINGS.stopKeepTitle, stopKeepBody(days), [
          { text: CLIP_STRINGS.stopKeepCancel, style: 'cancel' },
          { text: CLIP_STRINGS.stopKeepConfirm, style: 'destructive', onPress: () => { applyKeep(clip); } },
        ]);
        return;
      }
    }
    applyKeep(clip);
  }

  async function applyKeep(clip) {
    if (busyId) return;
    setBusyId(clip.id);
    try {
      await setClipKept(clip.id, !clip.keptAt);
      await load();
      onChanged?.();
    } catch (e) {
      logError('ClipsSheet.keep', e, { clipId: clip.id });
      toast.show(CLIP_STRINGS.keepFailed, { variant: 'error' });
    } finally {
      if (aliveRef.current) setBusyId(null);
    }
  }

  useEffect(() => {
    if (!visible) return;
    load().then((rows) => {
      // "Watch": the named video plays the moment the sheet opens, if it is
      // still there (an Undo may have removed it in the meantime).
      if (playOnOpenId && aliveRef.current && rows.some((c) => c.id === playOnOpenId)) {
        setPlayingId(playOnOpenId);
      }
    });
  }, [visible, load, playOnOpenId]);

  // One plain question before a person's own video goes (the house confirms
  // before deleting a progress photo too).
  function askDelete(clip) {
    if (busyId) return;
    appAlert(CLIP_STRINGS.deleteConfirmTitle, CLIP_STRINGS.deleteConfirmBody, [
      { text: CLIP_STRINGS.deleteConfirmCancel, style: 'cancel' },
      { text: CLIP_STRINGS.deleteLabel, style: 'destructive', onPress: () => { handleDelete(clip); } },
    ]);
  }

  async function handleDelete(clip) {
    if (busyId) return;
    if (playingId === clip.id) setPlayingId(null);
    setBusyId(clip.id);
    try {
      await deleteClip(clip.id);
      toast.show(CLIP_STRINGS.deleted);
      await load();
      onChanged?.();
    } catch (e) {
      logError('ClipsSheet.delete', e, { clipId: clip.id });
      toast.show(CLIP_STRINGS.deleteFailed, { variant: 'error' });
    } finally {
      if (aliveRef.current) setBusyId(null);
    }
  }

  return (
    <BottomSheet
      visible={!!visible}
      onClose={onClose}
      accessibilityLabel={CLIP_STRINGS.sheetTitle}
    >
      <Text style={[styles.title, live.title]}>{CLIP_STRINGS.sheetTitle}</Text>
      {notice ? <Text style={[styles.notice, live.notice]}>{notice}</Text> : null}
      {loaded && clips.length === 0 ? (
        <Text style={[styles.empty, live.empty]}>{CLIP_STRINGS.sheetEmpty}</Text>
      ) : (
        <Card padding="md">
          {clips.map((clip, i) => {
            const name = clipDisplayName(clip);
            const title = clipRowTitle(clip);
            const when = format(new Date(clip.createdAt), 'HH:mm');
            const playing = playingId === clip.id;
            return (
              <View key={clip.id} style={[i > 0 && styles.rowDivided, i > 0 && live.rowDivided]}>
                <View style={styles.row}>
                  <View
                    style={styles.rowText}
                    accessible
                    accessibilityLabel={`${name}, ${secondsSpoken(clip.durationMs)}, recorded ${when}`}
                  >
                    <Text style={[styles.name, live.name]} numberOfLines={2}>{title}</Text>
                    <Text style={[styles.when, live.when]}>{when}</Text>
                  </View>
                </View>
                <View style={styles.actions}>
                  <Button
                    icon={playing ? 'stop-outline' : 'play-outline'}
                    title=""
                    variant="secondary"
                    size="sm"
                    fullWidth={false}
                    disabled={!!busyId}
                    onPress={() => setPlayingId(playing ? null : clip.id)}
                    accessibilityLabel={`${playing ? CLIP_STRINGS.playStopA11y : CLIP_STRINGS.playA11y}, ${name}`}
                  />
                  <Chip
                    label={clip.keptAt
                      ? (clip.keptReason === 'pr' ? CLIP_STRINGS.keptPRLabel : CLIP_STRINGS.keptLabel)
                      : CLIP_STRINGS.keepLabel}
                    selected={!!clip.keptAt}
                    disabled={!!busyId}
                    onPress={() => toggleKeep(clip)}
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${clip.keptAt
                      ? (clip.keptReason === 'pr' ? CLIP_STRINGS.keptPRA11y : CLIP_STRINGS.keptA11y)
                      : CLIP_STRINGS.keepA11y}, ${name}`}
                    testID={`clip-keep-${clip.id}`}
                  />
                  <Button
                    title={CLIP_STRINGS.deleteLabel}
                    variant="secondary"
                    size="sm"
                    fullWidth={false}
                    loading={busyId === clip.id}
                    disabled={!!busyId}
                    onPress={() => askDelete(clip)}
                    accessibilityLabel={`Delete video, ${name}, ${secondsSpoken(clip.durationMs)}`}
                  />
                </View>
                {playing ? <LazyClipPlayer uri={clip.uri} maxWidth={windowWidth - 2 * spacing.xl} /> : null}
              </View>
            );
          })}
        </Card>
      )}
      {loaded && clips.length > 0 ? (
        <Text style={[styles.foot, live.foot]} testID="clips-sheet-foot">
          {`${storage ? `${storageLine(storage.count, storage.bytes)}. ` : ''}${keepDays == null ? '' : keepRuleLine(keepDays)}`}
        </Text>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { ...type.title, color: colors.textPrimary },
  notice: { ...type.bodySm, color: colors.textPrimary },
  empty: { ...type.bodySm, color: colors.textMuted },
  row: { paddingTop: spacing.sm },
  // Play, Keep and Delete on their own line under the name and time, so a
  // long exercise name is never crushed and large text wraps instead of clips.
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  rowDivided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderSubtle },
  rowText: { flex: 1 },
  name: { ...type.bodyStrong, color: colors.textPrimary },
  when: { ...type.num('label'), color: colors.textMuted, marginTop: spacing.xxs },
  foot: { ...type.bodySm, color: colors.textMuted, marginTop: spacing.md },
});

// Frozen styles above, live colour and type mirrors here (the CP-10 pattern).
function buildLiveStyles(t) {
  return {
    title: { ...t.type.title, color: t.colors.textPrimary },
    notice: { ...t.type.bodySm, color: t.colors.textPrimary },
    empty: { ...t.type.bodySm, color: t.colors.textMuted },
    rowDivided: { borderTopColor: t.colors.borderSubtle },
    name: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    when: { ...t.type.num('label'), color: t.colors.textMuted },
    foot: { ...t.type.bodySm, color: t.colors.textMuted },
  };
}
