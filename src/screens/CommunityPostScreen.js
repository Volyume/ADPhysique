/**
 * CommunityPostScreen — one training story and its thread (blueprint
 * section 6, `docs/social-discovery-2026-09-06/30-BLUEPRINT.md`).
 *
 * The card, the comments, a field to add one, and the two things a reader
 * may need: report someone else's story, delete their own. The reaction is
 * a single "Respect" tap with a count (lead visual review 2026-09-06,
 * ruling 3); there is no other engagement surface, and no ranking anywhere.
 *
 * The story renders through `PostCard`, which reads only the allow-listed
 * payload keys for the kind, so nothing about a person's body, food or
 * coaching can appear here.
 *
 * Reading it needs no Community profile (SD-04). Reacting and commenting
 * do, so without one the composer and the Respect tap are replaced by one
 * quiet row that goes to Join and comes back.
 */

import { navigateCommunity } from '../navigation/navigateCommunity';
import { useCallback, useRef, useState } from 'react';
import { View, StyleSheet, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import BackHeader from '../components/BackHeader';
import { PageHeader } from '../components/Page';
import KeyboardAvoid from '../components/KeyboardAvoid';
import EmptyState from '../components/community/QuietEmpty';
import SectionHeader from '../components/community/SectionHeader';
import SkeletonPostRow from '../components/community/SkeletonPostRow';
import SkeletonPersonRow from '../components/community/SkeletonPersonRow';
import Band, { BandGap, BandLine } from '../components/community/Band';
import EntryRow from '../components/community/EntryRow';
import HeaderGlyph from '../components/community/HeaderGlyph';
import { appAlert } from '../components/AppAlert';
import { useToast } from '../components/Toast';
import { ToastSlot } from '../components/toastSlot';
import PostRow from '../components/community/PostRow';
import CommentRow, { CommentComposer } from '../components/community/CommentRow';
import JoinToInteractRow from '../components/community/JoinToInteractRow';
import ReportSheet from '../components/community/ReportSheet';
import SwipeActionsRow from '../components/SwipeActionsRow';
import ProfileMenuSheet from '../components/community/ProfileMenuSheet';
import useTheme from '../hooks/useTheme';
import useCommunityMe from '../hooks/useCommunityMe';
import useAppStore from '../store/useAppStore';
import { spacing } from '../styles/theme';
import * as haptics from '../lib/haptics';
import { logError } from '../lib/errorLog';
import {
  getPost, reactToPost, deletePost, listComments, addComment, deleteComment,
  notifyCommunityEvent, hasProfile, connectionState,
} from '../lib/community';
import { storyUrl, shareCommunityMessage } from '../lib/community/links';
import { restrictionLine } from '../lib/community/restriction';

export const POST_OPEN_OFFLINE_LINE = 'Community needs a connection. Your training is unaffected.';
export const POST_OFFLINE_LINE = 'Volyume could not reach Community just now. Check your connection and try again.';

/** The calm line when a comment or a Respect is refused. A reader with no
 * Community profile is told the actual reason and what fixes it, rather
 * than "try again" for something trying again cannot fix. */
export function postActionErrorLine(code) {
  if (restrictionLine(code)) return restrictionLine(code);
  if (code === 'offline') return POST_OFFLINE_LINE;
  if (code === 'no_profile') return 'Create your Community profile first, then post this.';
  if (code === 'content_not_allowed') return 'Some of that wording is not allowed in Community. Please reword it.';
  if (code === 'rate_limited') return 'That is a lot of comments for one hour. Try again a bit later.';
  return 'That comment did not send. Please try again.';
}

/** The empty state's heading: a connection fault is named as one, anything else says the post cannot be shown. */
export function postErrorTitle(code) {
  return code === 'offline' ? 'You are offline' : 'Could not load this post';
}

export function postErrorLine(code) {
  if (restrictionLine(code)) return restrictionLine(code);
  if (code === 'offline') return POST_OPEN_OFFLINE_LINE;
  if (code === 'not_found') return 'This post is no longer here.';
  if (code === 'not_allowed') return "This post is only shared with the author's followers.";
  return 'Volyume could not open this post. Try again.';
}

export default function CommunityPostScreen({ navigation, route }) {
  const t = useTheme();
  const toast = useToast();
  const id = route?.params?.id ?? null;
  const user = useAppStore((s) => s.user);
  const { me } = useCommunityMe();
  const joined = hasProfile(me);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [errorCode, setErrorCode] = useState(null);
  const [myReaction, setMyReaction] = useState(false);
  const [comments, setComments] = useState([]);
  const [cursor, setCursor] = useState(null);
  // A failed comments read is its own state: an empty list and a list that
  // could not be read must never look the same (audit 2026-10-17, item 8).
  const [commentsError, setCommentsError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const composerRef = useRef(null);
  // What the report sheet is aimed at: the story from the header menu, or
  // one comment from its own flag. A report filed against the wrong row
  // leaves the reported thing untouched and never counts toward the
  // three-reporter auto-hide, so the target travels with the sheet.
  const [reportTarget, setReportTarget] = useState(null);
  // L18 (D221): the ellipsis opens the one profile menu (Report, Block,
  // Mute, Share link) for the post's author, not Report alone.
  const [menuOpen, setMenuOpen] = useState(false);

  // `quiet` is a pull-to-refresh: the page stays up while it reloads.
  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!id) { setLoading(false); setErrorCode('not_found'); return; }
    if (!quiet) setLoading(true);
    try {
      const payload = await getPost(id);
      setData(payload ?? null);
      setMyReaction(!!payload?.my_reaction);
      setErrorCode(null);
    } catch (e) {
      setErrorCode(e?.code ?? 'unavailable');
    } finally {
      setLoading(false);
    }
    try {
      const page = await listComments('post', id);
      setComments(Array.isArray(page?.comments) ? page.comments : []);
      setCursor(page?.cursor ?? null);
      setCommentsError(false);
    } catch (_e) {
      // Whatever the reader already has stays; the failure is shown, not
      // read as "no comments yet".
      setCommentsError(true);
    }
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await load({ quiet: true }); } finally { setRefreshing(false); }
  }, [load]);

  const retryComments = useCallback(async () => {
    try {
      const page = await listComments('post', id);
      setComments(Array.isArray(page?.comments) ? page.comments : []);
      setCursor(page?.cursor ?? null);
      setCommentsError(false);
    } catch (_e) {
      setCommentsError(true);
    }
  }, [id]);

  // One page request at a time: the list can ask twice before the first answers,
  // and the same page would be added twice.
  const moreBusyRef = useRef(false);
  const loadMoreComments = useCallback(async () => {
    if (!cursor || !id || moreBusyRef.current) return;
    moreBusyRef.current = true;
    try {
      const page = await listComments('post', id, { cursor });
      setComments((prev) => [...prev, ...(Array.isArray(page?.comments) ? page.comments : [])]);
      setCursor(page?.cursor ?? null);
    } catch (_e) { /* best effort: the page the reader already has stays */ } finally {
      moreBusyRef.current = false;
    }
  }, [cursor, id]);

  const post = data?.post ?? null;
  const author = data?.author ?? null;
  const mine = !!post && post.author_id === user?.id;
  // "Message @handle" is offered only between connected people (discovery
  // blueprint section 2: messaging is a consequence of connection, and the
  // server refuses `not_connected` otherwise). The card carries the
  // connection state, so the action is never shown to someone it would be
  // refused for, and never on your own story.
  const canMessage = !mine && !!author?.user_id && connectionState(author) === 'connected';

  // The heart itself is `PostRow`'s (optimistic, reverts with a calm toast on
  // a failure); this is the call it makes and the page's own copy of the
  // answer, so the count here and the row's never disagree.
  async function respond(next) {
    if (!post) return;
    haptics.selection();
    // The notify call for a Respect tap lives inside reactToPost itself
    // (feed.js), the one place every Respect surface shares (founder order
    // 2026-09-22, item 1).
    await reactToPost(post.id, next, post.author_id);
  }

  function respected(next) {
    setMyReaction(next);
    setData((prev) => (prev ? {
      ...prev,
      post: {
        ...prev.post,
        reaction_count: Math.max(0, Number(prev.post.reaction_count ?? 0) + (next ? 1 : -1)),
      },
    } : prev));
  }

  async function handleAddComment(body) {
    if (!post) return false;
    try {
      const commentId = await addComment('post', post.id, body);
      // The push names the COMMENT it is about (Stage 1 review should-fix 1);
      // without an id there is nothing to name, so nothing is sent.
      if (commentId) notifyCommunityEvent('comment', post.author_id, commentId);
      const page = await listComments('post', post.id);
      setComments(Array.isArray(page?.comments) ? page.comments : []);
      setCursor(page?.cursor ?? null);
      return true;
    } catch (e) {
      toast.show(postActionErrorLine(e?.code), { variant: 'error' });
      return false;
    }
  }

  function handleDeleteComment(comment) {
    appAlert('Delete this comment?', 'It is removed for everyone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteComment(comment.id);
            setComments((prev) => prev.filter((c) => c.id !== comment.id));
          } catch (_e) {
            toast.show('That did not delete. Please try again.', { variant: 'error' });
          }
        },
      },
    ]);
  }

  function handleDeletePost() {
    if (!post) return;
    appAlert('Delete this post?', 'It is removed for everyone. Your training is untouched.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePost(post.id);
            toast.show('Post deleted', { variant: 'success' });
            navigation.goBack();
          } catch (e) {
            logError('CommunityPostScreen.handleDeletePost', e, { postId: post.id });
            toast.show('That did not delete. Please try again.', { variant: 'error' });
          }
        },
      },
    ]);
  }

  // The web page (public/s) shows a post only when the post is for everyone
  // and its author's profile is public and adult (community-public checks all
  // three again), so the link is offered only then.
  const postUrl = post?.visibility === 'public' && author?.visibility === 'public'
    ? storyUrl(post.id)
    : null;

  const openAuthor = author?.user_id
    ? () => navigateCommunity(navigation, 'CommunityProfile', { userId: author.user_id, handle: author.handle })
    : undefined;

  // D221 V1/V4: the post is the top band, rendered by `PostRow`; the comments
  // are a second band; the composer is docked under the list as a well.
  // No profile, no Respect: `community_react` raises `no_profile`, so the tap
  // is not offered and the row below says what to do about it.
  const header = (
    <View>
      <Band>
        <PostRow
          key={post?.id}
          detail
          item={post ? { post, author, myReaction } : null}
          onRespect={joined ? respond : undefined}
          onRespected={respected}
          onOpenPerson={openAuthor ? () => openAuthor() : undefined}
        />
        {mine && postUrl ? (
          <EntryRow
            icon="share-outline"
            title="Share this post"
            onPress={() => shareCommunityMessage(postUrl)}
          />
        ) : null}
        {canMessage ? (
          <EntryRow
            icon="chatbubble-outline"
            title={`Message @${author.handle}`}
            onPress={() => navigateCommunity(navigation, 'CommunityConversation', {
              userId: author.user_id,
              ref: { kind: 'post', id },
            })}
          />
        ) : null}
      </Band>
      <BandGap />
      <Band>
        <SectionHeader title="Comments" />
        {commentsError && comments.length === 0 ? (
          <BandLine
            text="Comments could not be loaded just now."
            action={{ label: 'Try again', onPress: retryComments }}
          />
        ) : null}
      </Band>
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <PageHeader>
        <BackHeader
          title="Post"
          right={post ? (
            <HeaderGlyph
              icon={mine ? 'trash-outline' : 'ellipsis-horizontal'}
              label={mine ? 'Delete this post' : 'More options for this post'}
              onPress={() => { haptics.selection(); if (mine) handleDeletePost(); else if (author?.user_id) setMenuOpen(true); else setReportTarget({ targetKind: 'post', targetId: post.id }); }}
            />
          ) : null}
        />
      </PageHeader>
      {loading ? (
        <View>
          <SkeletonPostRow />
          <BandGap />
          <Band style={styles.skeletonRows}>
            <SkeletonPersonRow />
            <SkeletonPersonRow />
          </Band>
        </View>
      ) : !post ? (
        <View style={[styles.centre, { paddingHorizontal: t.screenPadding }]}>
          <EmptyState
            icon="cloud-offline-outline"
            title={postErrorTitle(errorCode)}
            text={postErrorLine(errorCode)}
            actionLabel="Try again"
            onAction={load}
          />
        </View>
      ) : (
        <KeyboardAvoid style={styles.flex}>
          <FlashList
            data={comments}
            keyExtractor={(item) => String(item.id)}
            estimatedItemSize={88}
            ListHeaderComponent={header}
            contentContainerStyle={styles.content}
            onEndReachedThreshold={0.4}
            onEndReached={loadMoreComments}
            refreshControl={(
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={t.colors.textMuted}
                colors={[t.colors.primary]}
              />
            )}
            renderItem={({ item }) => {
              const row = (
                <CommentRow
                  comment={item}
                  author={item.author}
                  canDelete={!!item.mine || mine}
                  onDelete={() => handleDeleteComment(item)}
                  onOpenAuthor={item.author?.user_id
                    ? () => navigateCommunity(navigation, 'CommunityProfile', {
                      userId: item.author.user_id, handle: item.author.handle,
                    })
                    : undefined}
                  onReport={item.mine ? undefined : () => setReportTarget({ targetKind: 'comment', targetId: item.id })}
                />
              );
              // Your OWN comment swipes to the row's existing Delete (same confirm; no Undo, so a full swipe only opens it).
              // Other people's comments are untouched: report and the post author's delete stay where they are. The visible
              // Delete button is already a screen-reader route, so the swipe adds no second accessibility action.
              return (
                <Band>
                  {item.mine ? (
                    <SwipeActionsRow
                      actions={[{ key: 'delete', label: 'Delete comment', shortLabel: 'Delete', icon: 'trash-outline', destructive: true, onPress: () => handleDeleteComment(item) }]}
                      rowBackground={t.colors.background}
                    >
                      {row}
                    </SwipeActionsRow>
                  ) : row}
                </Band>
              );
            }}
          />
          {/* A toast ("Posted to Community", a refused comment) sits above the box, never over it. */}
          <ToastSlot inline navigation={navigation} />
          {joined ? (
            <CommentComposer onSubmit={handleAddComment} inputRef={composerRef} draftKey={id ? `post:${id}` : null} />
          ) : (
            <Band>
              <JoinToInteractRow
                inBand
                onPress={() => navigateCommunity(navigation, 'CommunityJoin', {
                  next: { screen: 'CommunityPost', params: { id } },
                })}
              />
            </Band>
          )}
        </KeyboardAvoid>
      )}
      <ProfileMenuSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        card={author}
        postUrl={postUrl}
        onChanged={(relationship) => {
          setData((prev) => (prev?.author ? { ...prev, author: { ...prev.author, relationship } } : prev));
          // A blocked author's post is no longer visible to this person, so
          // the screen leaves rather than keep showing it (audit 2026-10-17).
          if (relationship?.blocked) navigation.goBack();
        }}
        onReport={() => setReportTarget({ targetKind: 'post', targetId: post?.id })}
      />
      <ReportSheet
        visible={!!reportTarget}
        onClose={() => setReportTarget(null)}
        targetKind={reportTarget?.targetKind ?? 'post'}
        targetId={reportTarget?.targetId ?? null}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  // Design audit r13 R5: the error state sits in the upper third under the title, not the middle of the page.
  centre: { flex: 1, justifyContent: 'flex-start', padding: spacing.lg },
  content: { paddingTop: spacing.lg, paddingBottom: spacing.xl },
  skeletonRows: { paddingHorizontal: spacing.lg },
});
