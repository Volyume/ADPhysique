/**
 * CommunityGroupScreen (communities revamp 2026-09-10: `docs/communities-
 * revamp-2026-09-10/21-PHASE1-SPEC.md` section 4; `20-BLUEPRINT.md`
 * section 9's group page; server contract `supabase/migrate_165_
 * community_boards_groups.sql` `community_group_get`).
 *
 * `BackHeader` carries the group's name and the 48 dp menu glyph, so the
 * body no longer repeats the name (no `h2`, no `Card`): one `label` line
 * ("8 members . invite only"; the Together line is phase 3), the blurb
 * when present (`bodySm`, up to two lines -- restored by lead ruling
 * 2026-09-10, running text was never banned by presentation rule 1),
 * Members (`SectionHeader`) with `PersonRow`s from the group's week board and a
 * trailing "See all" to `CommunityGroupMembers`, Activity (`SectionHeader`) with
 * the members' stories as `ActivityItemRow`s. A non-member sees the Join
 * or Request `Button` in place of both (the board and feed reads are
 * member-only, unchanged from before). Admin actions (Edit, Invite, Share
 * link, Close group), Leave and Report stay exactly in the existing
 * `MenuSheet`.
 *
 * D221 Stage 3 adds the presence band, the Chat band (latest three messages,
 * unread count, Open chat), the Challenge band (admins start and end it) and
 * Decline on an invite.
 *
 * A quiet viewer (calm mode or an open ED flag, `useCommunityQuiet`) sees
 * members as plain names A to Z, with no ranks, counts, day dots, trained-today
 * mark, "Respect everyone" or "together this week".
 *
 * Route params: { id: groupId } (also reached via the `g/?id=` deep link,
 * RootNavigator's linking config).
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import BackHeader from '../components/BackHeader';
import { usePageSide } from '../components/Page';
import { listContent } from '../components/community/CommunityScreen';
import EmptyState, { COMMUNITY_SAFE_LINE } from '../components/community/QuietEmpty';
import SkeletonPersonRow from '../components/community/SkeletonPersonRow';
import Button from '../components/Button';
import SectionHeader from '../components/community/SectionHeader';
import SkeletonPostRow from '../components/community/SkeletonPostRow';
import Band, { BandGap, BandLine } from '../components/community/Band';
import EntryRow from '../components/community/EntryRow';
import HeaderGlyph from '../components/community/HeaderGlyph';
import PersonRow from '../components/community/PersonRow';
import PostRow from '../components/community/PostRow';
import RespectAllRow from '../components/community/RespectAllRow';
import PresenceBand from '../components/community/PresenceBand';
import ChallengeSheet from '../components/community/ChallengeSheet';
import MenuSheet from '../components/community/MenuSheet';
import ReportSheet from '../components/community/ReportSheet';
import GroupInviteSheet from '../components/community/GroupInviteSheet';
import { useToast } from '../components/Toast';
import { appAlert } from '../components/AppAlert';
import useTheme from '../hooks/useTheme';
import useCommunityMe from '../hooks/useCommunityMe';
import useCommunityQuiet from '../hooks/useCommunityQuiet';
import { colors, spacing, radius } from '../styles/theme';
import {
  getGroup, joinGroup, leaveGroup, closeGroup, loadGroupFeed, reactToPost,
  loadBoard, metricLabel, togetherLine, acceptGroupInvite, declineGroupInvite,
  loadGroupMessages, listMyGroups, loadChallengeBoard, createChallenge, endChallenge,
  challengeDaysLine, challengeTotalLine, challengeFailureLine, consistencyGateState,
} from '../lib/community';
import { RESTRICTION_REFUSALS } from '../lib/community/restriction';
import { challengeStartsLine } from '../lib/community/challenges';
import { groupAccessLine } from '../lib/community/hubDisplay';
import { localDayKey } from '../lib/dayKey';
import { plural } from '../lib/displayFormat';

const PAGE = 20;

const REFUSALS = {
  offline: 'You are offline. Try again when you have a connection.',
  ...RESTRICTION_REFUSALS,
  minor_restricted: 'Groups are not available under 18.',
  already_member: 'You are already in this group.',
  group_closed: 'This group is closed.',
  last_admin: 'Promote someone else to admin before leaving.',
  not_found: 'This group is no longer available.',
};

/** "8 members . invite only" (spec section 4, and the same wording the
 * Hub's GroupRow line uses): member count first, access lower-case. Kept
 * local rather than exported from `lib/`, same precedent as the Hub's
 * own copy of this helper. */
