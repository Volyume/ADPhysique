/**
 * CommunityPrivacyScreen (blueprint sections 2, 6; discovery blueprint
 * `docs/social-discovery-2026-09-06/70-DISCOVERY-BLUEPRINT.md` sections 1,
 * 3, 7; SD-20, SD-22, SD-26)
 *
 * Everything about who can see you, in one place, reachable from
 * Community and from Settings: who can follow you, who can send you a
 * connection request, who you have blocked, who you have muted, and
 * leaving Community altogether.
 *
 * Someone who has never joined can open this from Settings, so the
 * screen also answers "what would Community share" with the same
 * receipt the Join screen carries, before there is anything to change.
 *
 * D221 Stage 3 (3e): this is the one panel for every sharing switch, with its
 * live state: sessions and their audience, consistency, gym and place, age
 * group, who can follow, who can message, and show when training. Each goes
 * through the setter the Training profile screen uses (`saveShareSessions`,
 * `saveBandToggle`, `setShowGym`, `setShowPlace`, `saveShowTrainingNow`).
 *
 * It is also the route to the screens that have no other home: the
 * profile editor, the training profile, and (for a moderator only, from
 * `community_get_me`) the moderation queue.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  View, StyleSheet, ScrollView,
} from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import BackHeader from '../components/BackHeader';
import { PageHeader, usePageSide } from '../components/Page';
import Button from '../components/Button';
import ChipRow from '../components/ChipRow';
import Band, { BandGap, BandBody, BandLine } from '../components/community/Band';
import SectionHeader from '../components/community/SectionHeader';
import EntryRow from '../components/community/EntryRow';
import SwitchRow from '../components/community/SwitchRow';
import SkeletonPersonRow from '../components/community/SkeletonPersonRow';
import EmptyState, { COMMUNITY_OFFLINE_TITLE, COMMUNITY_SAFE_LINE } from '../components/community/QuietEmpty';
import ProfileCard from '../components/community/ProfileCard';
import PrivacyReceipt from '../components/community/PrivacyReceipt';
import { appAlert } from '../components/AppAlert';
import { useToast } from '../components/Toast';
import useTheme from '../hooks/useTheme';
import useCommunityMe from '../hooks/useCommunityMe';
import { spacing } from '../styles/theme';
import {
  relationships, unblockUser, unmuteUser, upsertProfile, leaveCommunity,
  hasProfile, setConnectFrom, CONNECT_FROM_VALUES, setShowGym, setShowPlace,
  readShareSettings, listMyGroups,
  SESSIONS_AUDIENCE_VALUES, SESSIONS_AUDIENCE_LABELS,
  readShowTrainingNow, saveShowTrainingNow, presenceFailureLine,
} from '../lib/community';
import { readFirstPostConfirmed, automaticPostingOn, confirmAutomaticPosting } from '../lib/community/firstPost';
import { NO_AUTO_POST_SENTENCE, automaticPostingSentence } from '../lib/community/trainingProfile';
import { memberGroups } from '../lib/community/groups';
import { saveBandToggle } from '../lib/community/bandShare';
import { saveShareSessions, SHARE_OFF_TITLE, SHARE_OFF_BODY } from '../lib/community/shareSessions';
import { navigateInStackOrCrossTab } from '../navigation/navigateCrossTab';
import { ICON_MEANING } from '../lib/iconMeaning';

// D231 (app layout rework, batch 4): Settings' Community row opens this screen in
// the Coach stack as well as the Community stack. Every screen it opens is a
// Community-stack screen, so it opens in place from the Community copy and
// through the Community tab from the Coach copy (a plain navigate would be a
// silent no-op there).
const goCommunity = (navigation, screen, params) => (
  navigateInStackOrCrossTab(navigation, 'CommunityTab', screen, params)
);

const CONNECT_FROM_OPTIONS = Object.entries(CONNECT_FROM_VALUES)
  .map(([value, label]) => ({ label, value }));

// Design audit r8 V-109: chip-sized wording, one short word each, the same three meanings as CONNECT_FROM_VALUES.
const CONNECT_FROM_CHIP_LABELS = { anyone: 'Anyone', followers: 'Followers', nobody: 'No one' };

// The sentence under the connection-request choice, all three in one map.
// F-054: "Nobody can send you a request to connect." wrapped to a lone word
// on a narrow phone; the short line keeps the same meaning and fits on one.
const CONNECT_FROM_LINES = {
  anyone: 'Anyone can send you a request to connect.',
  followers: 'Only people who already follow you can send you a request.',
  nobody: 'No one can ask to connect with you.',
};

// F-054: the screen said "Community", the name of the tab it is reached
// from; it is the privacy page of Community, so it says so.
const CONNECT_FROM_HEADING = 'Connection requests';

export default function CommunityPrivacyScreen({ navigation }) {
  const t = useTheme();
  const side = usePageSide();
  const toast = useToast();
  const { me, loading: meLoading, error: meError, refresh } = useCommunityMe();
  const joined = hasProfile(me);
  const profile = me?.profile ?? null;

  const [visibility, setVisibility] = useState('public');
  const [connectFrom, setConnectFromLocal] = useState('anyone');
  // Spec D (migrate_164 Part 8), default on: both toggles start true so a
  // profile read before the first `me` refresh never flashes "hidden".
  const [showGym, setShowGymLocal] = useState(true);
  const [showPlace, setShowPlaceLocal] = useState(true);
  // L17 (D221): "Share what I did", mirrored here from the Training
  // profile and saved through the same setter (`saveShareSessions`).
  const [share, setShare] = useState(null);
  const [showTraining, setShowTraining] = useState(false);
  const uid = profile?.user_id ?? null;
  const isMinor = !!me?.is_minor;
  const [lists, setLists] = useState({ blocked: [], muted: [] });
  const [loading, setLoading] = useState(true);
  // A safety list states "nobody" only once a read has said so.
  const [listsState, setListsState] = useState('waiting');
  const [hasGroups, setHasGroups] = useState(true);
  // Has the person turned automatic posting on, on this phone? (D228, D254.)
  // The switch shows stored on AND this.
  const [autoPosts, setAutoPosts] = useState(false);
  const sharingOn = automaticPostingOn(share?.share_sessions, autoPosts);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile?.visibility) setVisibility(profile.visibility);
  }, [profile?.visibility]);

  useEffect(() => {
    if (me?.connect_from) setConnectFromLocal(me.connect_from);
  }, [me?.connect_from]);

  useEffect(() => {
    if (profile?.show_gym != null) setShowGymLocal(!!profile.show_gym);
  }, [profile?.show_gym]);

  useEffect(() => {
    if (profile?.show_place != null) setShowPlaceLocal(!!profile.show_place);
  }, [profile?.show_place]);

  useEffect(() => {
    if (!uid) return undefined;
    let alive = true;
    Promise.all([readShareSettings(uid), readFirstPostConfirmed(uid)])
      .then(([v, confirmed]) => { if (alive) { setShare(v); setAutoPosts(confirmed); } })
      .catch(() => {});
    return () => { alive = false; };
  }, [uid]);

  // "My groups" is no choice with no groups (the Training profile's own rule:
  // only a successful read that finds none disables it).
  useEffect(() => {
    if (!joined) return undefined;
    let alive = true;
    (async () => {
      try {
        const mine = memberGroups(await listMyGroups());
        if (alive) setHasGroups(mine.length > 0);
      } catch (_e) { if (alive) setHasGroups(true); }
    })();
    return () => { alive = false; };
  }, [joined]);

  // The server's `me` carries the switch (migrate_191 round 3R, S2); it wins
  // when present. The device mirror is only the fallback for an older server
  // payload (`me.show_training_now`, or `me.profile.show_training_now`).
  const serverShowTraining = me?.show_training_now ?? profile?.show_training_now ?? null;
  useEffect(() => {
    if (serverShowTraining != null) { setShowTraining(!!serverShowTraining); return undefined; }
    if (!uid) return undefined;
    let alive = true;
    readShowTrainingNow(uid).then((v) => { if (alive) setShowTraining(v); }).catch(() => {});
    return () => { alive = false; };
  }, [uid, serverShowTraining]);

  async function changeShowTraining(next) {
    const previous = showTraining;
    setShowTraining(next);
    try {
      setShowTraining(await saveShowTrainingNow(uid, next));
    } catch (e) {
      setShowTraining(previous);
      if (e?.code === 'rules_outdated') goCommunity(navigation, 'CommunityRules', { mustAccept: true });
      else toast.show(presenceFailureLine(e?.code), { variant: 'error' });
    }
  }

  async function changeBand(key, next) {
    if (!share) return;
    const prev = share;
    setShare({ ...share, [key]: next });
    try {
      const out = await saveBandToggle(uid, prev, key, next);
      setShare(out.settings);
      if (out.status === 'rules_outdated') goCommunity(navigation, 'CommunityRules', { mustAccept: true });
      else if (out.status === 'queued') toast.show('Saved on this device. It will share when you are back online.');
    } catch (_e) {
      setShare(prev);
      toast.show('Could not change that just now.', { variant: 'error' });
    }
  }

  async function saveShareSessionsChange(next, { removeShared = false, turningOn = false } = {}) {
    if (!share) return;
    const prev = share;
    const prevAutoPosts = autoPosts;
    setShare(next);
    if (turningOn) setAutoPosts(true);
    try {
      const out = await saveShareSessions(uid, prev, next, { removeShared, isMinor });
      setShare(out.settings);
      if (turningOn) {
        // Their own tap is the confirmation (D254). A refused save records
        // nothing; a flag that cannot be written leaves the switch off.
        const confirmed = out.status === 'rules_outdated'
          ? await readFirstPostConfirmed(uid)
          : await confirmAutomaticPosting(uid);
        setAutoPosts(confirmed);
        if (!confirmed && out.status !== 'rules_outdated') {
          toast.show('Could not change that just now.', { variant: 'error' });
          return;
        }
      }
      if (out.status === 'rules_outdated') {
        goCommunity(navigation, 'CommunityRules', { mustAccept: true });
      } else if (out.status === 'queued') {
        toast.show(out.settings.share_sessions
          ? 'Saved on this device. It will share when you are back online.'
          : 'Saved on this device. It will apply when you are back online.');
      }
    } catch (_e) {
      setShare(prev);
      setAutoPosts(prevAutoPosts);
      toast.show('Could not change that just now.', { variant: 'error' });
    }
  }

  function toggleShareSessions(on) {
    if (!share) return;
    if (!on) {
      appAlert(SHARE_OFF_TITLE, SHARE_OFF_BODY, [
        { text: 'Keep', onPress: () => saveShareSessionsChange({ ...share, share_sessions: false }) },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => saveShareSessionsChange({ ...share, share_sessions: false }, { removeShared: true }),
        },
      ]);
      return;
    }
    saveShareSessionsChange({ ...share, share_sessions: true }, { turningOn: true });
  }

  const load = useCallback(async () => {
    if (!joined) { setLoading(false); return; }
    setLoading(true);
    try {
      const out = await relationships();
      setLists({ blocked: out?.blocked ?? [], muted: out?.muted ?? [] });
      setListsState('ok');
    } catch (_e) {
      setLists({ blocked: [], muted: [] });
      setListsState('error');
    } finally {
      setLoading(false);
    }
  }, [joined]);

  useEffect(() => { load(); }, [load]);

  async function changeVisibility(next) {
    const previous = visibility;
    setVisibility(next);
    setBusy(true);
    try {
      const card = await upsertProfile({ visibility: next });
      await refresh(true);
      // The server has the last word (a minor is followers-only whatever
      // was asked, migrate_170), so the confirmation reads the STORED value
      // and never echoes the request (hostile review OJ-REV-SQL-2, F8).
      const stored = card?.visibility === 'public' || card?.visibility === 'followers'
        ? card.visibility
        : next;
      setVisibility(stored);
      if (stored === 'public') {
        toast.show('Anyone can follow you');
      } else if (next === 'public') {
        // Asked for public, kept followers-only by the server: said plainly.
        toast.show('Your profile stays followers only. You approve every follower.');
      } else {
        toast.show('You approve every follower');
      }
    } catch (_e) {
      setVisibility(previous);
      toast.show('Could not change that just now.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }

  async function changeConnectFrom(next) {
    const previous = connectFrom;
    setConnectFromLocal(next);
    try {
      await setConnectFrom(next);
      await refresh(true);
    } catch (e) {
      setConnectFromLocal(previous);
      // `rules_outdated` is the rules text moving, not a network problem
      // (product review 2026-09-06 finding 4): sent to the rules screen
      // rather than told, wrongly, to try again.
      if (e?.code === 'rules_outdated') {
        goCommunity(navigation, 'CommunityRules', { mustAccept: true });
      } else {
        toast.show('Could not change that just now.', { variant: 'error' });
      }
    }
  }

  async function changeShowGym(next) {
    const previous = showGym;
    setShowGymLocal(next);
    try {
      await setShowGym(next);
      await refresh(true);
    } catch (e) {
      setShowGymLocal(previous);
      if (e?.code === 'rules_outdated') {
        goCommunity(navigation, 'CommunityRules', { mustAccept: true });
      } else {
        toast.show('Could not change that just now.', { variant: 'error' });
      }
    }
  }

  async function changeShowPlace(next) {
    const previous = showPlace;
    setShowPlaceLocal(next);
    try {
      await setShowPlace(next);
      await refresh(true);
    } catch (e) {
      setShowPlaceLocal(previous);
      if (e?.code === 'rules_outdated') {
        goCommunity(navigation, 'CommunityRules', { mustAccept: true });
      } else {
        toast.show('Could not change that just now.', { variant: 'error' });
      }
    }
  }

  async function undo(kind, card) {
    try {
      if (kind === 'blocked') await unblockUser(card.user_id);
      else await unmuteUser(card.user_id);
      setLists((prev) => ({ ...prev, [kind]: prev[kind].filter((c) => (c.card ?? c).user_id !== card.user_id) }));
      toast.show(kind === 'blocked' ? 'Unblocked' : 'Unmuted');
    } catch (_e) {
      toast.show('Could not do that just now.', { variant: 'error' });
    }
  }

  function confirmLeave() {
    appAlert(
      'Leave Community?',
      'Your profile, posts and follows are deleted. Your training, plans and food diary are not touched.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            try {
              await leaveCommunity();
              await refresh(true);
              toast.show('You have left Community');
              navigation.goBack();
            } catch (_e) {
              toast.show('Could not do that just now.', { variant: 'error' });
            }
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <PageHeader>
      <BackHeader title="Community privacy" />
      {/* The one screen gutter is the page side; Band and the rows add none inside it (owner order 19 Dec 2026). */}
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: side }]}>
        <PrivacyReceipt inBand />
        <BandGap />

        {/* D255: "You are not in Community yet" is drawn only once membership has been read. */}
        {!joined && meLoading ? (
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
            <SkeletonPersonRow />
            <SkeletonPersonRow />
            <SkeletonPersonRow />
          </View>
        ) : !joined && meError ? (
          <EmptyState
            title={meError === 'offline' ? COMMUNITY_OFFLINE_TITLE : 'Could not load your Community settings'}
            text={COMMUNITY_SAFE_LINE}
            actionLabel="Try again"
            onAction={() => refresh(true)}
          />
        ) : !joined ? (
          <EmptyState
            icon="people-outline"
            title="You are not in Community yet"
            text="Nothing about you is shared until you create a profile."
            actionLabel="Open Community"
            onAction={() => goCommunity(navigation, 'Community')}
            actionAccessibilityLabel="Open Community"
          />
        ) : (
          <>
            {/* Round 7 (2026-12-20, V7-003): each chip group with its helper sits in a filled form panel under its heading. */}
            <SectionHeader title="Who can follow you" />
            <Band form>
              <BandBody>
                {/* Design pass round 3 (2026-12-19): each pick-one control here is the kit chip row (equal chips). */}
                <ChipRow
                  accessibilityLabel="Who can follow you"
                  options={[
                    { value: 'public', label: 'Anyone', disabled: busy },
                    { value: 'followers', label: 'People I approve', disabled: busy },
                  ]}
                  value={visibility}
                  onChange={changeVisibility}
                />
                <Text style={[t.type.bodySm, { color: t.colors.textMuted }]}>
                  {visibility === 'public'
                    ? 'Anyone signed in can follow you and see what you post.'
                    : 'You approve every follower before they see what you post.'}
                </Text>
              </BandBody>
            </Band>
            <BandGap />

            <SectionHeader title={CONNECT_FROM_HEADING} />
            <Band form>
              <BandBody>
                <ChipRow
                  accessibilityLabel={CONNECT_FROM_HEADING}
                  options={CONNECT_FROM_OPTIONS.map((opt) => ({ value: opt.value, label: CONNECT_FROM_CHIP_LABELS[opt.value] ?? opt.label, accessibilityLabel: opt.label }))}
                  value={connectFrom}
                  onChange={changeConnectFrom}
                />
                <Text style={[t.type.bodySm, { color: t.colors.textMuted }]}>
                  {CONNECT_FROM_LINES[connectFrom]}
                </Text>
              </BandBody>
            </Band>
            <BandGap />

            <SectionHeader title="Gym and place" />
            <Band panel>
              <SwitchRow
                icon="business-outline"
                title="Show my gym"
                subtitle="Others can see the gym you train at. You always see it yourself."
                value={showGym}
                onValueChange={changeShowGym}
              />
              <SwitchRow
                icon="location-outline"
                title="Show my place"
                subtitle="Others can see your town or postcode district. You always see it yourself."
                value={showPlace}
                onValueChange={changeShowPlace}
              />
            </Band>
            <BandGap />

            {/* Design audit r8 V-109: a heading with nothing under it is not drawn; every row here needs the share settings. */}
            {share ? <SectionHeader title="What you share" /> : null}
            {share ? <Band panel>
              {share ? (
                <SwitchRow
                  icon="share-social-outline"
                  title="Share what I did"
                  subtitle={sharingOn ? automaticPostingSentence(share.sessions_audience) : NO_AUTO_POST_SENTENCE}
                  value={sharingOn}
                  onValueChange={toggleShareSessions}
                />
              ) : null}
              {share && sharingOn ? (
                isMinor ? (
                  <BandBody>
                    <Text style={[t.type.bodySm, { color: t.colors.textMuted }]}>Shared with people who follow you.</Text>
                  </BandBody>
                ) : (
                  <BandBody>
                    <ChipRow
                      accessibilityLabel="Who sees what you did"
                      options={SESSIONS_AUDIENCE_VALUES.map((value) => ({
                        value,
                        label: SESSIONS_AUDIENCE_LABELS[value],
                        disabled: value === 'groups' && !hasGroups,
                      }))}
                      value={share.sessions_audience}
                      onChange={(value) => saveShareSessionsChange({ ...share, sessions_audience: value })}
                    />
                    {hasGroups ? null : (
                      <Text style={[t.type.bodySm, { color: t.colors.textMuted }]}>You are not in any groups yet.</Text>
                    )}
                  </BandBody>
                )
              ) : null}
              {share && !isMinor ? (
                <>
                  <SwitchRow
                    icon="calendar-outline"
                    title="Share my consistency"
                    subtitle="Your sessions this week, this month and your weeks in a row. Never your weight or food."
                    value={!!share.consistency}
                    onValueChange={(v) => changeBand('consistency', v)}
                  />
                  <SwitchRow
                    icon="person-outline"
                    title="Share my age group"
                    subtitle="Worked out from your date of birth when this is on."
                    value={!!share.age_band}
                    onValueChange={(v) => changeBand('age_band', v)}
                  />
                  <SwitchRow
                    icon={ICON_MEANING.showTraining}
                    title="Show when I am training"
                    subtitle="People who follow you, and your groups, see that you are training while a session is open. It clears when you finish."
                    value={showTraining}
                    onValueChange={changeShowTraining}
                  />
                </>
              ) : null}
            </Band> : null}
            {share ? <BandGap /> : null}

            {/* Design pass round 3 (2026-12-19): the heading over ONE panel, the empty line or the people as its rows
                (the empty line sat bare under the heading). */}
            <SectionHeader title="Blocked" />
            <Band panel>
              {loading || listsState === 'waiting' ? <SkeletonPersonRow /> : null}
              {!loading && listsState === 'error' ? (
                <BandLine
                  text="Could not load your blocked list."
                  action={{ label: 'Try again', onPress: load, accessibilityLabel: 'Try loading your blocked list again' }}
                />
              ) : null}
              {!loading && listsState === 'ok' && !lists.blocked.length ? (
                <BandLine text="You have not blocked anyone." />
              ) : null}
              {lists.blocked.map((row) => {
                const card = row.card ?? row;
                return (
                  <ProfileCard
                    key={card.user_id}
                    card={card}
                    showFollow={false}
                    compact
                    inBand
                    trailing={(
                      <Button
                        variant="secondary"
                        size="sm"
                        fullWidth={false}
                        title="Unblock"
                        onPress={() => undo('blocked', card)}
                        accessibilityLabel={`Unblock @${card.handle}`}
                      />
                    )}
                  />
                );
              })}
            </Band>
            <BandGap />

            {/* Design pass round 3 (2026-12-19): the heading over ONE panel, the empty line or the people as its rows
                (the empty line sat bare under the heading). */}
            <SectionHeader title="Muted" />
            <Band panel>
              {loading || listsState === 'waiting' ? <SkeletonPersonRow /> : null}
              {!loading && listsState === 'error' ? (
                <BandLine
                  text="Could not load your muted list."
                  action={{ label: 'Try again', onPress: load, accessibilityLabel: 'Try loading your muted list again' }}
                />
              ) : null}
              {!loading && listsState === 'ok' && !lists.muted.length ? (
                <BandLine text="You have not muted anyone." />
              ) : null}
              {lists.muted.map((row) => {
                const card = row.card ?? row;
                return (
                  <ProfileCard
                    key={card.user_id}
                    card={card}
                    showFollow={false}
                    compact
                    inBand
                    trailing={(
                      <Button
                        variant="secondary"
                        size="sm"
                        fullWidth={false}
                        title="Unmute"
                        onPress={() => undo('muted', card)}
                        accessibilityLabel={`Unmute @${card.handle}`}
                      />
                    )}
                  />
                );
              })}
            </Band>
            <BandGap />

            <SectionHeader title="Your Community account" />
            {/* B12: Edit profile, Followers, Connections and Community rules live on You (CommunityHubScreen); this panel keeps only what belongs to privacy and leaving. */}
            <Band panel>
              {me?.is_moderator ? (
                <EntryRow
                  first
                  icon="shield-outline"
                  title="Moderation queue"
                  onPress={() => goCommunity(navigation, 'CommunityModeration')}
                  accessibilityLabel="Open the moderation queue"
                />
              ) : null}
              <EntryRow
                first={!me?.is_moderator}
                icon="exit-outline"
                title="Leave Community"
                destructive
                onPress={confirmLeave}
                accessibilityLabel="Leave Community"
              />
            </Band>
          </>
        )}
      </ScrollView>
      </PageHeader>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingTop: spacing.lg, paddingBottom: spacing.xxl },
});
