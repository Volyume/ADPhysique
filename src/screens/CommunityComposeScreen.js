/**
 * CommunityComposeScreen — post one training story (blueprint section 6,
 * `docs/social-discovery-2026-09-06/30-BLUEPRINT.md`; SD-06).
 *
 * Nothing here is automatic. Most kinds compose a story from something the
 * athlete really logged, shown to them exactly as everyone else will see
 * it, and posted only when they tap Post; the one exception is 'note'
 * (founder order 2026-09-22 item 5), free text with no workout behind it.
 * The payload comes from the builders in `src/lib/community/posts.js`,
 * which carry ONLY the allow-listed keys for the kind; this screen never
 * assembles a payload of its own.
 *
 * Without a Community profile there is nothing to post as, so the screen
 * hands over to Join and asks it to come back here afterwards.
 */

import { navigateCommunity } from '../navigation/navigateCommunity';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import Type from '../components/Type';
import { usePageSide } from '../components/Page';
import { CommunityListScreen, listContent } from '../components/community/CommunityScreen';
import Button from '../components/Button';
import Chip from '../components/Chip';
import ChipRow from '../components/ChipRow';
import EmptyState from '../components/community/QuietEmpty';
import ComposerInput from '../components/community/ComposerInput';
import KeyboardAvoid from '../components/KeyboardAvoid';
import { useToast } from '../components/Toast';
import PostRow from '../components/community/PostRow';
import Band, { BandGap, BandBody } from '../components/community/Band';
import SectionHeader from '../components/community/SectionHeader';
import SkeletonPostRow from '../components/community/SkeletonPostRow';
import SkeletonFormBand from '../components/community/SkeletonFormBand';
import PrivacyReceipt from '../components/community/PrivacyReceipt';
import useAppStore from '../store/useAppStore';
import { spacing, redesignTokens } from '../styles/theme';
import * as haptics from '../lib/haptics';
import { logError } from '../lib/errorLog';
import useUnsavedChangesGuard from '../hooks/useUnsavedChangesGuard';
import { trackNow } from '../lib/telemetry/growth';
import { appAlert } from '../components/AppAlert';
import {
  loadMe, hasProfile, createPost, setPostNote, listMyGroups,
  buildPrPayload, buildSessionPayload, buildBlockPayload, buildMilestonePayload,
  CAPTION_MAX, sessionShareGateState,
} from '../lib/community';
import { mayPostYet } from '../lib/accountProof';
import { restrictionLine } from '../lib/community/restriction';
import { memberGroups } from '../lib/community/groups';

// Phase 3 (spec section 3): "Followers / Everyone / one or more of my
// groups" -- the first two behave as a radio pair, the group chips
// (appended below, only when the person is in any) behave as checkboxes
// among themselves; picking either radio clears any chosen groups, and
// picking a group clears the radio (see `pickVisibility`/`toggleGroup`).
const VISIBILITY_OPTIONS = [
  { label: 'Followers', value: 'followers' },
  { label: 'Everyone', value: 'public' },
];

/** The calm confirm (founder ruling 2026-10-17, "Allow, with a gentle
 * check"): shown before a MANUAL post goes out while an ED flag is open or
 * calm mode is on. The person can still post. */
export const CALM_SHARE_TITLE = 'Before you share';
export const CALM_SHARE_BODY = 'You have chosen a calmer experience for now. Would you still like to share this post?';

/**
 * True when the ED-flag or calm-mode gate is closed for this person. This
 * is the SAME read the automatic Community path uses
 * (`sessionShareGateState` -> `readEdOrCalmSuppressed`). A read that throws
 * counts as gated: the screen fails towards asking, never towards posting
 * silently.
 */
export async function isCalmGateClosed(uid) {
  try {
    const { gated } = await sessionShareGateState(uid, true);
    return !!gated;
  } catch (_e) {
    return true;
  }
}

