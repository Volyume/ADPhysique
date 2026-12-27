/**
 * CommunityHubScreen: the Community tab's root (D221, build spec 2.3; the
 * visual law `docs/audit/community-level-up-2026-10-08/13-VISUAL-LAW.md`,
 * look D3).
 *
 * LOC-871 (LOC-855 piece 14, F-341, F-344, F-353): on the approved layout. The
 * stack header (a back control, the title "Community" printed once), the
 * Feed | People | Groups | You underline switch (the choice kept per device),
 * then one of four segments, each flat sections and hairline rows on the kit
 * page (the page supplies the side padding). Messages and Notifications are
 * two hairline rows under the segment content. The three account notices are
 * attention lines in one place at the top; a reader without a profile has ONE
 * join door (the hero), the privacy receipt after it, and the second door (the
 * "Join to like and comment" row) only after "Browse first".
 *
 * - Feed: the one "what you see" row (scope and sort: Following, My gym, My
 *   groups, Everyone), the compose well, then `PostRow`s. A scope the server cannot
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
  View, StyleSheet, RefreshControl, ActivityIndicator, AppState, ScrollView, Share,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
// E8 (founder decision 2026-07-02): every list in the app renders
// through FlashList, never an unrecycled FlatList.
import { FlashList } from '@shopify/flash-list';
import Button, { PrimaryButton, TextAction } from '../components/Button';
import Card from '../components/Card';
import Type from '../components/Type';
import { AttentionLine } from '../components/States';
import BackHeader from '../components/BackHeader';
import { usePageSide } from '../components/Page';
import { CommunityListScreen, listContent } from '../components/community/CommunityScreen';
import HubSegments from '../components/community/HubSegments';
import HubInboxRows, { HubSearchRow } from '../components/community/HubInboxRows';
import Band, { BandGap, BandLine } from '../components/community/Band';
import EmptyState, { COMMUNITY_SAFE_LINE, COMMUNITY_OFFLINE_TITLE } from '../components/community/QuietEmpty';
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
import useCommunityMe from '../hooks/useCommunityMe';
import useCommunityQuiet from '../hooks/useCommunityQuiet';
import { spacing } from '../styles/theme';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import {
  loadHub, hasProfile, hasUnseen, hasUnreadMessages, reactToPost,
  loadHubSummary, metricLabel, loadConsistency, consistencyGateState,
  myStatus, isModeratedStatus, REPORT_REASONS,
  getProfile, follow, COMMUNITY_HOST_HANDLE, inviteMessage, inviteLabel, 
  hostRowVisible, hostCaption, readHostDismissed, writeHostDismissed, GROUP_PURPOSE_LINE,
  listMyGroups, acceptGroupInvite, declineGroupInvite,
  readShareSettings, sessionShareGateState, sessionsSharingSentence,
} from '../lib/community';
import { HUB_SEGMENT_KEY, subscribeHubSegmentReset } from '../lib/community/hubSegment';
import { defaultFeedScope } from '../lib/community/trainingProfile';
import { countLine, inboxMarks } from '../lib/community/hubDisplay';
// D228 item 1 (option C): the one-time receipt's seen-flag. A direct import,
// beside the barrel, because the module is new in this lane.
import { readJoinReceiptSeen, markJoinReceiptSeen } from '../lib/community/joinReceipt';
import { readFirstPostConfirmed } from '../lib/community/firstPost';
import { todayLocalKey } from '../lib/dayKey';
import { composeAudienceLine, composeDefaultVisibility } from './CommunityComposeScreen';
import useScreenReady from '../lib/telemetry/useScreenReady';
import { myChallenges, challengeForMyGym } from '../lib/challenges/api';
import { daysLeftLine, scoreLine } from '../lib/challenges/display';
import { GYM_CHALLENGES_ENABLED } from '../lib/challenges/enabled';

const PAGE = 20;

/** The chosen segment, per device (build spec 2.3). */
export { HUB_SEGMENT_KEY };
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

// The HOST row's read (26-EARLY-DAYS-SPEC.md 1.2) happens once per app
// session per reader once its answer is "no row": the reader is the host,
// already follows, or has a block or mute (review note 15). A follow made
// elsewhere in the session is picked up by the next launch.
let _hostHiddenForUid = null;
/** Test seam: the session cache above. */
export function _resetHostCacheForTests() { _hostHiddenForUid = null; }