function groupLine(group, redesign = false) {
  // Review item 34, and quiet when empty (founder ruling 22 Dec 2026): a group
  // with no members to count says only how it is joined.
  const n = Number(group?.memberCount ?? 0);
  if (redesign) return groupAccessLine(group);
  if (n <= 0) return groupAccessLine(group);
  const access = group?.access === 'invite' ? 'invite only' : 'open';
  return `${n} ${plural(n, 'member')} · ${access}`;
}

export default function CommunityGroupScreen({ navigation, route }) {
  const t = useTheme();
  const toast = useToast();
  const side = usePageSide();
  const { me } = useCommunityMe();
  const groupId = route?.params?.id ?? route?.params?.scopeKey ?? null;
  // Early days (26-EARLY-DAYS-SPEC.md 1.7): an invite link carries its
  // token as `t` (`volyume://g/?id=<id>&t=<token>`), which the linking
  // config hands over as a route param. Consumed by Accept invite below;
  // it was never read before, so a link into an invite-only group (the
  // default) turned into a join REQUEST.
  const inviteToken = typeof route?.params?.t === 'string' && route.params.t.trim() ? route.params.t.trim() : null;
  const isMinor = !!me?.is_minor;

  const [group, setGroup] = useState(null);
  const [board, setBoard] = useState(null);
  const [feedRows, setFeedRows] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [paging, setPaging] = useState(false);
  const [error, setError] = useState(null);
  const [joining, setJoining] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  // D221 Stage 3: chat band, challenge band, presence gate.
  const [chat, setChat] = useState({ messages: [], unread: 0, failed: false });
  const [challengeBoard, setChallengeBoard] = useState(null);
  const [challengeSheetOpen, setChallengeSheetOpen] = useState(false);
  const [gated, setGated] = useState(true); // fails closed until the gate answers
  const [declining, setDeclining] = useState(false);
  const meUid = me?.profile?.user_id ?? null;

  // Calm mode or an open ED flag hides presence and the challenge (the server
  // withholds both too; both checks must agree to show).
  useEffect(() => {
    if (!meUid) { setGated(true); return undefined; }
    let alive = true;
    consistencyGateState(meUid, true)
      .then(({ gated: g }) => { if (alive) setGated(g); })
      .catch(() => { if (alive) setGated(true); });
    return () => { alive = false; };
  }, [meUid]);

  // Re-read on focus. Quiet until both checks clear.
  const quiet = useCommunityQuiet(meUid) !== 'open';

  const load = useCallback(async () => {
    if (!groupId) return;
    setLoading(true);
    try {
      const g = await getGroup(groupId);
      setGroup(g);
      setError(null);
      if (g?.myState === 'member') {
        const [b, feed] = await Promise.all([
          loadBoard({ scope: 'group', scopeKey: groupId, window: 'week', limit: PAGE }),
          loadGroupFeed(groupId, { limit: PAGE }),
        ]);
        setBoard(b);
        setFeedRows(feed.rows);
        setCursor(feed.cursor);
        // Chat band and challenge band: each its own best-effort read, so a
        // failure here never costs the page.
        Promise.all([
          loadGroupMessages(groupId, { limit: 3 }).catch(() => ({ messages: [], failed: true })),
          listMyGroups().catch(() => []),
        ]).then(([page, mine]) => {
          const row = mine.find((r) => r.group?.id === groupId);
          setChat({ messages: page.messages, unread: row?.unread ?? 0, failed: !!page.failed });
        });
        if (g.activeChallengeId) {
          loadChallengeBoard(g.activeChallengeId).then(setChallengeBoard).catch(() => setChallengeBoard(null));
        } else {
          setChallengeBoard(null);
        }
      } else {
        setChat({ messages: [], unread: 0, failed: false });
        setChallengeBoard(null);
        setBoard(null);
        setFeedRows([]);
        setCursor(null);
      }
    } catch (e) {
      setError(e?.code ?? 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => { load(); }, [load]);

  const onEndReached = useCallback(async () => {
    if (paging || !cursor || !feedRows.length || group?.myState !== 'member') return;
    setPaging(true);
    try {
      const page = await loadGroupFeed(groupId, { cursor, limit: PAGE });
      if (page.rows.length) {
        setFeedRows((prev) => [...prev, ...page.rows]);
        setCursor(page.cursor);
      } else {
        setCursor(null);
      }
    } catch (_e) {
      // The cursor stays, so the next scroll to the end asks for the page again.
    } finally {
      setPaging(false);
    }
  }, [cursor, feedRows.length, group?.myState, groupId, paging]);

  function openProfile(card, rect) {
    if (card?.handle) {
      navigation.navigate('CommunityProfile', { handle: card.handle, __heroOrigin: rect || undefined });
    }
  }

  // The heart is `PostRow`'s (optimistic, reverts with a calm toast); this
  // keeps the page's own copy of the count in step once the call landed.
  function applyRespect(postId, on) {
    setFeedRows((prev) => prev.map((r) => (r.post.id === postId
      ? { ...r, myReaction: on, post: { ...r.post, reaction_count: Math.max(0, Number(r.post.reaction_count ?? 0) + (on ? 1 : -1)) } }
      : r)));
  }

  // Phase 3 (blueprint section 9's group page; lead ruling): "Share a
  // workout with the group", top of ACTIVITY, members only. Opens Compose
  // on the caller's own most recently completed workout with this group
  // preselected as the audience (the manual audience chooser task 3
  // built). F7 fix: the read is an id-only SELECT
  // (`getLatestCompletedWorkoutId`), never the full workout row (private
  // notes included) that `getAllWorkouts` would have carried for a
  // single id this screen never renders.
  const [sharingWorkout, setSharingWorkout] = useState(false);
  async function shareWorkoutWithGroup() {
    if (sharingWorkout || !me?.profile?.user_id) return;
    setSharingWorkout(true);
    try {
      // eslint-disable-next-line global-require
      const { getLatestCompletedWorkoutId } = require('../lib/database');
      const latestId = await getLatestCompletedWorkoutId(me.profile.user_id);
      if (!latestId) {
        toast.show('Finish a workout first, then share it here.');
        return;
      }
      navigation.navigate('CommunityCompose', {
        kind: 'session', workoutId: latestId, presetGroupId: groupId,
      });
    } catch (_e) {
      toast.show('Could not open that just now.', { variant: 'error' });
    } finally {
      setSharingWorkout(false);
    }
  }

  // Decline an invite (D221 3b), on the page an invited person lands on.
  async function doDecline() {
    if (declining) return;
    setDeclining(true);
    try {
      await declineGroupInvite(groupId);
      toast.show('Invite declined.');
      navigation.goBack();
    } catch (e) {
      if (e?.code === 'not_found') navigation.goBack();
      else toast.show(REFUSALS[e?.code] ?? 'Could not decline that invite just now.', { variant: 'error' });
    } finally {
      setDeclining(false);
    }
  }

  async function doCreateChallenge(input) {
    try {
      await createChallenge(groupId, input);
      toast.show('Challenge started.');
      await load();
      return true;
    } catch (e) {
      toast.show(RESTRICTION_REFUSALS[e?.code] ?? challengeFailureLine(e?.code), { variant: 'error' });
      return false;
    }
  }

  function confirmEndChallenge() {
    appAlert('End this challenge?', 'It ends for everyone in the group. Nobody loses their workouts.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'End challenge',
        style: 'destructive',
        onPress: async () => {
          try {
            await endChallenge(challengeBoard?.challenge?.id);
            toast.show('Challenge ended.');
            await load();
          } catch (e) {
            toast.show(challengeFailureLine(e?.code), { variant: 'error' });
          }
        },
      },
    ]);
  }

  async function doJoin() {
    if (isMinor || joining) return;
    setJoining(true);
    try {
      const out = await joinGroup(groupId);
      toast.show(out.state === 'requested' ? 'Requested to join.' : 'Joined.');
      await load();
    } catch (e) {
      toast.show(REFUSALS[e?.code] ?? 'Could not join that group just now.', { variant: 'error' });
    } finally {
      setJoining(false);
    }
  }

  // Accept an invite link (spec 1.7): the token IS the invitation, so an
  // invite-only group joins instantly; an expired or unknown token says
  // so; an existing membership just refreshes.
  async function doAccept() {
    if (isMinor || accepting || !inviteToken) return;
    // A token is a uuid; anything else is a mangled link, said calmly
    // rather than as a cast error from the server (review note 12).
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(inviteToken)) {
      toast.show('This invite link has expired.', { variant: 'error' });
      return;
    }
    setAccepting(true);
    try {
      const joined = await acceptGroupInvite({ token: inviteToken });
      toast.show('Joined.');
      // The token names its own group (review fix 3): if the link's `id`
      // was for another group, the page moves to the one actually joined.
      // Either way the token is spent, so the invited block goes.
      const joinedId = joined?.id ?? groupId;
      navigation.setParams({ id: joinedId, t: undefined });
      if (joinedId === groupId) await load();
    } catch (e) {
      if (e?.code === 'already_member') {
        navigation.setParams({ t: undefined });
        await load();
      } else {
        toast.show(e?.code === 'not_found'
          ? 'This invite link has expired.'
          : (REFUSALS[e?.code] ?? 'Could not accept that invite just now.'), { variant: 'error' });
      }
    } finally {
      setAccepting(false);
    }
  }

  // L9 (D221): Leave and Close confirm with the house sheet. Leaving or
  // closing never touches anyone's training data, and the copy says so.
  function confirmLeave() {
    setMenuOpen(false);
    appAlert('Leave this group?', 'You stop seeing its posts. Your training is untouched, and you can join again if it is open.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Leave group', style: 'destructive', onPress: doLeave },
    ]);
  }

  function confirmClose() {
    setMenuOpen(false);
    appAlert('Close this group?', 'It closes for everyone in it. Nobody loses their training or their own posts.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Close group', style: 'destructive', onPress: doClose },
    ]);
  }

  async function doLeave() {
    setMenuOpen(false);
    try {
      await leaveGroup(groupId);
      toast.show('You left the group.');
      navigation.goBack();
    } catch (e) {
      toast.show(REFUSALS[e?.code] ?? 'Could not leave that group just now.', { variant: 'error' });
    }
  }

  async function doClose() {
    setMenuOpen(false);
    try {
      await closeGroup(groupId);
      toast.show('Group closed.');
      await load();
    } catch (e) {
      toast.show(REFUSALS[e?.code] ?? 'Could not close that group just now.', { variant: 'error' });
    }
  }

  const isMember = group?.myState === 'member';

  // Own row pinned at the bottom when off-page, the same pattern
  // `CommunityDimensionScreen` and `CommunityBoardScreen` already use.
  // Computed above the `!groupId` early return (rules of hooks: every
  // hook this component calls must run on every render, including the
  // one render where there is no groupId at all).
  const youOffPage = isMember && board?.you && !board.rows.some((r) => r.isYou);
  const displayMembers = useMemo(() => {
    if (!board) return [];
    const all = !youOffPage || !me?.profile ? board.rows : [...board.rows, {
      card: me.profile,
      metric: board.you.metric,
      trainedDays: [],
      trainedToday: false,
      isYou: true,
      rank: board.thresholdMet ? board.you.rank : null,
    }];
    if (!quiet) return all;
    // A quiet viewer: names A to Z, so the order says nothing either.
    const nameOf = (r) => String(r.card?.display_name || r.card?.handle || '');
    return [...all].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  }, [board, youOffPage, me, quiet]);

  if (!groupId) return null;

  const isAdmin = group?.myRole === 'admin';
  const isRequested = group?.myState === 'requested';

  // D221 V8: one bare 48 dp glyph in `textPrimary`.
  const headerAction = isMember ? (
    <HeaderGlyph icon="ellipsis-horizontal" label="Group menu" onPress={() => setMenuOpen(true)} />
  ) : null;

  const menuRows = [
    ...(isAdmin ? [{
      icon: 'create-outline',
      label: 'Edit',
      onPress: () => {
        setMenuOpen(false);
        navigation.navigate('CommunityGroupCreate', {
          mode: 'edit',
          group: { id: group.id, name: group.name, blurb: group.blurb, access: group.access },
        });
      },
    }, {
      icon: 'person-add-outline',
      label: 'Invite people',
      onPress: () => { setMenuOpen(false); setInviteOpen(true); },
    }] : []),
    {
      icon: 'people-outline',
      label: 'View members',
      onPress: () => {
        setMenuOpen(false);
        navigation.navigate('CommunityGroupMembers', { id: groupId, name: group?.name, myRole: group?.myRole });
      },
    },
    {
      icon: 'flag-outline',
      label: 'Report this group',
      onPress: () => { setMenuOpen(false); setReportOpen(true); },
    },
    ...(isAdmin ? [{
      icon: 'lock-closed-outline',
      label: 'Close group',
      tone: 'destructive',
      onPress: confirmClose,
    }] : []),
    {
      icon: 'exit-outline',
      label: 'Leave group',
      tone: 'destructive',
      onPress: confirmLeave,
    },
  ];

  const empty = loading ? (
    <View>
      <Band style={styles.postCard}><SkeletonPostRow /></Band>
      <Band style={styles.postCard}><SkeletonPostRow /></Band>
    </View>
  ) : error ? (
    <EmptyState
      icon="cloud-offline-outline"
      title={error === 'offline' ? 'You are offline' : 'Could not load this group'}
      text={error === 'offline'
        ? 'Community needs a connection. Your training is unaffected.'
        : COMMUNITY_SAFE_LINE}
      actionLabel="Try again"
      onAction={load}
      actionAccessibilityLabel="Try loading this group again"
    />
  ) : null;

  const together = quiet ? null : togetherLine(group);
  const summaryBand = (
    <Band style={styles.summary}>
      <Text style={[t.type.label, { color: t.colors.textSecondary }]}>
        {groupLine(group, !!t.redesign)}
      </Text>
      {/* Lead ruling 2026-09-10 (communities revamp): restored, bodySm,
          capped to two lines, under the label line. */}
      {group?.blurb ? (
        <Text style={[t.type.bodySm, { color: t.colors.textSecondary }]} numberOfLines={2}>
          {group.blurb}
        </Text>
      ) : null}
      {/* "Together this week": a label line plus a 2 dp bar. Null (a
          non-member of an invite-only group) renders no line at all. The
          bar is neutral: amber is not one of the sanctioned uses (V7). */}
      {together ? (
        <View style={styles.togetherWrap}>
          <Text style={[t.type.label, { color: t.colors.textSecondary }]}>
            {together}
          </Text>
          {group.togetherPlannedWeek > 0 ? (
            <View style={[styles.togetherTrack, { backgroundColor: t.colors.surface2 }]}>
              <View
                style={[styles.togetherFill, {
                  backgroundColor: t.colors.textSecondary,
                  width: `${Math.round(Math.min(1, group.togetherSessionsWeek / group.togetherPlannedWeek) * 100)}%`,
                }]}
              />
            </View>
          ) : null}
        </View>
      ) : null}
      {!isMember && !isMinor && inviteToken && !isRequested ? (
        <>
          <Text style={[t.type.bodySm, { color: t.colors.textSecondary }]}>
            You have been invited to this group.
          </Text>
          <Button
            variant="primary"
            title="Accept invite"
            loading={accepting}
            disabled={accepting}
            onPress={doAccept}
            accessibilityLabel="Accept the invite to this group"
            style={styles.joinBtn}
          />
        </>
      ) : null}
      {group?.myState === 'invited' && !isMinor && !inviteToken ? (
        <View style={styles.inviteRow}>
          <Button
            variant="primary"
            title="Accept invite"
            loading={accepting}
            disabled={accepting || declining}
            onPress={async () => {
              setAccepting(true);
              try { await acceptGroupInvite({ groupId }); toast.show('Joined.'); await load(); } catch (e) {
                toast.show(REFUSALS[e?.code] ?? 'Could not accept that invite just now.', { variant: 'error' });
              } finally { setAccepting(false); }
            }}
            accessibilityLabel="Accept the invite to this group"
          />
          <Button
            variant="tertiary"
            size="sm"
            fullWidth={false}
            title="Decline"
            disabled={accepting || declining}
            onPress={doDecline}
            accessibilityLabel="Decline the invite to this group"
          />
        </View>
      ) : null}
      {!isMember && !isMinor && group?.myState !== 'invited' && (!inviteToken || isRequested) ? (
        // Design audit 2026-12-19 (#84): the kit's full-width 52 px primary, as every other primary in the app.
        <Button
          variant="primary"
          title={isRequested ? 'Requested' : 'Join'}
          disabled={isRequested}
          loading={joining}
          onPress={doJoin}
          accessibilityLabel={isRequested ? 'Join requested' : 'Join group'}
          style={styles.joinBtn}
        />
      ) : null}
    </Band>
  );

  const trainedTodayCount = (board?.rows ?? []).filter((r) => r.trainedToday).length;
  const chatLines = chat.messages.slice(0, 3);
  const challenge = challengeBoard?.challenge ?? null;
  const memberBands = isMember ? (
    <>
      {quiet ? null : (
        <PresenceBand
          trainingNow={group?.trainingNow ?? null}
          trainedToday={trainedTodayCount}
          gated={gated}
          gapAfter
        />
      )}
      <Band>
        <SectionHeader
          title="Chat"
          trailing={{
            label: 'Open chat',
            onPress: () => navigation.navigate('CommunityGroupChat', { id: groupId, name: group?.name }),
          }}
        />
        {chatLines.length ? chatLines.map((m) => (
          <Text key={m.id} style={[styles.chatLine, t.type.bodySm, { color: t.colors.textSecondary }]} numberOfLines={1}>
            {`${m.mine ? 'You' : (m.author?.display_name || m.author?.handle || 'Someone').split(' ')[0]}: ${m.body}`}
          </Text>
        )) : chat.failed ? (
          // F10: a failed read is not an empty chat.
          <BandLine
            text="Could not load the chat. Your training is unaffected."
            action={{ label: 'Try again', onPress: load, accessibilityLabel: 'Try loading the chat again' }}
          />
        ) : (
          <EntryRow
            first
            icon="create-outline"
            title="Say hello to the group"
            onPress={() => navigation.navigate('CommunityGroupChat', { id: groupId, name: group?.name })}
          />
        )}
        {chat.unread > 0 ? (
          <Text style={[styles.chatLine, t.type.caption, { color: t.colors.textMuted }]}>
            {`${chat.unread} unread`}
          </Text>
        ) : null}
      </Band>
      {!quiet && !gated && (challenge || isAdmin) ? (
        <>
          <BandGap />
          <Band>
            <SectionHeader title="Challenge" />
            {challenge ? (
              <>
                <View style={styles.chatLine}>
                  <Text style={[t.type.bodyStrong, { color: t.colors.textPrimary }]}>{challenge.name}</Text>
                  <Text style={[t.type.bodySm, { color: t.colors.textSecondary }]}>
                    {`${challengeStartsLine(challenge.startsOn, localDayKey()) ?? challengeDaysLine(challengeBoard.daysRemaining)} \u00b7 ${challengeTotalLine(challengeBoard.groupTotal, challenge.targetSessions)}`}
                  </Text>
                </View>
                {challengeBoard.members.map((m) => (
                  <PersonRow
                    key={m.userId}
                    inBand
                    person={{
                      user_id: m.userId, handle: m.handle, display_name: m.displayName, avatar_preset: m.avatarPreset, avatar_photo: m.avatarPhoto, isYou: m.me,
                    }}
                    metric={m.sessions > 0 ? `${m.sessions} ${plural(m.sessions, 'workout')}` : undefined}
                    onPress={() => openProfile({ handle: m.handle })}
                  />
                ))}
                {isAdmin ? (
                  <EntryRow icon="stop-circle-outline" title="End challenge" onPress={confirmEndChallenge} />
                ) : null}
              </>
            ) : (
              <EntryRow
                icon="trophy-outline"
                title="Start a challenge"
                subtitle="Count the group's workouts over a few weeks"
                onPress={() => setChallengeSheetOpen(true)}
              />
            )}
          </Band>
        </>
      ) : null}
      <BandGap />
      <Band>
        <SectionHeader
          title="Members"
          trailing={{
            label: 'See all',
            onPress: () => navigation.navigate('CommunityGroupMembers', { id: groupId, name: group?.name, myRole: group?.myRole }),
          }}
        />
        {displayMembers.map((row) => (
          <PersonRow
            key={row.card.user_id}
            inBand
            person={{ ...row.card, isYou: row.isYou }}
            metric={!quiet && Number(row.metric) > 0 ? metricLabel('week', row.metric) : undefined}
            days={quiet ? undefined : row.trainedDays}
            trainedToday={quiet ? undefined : row.trainedToday}
            rank={!quiet && board?.thresholdMet ? row.rank : undefined}
            onPress={() => openProfile(row.card)}
            onPressWithLayout={(rect) => openProfile(row.card, rect)}
          />
        ))}
        {/* L9 (D221): the invite door is a visible row for an admin, so it
            is found on the page the group is created on and never only
            inside the menu. */}
        {isAdmin ? (
          <EntryRow
            icon="person-add-outline"
            title="Invite people"
            onPress={() => setInviteOpen(true)}
            accessibilityLabel="Invite people to this group"
          />
        ) : null}
        {/* Phase 3 (spec section 5): "Respect everyone who trained today",
            foot of the roster. */}
        {quiet ? null : (
          <RespectAllRow
            scope="group"
            scopeKey={groupId}
            hasTrainedToday={displayMembers.some((row) => row.trainedToday && !row.isYou)}
          />
        )}
      </Band>
      <BandGap />
      <Band>
        <SectionHeader title="Activity" />
        {/* Phase 3, lead ruling: top of ACTIVITY, members only. */}
        <EntryRow
          icon="barbell-outline"
          title="Share your latest workout with the group"
          onPress={sharingWorkout ? undefined : shareWorkoutWithGroup}
          disabled={sharingWorkout}
        />
      </Band>
    </>
  ) : null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <BackHeader title={group?.name || 'Group'} right={headerAction} />
      {loading && !group ? (
        <View>
          <Band>
            <SkeletonPersonRow />
            <SkeletonPersonRow />
            <SkeletonPersonRow />
          </Band>
          <BandGap />
          <Band style={styles.postCard}><SkeletonPostRow /></Band>
          <Band style={styles.postCard}><SkeletonPostRow /></Band>
        </View>
      ) : error && !group ? (
        <View style={listContent(side)}>{empty}</View>
      ) : (
        <FlashList
          data={isMember ? feedRows : []}
          keyExtractor={(item) => item.post.id}
          renderItem={({ item }) => (
            <Band style={styles.postCard}>
              <PostRow
                last
                item={item}
                onPress={() => navigation.navigate('CommunityPost', { id: item.post.id })}
                onPressWithLayout={(rect) => navigation.navigate('CommunityPost', {
                  id: item.post.id, __heroOrigin: rect || undefined,
                })}
                onRespect={(next) => reactToPost(item.post.id, next, item.author?.user_id)}
                onRespected={(next) => applyRespect(item.post.id, next)}
                onOpenPerson={(author) => openProfile(author)}
              />
            </Band>
          )}
          ListHeaderComponent={(
            <View>
              {summaryBand}
              {memberBands}
            </View>
          )}
          ListEmptyComponent={empty}
          ListFooterComponent={paging ? (
            <ActivityIndicator color={t.colors.primary} style={styles.footer} />
          ) : null}
          contentContainerStyle={styles.list}
          onEndReachedThreshold={0.4}
          onEndReached={onEndReached}
          refreshControl={(
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                try { await load(); } finally { setRefreshing(false); }
              }}
              tintColor={t.colors.textMuted}
              colors={[t.colors.primary]}
            />
          )}
        />
      )}
      <MenuSheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={group?.name || 'Group'} rows={menuRows} />
      <ReportSheet
        visible={reportOpen}
        onClose={() => setReportOpen(false)}
        targetKind="group"
        targetId={groupId}
      />
      <ChallengeSheet
        visible={challengeSheetOpen}
        onClose={() => setChallengeSheetOpen(false)}
        onCreate={doCreateChallenge}
      />
      <GroupInviteSheet
        visible={inviteOpen}
        onClose={() => setInviteOpen(false)}
        groupId={groupId}
        groupName={group?.name}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  // One app (founder verdict 2026-10-08): a post is a Card, spacing.md apart.
  postCard: { marginBottom: spacing.lg },
  // The Band around it is the one side gutter (`t.screenPadding`, the page token); no padding of its own here (LOC-975, D12).
  footer: { paddingVertical: spacing.lg },
  summary: { paddingVertical: spacing.md, gap: spacing.xs },
  chatLine: { paddingVertical: spacing.xs },
  inviteRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  joinBtn: { marginTop: spacing.sm },
  togetherWrap: { gap: spacing.xxs },
  togetherTrack: { height: radius.hair, borderRadius: radius.hair, overflow: 'hidden' },
  togetherFill: { height: '100%', borderRadius: radius.hair },
});
