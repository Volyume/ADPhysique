/**
 * CommunityHubScreen: the Community tab's root (D221, build spec 2.3; the
 * visual law `docs/audit/community-level-up-2026-10-08/13-VISUAL-LAW.md`,
 * look D3).
 *
 * Rebuilt render, unchanged logic. A header (title "Community", three 48 dp
 * glyphs: search, activity, messages), a 48 dp segment bar (Feed | People |
 * Groups | You, the choice kept per device), then one of four segments, each
 * a stack of full-bleed `surface` bands separated by the logger's `BAND`
 * strip of page colour. The rows inside a band carry the gutter.
 *
 * - Feed: scope chips (Following, My gym, My groups, Everyone) and a sort
 *   control, the compose well, then `PostRow`s. A scope the server cannot
 *   serve yet (migration 190 unapplied, `fallback === 'scope'`) is left out of
 *   the sheet until it can.
 * - People: Find people, then the gym, discipline and area rows from
 *   `community_hub_summary` (the age group is a Find people filter now, not a
 *   Hub row). D231: no search well (the header glyph opens the same search)
 *   and no Requests row (requests are under the bell, CommunityActivity).
 * - Groups: my groups (each with its chat unread count), pending invites
 *   (Accept, or Decline, which removes the invite), New group and Browse open groups.
 * - You: ONE "My profile" row (D231: avatar and username, always shown to a
 *   joined person) that also carries the old You row's week line and day dots,
 *   and the ProgressStrip under it, both withheld under calm mode or an open ED
 *   flag by `consistencyGateState`, exactly as before; the HOST and early-days
 *   rows; and the rows to followers, privacy, training profile and rules.
 *
 * `route.params.segment` ('feed' | 'people' | 'groups' | 'you') opens a
 * segment (the Today row sends 'people').
 *
 * A reader without a profile sees the hero band and the Everyone feed,
 * read-only; Respect and the compose entry route to Join.
 *
 * Every loader and gate from the previous Hub is kept: join state, the host
 * row, early days, the moderation and rules notices, the `me` refresh (the
 * unseen dot is published by `useCommunityMe`), the foreground publish and the
 * pending-join drain. D231 retired the "Partner invites have moved" notice: an
 * old partner link still opens this tab, and its code is simply not read.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, StyleSheet, RefreshControl, ActivityIndicator, Pressable, AppState, ScrollView, Share,
} from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
// E8 (founder decision 2026-07-02): every list in the app renders
// through FlashList, never an unrecycled FlatList.
import { FlashList } from '@shopify/flash-list';
import Ionicons from '@expo/vector-icons/Ionicons';
import Button from '../components/Button';
import SegmentedControl from '../components/SegmentedControl';
import HubSegments from '../components/community/HubSegments';
import HubInboxRows, { HubSearchRow } from '../components/community/HubInboxRows';
import ScreenHeader from '../components/ScreenHeader';
import Band, { BandGap } from '../components/community/Band';
import EmptyState from '../components/EmptyState';
import AnimatedEntrance from '../components/AnimatedEntrance';
import PrivacyReceipt from '../components/community/PrivacyReceipt';
import SectionHeader from '../components/community/SectionHeader';
import EntryRow from '../components/community/EntryRow';
import SkeletonPersonRow from '../components/community/SkeletonPersonRow';
import SkeletonPostRow from '../components/community/SkeletonPostRow';
import PersonRow from '../components/community/PersonRow';
import CohortRow from '../components/community/CohortRow';
import GroupRow from '../components/community/GroupRow';
import PostRow from '../components/community/PostRow';
import ProgressStrip from '../components/community/ProgressStrip';
import PresenceBand from '../components/community/PresenceBand';
import MenuSheet from '../components/community/MenuSheet';
import JoinToInteractRow from '../components/community/JoinToInteractRow';
import { useToast } from '../components/Toast';
import useTheme from '../hooks/useTheme';
import { designRole } from '../styles/designRole';
import useCommunityMe from '../hooks/useCommunityMe';
import {
  colors, spacing, circle, radius, iconSize,
} from '../styles/theme';
import { touchTarget } from '../styles/layout';
import {
  loadHub, hasProfile, hasUnseen, hasUnreadMessages, reactToPost,
  loadHubSummary, metricLabel, loadConsistency, consistencyGateState,
  myStatus, isModeratedStatus, REPORT_REASONS,
  getProfile, follow, COMMUNITY_HOST_HANDLE, inviteMessage, inviteLabel, firstHereLine,
  hostRowVisible, hostCaption, readHostDismissed, writeHostDismissed, GROUP_PURPOSE_LINE,
  listMyGroups, acceptGroupInvite, declineGroupInvite,
  readShareSettings, sessionShareGateState, sessionsSharingSentence,
} from '../lib/community';
import { defaultFeedScope } from '../lib/community/trainingProfile';
import { countLine, inboxMarks } from '../lib/community/hubDisplay';
// D228 item 1 (option C): the one-time receipt's seen-flag. A direct import,
// beside the barrel, because the module is new in this lane.
import { readJoinReceiptSeen, markJoinReceiptSeen } from '../lib/community/joinReceipt';
import { todayLocalKey } from '../lib/dayKey';
import { composeAudienceLine, composeDefaultVisibility } from './CommunityComposeScreen';
import useScreenReady from '../lib/telemetry/useScreenReady';
import { myChallenges, challengeForMyGym } from '../lib/challenges/api';
import { daysLeftLine, scoreLine } from '../lib/challenges/display';

const PAGE = 20;

/** The chosen segment, per device (build spec 2.3). */
export const HUB_SEGMENT_KEY = 'community.hub.segment';
const SEGMENTS = Object.freeze([
  { key: 'feed', label: 'Feed' },
  { key: 'people', label: 'People' },
  { key: 'groups', label: 'Groups' },
  { key: 'you', label: 'You' },
]);
const SEGMENT_KEYS = SEGMENTS.map((s) => s.key);

const SCOPES = Object.freeze([
  { key: 'following', label: 'Following' },
  { key: 'gym', label: 'My gym' },
  { key: 'groups', label: 'My groups' },
  { key: 'everyone', label: 'Everyone' },
]);
const SORT_LABELS = Object.freeze({ newest: 'Newest', respected: 'Most respected' });

// The Coach tab's header glyph (YouScreen `settingsGear`): 34 dp box, 20 dp glyph.
const HEADER_GLYPH_BOX = 34;
const HEADER_GLYPH = 20;
const WELL_HEIGHT = 44;

// The HOST row's read (26-EARLY-DAYS-SPEC.md 1.2) happens once per app
// session per reader once its answer is "no row": the reader is the host,
// already follows, or has a block or mute (review note 15). A follow made
// elsewhere in the session is picked up by the next launch.
let _hostHiddenForUid = null;
/** Test seam: the session cache above. */
export function _resetHostCacheForTests() { _hostHiddenForUid = null; }

/**
 * "3 trained today · 8 members": the one line every People and Groups row
 * composes from the Hub summary's two counts. The redesign never shows a zero
 * (review item 34: "0 trained today · 1 member" advertises inactivity), so
 * there a zero drops out of the line (`countLine`).
 */
function trainedTodayLine(memberCount, trainedTodayCount, redesign = false) {
  if (redesign) return countLine(memberCount, trainedTodayCount);
  const n = Number(memberCount) || 0;
  const td = Number(trainedTodayCount) || 0;
  return `${td} trained today · ${n} ${n === 1 ? 'member' : 'members'}`;
}

/** Row order for the People cohorts: gym, then each discipline, then area.
 * Style is never a Hub row (Find people is where it lives) and the age group
 * left the Hub (it is a filter on Find people, D221 2.3). */
const COHORT_KIND_ORDER = Object.freeze({ gym: 0, discipline: 1, area: 2 });

