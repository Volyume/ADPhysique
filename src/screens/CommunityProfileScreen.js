/**
 * CommunityProfileScreen (communities revamp 2026-09-10: `docs/
 * communities-revamp-2026-09-10/21-PHASE1-SPEC.md` section 4;
 * `20-BLUEPRINT.md` section 9's profile). One person as a lifter: avatar
 * 56, name `bodyStrong`, handle `bodySm` `textMuted`, the bio (`bodySm`,
 * up to three lines, when present -- restored by lead ruling 2026-09-10,
 * see below), one `bodySm` line of shared facts (gym, place, styles --
 * only what the card carries and the person shows), the own progress
 * strip exactly as today (others' strips are phase 2), the existing
 * Follow / Connect / Message row, Activity (`SectionHeader`) with
 * `ActivityItemRow`s. No cards.
 *
 * Lead ruling 2026-09-10: the bio is running text, and presentation rule
 * 1 restricts prominent TYPE SIZES (no `h1`/`h2`/`h3` outside the one
 * exception), never the presence of a paragraph at an allowed size -- an
 * earlier pass on this lane read the rule as banning it outright and
 * dropped it; corrected here, `bodySm` `textSecondary`, capped to three
 * lines.
 *
 * A quiet viewer (calm mode or an open ED flag, `useCommunityQuiet`) is shown
 * no consistency strip (own or anyone's), no "weeks in a row" and therefore no
 * door to a board.
 *
 * DECISIONS the spec's own enumeration left implicit, flagged for the
 * lead (lane report): the followers/following/connections counts row,
 * the "Hidden from others" notes and `TrainingProfileLine` are KEPT
 * unchanged: none of the three is named in the spec's enumeration, but
 * none violates any of the ten presentation rules either (all render at
 * `bodySm`/`caption`, never a prominent size), none is superseded by the
 * new merged facts line (which is scoped to gym/place/styles only, not
 * training bands or relationship counts), and removing a working,
 * privacy-relevant or navigational affordance the spec never asked to
 * remove would be exactly the corner-cutting CLAUDE.md section 4 rules
 * out.
 *
 * The three states that are not "a profile with content" are all real
 * destinations, not errors: a followers-only profile you do not follow
 * says so and offers the follow; a person you have blocked says so and
 * offers the unblock; your own profile swaps the follow control for
 * Edit and Share link.
 *
 * Followers and following open in a sheet rather than a pushed screen:
 * the list is transient content about the profile you are already on,
 * which is what the app's sheets are for.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,  View, StyleSheet, RefreshControl, Pressable, Share,
} from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
// E8 (founder decision 2026-07-02): every list in the app renders
// through FlashList, never an unrecycled FlatList. The props are the
// blueprint's own list contract (keyExtractor, onEndReached paging,
// pull-to-refresh, an empty state); the list underneath recycles.
import { FlashList } from '@shopify/flash-list';
import BackHeader from '../components/BackHeader';
import { PageHeader, usePageSide } from '../components/Page';
import ClampedName from '../components/ClampedName';
import { profileIdentity } from '../lib/community/hubDisplay';
import BottomSheet from '../components/BottomSheet';
import ModalHeader from '../components/ModalHeader';
import Button from '../components/Button';
import EmptyState, { COMMUNITY_SAFE_LINE } from '../components/community/QuietEmpty';
import { Skeleton } from '../components/Skeleton';
import SkeletonPostRow from '../components/community/SkeletonPostRow';
import SectionHeader from '../components/community/SectionHeader';
import HeaderGlyph from '../components/community/HeaderGlyph';
import Band, { BandGap, BandLine } from '../components/community/Band';
import CommunityAvatar from '../components/community/CommunityAvatar';
import ProfileCard from '../components/community/ProfileCard';
import FollowButton from '../components/community/FollowButton';
import ConnectButton from '../components/community/ConnectButton';
import ConnectSheet from '../components/community/ConnectSheet';
import TrainingProfileLine from '../components/community/TrainingProfileLine';
import ProfileMenuSheet from '../components/community/ProfileMenuSheet';
import ReportSheet from '../components/community/ReportSheet';
import PostRow from '../components/community/PostRow';
import { factLabels, placeLine } from '../components/community/ProfileCard';
import { useToast } from '../components/Toast';
import useTheme from '../hooks/useTheme';
import useCommunityMe from '../hooks/useCommunityMe';
import useCommunityQuiet from '../hooks/useCommunityQuiet';
import { colors, spacing, circle } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import ProgressStrip from '../components/community/ProgressStrip';
import {
  getProfile, listFollows, loadProfilePosts, profileUrl, reactToPost, unblockUser, relationships, connectionState,
  readShareSettings, loadConsistency, clearCachedHub, currentUserId,
} from '../lib/community';

/**
 * The same normalisation the hub does: the RPCs hand back
 * `{post, author, my_reaction}`, and a row read straight out of a list
 * may be the post itself. Kept local to each screen that renders posts
 * rather than reaching across into another screen's module.
 */