/** Resolves true on "Share", false on "Not now" or a dismissed dialog. */
export function confirmCalmShare() {
  return new Promise((resolve) => {
    appAlert(CALM_SHARE_TITLE, CALM_SHARE_BODY, [
      { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Share', onPress: () => resolve(true) },
    ], { onDismiss: () => resolve(false) });
  });
}

/**
 * L12 (D221): the ONE default audience rule for a new post. It is the
 * person's own profile default (their "Share what I did" audience, which
 * is Everyone unless they changed it), clamped to Followers for a minor
 * and for a "My groups" default (a group audience needs a group chosen,
 * so it opens on Followers until one is). A missing value is read as
 * Followers (fail closed). Pure.
 *
 * @param {{isMinor?: boolean, sessionsAudience?: string|null}} input
 * @returns {'public'|'followers'}
 */
export function composeDefaultVisibility({ isMinor = false, sessionsAudience = null } = {}) {
  if (isMinor) return 'followers';
  // Fail closed: only an explicit "everyone" widens the audience; a
  // missing or unrecognised value opens on Followers.
  return sessionsAudience === 'everyone' ? 'public' : 'followers';
}

/** The line that states the audience the screen is about to use. */
export function composeAudienceLine(visibility, groupCount = 0) {
  if (visibility === 'groups') {
    return groupCount === 1 ? 'Only the group you chose can see this.' : 'Only the groups you chose can see this.';
  }
  if (visibility === 'public') return 'Everyone on Community can see this. That is your profile default.';
  return 'Only people who follow you can see this.';
}

/**
 * The ONE line under the audience chips (F-346). It is `composeAudienceLine`,
 * except for the Followers audience of a person nobody follows yet, where the
 * two things that were stacked (who can see it, and that today that is only
 * the author) are one sentence. Pure.
 */
export function composeAudienceExplanation(visibility, groupCount = 0, followerCount = null) {
  if (visibility === 'followers' && followerCount === 0) {
    return 'Only people who follow you can see this. Until someone follows you, it is visible to you alone.';
  }
  return composeAudienceLine(visibility, groupCount);
}

export function composeErrorLine(code) {
  if (restrictionLine(code)) return restrictionLine(code);
  if (code === 'offline') return 'Volyume could not reach Community just now. Check your connection and try again.';
  if (code === 'rate_limited') return 'That is a lot of posting for one day. Try again tomorrow.';
  if (code === 'content_not_allowed') return 'Some of that wording is not allowed in Community. Please reword it.';
  if (code === 'no_profile') return 'Create your Community profile first, then post this.';
  return 'That did not post. Please try again.';
}

/** Build the payload for one kind from what the entry point handed over.
 * Each branch calls exactly one builder and nothing else. */
export async function payloadFor({ kind, workoutId, mesocycleId, pr, milestone }, { userId, units }) {
  if (kind === 'pr') return pr ? buildPrPayload({ ...pr, units: pr.units ?? units }) : null;
  if (kind === 'milestone') return milestone ? buildMilestonePayload(milestone) : null;
  if (kind === 'session') return workoutId ? buildSessionPayload(workoutId, { userId, units }) : null;
  if (kind === 'block') return mesocycleId ? buildBlockPayload(mesocycleId, { userId, units }) : null;
  return null;
}

export default function CommunityComposeScreen({ navigation, route }) {
  const side = usePageSide();
  const toast = useToast();
  const params = route?.params ?? {};
  const kind = params.kind ?? null;
  // Phase 3 (spec section 2): "Add a note" on an EXISTING auto item
  // (WorkoutSummaryScreen hands over `postId` + the payload it already
  // has) reuses this screen's preview and caption field, but SAVES
  // through `community_post_set_note` on that row instead of creating a
  // new post. No audience chooser here: the item's audience was set at
  // creation and a note never changes it.
  const noteMode = !!params.postId;
  const user = useAppStore((s) => s.user);
  const units = useAppStore((s) => s.units);

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  // F12/F13 fix: unknown means minor until `load()` says otherwise (the
  // same posture `emptyMe()` now takes) -- but this screen already gates
  // its whole audience section behind `loading`, so the default here
  // never actually renders; it only matters that `isMinor` is never read
  // before `load()` has set it from the real `me`.
  const [isMinor, setIsMinor] = useState(true);
  // Founder order 2026-09-22 item 5 (audit A-05): kind 'note' has no
  // workout or payload to build -- the payload is always `{}`, set here
  // so it is ready the moment `load()` finishes, without a second,
  // network-shaped read of its own. F12 correction (Opus adversarial
  // review): the spinner below still shows until `load()` itself
  // resolves (`loading` starts true) -- only the wait for a PAYLOAD is
  // skipped, never the wait for `load()`.
  const [payload, setPayload] = useState(
    noteMode ? (params.payload ?? null) : (kind === 'note' ? {} : null),
  );
  const [caption, setCaption] = useState('');
  const [visibility, setVisibility] = useState('followers');
  const [followerCount, setFollowerCount] = useState(null);
  const [myGroups, setMyGroups] = useState([]);
  const [groupIds, setGroupIds] = useState([]);
  const [posting, setPosting] = useState(false);
  const postingRef = useRef(false);
  const defaultVisibilityRef = useRef('followers');

  // B5: leaving with a caption typed, or an audience changed from its default, asks first. A post or note that has
  // just been sent is a deliberate leave (allowLeave) and is not asked about.
  const composeDirty = !loading && (caption.trim().length > 0 || groupIds.length > 0 || visibility !== defaultVisibilityRef.current);
  const { allowLeave } = useUnsavedChangesGuard(navigation, composeDirty, {
    title: noteMode ? 'Discard this note?' : 'Discard this post?',
    message: noteMode ? 'The note you wrote will not be saved.' : 'What you wrote here will not be posted.',
  });

  const load = useCallback(async () => {
    setLoading(true);
    const { me } = await loadMe({});
    if (!hasProfile(me)) {
      setLoading(false);
      // REPLACE, not push: Join comes back with its own `replace`, so a
      // push here would leave this half-loaded Compose underneath the one
      // the reader ends up on, and backing out of the posting flow would
      // land on "Nothing to post yet" (product review 2026-09-06, item 12).
      navigateCommunity(navigation, 'CommunityJoin', {
        next: { screen: 'CommunityCompose', params },
      }, { replace: true });
      return;
    }
    setProfile(me.profile);
    setIsMinor(!!me.is_minor);
    // F7 (lead ruling, Opus adversarial review, founder order 2026-09-22
    // item 5): a note defaults to "Everyone" for an adult -- it is a
    // greeting meant to be found, not a training log meant for people
    // who already follow you -- while a minor stays on Followers, exactly
    // as this screen already forces for every kind (visibilityOptions
    // below). Every other kind keeps its existing 'followers' default.
    defaultVisibilityRef.current = composeDefaultVisibility({ isMinor: !!me.is_minor, sessionsAudience: me.sessions_audience ?? null });
    setVisibility(defaultVisibilityRef.current);
    setFollowerCount(Number(me.profile?.follower_count ?? 0));
    if (noteMode) {
      // The payload came from the caller (the row already exists); a
      // manual compose is the only path that needs to build one.
      setLoading(false);
      return;
    }
    try {
      const [builtPayload, groupsResult] = await Promise.all([
        // Founder order 2026-09-22 item 5: a note needs no builder --
        // there is no workout or mesocycle behind it, only the caption.
        kind === 'note' ? Promise.resolve({}) : payloadFor(params, { userId: user?.id ?? null, units }),
        listMyGroups().catch(() => []),
      ]);
      setPayload(builtPayload);
      const groups = memberGroups(groupsResult).map((row) => row.group).filter(Boolean);
      setMyGroups(groups);
      // Communities revamp phase 3 (blueprint section 9's group page; lead
      // ruling): "Share a workout with the group" hands over a group id to
      // preselect here. Only honoured when the caller is genuinely still a
      // member of it (the same membership check `_group_ids` gets
      // server-side) -- never a stale/foreign id taken on faith.
      if (params.presetGroupId && groups.some((g) => g.id === params.presetGroupId)) {
        setVisibility('groups');
        setGroupIds([params.presetGroupId]);
      }
    } catch (e) {
      logError('CommunityComposeScreen.load', e, { kind });
      setPayload(null);
    } finally {
      setLoading(false);
    }
    // `params` is a route object, stable for the life of this screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, user?.id, units, kind, noteMode]);

  useEffect(() => { load(); }, [load]);

  /** Followers/Everyone are mutually exclusive with each other AND with
   * any chosen group (spec section 3: a post's audience is one thing). */
  function pickVisibility(value) {
    setVisibility(value);
    setGroupIds([]);
  }

  function toggleGroup(id) {
    setGroupIds((prev) => {
      const has = prev.includes(id);
      const next = has ? prev.filter((x) => x !== id) : [...prev, id];
      setVisibility(next.length ? 'groups' : defaultVisibilityRef.current);
      return next;
    });
  }

  async function handlePost() {
    if (!payload || postingRef.current) return;
    haptics.selection();
    postingRef.current = true;
    setPosting(true);
    try {
      if (!(await mayPostYet(toast.show))) return;
      // Allow, with a gentle check: under an open ED flag or calm mode the
      // person may still post, but is asked first. "Not now" posts nothing
      // and the draft stays exactly as it is.
      if (await isCalmGateClosed(user?.id ?? null)) {
        const go = await confirmCalmShare();
        if (!go) return;
      }
      if (noteMode) {
        const updated = await setPostNote(params.postId, caption.trim() || null);
        toast.show('Note saved', { variant: 'success' });
        allowLeave();
        navigation.replace('CommunityPost', { id: updated?.id ?? params.postId });
        return;
      }
      // Growth telemetry: a Community post is a share. Surface from the story
      // kind (pr, session = workout; anything else = other); audience from the
      // chosen visibility (followers, public; groups = gym).
      const shareSurface = kind === 'pr' ? 'pr' : kind === 'session' ? 'workout' : 'other';
      const shareAudience = visibility === 'public' ? 'public' : visibility === 'groups' ? 'gym' : 'followers';
      try { trackNow('share_attempted', { surface: shareSurface, audience: shareAudience }); } catch (_) { /* telemetry never blocks posting */ }
      const created = await createPost({
        kind,
        payload,
        caption: caption.trim() || null,
        visibility,
        groupIds: visibility === 'groups' ? groupIds : null,
      });
      if (!created?.id) throw new Error('Post failed.');
      try { trackNow('share_completed', { surface: shareSurface, audience: shareAudience }); } catch (_) { /* telemetry never blocks posting */ }
      toast.show('Posted to Community', { variant: 'success' });
      allowLeave();
      navigation.replace('CommunityPost', { id: created.id });
    } catch (e) {
      if (!e?.code) logError('CommunityComposeScreen.handlePost', e, { kind });
      toast.show(composeErrorLine(e?.code), { variant: 'error' });
    } finally {
      postingRef.current = false;
      setPosting(false);
    }
  }

  const previewPost = payload
    ? { id: 'preview', kind, payload, caption: caption.trim() || null, reaction_count: 0, comment_count: 0, created_at: Date.now() }
    : null;

  // F13 fix (fresh-eyes review): a minor never gets an "Everyone"
  // audience, same posture as the Training profile audience row.
  // P2 correction (Opus adversarial review, founder order 2026-09-22):
  // `community_create_post`'s manual (non-auto) path does NOT itself
  // refuse visibility 'public' for a minor caller -- the server's own
  // minor check only runs inside the `_auto` branch (migrate_170 lines
  // 3113-3115). This client-side filter is the only gate on a manual
  // post's audience; a minor is kept off Everyone SURFACES by other
  // mechanisms instead -- their own profile visibility is forced to
  // 'followers' at write time (migrate_175 lines 262-263) and
  // community_discover_posts excludes minors' authors at read time
  // (migrate_160 line 2713, `p.is_minor = false`). Followers and this
  // person's own groups stay offered regardless.
  const visibilityOptions = isMinor ? VISIBILITY_OPTIONS.filter((opt) => opt.value !== 'public') : VISIBILITY_OPTIONS;

  // Founder order 2026-09-22 item 5: a note IS its caption, so Post stays
  // disabled until there is text to post -- every other kind still posts
  // from its payload alone, caption optional, exactly as before.
  const postDisabled = posting || (kind === 'note' && !caption.trim());

  // What Post is waiting for, said under it while it is disabled (F-346, F-353).
  // Only the note kind can be waiting on the person: every other kind posts from
  // its payload alone.
  const postReason = kind === 'note' && !caption.trim() ? 'Write your note to continue' : undefined;

  return (
    <CommunityListScreen title={noteMode ? 'Add a note' : 'Write a post'}>
      {/* Seen on an Android emulator, 2026-12-23: Post sat behind the keyboard until it was closed. */}
      <KeyboardAvoid style={styles.flex}>
      <ScrollView contentContainerStyle={listContent(side)} keyboardShouldPersistTaps="handled">
        {loading ? (
          // D221 V10: the screen's true shape while it reads the session or
          // the post: the preview row, then the caption and audience bands.
          <View>
            <SkeletonPostRow />
            <BandGap />
            <SkeletonFormBand bands={2} wells={1} />
          </View>
        ) : !previewPost ? (
          // Inside the page, so the block takes the page's side and never runs
          // to the screen edge (F-353).
          <EmptyState
            icon="document-outline"
            title={noteMode ? 'Nothing to add a note to' : 'Nothing to post yet'}
            text={noteMode
              ? 'Volyume could not find that post. Go back and try again from the summary.'
              : 'Volyume could not read this workout. Open it again from where you finished it, then post.'}
            actionLabel="Go back"
            onAction={() => navigation.goBack()}
          />
        ) : (
          <>
            <Band>
              <SectionHeader title="Preview" />
              {/* The post as everyone else will see it: the row's own grey, with
                  the page's rounded corners (no box edge, no card around a row). */}
              <View style={styles.preview}>
                <PostRow item={{ post: previewPost, author: profile, myReaction: false }} last />
              </View>
              {kind === 'session' ? (
                <BandBody>
                  <Type role="detail" tone="muted">
                    People also see how many sets you did of each exercise, but not the weight or reps of every set.
                  </Type>
                </BandBody>
              ) : null}
            </Band>
            <BandGap />

            {/* F11 (Opus adversarial review, founder order 2026-09-22
                item 5): a note's field label reads "Your note" -- it IS
                the whole post, not a caption on something else. Every
                other kind's label is unchanged. Design round 6 (V6-001): the field sits in ONE filled panel under it. */}
            <SectionHeader title={kind === 'note' ? 'Your note' : 'Caption'} />
            <Band form>
              <BandBody>
                <ComposerInput
                  well
                  value={caption}
                  onChangeText={setCaption}
                  maxLength={CAPTION_MAX}
                  minHeight={96}
                  placeholder={
                    kind === 'note'
                      ? 'Say hello, or something about your training.'
                      : 'Say something about the training, if you want to.'
                  }
                  accessibilityLabel={kind === 'note' ? 'Your note' : 'Caption'}
                />
                <Type role="detail" tone="muted" style={styles.counter}>
                  {`${caption.length} of ${CAPTION_MAX}`}
                </Type>
              </BandBody>
            </Band>
            <BandGap />

            {/* Phase 3 (spec section 3): the audience chooser, manual posts
                only -- a note edits an existing item whose audience was
                already set at creation. */}
            {!noteMode ? (
              <>
                <SectionHeader title="Who can see it" />
                <Band form>
                  <BandBody>
                    <ChipRow
                      options={visibilityOptions.map((opt) => ({ value: opt.value, label: opt.label }))}
                      value={visibility}
                      onChange={pickVisibility}
                      accessibilityLabel="Who can see it"
                    />
                    {/* L12 (D221): the audience is said out loud, once, with the
                        privacy receipt below it, so nothing is posted to a crowd
                        the person did not expect (F-346: one line, not two). */}
                    <Type role="sub" tone="muted">
                      {composeAudienceExplanation(visibility, groupIds.length, followerCount)}
                    </Type>
                  </BandBody>
                </Band>
                <BandGap />
                {myGroups.length ? (
                  <>
                    <SectionHeader title="Or share with a group" />
                    <Band form>
                      <BandBody>
                        <View style={styles.chipRow} accessibilityLabel="Share with a group">
                          {myGroups.map((group) => (
                            <Chip
                              key={group.id}
                              label={group.name}
                              selected={groupIds.includes(group.id)}
                              onPress={() => toggleGroup(group.id)}
                              accessibilityRole="checkbox"
                            />
                          ))}
                        </View>
                      </BandBody>
                    </Band>
                    <BandGap />
                  </>
                ) : null}
                <PrivacyReceipt inBand />
                <BandGap />
              </>
            ) : null}

            {/* The page's one main button, on the page and not in a card of its
                own (F-346). While a note is empty it says what it is waiting for. */}
            <Button
              variant="primary"
              title={noteMode ? 'Save' : 'Post'}
              onPress={handlePost}
              loading={posting}
              disabled={postDisabled}
              disabledReason={postReason}
            />
          </>
        )}
      </ScrollView>
      </KeyboardAvoid>
    </CommunityListScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  counter: { textAlign: 'right' },
  preview: { overflow: 'hidden', borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, },
});