/**
 * "3 trained today · 8 members": the one line every People and Groups row
 * composes from the Hub summary's two counts. A zero never shows (review item
 * 34: "0 trained today · 1 member" advertises inactivity), so it drops out of
 * the line (`countLine`).
 */
const trainedTodayLine = countLine;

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

export default function CommunityHubScreen({ navigation, route }) {
  const t = useTheme();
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
  // The code of a summary read that failed with nothing read before it: the
  // sections then say so, and never draw as if the person had no groups.
  const [summaryError, setSummaryError] = useState(null);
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

  // Calm mode or an open ED flag, re-read on focus (the Hub stays mounted, and
  // `consistencyGated` is read once). Quiet until both checks clear.
  const quietState = useCommunityQuiet(uid);
  const viewerQuiet = consistencyGated || quietState !== 'open';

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

  // LOC-1024 (F-342): a Community notification tap resets the remembered segment to Feed (RootNavigator's onTap, through
  // lib/community/hubSegment.js). This hub may already be mounted underneath the screen the tap opened, so it follows the
  // reset. An explicit `segment` param on a later arrival still wins.
  useEffect(() => subscribeHubSegmentReset((key) => {
    pickedRef.current = true;
    setSegmentState(key);
  }), []);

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
      setSummaryError(null);
    } catch (e) {
      // What was read earlier stays on screen.
      setSummaryError(e?.code ?? 'unavailable');
    }
  }, []);

  // People and Groups (`community_hub_summary`): one call for both
  // sections, counts, trained today and samples all carried already.
  useEffect(() => {
    if (!joined || !uid) { setSummary(null); setSummaryLoading(false); return undefined; }
    let alive = true;
    setSummaryLoading(true);
    setSummaryError(null);
    loadHubSummary()
      .then((out) => { if (alive) setSummary(out); })
      .catch((e) => { if (alive) { setSummary(null); setSummaryError(e?.code ?? 'unavailable'); } })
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
    // Hidden for launch: nothing is read, so no row or invite can be drawn.
    if (!GYM_CHALLENGES_ENABLED) return undefined;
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

  // S14: the Groups segment carries a dot when a group chat has
  // unread messages, so the read happens whichever segment is showing, once on
  // entry and again each time the Hub regains focus (so the dot clears after a
  // chat is read). Switching to People or You does not repeat it; opening Groups
  // still reads, as before.
  useFocusEffect(useCallback(() => {
    if (joined) loadInvites();
  }, [joined, loadInvites]));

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
    // falls back to Everyone, without saying the gym is quiet (founder ruling
    // 22 Dec 2026). A chip the person tapped is never second-guessed, and an
    // error is not an empty gym.
    if (opts.autoDefault && sc === 'gym' && !out?.error && !out?.fallback
        && (out?.posts ?? []).length === 0) {
      const every = await loadHub('everyone', { limit: PAGE, joined, sort: so });
      if (id !== requestRef.current) return;
      if (!every?.error && !every?.fallback) {
        out = every;
        setScope('everyone');
      }
    }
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

  // Join and the profile editor refresh their own copy of `me`, not this one, so
  // the Hub re-reads it on every return: a new member never lands back on the
  // join card. The cache answers, so nothing on screen blanks.
  const refreshMeRef = useRef(refreshMe);
  refreshMeRef.current = refreshMe;
  // The first focus arrives with the hook's own mount read, so it is skipped.
  const meFocusedOnceRef = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!meFocusedOnceRef.current) { meFocusedOnceRef.current = true; return; }
    refreshMeRef.current(false, { quiet: true });
  }, []));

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
      // The receipt says sessions post. On a phone that never confirmed, none
      // do (no pop-up since 2026-10-17), so it is not shown and stays unseen.
      if (!(await readFirstPostConfirmed(uid))) { settle(null); return; }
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
  // A cache with no posts in it shows nothing, so that failure is a failure too.
  const offline = !!hub?.fromCache && !!hub?.error && posts.length > 0;
  const failed = !!hub?.error && !offline;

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
  const summaryFailed = !summaryLoading && !summary && !!summaryError;
  const retrySummary = () => {
    setSummaryLoading(true);
    loadSummary().finally(() => setSummaryLoading(false));
  };
  const summaryNotice = (what) => (
    <EmptyState
      title={summaryError === 'offline' ? COMMUNITY_OFFLINE_TITLE : `Could not load ${what}`}
      text={COMMUNITY_SAFE_LINE}
      actionLabel="Try again"
      onAction={retrySummary}
      actionAccessibilityLabel={`Try loading ${what} again`}
    />
  );
  // The early-days invite needs a summary that ANSWERED and carries no cohort
  // at all, style included (review blocker 2): a failed or rate-limited read
  // shows nothing.
  const summaryEmpty = !!summary && Array.isArray(summary.cohorts) && summary.cohorts.length === 0;
  const visibleInvites = invites;

  // D231: ONE "My profile" row. It always shows for a joined person. The old
  // You row's week line (sessions this week, the days, the streak caption) rides
  // on it only while the consistency gate allows (calm mode or an open ED flag
  // withholds it, and the counters are not even read then), and the progress
  // strip under it keeps the same gate.
  const showWeek = !viewerQuiet && !!weekCounters;
  const myProfilePerson = joined ? {
    user_id: uid,
    avatar_preset: me?.profile?.avatar_preset ?? null,
    avatar_photo: me?.profile?.avatar_photo ?? null,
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
  // S14: what is new, shown on the Messages and Notifications rows
  // and as a dot on the Groups segment. Nothing at zero.
  const marks = inboxMarks({
    messagesUnread: hasUnreadMessages(me) ? unseenCount : 0,
    activityNew: hasUnseen(me),
    groupsUnread: Object.keys(unreadById).length,
  });
  // ─── Header: the stack header and the segment switch ─────────────────

  // Back goes back when the navigator can (the Today row, the Coach row, a
  // notification or a link all land here from somewhere), and otherwise to the
  // Today tab, so the control never leaves a person on a screen they cannot
  // leave. No navigation structure changes: `HomeTab` is the existing Today tab.
  const goBack = useCallback(() => {
    if (navigation?.canGoBack?.()) navigation.goBack();
    else navigateCrossTab(navigation, 'HomeTab');
  }, [navigation]);

  const side = usePageSide();

  // LOC-742 Step 9 (review item 32): no header glyphs. Messages and
  // Notifications are two labelled rows under the segment content (below),
  // and search is the field on Find people. The segment switch is the
  // approved underline switch, with an ink dot on Groups when a group chat has
  // unread messages. One switch, one title (F-344).
  const header = (
    <AnimatedEntrance>
      <BackHeader title="Community" onBack={goBack} />
      <View style={[styles.segmentBar, { paddingHorizontal: side }]}>
        <HubSegments
          options={SEGMENTS.map((s) => ({ label: s.label, value: s.key, dot: (s.key === 'groups' && marks.groups) }))}
          value={segment}
          onChange={chooseSegment}
          accessibilityLabel="Community sections"
        />
      </View>
    </AnimatedEntrance>
  );

  // The two inbox rows, for a member. While something is unread they sit at the
  // top of every segment; otherwise they keep their one home on You (founder
  // ruling 22 Dec 2026). A reader without a profile has no inbox, but the old
  // header glyph that opened Search is gone, so they get one labelled Search
  // row in its place (a member reaches Search from the field on Find people).
  const unreadInbox = joined && (marks.messages > 0 || marks.notifications);
  const inboxRows = joined ? (
    <HubInboxRows
      marks={marks}
      onMessages={() => navigation.navigate('CommunityConversations')}
      onNotifications={() => navigation.navigate('CommunityActivity')}
    />
  ) : (!meLoading ? <HubSearchRow onPress={() => navigation.navigate('CommunitySearch')} /> : null);

  // ─── Notices, hero and the pieces shared by segments ────────────────

  // F-341: the three account notices are attention lines (the kit's hairline
  // row, one action at the right), shown in ONE place at the top of the
  // content, never stacked cards. "Dismiss" is a text action, never a second
  // filled button.
  const moderated = isModeratedStatus(status?.status);
  // `consistencyGated` is a second check beside the read in
  // `refreshJoinReceipt` (it fails closed until the gate has cleared).
  // A reported photo is hidden until a moderator looks at it; its owner is told here.
  const photoHeld = !!me?.profile?.avatar_photo_review;
  const notices = (moderated || photoHeld || rulesBehind || (joinReceipt && !consistencyGated)) ? (
    <View style={styles.notices}>
      {photoHeld ? (
        <AttentionLine actionLabel="Edit profile" onAction={() => navigation.navigate('CommunityEditProfile')}>
          Your profile photo was reported. It is hidden while a moderator reviews it, and people see your avatar.
        </AttentionLine>
      ) : null}

      {moderated ? (
        // LOC-1024 (F-359): the notice's one action is the appeal route (a restricted or suspended person can ask for the
        // decision to be looked at again); that page links on to the Community rules, which the notice used to open.
        <AttentionLine actionLabel="Ask us to look again" onAction={() => navigation.navigate('CommunityAppeal')}>
          {`${status.status === 'suspended'
            ? 'Your Community access is suspended.'
            : 'Some of your Community access is restricted.'}${status.reason_class && REPORT_REASONS[status.reason_class]
            ? ` Reason: ${REPORT_REASONS[status.reason_class]}.`
            : ''}`}
        </AttentionLine>
      ) : null}

      {/* The same account notice as a restriction above: a status line
          about this person's own Community standing. */}
      {rulesBehind ? (
        <AttentionLine actionLabel="Read the rules" onAction={() => navigation.navigate('CommunityRules', { mustAccept: true })}>
          The Community rules have changed. Your training at your gym stops updating until you read and accept them.
        </AttentionLine>
      ) : null}

      {/* D228 item 1 (option C): the one-time receipt. */}
      {joinReceipt && !consistencyGated ? (
        <View>
          <AttentionLine
            actionLabel="Change who sees this"
            onAction={() => { settleJoinReceipt(); navigation.navigate('CommunityPrivacy'); }}
          >
            {`Your workouts post to Community. ${joinReceipt.sentence}`}
          </AttentionLine>
          <View style={styles.dismiss}>
            <Button
              variant="tertiary"
              size="sm"
              fullWidth={false}
              title="Dismiss"
              onPress={settleJoinReceipt}
              accessibilityLabel="Dismiss this notice about your workouts"
            />
          </View>
        </View>
      ) : null}
    </View>
  ) : null;

  // Not joined: the hero is the ONE join door, with the privacy receipt after
  // it as the approved panel (F-341). After "Browse first" it is one quiet
  // line with the way in (the loop between the two is gone, L14).
  const hero = !joined ? (
    browsing ? (
      <View style={styles.browsingRow}>
        <Type role="detail" tone="muted" style={styles.browsingLine}>Not joined yet</Type>
        <Button
          variant="tertiary"
          size="sm"
          fullWidth={false}
          trailingIcon="chevron-forward"
          title="Join Community"
          onPress={() => navigation.navigate('CommunityJoin')}
          accessibilityLabel="Join Community"
        />
      </View>
    ) : (
      <View>
        <Card style={styles.hero}>
          <Type role="section" accessibilityRole="header">See what people are training</Type>
          <Type role="sub" tone="muted">
            See who is training around you, keep up with friends, give respect.
          </Type>
          <View style={styles.heroActions}>
            <PrimaryButton
              size="lg"
              icon="person-add-outline"
              label="Join Community"
              onPress={() => navigation.navigate('CommunityJoin')}
              accessibilityLabel="Join Community"
            />
            <TextAction
              label="Browse first"
              onPress={() => setBrowsing(true)}
              accessibilityLabel="Browse Community first"
            />
          </View>
        </Card>
        <BandGap />
        <PrivacyReceipt />
        <BandGap />
      </View>
    )
  ) : null;

  // ─── Gym challenge ──────────────────────────────────────────────────

  // The entrant's row and the gym invite for a same-gym non-entrant. Nobody
  // else sees anything (founder 2026-10-19: the challenge is not visible to
  // people at other gyms); a code reaches the join screen through its link.
  const challengeBand = (challengeRows.length || gymInvite) ? (
    <>
      <SectionHeader title="Challenge" />
      <Band panel>
        {challengeRows.map((c, i) => (
          <EntryRow
            key={c.id}
            first={i === 0}
            title={c.title}
            subtitle={`${scoreLine(c)} · ${daysLeftLine(c)}`}
            onPress={() => navigation.navigate('Challenge', { id: c.id })}
          />
        ))}
        {gymInvite && !challengeRows.some((c) => c.code === gymInvite.code) ? (
          <EntryRow
            first={challengeRows.length === 0}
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

  const unreadRows = unreadInbox ? (
    <>
      {inboxRows}
      <BandGap />
    </>
  ) : null;

  const feedHeader = (
    <View>
      {notices}
      {unreadRows}
      {hero}
      {challengeBand}
      {offline ? (
        <Type role="detail" tone="muted" style={styles.note}>
          Showing what you last saw. You are offline.
        </Type>
      ) : null}
      {/* D221 3a: who is training now. Hidden when the server withheld it
          (null) and, as a second check, while the consistency gate (calm
          mode or an open ED flag) withholds; `consistencyGated` fails closed. */}
      {joined && quietState === 'open' ? (
        <PresenceBand trainingNow={summary?.trainingNow ?? null} trainedToday={summary?.trainingNow?.trainedToday ?? null} gated={consistencyGated} gapAfter />
      ) : null}
      {/* Founder verdict 2026-10-09 ("no pills, like the rest of the app"):
          what the feed shows is ONE hairline row opening the house MenuSheet
          with the four scopes and the two sorts, then the one grey well that
          opens the "Share something" sheet. */}
      {joined ? (
        // Design audit 2026-12-19 (#2): the two feed doors share one filled panel, as every other tab's rows do.
        <Band panel>
          <EntryRow
            first
            icon="settings"
            title={scopeLabel}
            subtitle={`${sortLabel} first`}
            onPress={() => setSortOpen(true)}
            accessibilityLabel={`Showing ${scopeLabel}, ${sortLabel.toLowerCase()} first. Change what you see`}
          />
          <EntryRow
            icon="create-outline"
            title="Write a post"
            onPress={() => setComposeOpen(true)}
            accessibilityLabel="Write a post"
          />
        </Band>
      ) : browsing ? (
        // F-341: the second door, only once the hero has been put away.
        <Band panel><JoinToInteractRow onPress={() => navigation.navigate('CommunityJoin')} /></Band>
      ) : null}
    </View>
  );

  // An empty feed always says what lands in it (lead's ruling 25 Dec 2026: a
  // blank tab read as a fault), in one calm line about the person and what they
  // can do, never about how many are here.
  const findPeople = { label: 'Find people', onPress: () => navigation.navigate('CommunityFindPeople') };
  const scopeEmpty = (() => {
    // A reader without a profile has the hero above a feed they did not ask for.
    if (!joined && !scopeChosenRef.current) return null;
    if (scope === 'following') {
      return { line: 'Posts from people you follow show here.', ...findPeople };
    }
    if (scope === 'gym') {
      // The server matches on gym_id (migrate_190), which the self card
      // carries as me.profile.gym_id; gym_label and place_key are not it.
      return me?.profile?.gym_id
        ? { line: 'Posts from your gym show here.' }
        : {
          line: 'Set your gym and its posts show here.',
          label: 'Set gym',
          onPress: () => navigation.navigate('CommunityEditProfile', { openGymPicker: true }),
        };
    }
    if (scope === 'groups') {
      return {
        line: 'Posts from your groups show here.',
        label: 'Groups',
        onPress: () => chooseSegment('groups'),
      };
    }
    return { line: 'Posts show here. Write one whenever you like.', ...(joined ? findPeople : null) };
  })();

  const feedEmpty = (loading || meLoading) ? (
    <View>
      <SkeletonPostRow />
      <SkeletonPostRow />
      <SkeletonPostRow />
    </View>
  ) : failed ? (
    // A read that did not answer is never reported as an empty community.
    <View>
      <EmptyState
        icon="cloud-offline-outline"
        title={hub.error === 'offline' ? 'You are offline' : 'Could not load Community'}
        text={hub.error === 'offline'
          ? 'Community needs a connection. Your training is unaffected.'
          : COMMUNITY_SAFE_LINE}
        actionLabel="Try again"
        onAction={() => load()}
        actionAccessibilityLabel="Try loading Community again"
      />
      {joined ? null : inboxRows}
    </View>
  ) : (
    <View>
      {scopeEmpty ? (
        <View style={styles.scopeEmpty}>
          <EmptyState
            text={scopeEmpty.line}
            secondaryLabel={scopeEmpty.label}
            onSecondary={scopeEmpty.onPress}
            secondaryAccessibilityLabel={scopeEmpty.label}
          />
        </View>
      ) : null}
      {joined ? null : inboxRows}
    </View>
  );

  const feed = (
    <FlashList
      data={posts}
      keyExtractor={(item) => item.post.id}
      renderItem={({ item }) => (
        <PostRow
          item={item}
          onPress={() => navigation.navigate('CommunityPost', { id: item.post.id })}
          onRespect={joined ? (next) => reactToPost(item.post.id, next, item.author?.user_id) : undefined}
          onRespectBlocked={joined ? undefined : () => navigation.navigate('CommunityJoin')}
          onRespected={(next) => applyRespect(item.post.id, next)}
          onOpenPerson={(author) => openProfile(author)}
        />
      )}
      ListHeaderComponent={feedHeader}
      ListEmptyComponent={feedEmpty}
      ListFooterComponent={paging ? (
        <ActivityIndicator color={t.colors.primary} style={styles.footer} />
      ) : null}
      contentContainerStyle={listContent(side)}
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
      title={c.label}
      // A quiet viewer gets the member count only, never who trained today.
      line={trainedTodayLine(c.member_count, quietState === 'open' ? c.trained_today_count : 0)}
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
      <Band panel>
        <EntryRow
          first
          icon="community"
          title="Find people"
          subtitle="People who train like you, at your gym, near you or in your discipline"
          onPress={() => navigation.navigate('CommunityFindPeople')}
        />
      </Band>
      <BandGap />
      {summaryFailed ? summaryNotice('your gym and disciplines') : null}
      {summaryLoading || gymCohort || !me?.profile?.gym_label ? (
        <>
          <SectionHeader title="Your gym" />
          <Band panel>
            {summaryLoading ? (
              <SkeletonPersonRow />
            ) : gymCohort ? (
              cohortRow(gymCohort)
            ) : (
              <EntryRow
                first
                icon="location-outline"
                title="Set your gym"
                subtitle="See who trains there"
                onPress={() => navigation.navigate('CommunityEditProfile', { openGymPicker: true })}
              />
            )}
          </Band>
        </>
      ) : null}
      {summaryLoading || disciplineCohorts.length ? (
        <>
          <BandGap />
          <SectionHeader title="Disciplines" />
          <Band panel>
            {summaryLoading ? (
              <SkeletonPersonRow />
            ) : disciplineCohorts.map(cohortRow)}
          </Band>
        </>
      ) : null}
      {areaCohorts.length ? (
        <>
          <BandGap />
          <SectionHeader title="Near you" />
          <Band panel>
            {areaCohorts.map(cohortRow)}
          </Band>
        </>
      ) : null}
    </>
  ) : null;

  // ─── Groups ─────────────────────────────────────────────────────────

  // Review item 32: a member with no group sees the approved empty state,
  // "Train with others", its one line of purpose and the one New group button
  // (the screen's one filled button), in place of a "My groups" section holding
  // a single line. A minor has no New group (groups are not offered to them) and
  // keeps the old rule.
  const groupsEmpty = !summaryLoading && !summaryFailed && groups.length === 0 && !isMinor;


  const groupsSegment = joined ? (
    <>
      {groupsEmpty ? (
        <View style={styles.trainWith}>
          <Type role="section" accessibilityRole="header">Train with others</Type>
          <Type role="sub" tone="muted">{GROUP_PURPOSE_LINE}</Type>
          <PrimaryButton
            size="lg"
            icon="add"
            label="New group"
            onPress={() => navigation.navigate('CommunityGroupCreate')}
            accessibilityLabel="New group"
          />
        </View>
      ) : null}
      {summaryFailed ? summaryNotice('your groups') : null}
      {!(groups.length === 0 && isMinor) && !groupsEmpty && !summaryFailed ? (
        <>
          <SectionHeader title="My groups" />
          <Band panel>
            {summaryLoading ? (
              <SkeletonPersonRow />
            ) : groups.length ? (
              groups.map((g) => (
                <GroupRow
                  key={g.id}
                  group={g}
                  line={trainedTodayLine(g.member_count, quietState === 'open' ? g.trained_today_count : 0)}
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
              <BandLine text={GROUP_PURPOSE_LINE} />
            )}
          </Band>
          <BandGap />
        </>
      ) : null}
      {visibleInvites.length ? (
        <>
          <SectionHeader title="Invites" />
          <Band panel>
            {visibleInvites.map((g, i) => (
              <EntryRow
                key={g.id}
                first={i === 0}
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
      <Band panel>
        {!isMinor && !groupsEmpty ? (
          <EntryRow
            first
            icon="plus"
            title="New group"
            subtitle="Train together and see each other's weeks"
            onPress={() => navigation.navigate('CommunityGroupCreate')}
          />
        ) : null}
        <EntryRow
          first={isMinor || groupsEmpty}
          icon="search"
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
      <Band panel>
        <PersonRow
          person={myProfilePerson}
          title="My profile"
          subtitle={me?.profile?.handle ? `@${me.profile.handle}` : undefined}
          metric={youMetric}
          days={youDays}
          trainedToday={youTrainedToday}
          metricRole="title"
          onPress={() => navigation.navigate('CommunityProfile', { userId: uid })}
          chevron
          avatarSize={48}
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
          <SectionHeader title="Host" trailing={{ label: 'Not now', onPress: dismissHost }} />
          <Band panel>
            <PersonRow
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
        // else in it. The person's own invite stays; nothing says they are
        // alone (founder ruling 22 Dec 2026).
        <>
          <Band panel>
            <EntryRow
              first
              icon="person-add-outline"
              title={inviteLabel({ gymLabel: me?.profile?.gym_label })}
              onPress={inviteFriend}
              accessibilityLabel="Invite someone to Volyume"
            />
          </Band>
          <BandGap />
        </>
      ) : null}
      {/* Design audit 2026-12-19 (#3): Messages and Notifications have ONE home, here on You, in place of a copy at
          the foot of every segment. */}
      {unreadInbox ? null : (
        <>
          {inboxRows}
          <BandGap />
        </>
      )}
      <Band panel>
        <EntryRow
          first
          title="Followers"
          onPress={() => navigation.navigate('CommunityFollowers')}
        />
        <EntryRow
          title="Connections"
          onPress={() => navigation.navigate('CommunityConnections')}
        />
        <EntryRow
          title="Community privacy"
          onPress={() => navigation.navigate('CommunityPrivacy')}
        />
        <EntryRow
          title="Training profile"
          onPress={() => navigation.navigate('CommunityTrainingProfile')}
        />
        <EntryRow
          title="Community rules"
          onPress={() => navigation.navigate('CommunityRules')}
        />
      </Band>
    </>
  ) : null;

  const scrollSegment = (content) => (
    <ScrollView
      contentContainerStyle={listContent(side)}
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
      {unreadRows}
      {!joined ? hero : null}
      {content}
      {joined ? null : inboxRows}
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
    <CommunityListScreen header={header} testID="community-hub">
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
            label: 'Your last workout',
            sub: 'Post the workout you finished most recently',
            onPress: composeLastSession,
          },
        ]}
      />
    </CommunityListScreen>
  );
}

const styles = StyleSheet.create({
  // The switch under the stack header; the page side comes from `usePageSide()`.
  // Design audit r13 R7: header, tabs and content keep the exercise detail screen's rhythm (tabs straight under the header, 12 to the content).
  segmentBar: { paddingTop: 0, paddingBottom: spacing.md },
  notices: { paddingBottom: spacing.lg },
  dismiss: { alignItems: 'flex-start' },
  // The smallest sibling gap the scale allows between actions (spacing.sm): a text action's touch area reaches half of it.
  inviteActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hero: { gap: spacing.sm },
  heroActions: { gap: spacing.xs, paddingTop: spacing.sm },
  browsingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingBottom: spacing.sm },
  browsingLine: { flex: 1 },
  scopeEmpty: { paddingTop: spacing.lg, paddingBottom: spacing.sm, alignItems: 'stretch', gap: spacing.md },
  trainWith: { alignItems: 'stretch', gap: spacing.sm, paddingBottom: spacing.lg },
  note: { paddingBottom: spacing.sm },
  footer: { paddingVertical: spacing.lg },
});
