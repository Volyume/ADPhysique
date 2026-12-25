/**
 * CommunityConversationScreen — one conversation (discovery blueprint
 * sections 2 and 10, `docs/social-discovery-2026-09-06/70-DISCOVERY-BLUEPRINT.md`;
 * SD-21, SD-31, SD-32).
 *
 * One-to-one text between two connected people. No groups, no media, no
 * read receipts beyond the unread count that cleared when this screen
 * opened, and nothing pre-written: the composer's placeholder is a
 * prompt, the field is empty, the person writes their own words.
 *
 * It can be reached three ways, so it resolves itself from either half
 * of the pair: a conversation `id` (the `m` deep link on a message push),
 * a `userId` (the Message button on a profile or a story),
 * and an optional `ref` that attaches ONE context reference to the first
 * message so a conversation starts about something rather than out of
 * nowhere.
 *
 * No realtime anywhere in this campaign: the thread is re-read on focus
 * and every 20 seconds while it is the screen in front of the person.
 *
 * Every refusal belongs to the server and is simply spoken here:
 * `not_connected` (the tie is the consent gate messaging needs),
 * `minor_restricted` (SD-32), `rules_outdated` (the rules text moved with
 * this campaign, so the person reads and accepts it before the message
 * goes). A conversation the server has closed keeps its history and
 * takes no new message.
 *
 * LOC-871 (LOC-855 piece 14, F-442): the page title is the other person's name
 * (a neutral "Conversation" only until they have loaded, never the list's
 * name), and a closed thread says "This conversation has ended." once, in the
 * footer; its empty list says nothing more.
 */

import { useCallback, useRef, useState } from 'react';
import {
  View, StyleSheet,
  Platform, AppState,
} from 'react-native';
import Type from '../components/Type';
import KeyboardAvoid from '../components/KeyboardAvoid';
import Press from '../components/Press';
import { FlashList } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { usePageSide } from '../components/Page';
import { CommunityListScreen } from '../components/community/CommunityScreen';
import EmptyState from '../components/community/QuietEmpty';
import Button from '../components/Button';
import { Skeleton } from '../components/Skeleton';
import CommunityAvatar from '../components/community/CommunityAvatar';
import { appAlert } from '../components/AppAlert';
import { useToast } from '../components/Toast';
import { ToastSlot } from '../components/toastSlot';
import MessageBubble from '../components/community/MessageBubble';
import MessageComposer from '../components/community/MessageComposer';
import HeaderGlyph from '../components/community/HeaderGlyph';
import MenuSheet from '../components/community/MenuSheet';
import ReportSheet from '../components/community/ReportSheet';
import SessionSheet from '../components/community/SessionSheet';
import useTheme from '../hooks/useTheme';
import useCommunityMe from '../hooks/useCommunityMe';
import { spacing, radius, redesignTokens } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import * as haptics from '../lib/haptics';
import { postDayLabel } from '../components/community/PostCard';
import {
  listConversations, listMessages, sendMessage, markRead, deleteMessage,
  placeholderFor, getProfile, blockUser, removeConnection, respondSession,
} from '../lib/community';
import { restrictionLine } from '../lib/community/restriction';
import { mergeNewestPage, appendOlderPage } from '../lib/community/groupChatState';

const PAGE = 30;

/** The thread is re-read this often while it is in front of the person.
 * A poll, not a socket: 20 seconds reads as live in a text conversation
 * and costs a training app nothing when the screen is not open. */
export const POLL_MS = 20000;

/** How far the conversation list is walked to resolve a thread the
 * screen was handed by id or by person. A push tap opens the most
 * recently active conversation, which is the first row, so this only
 * ever runs long for a thread that is no longer listed at all. */
const SCAN_PAGES = 5;

export const CONVERSATION_OFFLINE_LINE = 'Volyume could not reach Community just now. Check your connection and try again.';
export const CONVERSATION_CLOSED_LINE = 'This conversation has ended.';
export const NOT_CONNECTED_LINE = 'You need to be connected to message';
export const MINOR_RESTRICTED_LINE = 'Messages are available to people aged 18 and over.';
/** The header while the other person has not loaded (F-442): a neutral word, never the list's name. */
export const CONVERSATION_LOADING_TITLE = 'Conversation';

