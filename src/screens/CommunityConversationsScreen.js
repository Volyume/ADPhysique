/**
 * CommunityConversationsScreen — the Messages list (discovery blueprint
 * sections 2 and 10, `docs/social-discovery-2026-09-06/70-DISCOVERY-BLUEPRINT.md`;
 * SD-21, SD-31, SD-32).
 *
 * Every conversation you have, most recent first. Messaging is a
 * consequence of connection, not a feature of its own, so the empty
 * state does not sell messaging: it says who you can message and sends
 * you to Find people, which is where a connection actually starts.
 *
 * There are no realtime subscriptions in this campaign. The list is read
 * on focus and on pull to refresh, which is enough for a text
 * conversation and keeps a socket off a training app.
 *
 * A conversation the server has closed (a connection removed, a block
 * placed) is not listed at all, which is what the confirm on those
 * actions promised.
 *
 * Founder defect 2026-09-14, lead ruling CR-17: each conversation used to
 * sit on a `Card` with a `spacing.md` gap between them, so the same
 * person read as a box here and a flat row on the Hub one tap away.
 * `ConversationRow` is now the house flat row and closes with its own
 * hairline, so the separator and the gap are gone with it.
 */

import { useCallback, useState } from 'react';
import { StyleSheet, RefreshControl, ActivityIndicator } from 'react-native';
// E8 (founder decision 2026-07-02): every list renders through FlashList.
import { FlashList } from '@shopify/flash-list';
import { useFocusEffect } from '@react-navigation/native';
import { usePageSide } from '../components/Page';
import { CommunityListScreen, listContent } from '../components/community/CommunityScreen';
import EmptyState from '../components/community/QuietEmpty';
import SkeletonPersonRow from '../components/community/SkeletonPersonRow';
import Band from '../components/community/Band';
import ConversationRow from '../components/community/ConversationRow';
import useTheme from '../hooks/useTheme';
import useCommunityMe from '../hooks/useCommunityMe';
import { spacing } from '../styles/theme';
import { listConversations, markRead } from '../lib/community';
import { restrictionLine } from '../lib/community/restriction';

const PAGE = 30;
// The row's own `minHeight` (`ConversationRow`): a 64 dp flat row, not the
// 96 dp a padded card used to measure.
const ROW_HEIGHT = 64;

export const CONVERSATIONS_OFFLINE_LINE = 'Volyume could not reach Community just now. Check your connection and try again.';

/** What went wrong, in the words that name the actual reason. */
export function conversationsErrorLine(code) {
  if (restrictionLine(code)) return restrictionLine(code);
  if (code === 'offline') return CONVERSATIONS_OFFLINE_LINE;
  if (code === 'no_profile') return 'Create your Community profile first, then your messages appear here.';
  return 'Volyume could not open your messages. Try again.';
}

export default function CommunityConversationsScreen({ navigation }) {
  const t = useTheme();
  const side = usePageSide();
  const { me, refresh: refreshMe } = useCommunityMe();
  // Already on the own profile card; unknown reads as none, so the first-connection words stay.
  const connected = Number(me?.profile?.connection_count) > 0;

  const [rows, setRows] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [paging, setPaging] = useState(false);
  const [errorCode, setErrorCode] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listConversations({ limit: PAGE });
      setRows(page.conversations);
      // The server mints the cursor; a client-built one is refused.
      setCursor(page.cursor);
      setErrorCode(null);
    } catch (e) {
      setErrorCode(e?.code ?? 'unavailable');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onEndReached = useCallback(async () => {
    if (paging || !cursor || !rows.length) return;
    setPaging(true);
    try {
      const page = await listConversations({ cursor, limit: PAGE });
      if (page.conversations.length) {
        setRows((prev) => [...prev, ...page.conversations]);
        setCursor(page.cursor);
      } else {
        setCursor(null);
      }
    } catch (_e) {
      setCursor(null); // the page the reader already has stays
    } finally {
      setPaging(false);
    }
  }, [cursor, paging, rows.length]);

  const open = useCallback((conversation) => {
    const id = conversation?.id ?? null;
    if (!id) return;
    if (Number(conversation.unread) > 0) {
      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, unread: 0 } : r)));
      markRead(id)
        .then(() => refreshMe(true))
        .catch(() => { /* best effort: the count clears on the next read */ });
    }
    navigation.navigate('CommunityConversation', { id });
  }, [navigation, refreshMe]);

  const empty = loading ? (
    <Band>
      <SkeletonPersonRow />
      <SkeletonPersonRow />
      <SkeletonPersonRow />
      <SkeletonPersonRow />
    </Band>
  ) : errorCode ? (
    <EmptyState
      icon="cloud-offline-outline"
      title={errorCode === 'offline' ? 'You are offline' : 'Could not load messages'}
      text={conversationsErrorLine(errorCode)}
      actionLabel="Try again"
      onAction={load}
      actionAccessibilityLabel="Try loading your messages again"
    />
  ) : (
    <EmptyState
      icon="chatbubbles-outline"
      text={connected
        ? "No messages yet. Open a connection's profile to message them."
        : 'Connect with someone from Find people to message them.'}
      actionLabel="Find people"
      onAction={() => navigation.navigate('CommunityFindPeople')}
      actionAccessibilityLabel="Find people to connect with"
    />
  );

  return (
    <CommunityListScreen title="Messages">
      <FlashList
        data={rows}
        keyExtractor={(item) => String(item.id)}
        estimatedItemSize={ROW_HEIGHT}
        renderItem={({ item }) => (
          <Band>
            <ConversationRow conversation={item} onPress={() => open(item)} />
          </Band>
        )}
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
  footer: { paddingVertical: spacing.lg },
});
