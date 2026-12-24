/**
 * CommunityGroupMembersScreen (community product audit `docs/community-
 * product-audit-2026-09-07/60-DESIGN-PROGRESS-COMMUNITY.md` section 3-4;
 * server contract `community_group_members(_group_id, _cursor, _limit)`).
 *
 * A flat roster: avatar 32, name, role badge. Admins additionally see
 * pending requests to approve, and get a row menu (Remove / Make admin)
 * on every other member. `community_group_members` itself only returns
 * request rows to an admin caller, so this screen never has to decide
 * that -- it renders whatever state each row carries.
 *
 * Route params: { id: groupId, name?, myRole? }
 */

import { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import EmptyState, { COMMUNITY_SAFE_LINE } from '../components/community/QuietEmpty';
import Icon from '../components/Icon';
import Press from '../components/Press';
import { usePageSide } from '../components/Page';
import { CommunityListScreen, listContent } from '../components/community/CommunityScreen';
import SectionHeader from '../components/community/SectionHeader';
import SkeletonPersonRow from '../components/community/SkeletonPersonRow';
import PersonRow from '../components/community/PersonRow';
import Band from '../components/community/Band';
import Button from '../components/Button';
import MenuSheet from '../components/community/MenuSheet';
import { appAlert } from '../components/AppAlert';
import { useToast } from '../components/Toast';
import useTheme from '../hooks/useTheme';
import useCommunityMe from '../hooks/useCommunityMe';
import { spacing } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import {
  listGroupMembers, approveGroupRequest, removeGroupMember, promoteGroupMember,
} from '../lib/community';
import { RESTRICTION_REFUSALS } from '../lib/community/restriction';

const PAGE = 20;

const ROLE_LABEL = Object.freeze({ admin: 'Admin', member: 'Member' });

const REFUSALS = {
  offline: 'You are offline. Try again when you have a connection.',
  ...RESTRICTION_REFUSALS,
  last_admin: 'Promote someone else to admin first.',
  not_found: 'This is no longer available.',
  not_allowed: 'You cannot do that here.',
};

/** One member: the shared roster row (D221 V3) with the role as its second
 * line and the admin's one action at the trailing edge. */
function MemberRow({ t, row, myRole, isYou, onOpen, onOpenMenu, onApprove, onDecline, busy }) {
  const card = row.card;
  const name = card.display_name || card.handle || 'Athlete';
  const isRequest = row.state === 'requested';
  const caption = isRequest ? 'Requested to join' : (ROLE_LABEL[row.role] ?? 'Member');
  let trailing = null;
  if (isRequest) {
    // The pair the Activity screen uses for a follow request.
    trailing = (
      <View style={styles.requestActions}>
        <Button
          variant="primary"
          size="sm"
          fullWidth={false}
          title="Approve"
          loading={busy}
          onPress={() => onApprove(card.user_id)}
          accessibilityLabel={`Approve ${name}`}
        />
        <Button
          variant="secondary"
          size="sm"
          fullWidth={false}
          title="Decline"
          disabled={busy}
          onPress={() => onDecline(card.user_id)}
          accessibilityLabel={`Decline ${name}`}
        />
      </View>
    );
  } else if (myRole === 'admin' && !isYou) {
    // Never on your own row: leaving is the group menu's job, not "Remove".
    trailing = (
      <Press
        onPress={() => onOpenMenu(row)}
        style={styles.action}
        label={`More actions for ${name}`}
      >
        <Icon name="more" role="control" color={t.colors.textPrimary} />
      </Press>
    );
  }
  return (
    <PersonRow
      person={{ ...card, caption, isYou }}
      trailing={trailing}
      onPress={() => onOpen(card.user_id)}
    />
  );
}

export default function CommunityGroupMembersScreen({ navigation, route }) {
  const t = useTheme();
  const side = usePageSide();
  const toast = useToast();
  const { me } = useCommunityMe();
  const myId = me?.profile?.user_id ?? null;
  const groupId = route?.params?.id ?? null;
  const groupName = route?.params?.name ?? 'Group';
  const myRole = route?.params?.myRole ?? null;

  const [rows, setRows] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [paging, setPaging] = useState(false);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [menuRow, setMenuRow] = useState(null);

  const load = useCallback(async () => {
    if (!groupId) return;
    setLoading(true);
    try {
      const page = await listGroupMembers(groupId, { limit: PAGE });
      setRows(page.members);
      setCursor(page.cursor);
      setError(null);
    } catch (e) {
      setError(e?.code ?? 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => { load(); }, [load]);

  const onEndReached = useCallback(async () => {
    if (paging || !cursor || !rows.length) return;
    setPaging(true);
    try {
      const page = await listGroupMembers(groupId, { cursor, limit: PAGE });
      if (page.members.length) {
        setRows((prev) => [...prev, ...page.members]);
        setCursor(page.cursor);
      } else {
        setCursor(null);
      }
    } catch (_e) {
      // The cursor stays, so the next scroll to the end asks for the page again.
    } finally {
      setPaging(false);
    }
  }, [cursor, groupId, paging, rows.length]);

  async function approve(userId) {
    setBusyId(userId);
    try {
      await approveGroupRequest(groupId, userId);
      setRows((prev) => prev.map((r) => (r.card.user_id === userId ? { ...r, state: 'member' } : r)));
      toast.show('Request approved.');
    } catch (e) {
      toast.show(REFUSALS[e?.code] ?? 'Could not approve that request just now.', { variant: 'error' });
    } finally {
      setBusyId(null);
    }
  }

  // `community_group_remove` deletes a 'requested' row too, and only counts
  // down for a member, so a decline needs no function of its own.
  async function decline(userId) {
    setBusyId(userId);
    try {
      await removeGroupMember(groupId, userId);
      setRows((prev) => prev.filter((r) => r.card.user_id !== userId));
      toast.show('Request declined.');
    } catch (e) {
      toast.show(REFUSALS[e?.code] ?? 'Could not decline that request just now.', { variant: 'error' });
    } finally {
      setBusyId(null);
    }
  }

  const nameOf = (card) => card.display_name || card.handle || 'this person';

  function confirmRemove(card) {
    appAlert('Remove from group?', `${nameOf(card)} will no longer be in this group.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove(card.user_id) },
    ]);
  }

  function confirmMakeAdmin(card) {
    appAlert('Make them an admin?', `${nameOf(card)} will be able to approve requests, remove members and close the group.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Make admin', onPress: () => makeAdmin(card.user_id) },
    ]);
  }

  async function remove(userId) {
    try {
      await removeGroupMember(groupId, userId);
      setRows((prev) => prev.filter((r) => r.card.user_id !== userId));
      toast.show('They have been removed from the group.');
    } catch (e) {
      toast.show(REFUSALS[e?.code] ?? 'Could not remove that member just now.', { variant: 'error' });
    }
  }

  async function makeAdmin(userId) {
    try {
      await promoteGroupMember(groupId, userId);
      setRows((prev) => prev.map((r) => (r.card.user_id === userId ? { ...r, role: 'admin' } : r)));
      toast.show('They are now an admin.');
    } catch (e) {
      toast.show(REFUSALS[e?.code] ?? 'Could not do that just now.', { variant: 'error' });
    }
  }

  const menuRows = menuRow ? [
    ...(menuRow.role !== 'admin' ? [{
      icon: 'ribbon-outline',
      label: 'Make admin',
      onPress: () => { setMenuRow(null); confirmMakeAdmin(menuRow.card); },
    }] : []),
    {
      icon: 'person-remove-outline',
      label: 'Remove from group',
      tone: 'destructive',
      onPress: () => { setMenuRow(null); confirmRemove(menuRow.card); },
    },
  ] : [];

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
      title={error === 'offline' ? 'You are offline' : 'Could not load members'}
      text={error === 'offline'
        ? 'Community needs a connection. Your training is unaffected.'
        : COMMUNITY_SAFE_LINE}
      actionLabel="Try again"
      onAction={load}
      actionAccessibilityLabel="Try loading members again"
    />
  ) : (
    <EmptyState icon="people-outline" text="Members show here." />
  );

  return (
    <CommunityListScreen title={groupName}>
      <FlashList
        data={rows}
        keyExtractor={(item) => item.card.user_id}
        renderItem={({ item }) => (
          <MemberRow
            t={t}
            row={item}
            myRole={myRole}
            isYou={!!myId && item.card.user_id === myId}
            onOpen={(userId) => navigation.navigate('CommunityProfile', { userId })}
            onOpenMenu={setMenuRow}
            onApprove={approve}
            onDecline={decline}
            busy={busyId === item.card.user_id}
          />
        )}
        ListHeaderComponent={rows.length ? <Band><SectionHeader title="Members" /></Band> : null}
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
      <MenuSheet
        visible={!!menuRow}
        onClose={() => setMenuRow(null)}
        title={menuRow?.card?.display_name || menuRow?.card?.handle || 'Member'}
        rows={menuRows}
      />
    </CommunityListScreen>
  );
}

const styles = StyleSheet.create({
  footer: { paddingVertical: spacing.lg },
  requestActions: { flexDirection: 'row', gap: spacing.sm },
  action: {
    width: touchTarget.minimum, height: touchTarget.minimum, alignItems: 'center', justifyContent: 'center',
    marginRight: -spacing.sm,
  },
});