/** The calm line for a send that did not go. */
export function sendErrorLine(code) {
  if (restrictionLine(code)) return restrictionLine(code);
  if (code === 'offline') return CONVERSATION_OFFLINE_LINE;
  if (code === 'not_connected') return `${NOT_CONNECTED_LINE}. Send a connection request first.`;
  if (code === 'minor_restricted') return MINOR_RESTRICTED_LINE;
  if (code === 'blocked') return 'This conversation is no longer available.';
  if (code === 'content_not_allowed') return 'Some of that wording is not allowed in Community. Please reword it.';
  if (code === 'rate_limited') return 'That is a lot of messages for one hour. Try again a bit later.';
  if (code === 'no_profile') return 'Create your Community profile first, then send this.';
  return 'That message did not send. Please try again.';
}

/** The line for a thread that would not open at all. */
export function threadErrorLine(code) {
  if (restrictionLine(code)) return restrictionLine(code);
  if (code === 'offline') return CONVERSATION_OFFLINE_LINE;
  if (code === 'not_found') return 'This conversation is no longer here.';
  if (code === 'no_profile') return 'Create your Community profile first.';
  return 'Volyume could not open this conversation. Try again.';
}

/**
 * Walk the conversation list for the thread this screen was opened
 * with. `exhausted` says the whole list was read, which is what turns
 * "not listed" into "closed" rather than "not found yet".
 */
async function findConversation({ id, userId }) {
  let cursor = null;
  for (let page = 0; page < SCAN_PAGES; page += 1) {
    // eslint-disable-next-line no-await-in-loop
    const out = await listConversations({ cursor, limit: PAGE });
    const row = out.conversations.find((c) => (id
      ? c.id === id
      : (c.other?.card ?? c.other)?.user_id === userId));
    if (row) return { row, exhausted: true };
    cursor = out.cursor;
    if (!cursor) return { row: null, exhausted: true };
  }
  return { row: null, exhausted: false };
}

/** The day heading is drawn once per day, above the oldest message of
 * that day. The list is inverted, so that is the item whose OLDER
 * neighbour sits on a different day. */
function dayKeyOf(value) {
  const ms = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toDateString() : '';
}

export const OLDER_FAILED_LINE = 'Older messages could not be loaded. Try again in a moment.';
const OLDER_RETRY_MS = 5000;

