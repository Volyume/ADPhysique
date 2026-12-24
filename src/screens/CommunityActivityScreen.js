/**
 * CommunityActivityScreen (blueprint sections 6, 7; SD-15)
 *
 * The in-app record of everything that happened to you in Community.
 * A push is an extra, never the record: a follow, reaction or comment
 * lands here whether or not the server was allowed to send
 * a notification (an open wellbeing check, a disabled category, quiet
 * hours).
 *
 * Follow requests sit above the list with Accept and Decline, because
 * deciding on them is the reason to open this screen. Connection requests
 * sit ABOVE those (discovery blueprint `docs/social-discovery-2026-09-06/
 * 70-DISCOVERY-BLUEPRINT.md` section 1): a connection is the stronger tie
 * and it carries the reasons and the note the person wrote, so it is the
 * first thing to answer.
 *
 * Opening the screen marks everything seen, which clears the amber dot
 * on the Today header.
 *
 * Founder defect 2026-09-14, lead ruling CR-17: every row here used to
 * sit on a `Card`, and a follow request drew a card for the person with
 * its two answers floating underneath, so the inbox read as a stack of
 * boxes while the Hub it opens from reads as flat rows.
 * `20-BLUEPRINT.md` section 9 rule 2 bans `Card` for people and
 * activity. Now: `ActivityRow` and `ProfileCard` are flat rows with a
 * `borderSubtle` hairline each, a follow request IS one of those rows
 * with Accept and Decline in its trailing slot, and a connection request
 * stays a taller flat block because it carries the reasons and the note
 * the person wrote, which is the whole point of the tier.
 *
 * LOC-871 (LOC-855 piece 14, F-349, F-353): the screen sits on the kit page,
 * so its empty state is inside the page side (never full bleed) with one
 * action, and the header says "Notifications", the word the Hub row and the
 * approved frame use. The route is still `CommunityActivity`.
 */

import { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native';
// E8 (founder decision 2026-07-02): every list in the app renders
// through FlashList, never an unrecycled FlatList. The props are the
// blueprint's own list contract (keyExtractor, onEndReached paging,
// pull-to-refresh, an empty state); the list underneath recycles.
import { FlashList } from '@shopify/flash-list';
import { setCommunityUnseen } from '../lib/community/unseen';
import { usePageSide } from '../components/Page';
import { CommunityListScreen, listContent } from '../components/community/CommunityScreen';
import EmptyState, { COMMUNITY_SAFE_LINE } from '../components/community/QuietEmpty';
import SectionHeader from '../components/community/SectionHeader';
import SkeletonPersonRow from '../components/community/SkeletonPersonRow';
import Band, { BandGap } from '../components/community/Band';
import ActivityRow from '../components/community/ActivityRow';
import ProfileCard from '../components/community/ProfileCard';
import ConnectRequestRow from '../components/community/ConnectRequestRow';
import Button from '../components/Button';
import { useToast } from '../components/Toast';
import useTheme from '../hooks/useTheme';
import useCommunityMe from '../hooks/useCommunityMe';
import { spacing } from '../styles/theme';
import {
  loadActivity, markActivitySeen, pendingFollowRequests, respondToFollow,
  respondToConnect, callCommunity,
} from '../lib/community';

const PAGE = 30;

/**
 * The connection requests waiting for an answer, with the reasons and the
 * note the requester attached.
 *
 * Those two fields live on the connection row, and
 * `community_list_connections` is the only place that serves them
 * (migrate_161: "Those two fields live on the connection row, so this is
 * the only place the Activity screen can read them from"). The landed
 * client helper `listConnections` answers `{people, cursor}` and drops
 * `requests`, so this screen reads the same RPC through the same
 * transport (the one place the consent, session and sign-out gates live)
 * and takes the array the helper leaves behind. Never throws: a screen
 * about what happened must still render the activity it did read.
 */
export async function pendingConnectRequests({ limit = PAGE } = {}) {
  try {
    const data = await callCommunity('community_list_connections', {
      _uid: null, _cursor: null, _limit: limit,
    });
    return Array.isArray(data?.requests) ? data.requests : [];
  } catch (_e) {
    return [];
  }
}

export default function CommunityActivityScreen({ navigation }) {
  const t = useTheme();
  const side = usePageSide();
  const toast = useToast();
  const { refresh: refreshMe } = useCommunityMe();

  const [rows, setRows] = useState([]);
  const [requests, setRequests] = useState([]);
  const [connectRequests, setConnectRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [paging, setPaging] = useState(false);
  const [cursor, setCursor] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [page, pending, connects] = await Promise.all([
        loadActivity({ limit: PAGE }),
        pendingFollowRequests({ limit: PAGE }).catch(() => ({ people: [] })),
        pendingConnectRequests({ limit: PAGE }),
      ]);
      setRows(page.activity);
      setRequests(pending?.people ?? []);
      setConnectRequests(connects);
      // The server mints the cursor (`ts|uuid`); a client-built one is
      // refused as `invalid_input`.
      setCursor(page.cursor);
      setError(null);
    } catch (e) {
      setError(e?.code ?? 'unavailable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Seen is a side effect of arriving, not of reading each row.
  useEffect(() => {
    markActivitySeen()
      // Optimistic clear of the tab dot; refreshMe republishes the truth
      // (a pending request still counts, as on the Today header dot).
      .then(() => { setCommunityUnseen(false); return refreshMe(true); })
      .catch(() => { /* the dot clears on the next load */ });
  }, [refreshMe]);

  const onEndReached = useCallback(async () => {
    if (paging || !cursor || !rows.length) return;
    setPaging(true);
    try {
      const page = await loadActivity({ cursor, limit: PAGE });
      if (page.activity.length) {
        setRows((prev) => [...prev, ...page.activity]);
        setCursor(page.cursor);
      } else {
        setCursor(null);
      }
    } catch (_e) {
      // The cursor stays, so the next scroll to the end asks for the page again.
    } finally {
      setPaging(false);
    }
  }, [cursor, paging, rows.length]);

  async function respond(card, accept) {
    if (busyId) return;
    setBusyId(card.user_id);
    try {
      await respondToFollow(card.user_id, accept);
      setRequests((prev) => prev.filter((r) => (r.card ?? r).user_id !== card.user_id));
      toast.show(accept ? `@${card.handle} is now following you` : 'Request declined');
      refreshMe(true).catch(() => { /* best effort */ });
    } catch (_e) {
      toast.show('Could not do that just now.', { variant: 'error' });
    } finally {
      setBusyId(null);
    }
  }

  async function respondConnect(card, accept) {
    if (busyId) return;
    setBusyId(card.user_id);
    try {
      await respondToConnect(card.user_id, accept);
      setConnectRequests((prev) => prev.filter(
        (r) => (r.requester ?? r.card ?? r).user_id !== card.user_id,
      ));
      // Declining is silent to the other person, and the toast says
      // nothing that suggests otherwise.
      toast.show(accept ? `You are connected with @${card.handle}` : 'Request declined');
      refreshMe(true).catch(() => { /* best effort */ });
    } catch (_e) {
      toast.show('Could not do that just now.', { variant: 'error' });
    } finally {
      setBusyId(null);
    }
  }

  // A request is ANSWERED above, so its own row is not repeated in the list
  // beneath (the same rule follow requests already follow).
  const activityRows = rows.filter((r) => r.kind !== 'follow_request' && r.kind !== 'connect_request');

  // D221 V1: each section is a band; the requests answered above the list are
  // two bands of their own, the activity list is the third.
  const header = (
    <View>
      {connectRequests.length ? (
        <>
          <Band>
            <SectionHeader title="Connection requests" />
            {connectRequests.map((row) => {
              const card = row.requester ?? row.card ?? row;
              return (
                <ConnectRequestRow
                  key={card.user_id}
                  request={{ ...row, requester: card }}
                  busy={busyId === card.user_id}
                  onPress={() => navigation.navigate('CommunityProfile', { handle: card.handle })}
                  onAccept={() => respondConnect(card, true)}
                  onDecline={() => respondConnect(card, false)}
                />
              );
            })}
          </Band>
          <BandGap />
        </>
      ) : null}
      {requests.length ? (
        <>
          <Band>
            <SectionHeader title="Follow requests" />
            {requests.map((row) => {
              const card = row.card ?? row;
              return (
                <ProfileCard
                  key={card.user_id}
                  card={card}
                  showFollow={false}
                  compact
                  onPress={() => navigation.navigate('CommunityProfile', { handle: card.handle })}
                  onPressWithLayout={(rect) => navigation.navigate('CommunityProfile', {
                    handle: card.handle, __heroOrigin: rect || undefined,
                  })}
                  trailing={(
                    <View style={styles.requestActions}>
                      <Button
                        variant="primary"
                        size="sm"
                        fullWidth={false}
                        title="Accept"
                        loading={busyId === card.user_id}
                        onPress={() => respond(card, true)}
                        accessibilityLabel={`Accept the follow request from @${card.handle}`}
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        fullWidth={false}
                        title="Decline"
                        disabled={busyId === card.user_id}
                        onPress={() => respond(card, false)}
                        accessibilityLabel={`Decline the follow request from @${card.handle}`}
                      />
                    </View>
                  )}
                />
              );
            })}
          </Band>
          <BandGap />
        </>
      ) : null}
      {activityRows.length ? (
        <Band>
          <SectionHeader title="Activity" />
        </Band>
      ) : null}
    </View>
  );

  const empty = loading ? (
    <Band>
      <SkeletonPersonRow />
      <SkeletonPersonRow />
      <SkeletonPersonRow />
      <SkeletonPersonRow />
    </Band>
  ) : error ? (
    <EmptyState
      icon="cloud-offline-outline"
      title={error === 'offline' ? 'You are offline' : 'Could not load activity'}
      text={error === 'offline'
        ? 'Community needs a connection. Your training is unaffected.'
        : COMMUNITY_SAFE_LINE}
      actionLabel="Try again"
      onAction={load}
      actionAccessibilityLabel="Try loading activity again"
    />
  ) : requests.length || connectRequests.length ? null : (
    // A request waiting above is something to show, so the page is not empty.
    <EmptyState
      icon="notifications-outline"
      text="Follows, reactions and comments on your posts appear here."
      actionLabel="Find people"
      onAction={() => navigation.navigate('CommunityFindPeople')}
      actionAccessibilityLabel="Find people to follow"
    />
  );

  function open(item) {
    if (item.kind === 'comment' || item.kind === 'reaction') {
      if (item.target_id) navigation.navigate('CommunityPost', { id: item.target_id });
      return;
    }
    // Group notifications (recon 01 section 4): the row's target is the
    // group, not the actor, so a tap opens CommunityGroup with the id
    // rather than falling through to the actor's profile below.
    if (item.kind === 'group_request' || item.kind === 'group_accepted' || item.kind === 'group_invited') {
      if (item.target_id) navigation.navigate('CommunityGroup', { id: item.target_id });
      return;
    }
    if (item.actor?.handle) navigation.navigate('CommunityProfile', { handle: item.actor.handle });
  }

  return (
    <CommunityListScreen title="Notifications">
      <FlashList
        data={activityRows}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Band>
            <ActivityRow item={item} onPress={() => open(item)} />
          </Band>
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={paging ? (
          <ActivityIndicator color={t.colors.primary} style={styles.footer} />
        ) : null}
        contentContainerStyle={listContent(side)}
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
    </CommunityListScreen>
  );
}

const styles = StyleSheet.create({
  requestActions: { flexDirection: 'row', gap: spacing.sm },
  footer: { paddingVertical: spacing.lg },
});