/** "6 weeks in a row" / "Getting back into it": the You row's second-line
 * fallback when there are no trained days to draw this week. */
function streakCaption(streak) {
  const n = Number(streak) || 0;
  if (n <= 0) return 'Getting back into it';
  return n === 1 ? '1 week in a row' : `${n} weeks in a row`;
}

/**
 * The feed rows arrive as `{post, author, my_reaction}` from the RPCs.
 * Older cached payloads (and a row read straight from a list) may be the
 * post itself with the author alongside, so both shapes are accepted and
 * one shape leaves this function.
 */
export function normalisePostRow(row) {
  if (!row) return null;
  const post = row.post ?? row;
  return {
    post,
    author: row.author ?? post.author ?? null,
    myReaction: !!(row.my_reaction ?? post.my_reaction),
  };
}

/** An input-shaped entry: the search and compose wells (visual law V9). */
function Well({
  icon, text, onPress, accessibilityLabel,
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={{
        top: 2, bottom: 2, left: 0, right: 0,
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || text}
      style={[styles.well, { backgroundColor: t.colors.background, borderColor: t.colors.borderSubtle }]}
    >
      {icon ? <Ionicons name={icon} size={iconSize.md} color={t.colors.textMuted} /> : null}
      <Text style={[t.type.body, styles.wellText, { color: t.colors.textMuted }]} numberOfLines={1}>{text}</Text>
    </Pressable>
  );
}

/** A header glyph in the Coach tab's shape (YouScreen `settingsGear`): a
 * 34 dp `surface2` square at `radius.md`, a 20 dp `textPrimary` glyph. */
function HeaderGlyph({
  icon, label, onPress, children,
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      style={[styles.glyph, { backgroundColor: t.colors.surface2 }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={HEADER_GLYPH} color={t.colors.textPrimary} />
      {children}
    </Pressable>
  );
}

export default function CommunityHubScreen({ navigation, route }) {
  const t = useTheme();
  // LOC-742 Step 9: the redesigned Hub, behind the one redesign flag (theme.js
  // `redesign`). With the flag off every branch below is the old Hub, untouched.
  const redesign = !!t.redesign;
  const { me, loading: meLoading, refresh: refreshMe } = useCommunityMe();
  const joined = hasProfile(me);
  // The Community rules moved on since this person accepted them (founder
  // report 2026-09-27). The server then refuses the weekly training update
  // ('rules_outdated') in the background, so their training stops showing at
  // their gym. Absent fields (an older server) compare as not behind.
  const rulesBehind = joined
    && Number(me?.accepted_rules_version) < Number(me?.rules_version);
  const segmentParam = route?.params?.segment ?? null;

  const [segment, setSegmentState] = useState('feed');
  const [segmentReady, setSegmentReady] = useState(false);
  const [scope, setScopeState] = useState('following');
  const [sort, setSortState] = useState('newest');
  const scopeRef = useRef('following');
  const sortRef = useRef('newest');
  const [gymFallbackNote, setGymFallbackNote] = useState(false);
  const [scopeUnavailable, setScopeUnavailable] = useState(false);
  const [sortUnavailable, setSortUnavailable] = useState(false);
  const [hub, setHub] = useState(null);
  const [loading, setLoading] = useState(true);
  useScreenReady('Community', !loading);
  const [refreshing, setRefreshing] = useState(false);
  const [paging, setPaging] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [weekCounters, setWeekCounters] = useState(null);
  // Fails CLOSED: no You row renders until the gate explicitly clears it
  // (mirrors `consistencyGateState`'s own "fail closed" posture).
  const [consistencyGated, setConsistencyGated] = useState(true);
  // People and Groups: one call, `community_hub_summary`.
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [status, setStatus] = useState(null);
  // D228 item 1 (option C): the one-time receipt, { sentence } or null.
  const [joinReceipt, setJoinReceipt] = useState(null);
  const [invites, setInvites] = useState([]);
  // Gym challenge (SPEC section 2, steps 7 and 8): the caller's challenges
  // and the invite to the one at their gym. Both best effort, both empty on
  // any failure (the server returns nothing to anyone it withholds).
  const [challengeRows, setChallengeRows] = useState([]);
  const [gymInvite, setGymInvite] = useState(null);
  const [inviteBusy, setInviteBusy] = useState(null);
  // Chat unread counts by group id (D221 3b), from the same `listMyGroups`
  // read the invites use.
  const [unreadById, setUnreadById] = useState({});
  // Early days (26-EARLY-DAYS-SPEC.md 1.2): the founder's real profile,
  // shown as the host while the reader is not yet following them.
  const [host, setHost] = useState(null);
  const [hostBusy, setHostBusy] = useState(false);
  const toast = useToast();
  const requestRef = useRef(0);

  const uid = me?.profile?.user_id ?? null;
  const isMinor = !!me?.is_minor;

  const setScope = useCallback((value) => { scopeRef.current = value; setScopeState(value); }, []);
  const setSort = useCallback((value) => { sortRef.current = value; setSortState(value); }, []);

  // The remembered segment (build spec 2.3): first open lands on Feed; a
  // failed read is simply Feed.
  const pickedRef = useRef(false);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(HUB_SEGMENT_KEY)
      // A segment the person tapped before this read landed wins (F8).
      .then((value) => {
        if (alive && !pickedRef.current && SEGMENT_KEYS.includes(value)) setSegmentState(value);
      })
      .catch(() => { /* a remembered tab is a convenience: Feed it is */ })
      .finally(() => { if (alive) setSegmentReady(true); });
    return () => { alive = false; };
  }, []);

  const chooseSegment = useCallback((key) => {
    pickedRef.current = true;
    setSegmentState(key);
    AsyncStorage.setItem(HUB_SEGMENT_KEY, key).catch(() => { /* best effort */ });
  }, []);

  // A caller that wants a segment (the Today row sends 'people') says so in
  // the route params; it wins over the remembered one. Applied on EVERY
  // focus and then consumed (SF3): the same param sent twice must still
  // land, and a stale one must not override a later choice.
  useFocusEffect(useCallback(() => {
    if (!segmentReady || !SEGMENT_KEYS.includes(segmentParam)) return;
    chooseSegment(segmentParam);
    navigation?.setParams?.({ segment: undefined });
  }, [segmentReady, segmentParam, chooseSegment, navigation]));

  // The You line's own device counters (lead ruling 2026-09-10): shown
  // whenever the ED gate allows, independent of the "Share my consistency"
  // toggle. Gated ONLY on `consistencyGateState`: its `gated` field is
  // calm mode or an open ED flag, never the toggle. When it withholds, the
  // You row and the ProgressStrip do not render at all.
  useEffect(() => {
    if (!joined || !uid) { setWeekCounters(null); setConsistencyGated(true); return undefined; }
    let alive = true;
    consistencyGateState(uid, true).then(async ({ gated }) => {
      if (!alive) return;
      setConsistencyGated(gated);
      if (gated) { setWeekCounters(null); return; }
      try {
        const counters = await loadConsistency(uid);
        if (alive) setWeekCounters(counters);
      } catch (_e) {
        if (alive) setWeekCounters(null);
      }
    }).catch(() => { if (alive) { setConsistencyGated(true); setWeekCounters(null); } });
    return () => { alive = false; };
  }, [joined, uid]);

  const loadSummary = useCallback(async () => {
    try {
      setSummary(await loadHubSummary());
    } catch (_e) {
      setSummary(null);
    }
  }, []);

  // People and Groups (`community_hub_summary`): one call for both
  // sections, counts, trained today and samples all carried already.
  useEffect(() => {
    if (!joined || !uid) { setSummary(null); setSummaryLoading(false); return undefined; }
    let alive = true;
    setSummaryLoading(true);
    loadHubSummary()
      .then((out) => { if (alive) setSummary(out); })
      .catch(() => { if (alive) setSummary(null); })
      .finally(() => { if (alive) setSummaryLoading(false); });
    return () => { alive = false; };
  }, [joined, uid]);

  const loadInvites = useCallback(async () => {
    try {
      const rows = await listMyGroups();
      setInvites(rows.filter((r) => r.state === 'invited').map((r) => r.group));
      setUnreadById(Object.fromEntries(
        rows.filter((r) => r.state === 'member' && r.unread > 0).map((r) => [r.group.id, r.unread]),
      ));
    } catch (_e) {
      setInvites([]);
      setUnreadById({});
    }
  }, []);

  // The gym challenge entries: re-read on every focus, so a join or a leave on
  // the challenge screens shows here at once.
  useFocusEffect(useCallback(() => {
    let alive = true;
    myChallenges()
      .then((rows) => { if (alive) setChallengeRows(rows); })
      .catch(() => { if (alive) setChallengeRows([]); });
    if (joined && !isMinor) {
      challengeForMyGym()
        .then((row) => { if (alive) setGymInvite(row); })
        .catch(() => { if (alive) setGymInvite(null); });
    } else {
      setGymInvite(null);
    }
    return () => { alive = false; };
  }, [joined, isMinor]));

  // Pending group invites sit on the Groups segment; one read when it opens.
  useEffect(() => {
    if (!joined || segment !== 'groups') return;
    loadInvites();
  }, [joined, segment, loadInvites]);

  // Redesign only (S14): the Groups segment carries a dot when a group chat has
  // unread messages, so the read happens whichever segment is showing, once on
  // entry and again each time the Hub regains focus (so the dot clears after a
  // chat is read). Switching to People or You does not repeat it; opening Groups
  // still reads, as before.
  useFocusEffect(useCallback(() => {
    if (redesign && joined) loadInvites();
  }, [redesign, joined, loadInvites]));

  // The HOST row's card (spec 1.2): one read per Hub mount once joined,
  // best effort, hidden on any failure. `hostRowVisible` owns the rules.
  useEffect(() => {
    if (!joined || !uid || _hostHiddenForUid === uid) { setHost(null); return undefined; }
    let alive = true;
    (async () => {
      try {
        if (await readHostDismissed(uid)) {
          _hostHiddenForUid = uid;
          if (alive) setHost(null);
          return;
        }
        const out = await getProfile({ handle: COMMUNITY_HOST_HANDLE });
        if (!alive) return;
        const card = out?.card ?? null;
        const visible = hostRowVisible({ card, viewable: out?.viewable, uid });
        // A card that answered and hides by rule stays hidden for the
        // session; a read that did not answer is asked again next mount.
        if (card && !visible) _hostHiddenForUid = uid;
        setHost(visible ? card : null);
      } catch (_e) {
        if (alive) setHost(null);
      }
    })();
    return () => { alive = false; };
  }, [joined, uid]);

  // Moderated-person notice (40-GAP-CLOSURE.md section 1): best effort, own
  // request -- a failed read is silent rather than blocking the rest.
  useEffect(() => {
    if (!joined) { setStatus(null); return undefined; }
    let alive = true;
    myStatus().then((out) => { if (alive) setStatus(out); }).catch(() => { if (alive) setStatus(null); });
    return () => { alive = false; };
  }, [joined]);

  // The feed. A member reads Following first; a reader without a profile
  // reads Everyone, read-only (SD-04: reading is never gated on a profile).
  // A server that cannot serve the scope or the sort yet (migration 190
  // unapplied) answers the old shape with `fallback`; the chip is then
  // disabled and the view returns to Following or Newest.
  const load = useCallback(async (opts = {}) => {
    const sc = opts.scope ?? scopeRef.current;
    const so = opts.sort ?? sortRef.current;
    const id = requestRef.current + 1;
    requestRef.current = id;
    if (!opts.quiet) setLoading(true);
    let out = await loadHub(sc, {
      limit: PAGE, joined, sort: so,
    });
    if (id !== requestRef.current) return;
    // Item 31 (owner answer): an AUTOMATIC gym default that comes back empty
    // falls back to Everyone, with one line saying so. A chip the person
    // tapped is never second-guessed, and an error is not an empty gym.
    let usedGymFallback = false;
    if (opts.autoDefault && sc === 'gym' && !out?.error && !out?.fallback
        && (out?.posts ?? []).length === 0) {
      const every = await loadHub('everyone', { limit: PAGE, joined, sort: so });
      if (id !== requestRef.current) return;
      if (!every?.error && !every?.fallback) {
        out = every;
        usedGymFallback = true;
        setScope('everyone');
      }
    }
    // Only the automatic-default path decides the note. A pull-to-refresh or
    // focus reload of the fallen-back Everyone feed leaves it as it is.
    if (opts.autoDefault) setGymFallbackNote(usedGymFallback);
    if (out?.fallback === 'scope') { setScopeUnavailable(true); setScope('following'); }
    if (out?.fallback === 'sort') { setSortUnavailable(true); setSort('newest'); }
    setHub(out);
    setLoading(false);
  }, [joined, setScope, setSort]);

  // Stage 2 item 31: the opening feed is the gym feed if a gym is set, else
  // Everyone, until the member follows 5 people, then Following
  // (defaultFeedScope). It re-resolves when the follow count or gym arrives
  // or changes, but never overrides a chip the person has tapped.
  const feedDefaultScope = defaultFeedScope({
    joined,
    followingCount: me?.profile?.following_count,
    gymId: me?.profile?.gym_id,
  });
  const scopeChosenRef = useRef(false);
  useEffect(() => {
    if (scopeChosenRef.current && joined) return;
    setScope(feedDefaultScope);
    setSort('newest');
    load({ scope: feedDefaultScope, sort: 'newest', autoDefault: true });
  }, [joined, feedDefaultScope, load, setScope, setSort]);

  // F5 (Opus adversarial review, founder order 2026-09-22): after Say
  // hello -> Post -> Back, the Hub still showed the zero state. Reload on
  // every return to focus; the ref skips the call focus fires alongside the
  // mount effect, and every later focus reloads QUIETLY.
  const focusedOnceRef = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!focusedOnceRef.current) { focusedOnceRef.current = true; return; }
    load({ quiet: true });
  }, [load]));

  // D228 item 1 (option C): the one-time post-join receipt. It names the real
  // audience (`sessionsSharingSentence` over the person's own stored settings)
  // and links straight to where it is changed. It shows only when the posting
  // path's own gate (`sessionShareGateState`: sharing on, and neither calm
  // mode nor an open ED flag) would allow a post, so it is never shown with
  // sharing off (the sentence would only say Off), with an unreadable sharing
  // store, or under suppression; a gate that cannot answer is closed. Re-read
  // on every focus, so calm mode turned on elsewhere removes it on return. The
  // seen-flag fails toward showing. Latest read wins (the ref).
  const receiptRequestRef = useRef(0);
  const refreshJoinReceipt = useCallback(async () => {
    const id = receiptRequestRef.current + 1;
    receiptRequestRef.current = id;
    const settle = (value) => { if (id === receiptRequestRef.current) setJoinReceipt(value); };
    if (!joined || !uid) { settle(null); return; }
    try {
      const share = await readShareSettings(uid);
      const { allowed } = await sessionShareGateState(uid, share.share_sessions);
      if (!allowed || share.read_failed) { settle(null); return; }
      if (await readJoinReceiptSeen(uid)) { settle(null); return; }
      settle({ sentence: sessionsSharingSentence(share.share_sessions, share.sessions_audience) });
    } catch (_e) {
      settle(null);
    }
  }, [joined, uid]);
  useFocusEffect(useCallback(() => { refreshJoinReceipt(); }, [refreshJoinReceipt]));

  // Dismissing the card, or following its link, settles it for good.
  const settleJoinReceipt = useCallback(() => {
    receiptRequestRef.current += 1;
    setJoinReceipt(null);
    markJoinReceiptSeen(uid);
  }, [uid]);

  // Community product audit section 1: the app-foreground trigger for the
  // consistency counters, alongside the workout-completion one in
  // ActiveWorkoutScreen. `publishConsistencyOnForeground` itself compares
  // the local week key and no-ops when it has not changed. The SAME trigger
  // drains ambient items queued while offline (`client_ref` makes a repeat
  // delivery idempotent server-side) and retries an owed sharing publish.
  const consistencyUid = me?.profile?.user_id ?? null;
  useEffect(() => {
    if (!consistencyUid) return undefined;
    // eslint-disable-next-line global-require
    const {
      publishConsistencyOnForeground, flushPendingAmbientItems, retryPendingSharingPublish,
      clearStaleTrainingNow,
    } = require('../lib/community');
    publishConsistencyOnForeground(consistencyUid).catch(() => {});
    flushPendingAmbientItems(consistencyUid).catch(() => {});
    retryPendingSharingPublish(consistencyUid).catch(() => {});
    // The stale "training now" guard (presenceSession.js): clears a marker
    // this device raised more than three hours ago. Self-guarding no-op.
    clearStaleTrainingNow(consistencyUid).catch(() => {});
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        publishConsistencyOnForeground(consistencyUid).catch(() => {});
        flushPendingAmbientItems(consistencyUid).catch(() => {});
        retryPendingSharingPublish(consistencyUid).catch(() => {});
        clearStaleTrainingNow(consistencyUid).catch(() => {});
      }
    });
    return () => sub.remove();
  }, [consistencyUid]);

  // Communities revamp 2026-09-10 (onboarding join, spec section 4.2,
  // ruling h): opening Community is one of the three drain points for a
  // join that could not run when it was decided. Its own effect: it must
  // catch someone who has NO Community profile yet. Mount only; best effort.
  useEffect(() => {
    // eslint-disable-next-line global-require
    const { retryPendingJoin, currentUserId } = require('../lib/community');
    const pendingUid = currentUserId();
    if (pendingUid) retryPendingJoin(pendingUid).catch(() => { /* best effort: drained again next open */ });
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([load({ quiet: true }), refreshMe(true), joined ? loadSummary() : null]);
    } finally {
      setRefreshing(false);
    }
  }, [load, refreshMe, joined, loadSummary]);

  const onEndReached = useCallback(async () => {
    if (paging || !hub?.cursor) return;
    setPaging(true);
    const id = requestRef.current;
    try {
      const next = await loadHub(scopeRef.current, {
        cursor: hub.cursor, limit: PAGE, joined, sort: sortRef.current,
      });
      if (id !== requestRef.current) return;
      // A next page that failed answers `{posts: [], cursor: null, error}`.
      // Merging it would wipe the cursor and end the feed early, so the
      // posts and the cursor already held stay and a later scroll retries
      // (audit 2026-10-17, item 3).
      if (next?.error) return;
      // SF4: a Respect-sorted cursor can re-serve a post; one row per id.
      setHub((prev) => {
        if (!prev) return next;
        const seen = new Set((prev.posts ?? []).map((row) => row?.post?.id));
        const fresh = (next.posts ?? []).filter((row) => {
          const pid = row?.post?.id;
          if (pid == null) return true;
          if (seen.has(pid)) return false;
          seen.add(pid);
          return true;
        });
        return { ...prev, posts: [...(prev.posts ?? []), ...fresh], cursor: next.cursor };
      });
    } finally {
      setPaging(false);
    }
  }, [hub, paging, joined]);

  // Early days (spec 1.1, 1.5): the member's own invite, from the native
  // share sheet. A dismissed sheet is silent; nothing else is recorded.
  const inviteFriend = useCallback(async () => {
    try {
      await Share.share({
        message: inviteMessage({ handle: me?.profile?.handle, gymLabel: me?.profile?.gym_label }),
      });
    } catch (_e) { /* the person dismissed the share sheet */ }
  }, [me]);

  // Follow the host (spec 1.2): instant for a public profile; the row goes
  // and the feed reloads so the host's shared items land as first content.
  const followHost = useCallback(async () => {
    if (!host?.user_id || hostBusy) return;
    setHostBusy(true);
    try {
      const out = await follow(host.user_id);
      // Honest about what the server did (review fix 9): a followers-only
      // profile receives a request, and the row goes either way.
      toast.show(out?.state === 'requested'
        ? 'Requested.'
        : `Following ${host.display_name || host.handle || 'the host'}.`);
      _hostHiddenForUid = uid;
      setHost(null);
      await load({ quiet: true });
    } catch (e) {
      toast.show(e?.code === 'offline'
        ? 'You are offline. Try again when you have a connection.'
        : 'Could not follow just now.', { variant: 'error' });
    } finally {
      setHostBusy(false);
    }
  }, [host, hostBusy, load, toast, uid]);

  // "Not now" (spec 1.2; review note 14): the row and its read never come
  // back for this reader on this device.
  const dismissHost = useCallback(async () => {
    _hostHiddenForUid = uid;
    setHost(null);
    await writeHostDismissed(uid);
  }, [uid]);

  const acceptInvite = useCallback(async (group) => {
    if (!group?.id || inviteBusy) return;
    setInviteBusy(group.id);
    try {
      await acceptGroupInvite({ groupId: group.id });
      toast.show('Joined.');
      await Promise.all([loadInvites(), loadSummary()]);
    } catch (e) {
      toast.show(e?.code === 'offline'
        ? 'You are offline. Try again when you have a connection.'
        : 'Could not join that group just now.', { variant: 'error' });
    } finally {
      setInviteBusy(null);
    }
  }, [inviteBusy, loadInvites, loadSummary, toast]);

  // Decline (D221 3b) removes the invite on the server; it replaces "Later".
  const declineInvite = useCallback(async (group) => {
    if (!group?.id || inviteBusy) return;
    setInviteBusy(group.id);
    try {
      await declineGroupInvite(group.id);
      toast.show('Invite declined.');
      await loadInvites();
    } catch (e) {
      // `not_found`: the invite is already gone, so the list simply refreshes.
      if (e?.code === 'not_found') {
        await loadInvites();
      } else {
        toast.show(e?.code === 'offline'
          ? 'You are offline. Try again when you have a connection.'
          : 'Could not decline that invite just now.', { variant: 'error' });
      }
    } finally {
      setInviteBusy(null);
    }
  }, [inviteBusy, loadInvites, toast]);

  const selectScope = useCallback((key) => {
    if (key === scopeRef.current) return;
    scopeChosenRef.current = true;
    setGymFallbackNote(false);
    setScope(key);
    setHub(null);
    load({ scope: key });
  }, [load, setScope]);

  const selectSort = useCallback((key) => {
    setSortOpen(false);
    if (key === sortRef.current) return;
    setSort(key);
    setHub(null);
    load({ sort: key });
  }, [load, setSort]);

  // "Your last session" from the compose sheet: the same id-only read the
  // group page uses (`getLatestCompletedWorkoutId`, never the workout row),
  // handed to CommunityCompose exactly as the group page hands it.
  const composeLastSession = useCallback(async () => {
    setComposeOpen(false);
    if (!uid) return;
    try {
      // eslint-disable-next-line global-require
      const { getLatestCompletedWorkoutId } = require('../lib/database');
      const latestId = await getLatestCompletedWorkoutId(uid);
      if (!latestId) {
        toast.show('Finish a workout first, then share it here.');
        return;
      }
      navigation.navigate('CommunityCompose', { kind: 'session', workoutId: latestId });
    } catch (_e) {
      toast.show('Could not open that just now.', { variant: 'error' });
    }
  }, [uid, navigation, toast]);

  const posts = useMemo(
    () => (hub?.posts ?? []).map(normalisePostRow).filter(Boolean),
    [hub],
  );

  // The quiet line is about CACHED content: it is only true when there is
  // something on screen that was read earlier. A failure with no cache is
  // an empty state, not a caption.
  const offline = !!hub?.fromCache && !!hub?.error;
  const failed = !!hub?.error && !hub?.fromCache;

  const cohorts = useMemo(
    () => (summary?.cohorts ?? [])
      .filter((c) => COHORT_KIND_ORDER[c?.kind] !== undefined)
      .slice()
      .sort((a, b) => COHORT_KIND_ORDER[a.kind] - COHORT_KIND_ORDER[b.kind]),
    [summary],
  );
  const gymCohort = cohorts.find((c) => c.kind === 'gym') ?? null;
  const disciplineCohorts = cohorts.filter((c) => c.kind === 'discipline');
  const areaCohorts = cohorts.filter((c) => c.kind === 'area');
  const groups = summary?.groups ?? [];
  // The zero state is a statement of fact, so it needs a summary that
  // ANSWERED and carries no cohort at all, style included (review blocker
  // 2): a failed or rate-limited read shows nothing rather than telling a
  // member of a full gym that they are the first here.
  const summaryEmpty = !!summary && Array.isArray(summary.cohorts) && summary.cohorts.length === 0;
  const visibleInvites = invites;

  // D231: ONE "My profile" row. It always shows for a joined person. The old
  // You row's week line (sessions this week, the days, the streak caption) rides
  // on it only while the consistency gate allows (calm mode or an open ED flag
  // withholds it, and the counters are not even read then), and the progress
  // strip under it keeps the same gate.
  const showWeek = !consistencyGated && !!weekCounters;
  const myProfilePerson = joined ? {
    user_id: uid,
    avatar_preset: me?.profile?.avatar_preset ?? null,
    handle: me?.profile?.handle ?? null,
    display_name: me?.profile?.display_name || me?.profile?.handle || '',
    isYou: true,
    caption: showWeek ? streakCaption(weekCounters.c_weeks_streak) : null,
  } : null;
  const youDays = showWeek ? weekCounters.c_trained_days_week : undefined;
  const youMetric = showWeek ? metricLabel('week', weekCounters.c_sessions_week) : null;
  const youTrainedToday = showWeek && weekCounters.c_last_trained_day === todayLocalKey();

  function openProfile(card) {
    if (card?.handle) navigation.navigate('CommunityProfile', { handle: card.handle });
  }

  function applyRespect(postId, on) {
    setHub((prev) => (prev ? {
      ...prev,
      posts: (prev.posts ?? []).map((row) => {
        const n = normalisePostRow(row);
        if (n?.post?.id !== postId) return row;
        const post = {
          ...n.post,
          reaction_count: Math.max(0, Number(n.post.reaction_count ?? 0) + (on ? 1 : -1)),
        };
        return { post, author: n.author, my_reaction: on };
      }),
    } : prev));
  }

  const unseenCount = Number(me?.unseen_messages ?? 0);
  // S14 (redesign): what is new, shown on the Messages and Notifications rows
  // and as a dot on the Groups segment. Nothing at zero.
  const marks = inboxMarks({
    messagesUnread: hasUnreadMessages(me) ? unseenCount : 0,
    activityNew: hasUnseen(me),
    groupsUnread: Object.keys(unreadById).length,
  });

  // ─── Header and segment bar ─────────────────────────────────────────

  // LOC-742 Step 9 (review item 32): no header glyphs. Messages and
  // Notifications are two labelled rows at the top of every segment (below),
  // and search is the field on Find people. The segment switch is the
  // approved underline switch, with an ink dot on Groups when a group chat has
  // unread messages.
  const redesignChrome = (
    <AnimatedEntrance>
      <View style={styles.header}>
        <ScreenHeader title="Community" />
      </View>
      <View style={styles.segmentBar}>
        <HubSegments
          options={SEGMENTS.map((s) => ({ label: s.label, value: s.key, dot: s.key === 'groups' && marks.groups }))}
          value={segment}
          onChange={chooseSegment}
          accessibilityLabel="Community sections"
        />
      </View>
    </AnimatedEntrance>
  );

  // The two inbox rows, for a member, under the segment switch on every
  // segment. At the top and not the foot of the page, because the Feed is a
  // paged list whose foot is never reached.
  // A reader without a profile has no inbox, but the header glyph that opened
  // Search is gone in the redesign, so they get one labelled Search row in its
  // place (a member reaches Search from the field on Find people).
  const inboxRows = redesign && joined ? (
    <View style={{ paddingHorizontal: t.screenPadding }}>
      <HubInboxRows
        marks={marks}
        onMessages={() => navigation.navigate('CommunityConversations')}
        onNotifications={() => navigation.navigate('CommunityActivity')}
      />
    </View>
  ) : (redesign && !meLoading ? (
    <View style={{ paddingHorizontal: t.screenPadding }}>
      <HubSearchRow onPress={() => navigation.navigate('CommunitySearch')} />
    </View>
  ) : null);

  const chrome = redesign ? redesignChrome : (
    <AnimatedEntrance>
      {/* Founder verdict 2026-10-08 ("one app all together"): the house
          ScreenHeader every tab root uses (h1 title), its right slot the
          Coach tab's glyph shape, three of them. */}
      <View style={styles.header}>
        <ScreenHeader
          title="Community"
          right={(
            <View style={styles.glyphs}>
              <HeaderGlyph
                icon="search-outline"
                label="Search Community"
                onPress={() => navigation.navigate('CommunitySearch')}
              />
              {joined ? (
                <HeaderGlyph
                  icon="notifications-outline"
                  label={hasUnseen(me) ? 'Activity, new activity' : 'Activity'}
                  onPress={() => navigation.navigate('CommunityActivity')}
                >
                  {hasUnseen(me) ? (
                    <View style={[styles.dot, { backgroundColor: t.colors.primary, borderColor: t.colors.background }]} />
                  ) : null}
                </HeaderGlyph>
              ) : null}
              {joined ? (
                <HeaderGlyph
                  icon="chatbubbles-outline"
                  label={hasUnreadMessages(me) ? `Messages, ${unseenCount} unread` : 'Messages'}
                  onPress={() => navigation.navigate('CommunityConversations')}
                >
                  {hasUnreadMessages(me) ? (
                    <View style={[styles.badge, { backgroundColor: t.colors.primary, borderColor: t.colors.background }]}>
                      <Text style={[t.type.captionStrong, { color: t.colors.onPrimary }]}>
                        {unseenCount > 9 ? '9+' : String(unseenCount)}
                      </Text>
                    </View>
                  ) : null}
                </HeaderGlyph>
              ) : null}
            </View>
          )}
        />
      </View>
      {/* Founder device verdict 2026-10-08 ("boxes touching each other,
          navigation not fitting"): the four outlined pills are replaced by
          the house SegmentedControl (the track the onboarding wizard, Body
          metrics and the logger use), inside the page gutter, with a
          spacing.md foot so the first band never touches it (V9, amended). */}
      <View style={styles.segmentBar}>
        <SegmentedControl
          options={SEGMENTS.map((s) => ({ label: s.label, value: s.key }))}
          value={segment}
          onChange={chooseSegment}
          accessibilityLabel="Community sections"
        />
      </View>
    </AnimatedEntrance>
  );

  // ─── Notices, hero and the pieces shared by segments ────────────────

  const notices = (
    <>
      {isModeratedStatus(status?.status) ? (
        <>
          <Band style={styles.notice}>
            <Text style={[t.type.bodySm, { color: t.colors.textPrimary }]}>
              {status.status === 'suspended'
                ? 'Your Community access is suspended.'
                : 'Some of your Community access is restricted.'}
              {status.reason_class && REPORT_REASONS[status.reason_class]
                ? ` Reason: ${REPORT_REASONS[status.reason_class]}.`
                : ''}
            </Text>
            <Pressable
              onPress={() => navigation.navigate('CommunityRules')}
              style={styles.noticeLink}
              accessibilityRole="button"
              accessibilityLabel="Read Community rules"
            >
              <Text style={[t.type.captionStrong, { color: t.colors.textPrimary }]}>Community rules</Text>
            </Pressable>
          </Band>
          <BandGap />
        </>
      ) : null}

      {/* The same account notice as a restriction above: a status line
          about this person's own Community standing. */}
      {rulesBehind ? (
        <>
          <Band style={styles.notice}>
            <Text style={[t.type.bodySm, { color: t.colors.textPrimary }]}>
              The Community rules have changed. Your training at your gym stops updating until you read and accept them.
            </Text>
            <Pressable
              onPress={() => navigation.navigate('CommunityRules', { mustAccept: true })}
              style={styles.noticeLink}
              accessibilityRole="button"
              accessibilityLabel="Read and accept the updated Community rules"
            >
              <Text style={[t.type.captionStrong, { color: t.colors.textPrimary }]}>Read the rules</Text>
            </Pressable>
          </Band>
          <BandGap />
        </>
      ) : null}

      {/* D228 item 1 (option C): the one-time receipt. `consistencyGated` is
          a second check beside the read in `refreshJoinReceipt` (it fails
          closed until the gate has cleared). */}
      {joinReceipt && !consistencyGated ? (
        <>
          <Band style={styles.notice}>
            <Text style={[t.type.bodyStrong, { color: t.colors.textPrimary }]}>
              Your sessions post to Community
            </Text>
            <Text style={[t.type.bodySm, { color: t.colors.textSecondary }]}>
              {joinReceipt.sentence}
            </Text>
            <View style={styles.noticeActions}>
              <Button
                variant="primary"
                size="sm"
                fullWidth={false}
                title="Change who sees this"
                onPress={() => { settleJoinReceipt(); navigation.navigate('CommunityPrivacy'); }}
                accessibilityLabel="Change who sees your sessions"
              />
              <Button
                variant="secondary"
                size="sm"
                fullWidth={false}
                title="Dismiss"
                onPress={settleJoinReceipt}
                accessibilityLabel="Dismiss this notice about your sessions"
              />
            </View>
          </Band>
          <BandGap />
        </>
      ) : null}
    </>
  );

  // Not joined: the hero band, or after "Browse first" one quiet line with
  // the way in (the loop between the two is gone, L14).
  const hero = !joined ? (
    browsing ? (
      <>
        <Band style={styles.browsingRow}>
          <Text style={[styles.browsingLine, t.type.caption, { color: t.colors.textMuted }]}>Not joined yet</Text>
          <Button
            variant="tertiary"
            size="sm"
            fullWidth={false}
            title="Join Community"
            onPress={() => navigation.navigate('CommunityJoin')}
            accessibilityLabel="Join Community"
          />
        </Band>
        <BandGap />
      </>
    ) : (
      <>
        <Band style={styles.hero}>
          <Text style={[t.type.h3, { color: t.colors.textPrimary }]}>See what people are training</Text>
          <Text style={[t.type.bodySm, { color: t.colors.textSecondary }]}>
            See who is training around you, keep up with friends, give respect.
          </Text>
          <View style={styles.noticeActions}>
            <Button
              variant="primary"
              size="sm"
              fullWidth={false}
              icon="person-add-outline"
              title="Join Community"
              onPress={() => navigation.navigate('CommunityJoin')}
              accessibilityLabel="Join Community"
            />
            <Button
              variant="tertiary"
              size="sm"
              fullWidth={false}
              title="Browse first"
              onPress={() => setBrowsing(true)}
              accessibilityLabel="Browse Community first"
            />
          </View>
        </Band>
        <BandGap />
        <View style={styles.receipt}>
          <PrivacyReceipt />
        </View>
        <BandGap />
      </>
    )
  ) : null;

  // ─── Gym challenge ──────────────────────────────────────────────────

  // The entrant's row and the gym invite for a same-gym non-entrant. Nobody
  // else sees anything (founder 2026-10-19: the challenge is not visible to
  // people at other gyms); a code reaches the join screen through its link.
  const challengeBand = (challengeRows.length || gymInvite) ? (
    <>
      <Band>
        <SectionHeader title="Challenge" />
        {challengeRows.map((c) => (
          <EntryRow
            key={c.id}
            icon="trophy-outline"
            title={c.title}
            subtitle={`${scoreLine(c)} · ${daysLeftLine(c)}`}
            onPress={() => navigation.navigate('Challenge', { id: c.id })}
          />
        ))}
        {gymInvite && !challengeRows.some((c) => c.code === gymInvite.code) ? (
          <EntryRow
            icon="trophy-outline"
            title="Challenge at your gym"
            subtitle={gymInvite.title}
            onPress={() => navigation.navigate('ChallengeJoin', { code: gymInvite.code, source: 'gym_invite' })}
          />
        ) : null}
      </Band>
      <BandGap />
    </>
  ) : null;

  // ─── Feed ───────────────────────────────────────────────────────────

  const sortLabel = SORT_LABELS[sort] ?? SORT_LABELS.newest;
  const scopeLabel = (SCOPES.find((x) => x.key === scope) ?? SCOPES[0]).label;

  const feedHeader = (
    <View>
      {notices}
      {inboxRows}
      {hero}
      {challengeBand}
      {gymFallbackNote && scope === 'everyone' ? (
        <Text style={[styles.offline, t.type.caption, { color: t.colors.textMuted }]}>
          Nobody at your gym has posted yet. Showing everyone.
        </Text>
      ) : null}
      {offline ? (
        <Text style={[styles.offline, t.type.caption, { color: t.colors.textMuted }]}>
          Showing what you last saw. You are offline.
        </Text>
      ) : null}
      {/* D221 3a: who is training now. Hidden when the server withheld it
          (null) and, as a second check, while the consistency gate (calm
          mode or an open ED flag) withholds; `consistencyGated` fails closed. */}
      {joined ? (
        <PresenceBand trainingNow={summary?.trainingNow ?? null} trainedToday={summary?.trainingNow?.trainedToday ?? null} gated={consistencyGated} gapAfter />
      ) : null}
      {/* Founder verdict 2026-10-09 ("no pills, like the rest of the app"):
          what the feed shows is ONE house row, as every setting on Coach is,
          opening the house MenuSheet with the four scopes and the two sorts.
          No chip row, no sort pill. */}
      <Band style={styles.postCard}>
        {joined ? (
          <>
            <EntryRow
              icon="options-outline"
              title={scopeLabel}
              subtitle={`${sortLabel} first`}
              onPress={() => setSortOpen(true)}
              accessibilityLabel={`Showing ${scopeLabel}, ${sortLabel.toLowerCase()} first. Change what you see`}
            />
            <Well
              text="Share something from your training"
              onPress={() => setComposeOpen(true)}
              accessibilityLabel="Share something from your training"
            />
          </>
        ) : (
          <JoinToInteractRow onPress={() => navigation.navigate('CommunityJoin')} />
        )}
      </Band>
    </View>
  );

  const scopeEmpty = (() => {
    if (scope === 'following') {
      return {
        line: 'Follow a few people to fill this feed',
        label: 'Find people',
        onPress: () => navigation.navigate('CommunityFindPeople'),
      };
    }
    if (scope === 'gym') {
      // The server matches on gym_id (migrate_190), which the self card
      // carries as me.profile.gym_id; gym_label and place_key are not it.
      return me?.profile?.gym_id
        ? { line: 'Nobody at your gym has posted yet.', label: null, onPress: null }
        : {
          line: 'Set your gym to see who trains there',
          label: 'Set gym',
          onPress: () => navigation.navigate('CommunityEditProfile', { openGymPicker: true }),
        };
    }
    if (scope === 'groups') {
      return groups.length
        ? { line: 'Nothing from your groups yet.', label: null, onPress: null }
        : { line: 'Join or start a group', label: 'Groups', onPress: () => chooseSegment('groups') };
    }
    return {
      line: 'Nothing posted yet. Yours could be first.',
      label: 'Write a post',
      onPress: () => (joined ? setComposeOpen(true) : navigation.navigate('CommunityJoin')),
    };
  })();

  const feedEmpty = (loading || meLoading) ? (
    <View>
      <SkeletonPostRow />
      <SkeletonPostRow />
      <SkeletonPostRow />
    </View>
  ) : failed ? (
    // A read that did not answer is never reported as an empty community.
    <EmptyState
      icon="cloud-offline-outline"
      title={hub.error === 'offline' ? 'You are offline' : 'Could not load Community'}
      text={hub.error === 'offline'
        ? 'Community needs a connection. Your training is unaffected.'
        : 'Try that again in a moment.'}
      secondaryLabel="Try again"
      onSecondary={() => load()}
      secondaryAccessibilityLabel="Try loading Community again"
    />
  ) : (
    <Band style={styles.sectionEmpty}>
      <Text style={[t.type.bodySm, { color: t.colors.textMuted }]}>{scopeEmpty.line}</Text>
      {scopeEmpty.label ? (
        // Review item 33: the old text-only action is an outlined button in
        // the redesign, a control a person can see is a control.
        <Button
          variant={redesign ? 'secondary' : 'tertiary'}
          size={redesign ? 'md' : 'sm'}
          fullWidth={false}
          title={scopeEmpty.label}
          onPress={scopeEmpty.onPress}
          accessibilityLabel={scopeEmpty.label}
        />
      ) : null}
    </Band>
  );

  const feed = (
    <FlashList
      data={posts}
      keyExtractor={(item) => item.post.id}
      renderItem={({ item }) => (
        // One app: a post is a Card as a saved workout is on Train
        // (PlansScreen: one Card per item, spacing.md between).
        <Band style={styles.postCard}>
          <PostRow
            last
            item={item}
          onPress={() => navigation.navigate('CommunityPost', { id: item.post.id })}
          onRespect={joined ? (next) => reactToPost(item.post.id, next, item.author?.user_id) : undefined}
          onRespectBlocked={joined ? undefined : () => navigation.navigate('CommunityJoin')}
          onRespected={(next) => applyRespect(item.post.id, next)}
          onOpenPerson={(author) => openProfile(author)}
          />
        </Band>
      )}
      ListHeaderComponent={feedHeader}
      ListEmptyComponent={feedEmpty}
      ListFooterComponent={paging ? (
        <ActivityIndicator color={t.colors.primary} style={styles.footer} />
      ) : null}
      contentContainerStyle={styles.list}
      onEndReachedThreshold={0.4}
      onEndReached={onEndReached}
      refreshControl={(
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={t.colors.textMuted}
          colors={[t.colors.primary]}
        />
      )}
    />
  );

  // ─── People ─────────────────────────────────────────────────────────

  const cohortRow = (c) => (
    <CohortRow
      key={`${c.kind}:${c.key}`}
      inBand
      title={c.label}
      line={trainedTodayLine(c.member_count, c.trained_today_count, redesign)}
      people={Array.isArray(c.sample) ? c.sample : []}
      onPress={() => navigation.navigate('CommunityDimension', {
        kind: c.kind, key: c.key, label: c.label,
      })}
    />
  );

  const people = joined ? (
    <>
      {/* D231: no search well (the header glyph opens the same search) and no
          Requests row (follow and connection requests are listed under the
          bell, CommunityActivity, which also carries their dot). */}
      <Band>
        <EntryRow
          big
          icon="people-outline"
          title="Find people"
          subtitle="People who train like you, at your gym, near you or in your discipline"
          onPress={() => navigation.navigate('CommunityFindPeople')}
        />
      </Band>
      <BandGap />
      <Band>
        <SectionHeader title="Your gym" />
        {summaryLoading ? (
          <View style={styles.skeletonRow}><SkeletonPersonRow /></View>
        ) : gymCohort ? (
          cohortRow(gymCohort)
        ) : !me?.profile?.gym_label ? (
          <EntryRow
            icon="location-outline"
            title="Set your gym"
            subtitle="See who trains there"
            onPress={() => navigation.navigate('CommunityEditProfile')}
          />
        ) : null}
      </Band>
      {summaryLoading || disciplineCohorts.length ? (
        <>
          <BandGap />
          <Band>
            <SectionHeader title="Disciplines" />
            {summaryLoading ? (
              <View style={styles.skeletonRow}><SkeletonPersonRow /></View>
            ) : disciplineCohorts.map(cohortRow)}
          </Band>
        </>
      ) : null}
      {areaCohorts.length ? (
        <>
          <BandGap />
          <Band>
            <SectionHeader title="Near you" />
            {areaCohorts.map(cohortRow)}
          </Band>
        </>
      ) : null}
    </>
  ) : null;

  // ─── Groups ─────────────────────────────────────────────────────────

  // Review item 32 (redesign): a member with no group sees the approved empty
  // state, "Train with others", its one line of purpose and a dark New group
  // button, in place of a "My groups" band holding a single line. A minor has
  // no New group (groups are not offered to them) and keeps the old rule.
  const groupsEmptyRedesign = redesign && !summaryLoading && groups.length === 0 && !isMinor;
  const trainRole = designRole('section', t.colors.textPrimary);
  const trainLine = designRole('sub', t.colors.textMuted);

  const groupsSegment = joined ? (
    <>
      {groupsEmptyRedesign ? (
        <View style={styles.trainWith}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={trainRole.maxFontSizeMultiplier} style={trainRole.style}>
            Train with others
          </Text>
          <Text maxFontSizeMultiplier={trainLine.maxFontSizeMultiplier} style={[trainLine.style, styles.trainLine]}>
            {GROUP_PURPOSE_LINE}
          </Text>
          <Button
            icon="add"
            title="New group"
            fullWidth={false}
            onPress={() => navigation.navigate('CommunityGroupCreate')}
            accessibilityLabel="New group"
          />
        </View>
      ) : null}
      {!(groups.length === 0 && isMinor) && !groupsEmptyRedesign ? (
        <>
          <Band>
            <SectionHeader title="My groups" />
            {summaryLoading ? (
              <View style={styles.skeletonRow}><SkeletonPersonRow /></View>
            ) : groups.length ? (
              groups.map((g) => (
                <GroupRow
                  key={g.id}
                  inBand
                  group={g}
                  line={trainedTodayLine(g.member_count, g.trained_today_count, redesign)}
                  siblings={groups.map((x) => x.name)}
                  people={Array.isArray(g.sample) ? g.sample : []}
                  unread={unreadById[g.id] ?? 0}
                  onPress={() => navigation.navigate('CommunityGroup', { id: g.id })}
                  onPressWithLayout={(rect) => navigation.navigate('CommunityGroup', {
                    id: g.id, __heroOrigin: rect || undefined,
                  })}
                />
              ))
            ) : (
              <Text style={[styles.sectionLine, t.type.bodySm, { color: t.colors.textMuted }]}>
                {GROUP_PURPOSE_LINE}
              </Text>
            )}
          </Band>
          <BandGap />
        </>
      ) : null}
      {visibleInvites.length ? (
        <>
          <Band>
            <SectionHeader title="Invites" />
            {visibleInvites.map((g) => (
              <EntryRow
                key={g.id}
                icon="mail-outline"
                title={g.name || 'Group'}
                subtitle="Invited you to join"
                onPress={() => navigation.navigate('CommunityGroup', { id: g.id })}
                trailing={(
                  <View style={styles.inviteActions}>
                    <Button
                      variant="tertiary"
                      size="sm"
                      fullWidth={false}
                      title="Decline"
                      disabled={!!inviteBusy}
                      onPress={() => declineInvite(g)}
                      accessibilityLabel={`Decline the invite to ${g.name || 'the group'}`}
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      fullWidth={false}
                      title="Accept"
                      loading={inviteBusy === g.id}
                      disabled={!!inviteBusy}
                      onPress={() => acceptInvite(g)}
                      accessibilityLabel={`Accept the invite to ${g.name || 'the group'}`}
                    />
                  </View>
                )}
              />
            ))}
          </Band>
          <BandGap />
        </>
      ) : null}
      <Band>
        {!isMinor && !groupsEmptyRedesign ? (
          <EntryRow
            icon="add-circle-outline"
            title="New group"
            subtitle="Train together and see each other's weeks"
            onPress={() => navigation.navigate('CommunityGroupCreate')}
          />
        ) : null}
        <EntryRow
          icon="search-outline"
          title="Browse open groups"
          subtitle="Find a group to join"
          onPress={() => navigation.navigate('CommunitySearch', { mode: 'groups' })}
        />
      </Band>
    </>
  ) : null;

  // ─── You ────────────────────────────────────────────────────────────

  const youSegment = joined ? (
    <>
      <Band>
        <PersonRow
          inBand
          person={myProfilePerson}
          title="My profile"
          subtitle={me?.profile?.handle ? `@${me.profile.handle}` : undefined}
          metric={youMetric}
          days={youDays}
          trainedToday={youTrainedToday}
          metricRole="title"
          onPress={() => navigation.navigate('CommunityProfile', { userId: uid })}
        />
        {showWeek ? (
          <ProgressStrip
            band
            counters={weekCounters}
            onPress={() => navigation.navigate('CommunityBoard', { scope: 'following', window: 'week' })}
          />
        ) : null}
      </Band>
      <BandGap />
      {host ? (
        <>
          <Band>
            <SectionHeader title="Host" trailing={{ label: 'Not now', onPress: dismissHost }} />
            <PersonRow
              inBand
              person={{ ...host, caption: hostCaption(host) }}
              onPress={() => navigation.navigate('CommunityProfile', { handle: host.handle })}
              trailing={(
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  title="Follow"
                  loading={hostBusy}
                  disabled={hostBusy}
                  onPress={followHost}
                  accessibilityLabel={`Follow ${host.display_name || host.handle || 'the host'}`}
                />
              )}
            />
          </Band>
          <BandGap />
        </>
      ) : null}
      {summaryEmpty ? (
        // Early days (spec 1.1): the summary omits every cohort with nobody
        // else in it, so an empty answer means the reader is the first here.
        // One honest line and one action.
        <>
          <Band style={styles.sectionEmpty}>
            <Text style={[t.type.bodySm, { color: t.colors.textSecondary }]}>
              {firstHereLine(me?.profile?.gym_label)}
            </Text>
            <Button
              variant="tertiary"
              size="sm"
              fullWidth={false}
              icon="person-add-outline"
              title={inviteLabel({ gymLabel: me?.profile?.gym_label })}
              onPress={inviteFriend}
              accessibilityLabel="Invite someone to Volyume"
            />
          </Band>
          <BandGap />
        </>
      ) : null}
      <Band>
        <EntryRow
          icon="people-outline"
          title="Followers and connections"
          onPress={() => navigation.navigate('CommunityFollowers')}
        />
        <EntryRow
          icon="shield-checkmark-outline"
          title="Privacy and sharing"
          onPress={() => navigation.navigate('CommunityPrivacy')}
        />
        <EntryRow
          icon="barbell-outline"
          title="Training profile"
          onPress={() => navigation.navigate('CommunityTrainingProfile')}
        />
        <EntryRow
          icon="document-text-outline"
          title="Community rules"
          onPress={() => navigation.navigate('CommunityRules')}
        />
      </Band>
    </>
  ) : null;

  const scrollSegment = (content) => (
    <ScrollView
      contentContainerStyle={styles.list}
      refreshControl={(
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={t.colors.textMuted}
          colors={[t.colors.primary]}
        />
      )}
    >
      {notices}
      {inboxRows}
      {!joined ? hero : null}
      {content}
    </ScrollView>
  );

  let body = null;
  if (segmentReady) {
    if (segment === 'feed') body = feed;
    else if (segment === 'people') body = scrollSegment(people);
    else if (segment === 'groups') body = scrollSegment(groupsSegment);
    else body = scrollSegment(youSegment);
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      {chrome}
      {body}
      <MenuSheet
        visible={sortOpen}
        onClose={() => setSortOpen(false)}
        title="What you see"
        rows={[
          // A scope or sort the server cannot serve yet is left out of the
          // sheet, not shown disabled (no dead rows). It returns by itself
          // the moment the server can serve it (`scopeUnavailable` and
          // `sortUnavailable` clear).
          ...SCOPES
            .filter((x) => !(scopeUnavailable && (x.key === 'gym' || x.key === 'groups')))
            .map((x) => ({
              icon: x.key === 'following' ? 'people-outline' : x.key === 'gym' ? 'location-outline' : x.key === 'groups' ? 'people-circle-outline' : 'globe-outline',
              label: x.label,
              sub: scope === x.key ? 'Showing now' : undefined,
              onPress: () => { setSortOpen(false); selectScope(x.key); },
            })),
          {
            icon: 'time-outline', label: 'Newest', sub: 'The latest posts first', onPress: () => selectSort('newest'),
          },
          ...(sortUnavailable ? [] : [{
            icon: 'heart-outline',
            label: 'Most respected',
            sub: 'The last two weeks, most Respect first',
            onPress: () => selectSort('respected'),
          }]),
        ]}
      />
      <MenuSheet
        visible={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Share something"
        rows={[
          {
            icon: 'create-outline',
            label: 'A note',
            sub: composeAudienceLine(
              composeDefaultVisibility({ isMinor, sessionsAudience: me?.sessions_audience ?? null }),
              0,
            ),
            onPress: () => { setComposeOpen(false); navigation.navigate('CommunityCompose', { kind: 'note' }); },
          },
          {
            icon: 'barbell-outline',
            label: 'Your last session',
            sub: 'Post the session you finished most recently',
            onPress: composeLastSession,
          },
        ]}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { paddingBottom: spacing.xxl },
  // Founder verdict 2026-10-09 ("no space between the heading and the nav,
  // boxes still touching"): the rhythm is the Coach tab's, exactly
  // (YouScreen `content`: padding spacing.lg, gap spacing.lg): the title
  // sits spacing.lg below the safe area, spacing.lg between it and the
  // track, spacing.lg between the track and the first card, spacing.lg
  // between cards.
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  glyphs: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  glyph: {
    width: HEADER_GLYPH_BOX, height: HEADER_GLYPH_BOX, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center',
  },
  postCard: { marginBottom: spacing.lg },
  dot: {
    position: 'absolute', top: 4, right: 4, width: 8, height: 8, borderRadius: circle(8), borderWidth: 1,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: circle(16),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  trainWith: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.lg, alignItems: 'flex-start' },
  trainLine: { marginTop: spacing.xs, marginBottom: spacing.lg },
  segmentBar: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.lg },
  notice: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xs },
  noticeLink: { minHeight: touchTarget.minimum, justifyContent: 'center' },
  noticeActions: { flexDirection: 'row', gap: spacing.sm },
  inviteActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  hero: { paddingHorizontal: spacing.lg, paddingVertical: spacing.lg, gap: spacing.sm },
  receipt: { paddingHorizontal: spacing.lg },
  browsingRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs,
  },
  browsingLine: { flex: 1 },
  well: {
    minHeight: WELL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  wellText: { flex: 1 },
  skeletonRow: { paddingHorizontal: spacing.lg },
  sectionEmpty: {
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md, alignItems: 'flex-start', gap: spacing.xs,
  },
  sectionLine: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  offline: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  footer: { paddingVertical: spacing.lg },
});