export default function CommunityConversationScreen({ navigation, route }) {
  const t = useTheme();
  const side = usePageSide();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { me, refresh: refreshMe } = useCommunityMe();
  const isMinor = !!me?.is_minor;

  const routeId = route?.params?.id ?? null;
  const routeUserId = route?.params?.userId ?? null;
  const ref = route?.params?.ref ?? null;

  const [other, setOther] = useState(null);
  const [messages, setMessagesState] = useState([]);
  // A2: the thread, mirrored in a ref and written through setMessages below, so
  // a merge is computed from the live thread OUTSIDE any React state updater
  // (an updater must be pure; these also wrote the cursor ref and state).
  const messagesRef = useRef([]);
  const setMessages = useCallback((next) => {
    const value = typeof next === 'function' ? next(messagesRef.current) : next;
    messagesRef.current = value;
    setMessagesState(value);
  }, []);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [closed, setClosed] = useState(false);
  const [errorCode, setErrorCode] = useState(null);
  const [sendCode, setSendCode] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sessionSheetOpen, setSessionSheetOpen] = useState(false);

  // The live conversation id for the poll and for the send that creates
  // the thread, held in a ref so neither closes over a stale render.
  const idRef = useRef(routeId);
  const refSent = useRef(false);

  // The newest-page cursor, mirrored so a merge reads the live value.
  const cursorRef = useRef(null);
  const olderBusyRef = useRef(false);
  const olderFailedAtRef = useRef(0);

  // `quiet` is a refocus after the first load: no skeleton, the thread on
  // screen is merged with the newest page, and a passing failure leaves it.
  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    try {
      const { row, exhausted } = await findConversation({ id: routeId, userId: routeUserId });
      const id = row?.id ?? routeId ?? null;
      idRef.current = id;

      let rows = [];
      let next = null;
      if (id) {
        const page = await listMessages(id, { limit: PAGE });
        rows = page.messages;
        next = page.cursor;
      }
      if (quiet) {
        const merged = mergeNewestPage(messagesRef.current, cursorRef.current, { messages: rows, cursor: next });
        cursorRef.current = merged.cursor;
        setMessages(merged.messages);
        setCursor(merged.cursor);
      } else {
        setMessages(rows);
        setCursor(next);
        cursorRef.current = next;
      }
      // Spec 1.3: whether the ref has been sent is about THIS opening of
      // the screen, never about how many messages the conversation
      // already has. `refSent` starts false on every mount and is set
      // true only by `handleSend` actually sending it (below); it must
      // never be re-derived from `rows.length` here, or a ref opened
      // into an EXISTING conversation would look "already sent" before
      // a single message of this visit had gone.

      // A thread that exists but is no longer listed has been closed:
      // `community_conversations` lists open conversations only, which is
      // what removing a connection and blocking both promised.
      setClosed(!!id && !row && exhausted);

      let card = row?.other?.card ?? row?.other ?? null;
      if (!card) {
        const otherId = routeUserId ?? rows.find((m) => !m.mine)?.sender_id ?? null;
        if (otherId) {
          try {
            const out = await getProfile({ userId: otherId });
            card = out?.card ?? null;
          } catch (_e) { /* the thread still reads without the card */ }
        }
      }
      setOther(card);
      setErrorCode(!id && !card ? 'not_found' : null);

      if (id) {
        markRead(id)
          .then(() => refreshMe(true))
          .catch(() => { /* the count clears on the next read */ });
      }
    } catch (e) {
      // A quiet reload that fails leaves the thread on screen.
      if (!quiet) setErrorCode(e?.code ?? 'unavailable');
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [routeId, routeUserId, refreshMe, setMessages]);

  /** The quiet re-read: no spinner, no list walk, and the thread on
   * screen stays if it fails. */
  const poll = useCallback(async () => {
    const id = idRef.current;
    if (!id) return;
    try {
      const page = await listMessages(id, { limit: PAGE });
      // Merged, not replaced: older pages the person scrolled to stay.
      const merged = mergeNewestPage(messagesRef.current, cursorRef.current, page);
      cursorRef.current = merged.cursor;
      setMessages(merged.messages);
      setCursor(merged.cursor);
    } catch (_e) { /* best effort: what is on screen stays */ }
  }, [setMessages]);

  const focusedOnceRef = useRef(false);
  useFocusEffect(useCallback(() => {
    // First focus shows the skeleton; every later focus reloads quietly.
    load({ quiet: focusedOnceRef.current });
    focusedOnceRef.current = true;
    const timer = setInterval(() => { poll(); }, POLL_MS);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') poll(); // catch up on return to the app
    });
    return () => { clearInterval(timer); sub?.remove?.(); };
  }, [load, poll]));

  const loadOlder = useCallback(async () => {
    const id = idRef.current;
    if (!cursor || !id || olderBusyRef.current) return;
    if (Date.now() - olderFailedAtRef.current < OLDER_RETRY_MS) return;
    olderBusyRef.current = true;
    try {
      const page = await listMessages(id, { cursor, limit: PAGE });
      setMessages((prev) => appendOlderPage(prev, page.messages));
      cursorRef.current = page.cursor;
      setCursor(page.cursor);
    } catch (_e) {
      // Keep the cursor so the next scroll can try again; say so once
      // (audit 2026-10-17, item 6).
      olderFailedAtRef.current = Date.now();
      toast.show(OLDER_FAILED_LINE, { variant: 'error' });
    } finally {
      olderBusyRef.current = false;
    }
  }, [cursor, toast, setMessages]);

  const openProfile = other?.user_id
    ? () => navigation.navigate('CommunityProfile', {
      userId: other.user_id, handle: other.handle,
    })
    : undefined;

  async function handleSend(body) {
    const targetId = other?.user_id ?? routeUserId ?? null;
    if (!targetId) {
      toast.show('That message did not send. Please try again.', { variant: 'error' });
      return false;
    }
    const attach = !refSent.current && ref?.kind && ref?.id;
    try {
      const out = await sendMessage(targetId, body, attach
        ? { refKind: ref.kind, refId: ref.id }
        : {});
      refSent.current = true;
      setSendCode(null);
      if (out.conversation_id) {
        idRef.current = out.conversation_id;
      }
      await poll();
      return true;
    } catch (e) {
      const code = e?.code ?? 'unavailable';
      if (code === 'rules_outdated') {
        // Re-consent is a consent act, so it happens on the rules screen
        // and the message is sent again afterwards by the person.
        navigation.navigate('CommunityRules', {
          accept: true,
          next: {
            screen: 'CommunityConversation',
            params: { id: idRef.current, userId: targetId, ref },
          },
        });
        return false;
      }
      if (code === 'not_connected' || code === 'minor_restricted' || code === 'blocked') {
        setSendCode(code);
      } else {
        toast.show(sendErrorLine(code), { variant: 'error' });
      }
      return false;
    }
  }

  /** "Suggest a session" (40-GAP-CLOSURE.md §1): sends with a fixed body
   * (the server requires one) and the session ref payload; the tile
   * itself is what carries the day/time/gym, so the text stays short. */
  async function handleSendSession(payload) {
    const targetId = other?.user_id ?? routeUserId ?? null;
    if (!targetId) return false;
    try {
      await sendMessage(targetId, 'Suggested a workout.', { refKind: 'session', refPayload: payload });
      await poll();
      return true;
    } catch (e) {
      const code = e?.code ?? 'unavailable';
      if (code === 'rules_outdated') {
        navigation.navigate('CommunityRules', {
          accept: true,
          next: { screen: 'CommunityConversation', params: { id: idRef.current, userId: targetId } },
        });
        return false;
      }
      toast.show(sendErrorLine(code), { variant: 'error' });
      return false;
    }
  }

  async function handleRespondSession(message, accept) {
    try {
      await respondSession(message.id, accept);
      await poll();
    } catch (_e) {
      toast.show('That did not send. Please try again.', { variant: 'error' });
    }
  }

  function confirmDelete(message) {
    appAlert('Delete this message?', 'It is removed for both of you.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteMessage(message.id);
            setMessages((prev) => prev.filter((m) => m.id !== message.id));
          } catch (_e) {
            toast.show('That did not delete. Please try again.', { variant: 'error' });
          }
        },
      },
    ]);
  }

  async function run(fn, done) {
    if (busy || !other?.user_id) return;
    setBusy(true);
    try {
      await fn(other.user_id);
      setMenuOpen(false);
      toast.show(done);
      navigation.goBack();
    } catch (_e) {
      toast.show('Could not do that just now.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }

  function confirmBlock() {
    appAlert(
      `Block @${other?.handle ?? 'this person'}?`,
      'This conversation ends for both of you, neither of you will see the other in Community, and any follow between you is removed. You can unblock later.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Block', style: 'destructive', onPress: () => run(blockUser, 'Blocked. You can undo this in Community privacy.') },
      ],
    );
  }

  function confirmRemoveConnection() {
    appAlert(
      'Remove this connection?',
      'This conversation ends for both of you. You stay following each other, and either of you can connect again later.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => run(removeConnection, 'Connection removed'),
        },
      ],
    );
  }

  const name = other?.display_name || other?.handle || CONVERSATION_LOADING_TITLE;
  const handle = other?.handle ? `@${other.handle}` : '';
  // Spec 1.3: the placeholder follows the same condition as the attach
  // itself (a ref that has not been sent THIS opening), not the row
  // count -- an existing conversation opened with a ref prompts for it
  // exactly as an empty one does.
  const placeholder = !refSent.current && ref ? placeholderFor(ref) : 'Write a message';
  const canCompose = !closed && !errorCode && !sendCode;

  const notice = sendCode === 'not_connected' ? (
    <View style={[styles.notice, { paddingHorizontal: side, borderTopColor: t.colors.borderSubtle }]}>
      <Type role="sub" style={styles.noticeLine}>
        {NOT_CONNECTED_LINE}
      </Type>
      <Button
        variant="secondary"
        size="sm"
        fullWidth={false}
        title="Connect"
        onPress={() => (openProfile ? openProfile() : navigation.goBack())}
        accessibilityLabel={handle ? `Open ${handle} to connect` : 'Open their profile to connect'}
      />
    </View>
  ) : sendCode ? (
    <View style={[styles.notice, { paddingHorizontal: side, borderTopColor: t.colors.borderSubtle }]}>
      <Type role="sub" style={styles.noticeLine}>
        {sendErrorLine(sendCode)}
      </Type>
    </View>
  ) : null;

  return (
    <CommunityListScreen
      title={name}
      right={other ? (
        <HeaderGlyph
          icon="ellipsis-horizontal"
          label="Conversation options"
          onPress={() => { haptics.selection(); setMenuOpen(true); }}
        />
      ) : null}
    >
      {other ? (
        <Press
          style={[styles.identity, { paddingHorizontal: side }]}
          onPress={openProfile}
          disabled={!openProfile}
          label={`Open ${name}'s profile`}
        >
          <CommunityAvatar
            photo={other.avatar_photo}
            presetKey={other.avatar_preset}
            displayName={name}
            size={32}
          />
          <Type role="sub" tone="muted" numberOfLines={1}>
            {handle}
          </Type>
        </Press>
      ) : null}

      {/* The view measures itself inside the safe area's inner column, so on Android it is told about the status bar
          above that column; without it the box stayed half behind the keyboard (emulator, 2026-12-23). */}
      <KeyboardAvoid style={styles.flex} keyboardVerticalOffset={Platform.OS === 'android' ? insets.top : 0}>
        {/* The thread fills the space above the pinned notice, closed line and composer. */}
        <View style={styles.flex}>
          {loading ? (
            // Bubble-shaped placeholders in the real slot messages occupy
            // (the thread is inverted, newest at the bottom), rather than a
            // bare spinner (styling.md "Loading states").
            <View style={[styles.skeletonThread, { paddingHorizontal: side }]}>
              <Skeleton width="52%" height={40} radius={radius.lg} style={styles.bubbleLeft} />
              <Skeleton width={96} height={28} radius={radius.lg} style={styles.bubbleRight} />
              <Skeleton width="60%" height={52} radius={radius.lg} style={styles.bubbleLeft} />
              <Skeleton width="38%" height={28} radius={radius.lg} style={styles.bubbleRight} />
            </View>
          ) : errorCode ? (
            <View style={[styles.centre, { paddingHorizontal: side }]}>
              <EmptyState
                icon="cloud-offline-outline"
                title={errorCode === 'offline' ? 'You are offline' : 'Could not load this conversation'}
                text={threadErrorLine(errorCode)}
                actionLabel="Try again"
                onAction={load}
                actionAccessibilityLabel="Try opening this conversation again"
              />
            </View>
          ) : (
            <FlashList
              inverted
              data={messages}
              keyExtractor={(item) => String(item.id)}
              estimatedItemSize={72}
              contentContainerStyle={{ paddingHorizontal: side, paddingVertical: spacing.lg }}
              onEndReachedThreshold={0.4}
              onEndReached={loadOlder}
              // F-442: a closed thread says "This conversation has ended." once, in
              // the footer below, so its empty list says nothing more.
              ListEmptyComponent={closed ? null : (
                <Type role="body" tone="muted" style={styles.emptyLine}>
                  No messages yet. Say hello, or ask about their training.
                </Type>
              )}
              renderItem={({ item, index }) => {
                const older = messages[index + 1] ?? null;
                const boundary = !older || dayKeyOf(older.created_at) !== dayKeyOf(item.created_at);
                return (
                  <MessageBubble
                    message={item}
                    dayLabel={boundary ? postDayLabel(item.created_at) : null}
                    onLongPress={() => {
                      haptics.selection();
                      if (item.mine) confirmDelete(item);
                      else setReportTarget({ targetKind: 'message', targetId: item.id });
                    }}
                    onOpenRef={item.ref_kind === 'post' && item.ref?.id
                      ? () => navigation.navigate('CommunityPost', { id: item.ref.id })
                      : undefined}
                    onRespondSession={item.ref_kind === 'session' && !item.mine
                      ? (accept) => handleRespondSession(item, accept)
                      : undefined}
                  />
                );
              }}
            />
          )}
        </View>
        {/* LOC-1086: in the flow under the thread, above the notice and composer, so it never lies over the latest message. */}
        <ToastSlot inline navigation={navigation} />

        {notice}

        {closed && !errorCode ? (
          // Design audit r13 W-036: the closed notice is a panel on the page, not a line floating at the foot.
          <View style={{ paddingHorizontal: side, paddingBottom: spacing.md }}>
            <View style={[styles.closedLine, { backgroundColor: t.colors.surface }]}>
              <Type role="sub" tone="muted">{CONVERSATION_CLOSED_LINE}</Type>
            </View>
          </View>
        ) : null}

        {canCompose && !isMinor ? (
          <View style={[styles.sessionRow, { paddingHorizontal: side }]}>
            <Button
              variant="tertiary"
              size="sm"
              fullWidth={false}
              trailingIcon="chevron-forward"
              title="Suggest a workout"
              onPress={() => setSessionSheetOpen(true)}
              accessibilityLabel="Suggest a workout"
            />
          </View>
        ) : null}

        {canCompose ? (
          <MessageComposer placeholder={placeholder} onSend={handleSend} draftKey={routeId || routeUserId ? `dm:${routeUserId ?? routeId}` : null} />
        ) : null}
      </KeyboardAvoid>

      <SessionSheet
        visible={sessionSheetOpen}
        onClose={() => setSessionSheetOpen(false)}
        myGym={me?.profile?.gym_id ? { id: me.profile.gym_id, label: me.profile.gym_label } : null}
        otherGym={other?.gym_id ? { id: other.gym_id, label: other.gym_label } : null}
        onSend={handleSendSession}
      />

      <MenuSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={handle || 'Options'}
        rows={[
          {
            icon: 'flag-outline',
            label: 'Report',
            onPress: () => {
              setMenuOpen(false);
              setReportTarget({ targetKind: 'profile', targetId: other?.user_id ?? null });
            },
            accessibilityLabel: 'Report this person',
          },
          {
            icon: 'person-remove-outline',
            label: 'Remove connection',
            onPress: confirmRemoveConnection,
            accessibilityLabel: 'Remove this connection',
          },
          {
            icon: 'ban-outline',
            label: 'Block',
            tone: 'destructive',
            onPress: confirmBlock,
            accessibilityLabel: 'Block this person',
          },
        ]}
      />

      <ReportSheet
        visible={!!reportTarget}
        onClose={() => setReportTarget(null)}
        targetKind={reportTarget?.targetKind ?? 'message'}
        targetId={reportTarget?.targetId ?? null}
      />
    </CommunityListScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centre: { flex: 1, justifyContent: 'flex-start' },
  skeletonThread: { flex: 1, justifyContent: 'flex-end', paddingVertical: spacing.lg, gap: spacing.sm },
  bubbleLeft: { alignSelf: 'flex-start' },
  bubbleRight: { alignSelf: 'flex-end' },
  sessionRow: { paddingTop: spacing.sm, alignItems: 'flex-start' },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: touchTarget.minimum,
  },
  emptyLine: { paddingVertical: spacing.lg },
  // A notice is plain text under a hairline, not a box.
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  noticeLine: { flex: 1 },
  closedLine: {
    padding: spacing.lg,
    borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge,
  },
});