function normalisePostRow(row, fallbackAuthor) {
  if (!row) return null;
  const post = row.post ?? row;
  return {
    post,
    author: row.author ?? post.author ?? fallbackAuthor ?? null,
    myReaction: !!(row.my_reaction ?? post.my_reaction),
  };
}

/**
 * The card for this person in the reader's own blocked list, or null.
 * Never throws: a relationships read that fails simply leaves the screen
 * saying the profile is not available, which is still true.
 */
async function findInMyBlocked({ handle, userId }) {
  try {
    const out = await relationships();
    const rows = Array.isArray(out?.blocked) ? out.blocked : [];
    return rows
      .map((row) => row?.card ?? row)
      .find((c) => (userId && c?.user_id === userId) || (handle && c?.handle === handle)) ?? null;
  } catch (_e) {
    return null;
  }
}

export default function CommunityProfileScreen({ navigation, route }) {
  const t = useTheme();
  const side = usePageSide();
  const toast = useToast();
  const { me } = useCommunityMe();
  // The deep link carries `h` (volyume://u/?h=handle); the in-app routes
  // carry `handle` / `userId`. Both resolve to the same read.
  const handle = route?.params?.handle ?? route?.params?.h ?? null;
  const userId = route?.params?.userId ?? route?.params?.uid ?? null;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [followsKind, setFollowsKind] = useState(null);
  const [follows, setFollows] = useState([]);
  const [followsCursor, setFollowsCursor] = useState(null);
  const [error, setError] = useState(null);
  const [blockedCard, setBlockedCard] = useState(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const [progress, setProgress] = useState(null);

  const card = data?.card ?? null;
  const isMe = !!card && card.user_id === me?.profile?.user_id;
  const viewable = !!data?.viewable;
  const quiet = useCommunityQuiet(me?.profile?.user_id) !== 'open';

  // Progress strip (design 60 §4, D4): own profile only, and only when
  // sharing consistency. Device-computed from the same local
  // `trainingConsistency.js` the Hub's You line uses, NOT read back off
  // the card: since migrate_165 (the counters) and migrate_172 (the PR
  // count) the card does carry `c_*` fields, but they are the last
  // PUBLISHED snapshot (community_update_training_profile), gated for
  // viewers, and can lag the device until the next publish. The owner's
  // own view shows the live local figures instead, with the migrate_172
  // share_sessions gate applied below; another person's strip reads the
  // card's published fields (`othersCounters`).
  useEffect(() => {
    if (!isMe || !card?.user_id) { setProgress(null); return undefined; }
    let alive = true;
    readShareSettings(card.user_id).then(async (share) => {
      if (!alive) return;
      if (!share?.consistency) { setProgress(null); return; }
      try {
        const counters = await loadConsistency(card.user_id);
        // migrate_172 (blueprint section 4, CR-05): the PR count needs
        // "Share what I did" as well as "Share my consistency" -- the
        // same `share_sessions` gate `_community_profile_card` applies to
        // this same account's own card (migrate_172 SQL: v_show_consistency
        // AND share_sessions), applied here so the owner's own view never
        // shows a figure nobody else sharing that profile could ever see.
        // Every other counter on the strip stays gated on share.consistency
        // alone, unchanged.
        const next = share.share_sessions ? counters : { ...counters, c_prs_4w: null };
        if (alive) setProgress(next);
      } catch (_e) {
        if (alive) setProgress(null);
      }
    }).catch(() => { if (alive) setProgress(null); });
    return () => { alive = false; };
  }, [isMe, card?.user_id]);

  const endOfPostsRef = useRef(false);
  const pagingPostsRef = useRef(false);
  const [pagingPosts, setPagingPosts] = useState(false);

  const load = useCallback(async (opts = {}) => {
    if (!opts.quiet) setLoading(true);
    try {
      const out = await getProfile({ handle, userId });
      // A reload starts again from the newest page.
      endOfPostsRef.current = false;
      setData(out);
      setError(null);
      setBlockedCard(null);
    } catch (e) {
      const code = e?.code ?? 'unavailable';
      setError(code);
      // `community_get_profile` raises `not_found` for a block in EITHER
      // direction, so the read alone cannot tell "I blocked them" from
      // "they blocked me" or "no such handle". The blocked list is the
      // reader's OWN record, so it answers the one case we can state
      // honestly: a person the reader blocked gets the blocked state and
      // the way out of it, and nothing else claims to know why.
      setBlockedCard(code === 'not_found' ? await findInMyBlocked({ handle, userId }) : null);
    } finally {
      setLoading(false);
    }
  }, [handle, userId]);

  useEffect(() => { load(); }, [load]);

  // F5 (Opus adversarial review, founder order 2026-09-22): after Say
  // hello -> Post -> Back, the profile still showed the zero state and
  // the door -- nothing reloaded it. Reload on every return to focus,
  // the same useFocusEffect shape CommunityPostScreen.js and
  // CommunityConversationsScreen.js already use. The ref skips the call
  // focus fires right alongside the mount effect above, so first-mount
  // behaviour is unchanged; every later focus reloads QUIETLY
  // (`quiet: true`), never re-showing the spinner over content already
  // on screen.
  const focusedOnceRef = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!focusedOnceRef.current) { focusedOnceRef.current = true; return; }
    load({ quiet: true });
  }, [load]));

  const openFollows = useCallback(async (kind) => {
    if (!card?.user_id || !viewable) return;
    setFollowsKind(kind);
    setFollows([]);
    setFollowsCursor(null);
    try {
      const page = await listFollows(card.user_id, kind, { limit: 30 });
      setFollows(page.people);
      setFollowsCursor(page.people.length >= 30 ? page.cursor : null);
    } catch (_e) {
      setFollows([]);
    }
  }, [card, viewable]);

  async function moreFollows() {
    try {
      const page = await listFollows(card.user_id, followsKind, { cursor: followsCursor, limit: 30 });
      setFollows((prev) => [...prev, ...page.people]);
      setFollowsCursor(page.people.length >= 30 ? page.cursor : null);
    } catch (_e) {
      toast.show('Could not load more just now.', { variant: 'error' });
    }
  }

  // The first page holds 20; a full one may have older posts behind it.
  async function morePosts() {
    const rows = data?.posts ?? [];
    if (pagingPostsRef.current || endOfPostsRef.current || rows.length < 20 || !card?.user_id) return;
    const oldest = normalisePostRow(rows[rows.length - 1], card)?.post?.id;
    if (!oldest) return;
    pagingPostsRef.current = true;
    setPagingPosts(true);
    try {
      const older = await loadProfilePosts(card.user_id, oldest);
      if (older.length < 20) endOfPostsRef.current = true;
      if (older.length) setData((prev) => (prev ? { ...prev, posts: [...(prev.posts ?? []), ...older] } : prev));
    } catch (_e) {
      // Offline, or a server without migrate_209: what is shown stays, and a
      // pull to refresh allows another try.
      endOfPostsRef.current = true;
    } finally {
      pagingPostsRef.current = false;
      setPagingPosts(false);
    }
  }

  // The heart is `PostRow`'s (optimistic, reverts with a calm toast); this
  // keeps the page's own copy of the count in step once the call landed.
  const applyRespect = (postId, turnOn) => setData((prev) => (prev ? {
    ...prev,
    posts: (prev.posts ?? []).map((row) => {
      const n = normalisePostRow(row, prev.card);
      if (n?.post?.id !== postId) return row;
      return {
        post: {
          ...n.post,
          reaction_count: Math.max(0, Number(n.post.reaction_count ?? 0) + (turnOn ? 1 : -1)),
        },
        author: n.author,
        my_reaction: turnOn,
      };
    }),
  } : prev));

  const posts = (data?.posts ?? []).map((r) => normalisePostRow(r, card)).filter(Boolean);
  const facts = card ? factLabels(card) : [];
  // Task 3 (communities revamp 2026-09-10): the card's discipline_labels
  // join the shared-facts line, right after place and before the other
  // chosen facts -- the blueprint's own example order ("PureGym Leeds ·
  // Men's physique · 25-34", section 9). Same viewability gate `styles`
  // already carries (`_community_profile_card`: `[]` when not viewable),
  // so this never needs its own check here.
  const disciplineLabels = Array.isArray(card?.discipline_labels) ? card.discipline_labels : [];
  const chipLabels = [
    ...disciplineLabels,
    ...facts,
    ...(card?.open_to_partner ? ['Open to training together'] : []),
  ];
  const place = card ? placeLine(card) : null;
  // Spec section 4: one shared-facts line, place first then the chosen
  // facts, only what the card actually carries.
  const sharedFactsLine = [place, chipLabels.length ? chipLabels.join(' · ') : null]
    .filter(Boolean).join(' · ');
  // Task 3: "when the card carries the viewer counters (non-null), render
  // the existing ProgressStrip for that person from those fields." The
  // nine counters always travel together (contract: null unless the
  // owner's share_consistency, active status and non-minor all hold), so
  // one field is enough to test for the whole set's presence.
  const othersCounters = !isMe && card?.c_sessions_week != null ? card : null;
  // Null when the viewer may not see the profile: an absent count is not
  // a zero, and "0 connections" about a private profile would be a claim
  // the card never made.
  const connectionCount = card?.connection_count == null ? null : Number(card.connection_count);

  /** One card in, one card out: every control on this screen writes the
   * card the server just answered with, so the row never guesses. */
  function patchCard(next) {
    setData((prev) => (prev
      ? { ...prev, card: next?.user_id ? next : { ...prev.card, ...next } }
      : prev));
  }

  // D221 V8: one bare 48 dp glyph in `textPrimary`, no container.
  const headerRight = card && !isMe ? (
    <HeaderGlyph icon="ellipsis-horizontal" label="Profile options" onPress={() => setMenuOpen(true)} />
  ) : null;

  const identity = profileIdentity(card);

  const listData = !card || !viewable ? [] : posts;

  const hero = card ? (
    <View>
    <Band>
    <View style={styles.hero}>
      <View style={styles.heroRow}>
        {/* The name beside it says who this is; the glyph alone read as a blank stop to a screen reader. */}
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <CommunityAvatar
            photo={card.avatar_photo}
            presetKey={card.avatar_preset}
            displayName={card.display_name || card.handle}
            size={56}
          />
        </View>
        {/* Founder defect 2026-09-14: the name sat beside the avatar
            while every line under it started back at the page gutter, so
            the header had two competing left edges. Identity is now ONE
            text column beside the avatar: name, handle, bio, the shared
            facts and the training-profile line. Everything below the
            header (strip, counts, actions) spans the page. */}
        <View style={styles.heroBody}>
          {t.redesign ? (
            // LOC-742 Step 9 (review item 36): the handle is written once.
            // A person with a name shows the name (through ClampedName)
            // over "@handle"; one with only a handle shows "@handle" alone,
            // and the header says "Profile", not the handle a third time.
            <>
              {identity.name ? <ClampedName name={identity.name} role="labelStrong" /> : null}
              <Text
                style={[identity.name ? { ...t.type.bodySm, color: t.colors.textMuted } : { ...t.type.bodyStrong, color: t.colors.textPrimary }]}
                numberOfLines={identity.name ? undefined : 2}
              >
                {`@${identity.handle}`}
              </Text>
            </>
          ) : (
            <>
              <Text style={[{ ...t.type.bodyStrong, color: t.colors.textPrimary }]}>
                {card.display_name || card.handle}
              </Text>
              <Text style={[{ ...t.type.bodySm, color: t.colors.textMuted }]}>
                {`@${card.handle}`}
              </Text>
            </>
          )}

          {/* Lead ruling 2026-09-10 (communities revamp): running text was
              never banned by presentation rule 1 (it restricts prominent
              TYPE SIZES, not the presence of a paragraph at an allowed
              size), so the bio is restored at `bodySm`, capped to three
              lines, under the handle and above the facts line. */}
          {card.bio ? (
            <Text style={[{ ...t.type.bodySm, color: t.colors.textSecondary }]} numberOfLines={3}>
              {card.bio}
            </Text>
          ) : null}

          {sharedFactsLine ? (
            <Text style={[{ ...t.type.bodySm, color: t.colors.textSecondary }]}>
              {sharedFactsLine}
            </Text>
          ) : null}

          {/* Spec D (migrate_164 Part 8): the owner always sees their own
              gym and place (the server never hides a fact from its own
              owner), `show_gym`/`show_place` only travel to the owner's
              own card, so this can never render for anyone else's
              profile. */}
          {isMe && card.gym_label && card.show_gym === false ? (
            <Text style={[{ ...t.type.caption, color: t.colors.textMuted }]}>
              Hidden from others
            </Text>
          ) : null}
          {isMe && (card.place_label || card.area_label) && card.show_place === false ? (
            <Text style={[{ ...t.type.caption, color: t.colors.textMuted }]}>
              Hidden from others
            </Text>
          ) : null}

          {/* D221 3d: the weeks-in-a-row mark, from the card's gated
              counter, only at 2 or more. */}
          {!quiet && Number(card.c_weeks_streak) >= 2 ? (
            <Text style={[{ ...t.type.caption, color: t.colors.textSecondary }]}>
              {`${Number(card.c_weeks_streak)} weeks in a row`}
            </Text>
          ) : null}

          <TrainingProfileLine card={card} />
        </View>
      </View>

    </View>

      {quiet ? null : isMe && progress ? (
        <ProgressStrip
          band
          counters={progress}
          onPress={() => navigation.navigate('CommunityBoard', { scope: 'following', window: 'week' })}
        />
      ) : othersCounters ? (
        // The strip for others shows only what the card carries (spec:
        // "the strip for others shows only what the card carries").
        // There is no per-person board scope to open, so this row is
        // presentational only, unlike the own-profile strip above.
        <ProgressStrip band counters={othersCounters} />
      ) : null}

    <View style={styles.hero}>
      <View style={styles.counts}>
        {Number(card.follower_count) > 0 ? (
          <Pressable
            // Spec C (40-GAP-CLOSURE.md §1 "Follow management"): the owner's
            // own count opens the full Followers screen (self-only,
            // remove-capable); a viewer on someone else's profile keeps the
            // existing transient sheet.
            onPress={() => (isMe ? navigation.navigate('CommunityFollowers') : openFollows('followers'))}
            disabled={!isMe && !viewable}
            accessibilityRole="button"
            accessibilityLabel={Number(card.follower_count) === 1 ? '1 follower' : `${card.follower_count} followers`}
          >
            <Text style={[styles.count, { ...t.type.bodySm, color: t.colors.textSecondary }]}>
              {Number(card.follower_count) === 1 ? '1 follower' : `${card.follower_count} followers`}
            </Text>
          </Pressable>
        ) : null}
        {Number(card.following_count) > 0 ? (
          <Pressable
            onPress={() => openFollows('following')}
            disabled={!viewable}
            accessibilityRole="button"
            accessibilityLabel={`${card.following_count} following`}
          >
            <Text style={[styles.count, { ...t.type.bodySm, color: t.colors.textSecondary }]}>
              {`${card.following_count} following`}
            </Text>
          </Pressable>
        ) : null}
        {Number.isFinite(connectionCount) && connectionCount > 0 ? (
          isMe ? (
            <Pressable
              onPress={() => navigation.navigate('CommunityConnections')}
              accessibilityRole="button"
              accessibilityLabel={connectionCount === 1 ? '1 connection' : `${connectionCount} connections`}
            >
              <Text style={[styles.count, { ...t.type.bodySm, color: t.colors.textSecondary }]}>
                {connectionCount === 1 ? '1 connection' : `${connectionCount} connections`}
              </Text>
            </Pressable>
          ) : (
            <Text
              style={[styles.count, { ...t.type.bodySm, color: t.colors.textSecondary }]}
              accessibilityRole="text"
            >
              {connectionCount === 1 ? '1 connection' : `${connectionCount} connections`}
            </Text>
          )
        ) : null}
      </View>

      {isMe ? (
        <View style={styles.actionsStack}>
          <Button
            variant="primary"
            size="lg"
            title="Edit profile"
            icon="create-outline"
            onPress={() => navigation.navigate('CommunityEditProfile')}
            accessibilityLabel="Edit my Community profile"
          />
          <Button
            variant="secondary"
            size="lg"
            title="Share link"
            onPress={async () => {
              try { await Share.share({ message: profileUrl(card.handle) }); }
              catch (_) { /* the user dismissed the share sheet */ }
            }}
            accessibilityLabel="Share my profile link"
          />
        </View>
      ) : card.relationship?.blocked ? (
        <View style={styles.actions}>
          <Button
            variant="secondary"
            size="sm"
            fullWidth={false}
            title="Unblock"
            onPress={() => unblock(card.user_id)}
            accessibilityLabel={`Unblock @${card.handle}`}
          />
        </View>
      ) : (
        // V7a (docs/social-discovery-2026-09-06/81-VISUAL-RULINGS.md): once
        // connected, Following collapses to icon-only and the row reads
        // Following · Connected · Message on one line; ConnectButton renders
        // Message after Connected from `onMessage`.
        <View style={styles.actions}>
          <FollowButton
            card={card}
            size="md"
            iconOnly={connectionState(card) === 'connected'}
            onChange={(relationship) => patchCard({ relationship })}
          />
          <ConnectButton
            card={card}
            me={me}
            size="md"
            onConnect={() => setConnectOpen(true)}
            onChange={patchCard}
            onMessage={() => navigation.navigate('CommunityConversation', { userId: card.user_id })}
            onRulesOutdated={() => navigation.navigate('CommunityRules', { mustAccept: true })}
          />
        </View>
      )}

    </View>
    </Band>
    {/* Quiet when empty: another person with nothing posted has no Activity section. */}
    {isMe || !viewable || listData.length ? (
      <>
        <BandGap />
        <Band><SectionHeader title="Activity" /></Band>
      </>
    ) : null}
    </View>
  ) : null;

  async function unblock(targetId) {
    try {
      await unblockUser(targetId);
      toast.show('Unblocked');
      load();
    } catch (_e) {
      toast.show('Could not do that just now.', { variant: 'error' });
    }
  }

  const empty = loading ? (
    <View>
      <Band style={styles.skeletonHero}>
        <Skeleton width={56} height={56} radius={circle(56)} />
        <View style={styles.skeletonHeroLines}>
          <Skeleton width="55%" height={18} />
          <Skeleton width="35%" height={13} style={styles.skeletonHandle} />
        </View>
      </Band>
      <BandGap />
      <Band style={styles.postCard}><SkeletonPostRow /></Band>
      <Band style={styles.postCard}><SkeletonPostRow /></Band>
    </View>
  ) : blockedCard ? (
    <EmptyState
      icon="ban-outline"
      title="You have blocked this person"
      text="Neither of you can see the other in Community."
      actionLabel="Unblock"
      onAction={() => unblock(blockedCard.user_id)}
      actionAccessibilityLabel={blockedCard.handle ? `Unblock @${blockedCard.handle}` : 'Unblock this person'}
    />
  ) : error === 'offline' ? (
    <EmptyState
      icon="cloud-offline-outline"
      title="You are offline"
      text="Community needs a connection. Your training is unaffected."
      actionLabel="Try again"
      onAction={load}
      actionAccessibilityLabel="Try loading this profile again"
    />
  ) : error === 'not_found' ? (
    // No "Try again": the read has answered, and repeating it cannot
    // change the answer.
    <EmptyState
      icon="person-outline"
      title="Profile not available"
      text="This profile is not available."
    />
  ) : error ? (
    <EmptyState
      icon="cloud-offline-outline"
      title="Could not load this profile"
      text={COMMUNITY_SAFE_LINE}
      actionLabel="Try again"
      onAction={load}
      actionAccessibilityLabel="Try loading this profile again"
    />
  ) : card?.relationship?.blocked ? (
    <EmptyState
      icon="ban-outline"
      title="You have blocked this person"
      text="Neither of you can see the other in Community. You can unblock above."
    />
  ) : !viewable ? (
    // Founder defect 2026-09-14: a section with nothing in it is one
    // quiet line, not a bordered box with a circle icon and a paragraph
    // (blueprint section 9 rule 9). The error and offline states above
    // keep the full EmptyState: they carry a retry.
    <Band><BandLine text="Follow to see their training posts." /></Band>
  ) : isMe ? (
    // Founder order 2026-09-22 item 5 (audit A-05): a first post without a
    // workout. One quiet line, one action (presentation rule 9) -- "Say
    // hello" opens CommunityCompose's new 'note' kind; no other door on
    // this screen offers it, and it never appears on someone else's
    // profile, where posting as them is not a thing.
    <Band>
      {/* F11 (Opus adversarial review, founder order 2026-09-22 item 5):
          names every kind this screen's own empty ACTIVITY can show,
          note included. */}
      <BandLine
        text="Your workouts, personal bests and notes show up here."
        action={{
          label: 'Say hello',
          onPress: () => navigation.navigate('CommunityCompose', { kind: 'note' }),
        }}
      />
    </Band>
  ) : null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <PageHeader>
      <BackHeader title={card && !t.redesign ? `@${card.handle}` : 'Profile'} right={headerRight} />
      <FlashList
        data={listData}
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
            />
          </Band>
        )}
        ListHeaderComponent={hero}
        ListEmptyComponent={empty}
        contentContainerStyle={[styles.list, { paddingHorizontal: side }]}
        onEndReachedThreshold={0.4}
        onEndReached={morePosts}
        ListFooterComponent={pagingPosts ? (
          <ActivityIndicator color={t.colors.primary} style={styles.footer} />
        ) : null}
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
      </PageHeader>

      <ProfileMenuSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        card={card}
        onChanged={(relationship) => patchCard({ relationship })}
        onReport={() => setReportOpen(true)}
      />

      <ConnectSheet
        visible={connectOpen}
        onClose={() => setConnectOpen(false)}
        card={card}
        onSent={patchCard}
        onRulesOutdated={() => navigation.navigate('CommunityRules', { mustAccept: true })}
      />

      <ReportSheet
        visible={reportOpen}
        onClose={() => setReportOpen(false)}
        targetKind="profile"
        targetId={card?.user_id}
        onReported={() => {
          // One report hides the photo (migrate_217): the reporter sees the avatar at once, here and offline.
          patchCard({ ...card, avatar_photo: null });
          clearCachedHub(currentUserId());
        }}
      />

      <BottomSheet
        scroll
        visible={!!followsKind}
        onClose={() => setFollowsKind(null)}
        accessibilityLabel={followsKind === 'following' ? 'Following' : 'Followers'}
      >
        <ModalHeader
          title={followsKind === 'following' ? 'Following' : 'Followers'}
          onClose={() => setFollowsKind(null)}
        />
        <View style={styles.sheet}>
          {follows.length ? follows.map((row) => (
            <ProfileCard
              key={(row.card ?? row).user_id}
              card={row.card ?? row}
              showFollow={false}
              compact
              onPress={() => {
                setFollowsKind(null);
                navigation.push('CommunityProfile', { handle: (row.card ?? row).handle });
              }}
            />
          )) : (
            <EmptyState
              compact
              icon="people-outline"
              text="Search for someone you train with."
              actionLabel="Find people"
              onAction={() => {
                setFollowsKind(null);
                navigation.navigate('CommunitySearch');
              }}
              actionAccessibilityLabel="Find people to follow"
            />
          )}
          {followsCursor && follows.length ? (
            <Button
              variant="tertiary"
              size="sm"
              fullWidth={false}
              title="Show more"
              onPress={moreFollows}
              accessibilityLabel={followsKind === 'following' ? 'Show more people followed' : 'Show more followers'}
            />
          ) : null}
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  footer: { paddingVertical: spacing.lg },
  // One app (founder verdict 2026-10-08): a post is a Card, spacing.md apart.
  postCard: { marginBottom: spacing.lg },
  // The Band around it is the one side gutter (`t.screenPadding`, the page token); no padding of its own here (LOC-975, D12).
  hero: { gap: spacing.md, paddingVertical: spacing.md },
  heroRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  heroBody: { flex: 1, gap: spacing.xxs },
  counts: { flexDirection: 'row', gap: spacing.lg },
  count: { minHeight: touchTarget.minimum, textAlignVertical: 'center', lineHeight: touchTarget.minimum },
  // The one main action spans the page, the quieter one under it (owner order 19 Dec 2026).
  actionsStack: { gap: spacing.sm, alignSelf: 'stretch' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  loading: { paddingVertical: spacing.xxl, alignItems: 'center' },
  skeletonHero: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md,
  },
  skeletonHeroLines: { flex: 1, gap: spacing.xxs },
  skeletonHandle: { marginTop: spacing.xs },
  sheet: { gap: spacing.md, paddingBottom: spacing.md },
});
