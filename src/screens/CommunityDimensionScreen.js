/**
 * CommunityDimensionScreen (communities revamp 2026-09-10: `docs/
 * communities-revamp-2026-09-10/21-PHASE1-SPEC.md` section 3;
 * `20-BLUEPRINT.md` section 9's cohort page; task 6, `22-MIGRATION-
 * 170A-CONTRACT.md`). A dimension is a page, not a room: the people who
 * chose the same gym, area, style, discipline or age group. `BackHeader`
 * carries the dimension's name; the body is one `label` `textSecondary`
 * count line, the week roster (`PersonRow`s from `loadBoard`, own row
 * pinned, rank only from eight) for EVERY kind now (task 6: the board
 * scopes gym/area/style/discipline/age_band all exist), a tertiary row
 * "This month and consistency" opening the matching board scope, then
 * eyebrow RECENT: shared moments from cohort members via the new
 * `community_dimension_recent` RPC (`loadDimensionRecent`), paged, as
 * `ActivityItemRow`s -- the phase 1 gap this closes (that RPC did not
 * exist yet, so phase 1 rendered nothing there). "Respect everyone who
 * trained today" stays phase 3 and renders nothing here.
 *
 * The RECENT block and "This month and consistency" sit between the
 * roster and the paged activity rows in ONE list (`FlashList`), so they
 * travel as their own list item (`type: 'sectionBreak'`) rather than a
 * `ListFooterComponent`, which always renders after every data item and
 * so cannot sit in the MIDDLE of the list -- the same reason
 * `CommunityPeopleListScreen.js`'s `withFallbackDivider` carries its own
 * divider as a list item instead of an `ItemSeparatorComponent`.
 *
 * The age-band page is reciprocal (blueprint section 3, `22-MIGRATION-
 * 170A-CONTRACT.md`): reachable only while the caller shares their own
 * band (`me.tp_age_band`), never a minor's page, never another band's
 * roster. Without one, the page is a single honest line and a tertiary
 * row to Training profile -- no count, no roster, no RECENT read is even
 * attempted, matching the reciprocal shape `community_dimension` and
 * `community_board` both already enforce server-side.
 *
 * The seven physique-division pages (blueprint section 8, Q1b;
 * `PHYSIQUE_DISCIPLINE_KEYS`) carry a standing Beat UK signpost for
 * everyone, and collapse to a single resting line for the VIEWER under
 * calm mode or an open ED flag -- read via `readEdOrCalmSuppressed`
 * (`usePhotoSuppression.js`), never reimplemented, fail closed (the page
 * starts suppressed and only reveals once the check confirms it is
 * safe). This is a client-only decision (the contract's own words: "the
 * server has no reason to know a viewer's calm-mode state to serve a
 * discipline cohort to everyone else"), but the GATE still runs before
 * the LOADS, not only before the render (lead ruling 2): a suppressed
 * physique page makes no dimension, board or RECENT read at all -- `load`
 * itself refuses while `isPhysique && suppressed`, the same early-return
 * shape the age-band lock above already uses.
 *
 * Every other kind: unless `useCommunityQuiet` says 'open', the week roster is
 * plain names A to Z (no rank, counts, day dots or trained-today mark), with no
 * "Respect everyone", no trained-today figure and no door to the board.
 *
 * A gym dimension additionally carries a summary (`community_gym_summary`)
 * as a fallback when no board is available (a legacy free-text gym that
 * is not the viewer's own), read alongside `loadDimension` and best
 * effort: the page still works as a plain list if the summary read fails.
 *
 * LOC-871 (LOC-855 piece 14, F-350, F-349, F-353): the page sits on the kit page.
 * The title is printed once (the header; the gym summary draws its lines
 * without a title of its own), "People" (or "Trained this week") is the
 * heading directly above its own empty block, a count of zero is never written
 * ("0 lifters", "0 members"), the empty copy names the kind of page it is on,
 * and "This month and consistency" is the row after the empty section as well
 * as in the roster.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View, StyleSheet, RefreshControl, ActivityIndicator, Linking, Share,
} from 'react-native';
import Type from '../components/Type';
// E8 (founder decision 2026-07-02): every list in the app renders
// through FlashList, never an unrecycled FlatList. The props are the
// blueprint's own list contract (keyExtractor, onEndReached paging,
// pull-to-refresh, an empty state); the list underneath recycles.
import { FlashList } from '@shopify/flash-list';
import { usePageSide, useBodySide } from '../components/Page';
import CommunityScreen, { CommunityListScreen, listContent } from '../components/community/CommunityScreen';
import EmptyState, { COMMUNITY_SAFE_LINE } from '../components/community/QuietEmpty';
import SkeletonPersonRow from '../components/community/SkeletonPersonRow';
import SectionHeader from '../components/community/SectionHeader';
import Band, { BandGap } from '../components/community/Band';
import EntryRow from '../components/community/EntryRow';
import PersonRow from '../components/community/PersonRow';
import PostRow from '../components/community/PostRow';
import RespectAllRow from '../components/community/RespectAllRow';
import GymSummary, { gymSummaryHasContent } from '../components/community/GymSummary';
import BottomSheet from '../components/BottomSheet';
import ModalHeader from '../components/ModalHeader';
import ChipRow from '../components/ChipRow';
import ComposerInput from '../components/community/ComposerInput';
import Button from '../components/Button';
import { useToast } from '../components/Toast';
import useTheme from '../hooks/useTheme';
import useCommunityMe from '../hooks/useCommunityMe';
import useCommunityQuiet from '../hooks/useCommunityQuiet';
import { readEdOrCalmSuppressed } from '../hooks/usePhotoSuppression';
import { getEdSupportLink } from '../lib/whyThisTemplates';
import { spacing } from '../styles/theme';
import {
  loadDimension, loadDimensionRecent, gymSummary, loadBoard, metricLabel, reactToPost,
  COMMUNITY_STYLE_KEYS, PHYSIQUE_DISCIPLINE_KEYS, TP_AGE_BANDS,
  isOwnCohort, cohortCountLine, inviteMessage, inviteLabel,
} from '../lib/community';
import {
  report as reportGym, get as getGymVenue, confirmSubmission, isPendingVenue, REPORT_KINDS,
} from '../lib/gyms';
import { RESTRICTION_REFUSALS } from '../lib/community/restriction';

const PAGE = 20;
const REPORT_DETAIL_MAX = 500;

const REPORT_REFUSALS = {
  offline: 'You are offline. Try again when you have a connection.',
  ...RESTRICTION_REFUSALS,
  rate_limited: 'That is a lot of reports for one day. Try again tomorrow.',
  not_found: 'This gym is no longer available.',
};

// GD-11 (gym database blueprint `docs/gym-database-2026-09-06/
// 20-BLUEPRINT.md`; migrate_162): a pending submission needs a SECOND,
// DISTINCT person to confirm it before it shows for anyone else.
// `not_allowed` is the submitter's own account trying to confirm its own
// submission; `already_confirmed` is a repeat from someone who already
// has. Neither is detected client-side (there is no submitter identity on
// the venue payload to check against) - the server is asked and its
// refusal is simply spoken calmly.
const CONFIRM_REFUSALS = {
  offline: 'You are offline. Try again when you have a connection.',
  ...RESTRICTION_REFUSALS,
  rate_limited: 'That is a lot of confirmations for now. Try again shortly.',
  not_found: 'This gym is no longer available.',
  not_allowed: 'You added this gym, so someone else needs to confirm it.',
  already_confirmed: 'You have already confirmed this gym.',
};

/** "Trains at PureGym Leeds" or a style label: PersonRow's caption slot
 * on a non-board dimension row (spec: "the caption line (gym or
 * style)"). Never repeats plain member-count text; a gym label wins when
 * present, else the person's first style. */
function personCaption(card) {
  if (card?.gym_label) return card.gym_label;
  const first = (card?.styles ?? []).find((k) => COMMUNITY_STYLE_KEYS[k]);
  return first ? COMMUNITY_STYLE_KEYS[first] : null;
}

/**
 * The same normalisation every feed-rendering screen composes locally
 * (`CommunityHubScreen.normalisePostRow`, `CommunityProfileScreen`'s own
 * copy): the RPCs hand back `{post, author, my_reaction}`, and a row read
 * straight out of a list may be the post itself. Kept local to each
 * screen that renders posts rather than reaching across into another
 * screen's module.
 */
function normalisePostRow(row) {
  if (!row) return null;
  const post = row.post ?? row;
  return {
    post,
    author: row.author ?? post.author ?? null,
    myReaction: !!(row.my_reaction ?? post.my_reaction),
  };
}

/** The noun a kind of page is, for its empty line (F-350: never a bare "this"). */
const KIND_NOUN = Object.freeze({
  gym: 'gym', discipline: 'discipline', area: 'area', style: 'style', age_band: 'age group',
});

/** "When other people choose this gym, they appear here." in the page's own noun. */
export function dimensionEmptyLine(kind) {
  return `People who choose this ${KIND_NOUN[kind] ?? 'page'} show here.`;
}

/**
 * The count line, or null when it would only say that nobody is here (F-350:
 * never "0 lifters" or "0 members"). A reader who belongs keeps "Just you so
 * far"; any count above zero, and anyone who trained today, keeps the line.
 */
export function dimensionCountLine({ own, others, rosterMode, trainedToday }) {
  const n = Math.max(0, Number(others) || 0);
  const k = Math.max(0, Number(trainedToday) || 0);
  if (!own && n === 0 && k === 0) return null;
  return cohortCountLine({ own, others, rosterMode, trainedToday });
}

/**
 * Task 6(a): the standing Beat UK signpost, every physique-division page,
 * shown regardless of calm mode (and the ONLY content left when calm mode
 * or an open ED flag withholds the rest, task 6(b)). Reuses the app's
 * existing locale-aware support-link helper (`whyThisTemplates.js`, the
 * exact call CoachOutputScreen's own ED-pattern lockout card already
 * makes) for the URL it opens -- never a new one -- while the visible
 * copy stays the brief's own fixed British-English wording rather than
 * the helper's locale-varying name, so this row never reads "NEDA" on a
 * US-locale device for a UK-built signpost.
 */
export function BeatSignpostRow({ first = false }) {
  async function open() {
    const link = getEdSupportLink(
      (() => {
        try { return Intl.DateTimeFormat().resolvedOptions().locale; } catch (_e) { return null; }
      })(),
    );
    try { await Linking.openURL(link.url); } catch (_e) { /* nothing to do if it did not open */ }
  }
  return (
    <EntryRow
      first={first}
      icon="heart-outline"
      title="Support with eating and body image: Beat"
      onPress={open}
      accessibilityLabel="Support with eating and body image: Beat"
    />
  );
}

/**
 * "Report a problem with this gym" (gym database blueprint
 * `docs/gym-database-2026-09-06/20-BLUEPRINT.md`, GD-12). Only shown on a
 * gym dimension whose key is a linked venue (`gym:<uuid>`, GD-14): a
 * legacy free-text gym has no venue row in the directory to report.
 */
function GymReportSheet({ visible, onClose, venueId }) {
  const toast = useToast();
  const side = useBodySide();
  const [kind, setKind] = useState(null);
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) { setKind(null); setDetail(''); setBusy(false); }
  }, [visible]);

  async function send() {
    if (!kind || busy || !venueId) return;
    setBusy(true);
    try {
      await reportGym(venueId, kind, detail.trim() || null);
      toast.show('Thank you. A moderator will look at this.');
      onClose?.();
    } catch (e) {
      toast.show(REPORT_REFUSALS[e?.code] ?? 'Could not send that report just now.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} scroll accessibilityLabel="Report a problem with this gym">
      {/* The sheet pads by the page side already; the header pays it once, as on the Filters sheet. */}
      <View style={{ marginHorizontal: -side }}>
        <ModalHeader title="Report a problem" onClose={onClose} />
      </View>
      <View style={styles.reportBody}>
        <Type role="sub" tone="muted">
          Pick the closest reason. Two matching reports send this for a moderator to check.
        </Type>
        <ChipRow
          options={Object.entries(REPORT_KINDS).map(([key, label]) => ({ value: key, label }))}
          value={kind}
          onChange={setKind}
          columns={2}
          accessibilityLabel="Reason"
        />
        <ComposerInput
          value={detail}
          onChangeText={(v) => setDetail(v.slice(0, REPORT_DETAIL_MAX))}
          placeholder="Anything else we should know (optional)"
          maxLength={REPORT_DETAIL_MAX}
          minHeight={72}
          accessibilityLabel="Report detail"
        />
        <Button
          variant="primary"
          title="Send report"
          disabled={!kind}
          disabledReason="Choose a reason first."
          loading={busy}
          onPress={send}
          accessibilityLabel="Send report"
        />
      </View>
    </BottomSheet>
  );
}

export default function CommunityDimensionScreen({ navigation, route }) {
  const t = useTheme();
  const side = usePageSide();
  const toast = useToast();
  const { me } = useCommunityMe();
  const kind = route?.params?.kind ?? null;
  const key = route?.params?.key ?? null;
  const paramLabel = route?.params?.label ?? '';
  const isGym = kind === 'gym';
  const isAgeBand = kind === 'age_band';
  // Task 6: the seven physique-division keys carry the Beat signpost and
  // the calm-mode / open-ED-flag withhold (blueprint section 8, Q1b).
  const isPhysique = kind === 'discipline' && PHYSIQUE_DISCIPLINE_KEYS.includes(key);

  // GD-14: only a key linked to a real directory venue (`gym:<uuid>`) can
  // be reported; a legacy free-text gym key has no venue row behind it.
  const venueId = isGym && typeof key === 'string' && key.startsWith('gym:') ? key.slice(4) : null;
  // Lead ruling (community product audit): `community_board`'s 'gym' scope
  // targets `_scope_key` as the gym id when supplied -- any gym's board,
  // not only the caller's own -- falling back server-side to the caller's
  // own gym when it is null. A linked directory venue (`gym:<uuid>`, GD-14)
  // carries that id as `venueId`; a legacy free-text gym has no directory
  // row to key a board by, so it keeps standing in for the caller's own
  // board only when this IS the caller's own gym (the pre-ruling fallback),
  // and keeps the plain summary otherwise.
  const isOwnGym = isGym && !!me?.profile?.gym_label
    && me.profile.gym_label === (route?.params?.label ?? paramLabel);
  const boardGymId = venueId || (isOwnGym ? null : undefined);

  // Task 6: the age-band page is reciprocal client-side too -- reachable
  // only while the caller shares their OWN band. `community_dimension`
  // and `community_board` both refuse (empty shape / `not_allowed`) for
  // anything else server-side; this is the honest state instead of a
  // round trip that would only come back empty.
  const ownAgeBand = me?.tp_age_band ?? null;
  const ageBandLocked = isAgeBand && (!ownAgeBand || key !== ownAgeBand);

  // Early days (26-EARLY-DAYS-SPEC.md 1.3, 1.6): `community_dimension`
  // counts everyone but the caller, so the label line says "You and N
  // others" only when the caller is known to belong; otherwise unchanged.
  const ownCohort = isOwnCohort({
    kind, key, me, venueId, ownGymByLabel: isOwnGym, label: route?.params?.label ?? paramLabel,
  });

  // The member's own invite (spec 1.4, 1.5), from the native share sheet.
  const invite = useCallback(async () => {
    try {
      await Share.share({
        message: inviteMessage({ handle: me?.profile?.handle, gymLabel: me?.profile?.gym_label }),
      });
    } catch (_e) { /* the person dismissed the share sheet */ }
  }, [me]);

  const showBoard = isGym
    ? (!!venueId || isOwnGym)
    : (kind === 'area' || kind === 'style' || kind === 'discipline' || (isAgeBand && !ageBandLocked));
  const boardScopeKey = isGym ? boardGymId : (isAgeBand ? undefined : key);

  // Task 6(b): fail closed (starts suppressed) so the full page can never
  // flash before the check resolves -- the same posture
  // `usePhotoSuppression`'s own hook uses. Read directly rather than
  // through `consistencyGateState` (which needs a share-toggle argument
  // that has no meaning here): both are named in the brief as the
  // existing path to reuse.
  const uid = me?.profile?.user_id ?? null;
  const [suppressed, setSuppressed] = useState(true);
  useEffect(() => {
    if (!isPhysique) { setSuppressed(false); return undefined; }
    let alive = true;
    readEdOrCalmSuppressed(uid).then((s) => { if (alive) setSuppressed(!!s); })
      .catch(() => { if (alive) setSuppressed(true); });
    return () => { alive = false; };
  }, [isPhysique, uid]);
  // Derived, not stored: for every NON-physique kind this is the constant
  // `true` on every render (short-circuits on `!isPhysique`), so it is
  // never a changed `load` dependency and never causes a second, cursor-
  // dropping re-fetch when the ED-check effect above settles `suppressed`
  // to `false` for a page the gate was never going to touch. For a
  // physique kind it tracks `suppressed` exactly (closed while `true`,
  // the fail-closed default; opens once the check confirms `false`).
  // Re-read on focus: calm mode switched on elsewhere rests this page too.
  const quietState = useCommunityQuiet(uid);
  const calmRoster = quietState !== 'open';
  const restingPage = isPhysique && (suppressed || quietState === 'quiet');
  const physiqueGateOpen = !restingPage;

  const [data, setData] = useState(null);
  const [summary, setSummary] = useState(null);
  const [venue, setVenue] = useState(null);
  const [board, setBoard] = useState(null);
  const [recent, setRecent] = useState([]);
  const [recentCursor, setRecentCursor] = useState(null);
  const [recentPaging, setRecentPaging] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const load = useCallback(async () => {
    // The age-band lock skips every read: there is nothing to ask for
    // (blueprint's own words: "the client's own app simply does not
    // open" that page), not only nothing to show.
    //
    // Lead ruling 2: the SAME applies to a physique page under the ED
    // gate. The gate check runs BEFORE the loads, not only before the
    // render -- a suppressed page makes no dimension, board or RECENT
    // read at all. `physiqueGateOpen` starts closed for a physique kind
    // (fail closed), so this also holds for the one tick before the gate
    // check itself resolves; once it opens, `load`'s own identity
    // changes (it is a dependency below) and the effect that calls it
    // runs again, this time clear to fetch. For every other kind the
    // gate is always open and never causes a second run (see
    // `physiqueGateOpen`'s own comment).
    if (ageBandLocked || !physiqueGateOpen) {
      setData(null); setSummary(null); setBoard(null); setVenue(null);
      setRecent([]); setRecentCursor(null); setError(null); setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const out = await loadDimension(kind, key, { limit: PAGE });
      setData(out);
      setError(null);
    } catch (e) {
      setError(e?.code ?? 'unavailable');
    } finally {
      setLoading(false);
    }
    if (isGym && key) {
      // Best effort: the gym summary is an addition on top of the plain
      // dimension list, never the reason the page fails to load.
      try {
        setSummary(await gymSummary(key));
      } catch (_e) {
        setSummary(null);
      }
    } else {
      setSummary(null);
    }
    if (showBoard) {
      // The week roster replaces the summary at the top, on EVERY
      // dimension page now (task 6: gym/area/style/discipline/age_band
      // all carry a board scope), keyed by this page's own scope key.
      try {
        setBoard(await loadBoard({
          scope: kind, scopeKey: boardScopeKey, window: 'week', limit: PAGE,
        }));
      } catch (_e) {
        setBoard(null);
      }
    } else {
      setBoard(null);
    }
    if (venueId) {
      // Best effort too: whether "Is this gym real? Confirm it" shows at
      // all depends on this, never the reason the rest of the page fails.
      try {
        setVenue(await getGymVenue(venueId));
      } catch (_e) {
        setVenue(null);
      }
    } else {
      setVenue(null);
    }
    // RECENT (task 6, closing the phase 1 gap): best effort and
    // independent of the roster above -- one failing section never
    // empties the other.
    try {
      const page = await loadDimensionRecent(kind, key, { limit: PAGE });
      setRecent(page.posts.map(normalisePostRow).filter(Boolean));
      setRecentCursor(page.cursor);
    } catch (_e) {
      setRecent([]);
      setRecentCursor(null);
    }
  }, [kind, key, isGym, ageBandLocked, venueId, showBoard, boardScopeKey, physiqueGateOpen]);

  useEffect(() => { load(); }, [load]);

  async function confirmVenue() {
    if (!venueId || confirmBusy) return;
    setConfirmBusy(true);
    try {
      await confirmSubmission(venueId);
      toast.show('Thanks. This gym is now listed.');
      await load();
    } catch (e) {
      toast.show(CONFIRM_REFUSALS[e?.code] ?? 'Could not confirm this just now.', { variant: 'error' });
    } finally {
      setConfirmBusy(false);
    }
  }

  // RECENT paging (task 6): the roster stays one page ("small by design",
  // the small-group rule); only RECENT genuinely grows.
  const onEndReached = useCallback(async () => {
    if (recentPaging || !recentCursor) return;
    setRecentPaging(true);
    try {
      const page = await loadDimensionRecent(kind, key, { cursor: recentCursor, limit: PAGE });
      const next = page.posts.map(normalisePostRow).filter(Boolean);
      if (next.length) {
        setRecent((prev) => [...prev, ...next]);
        setRecentCursor(page.cursor);
      } else {
        setRecentCursor(null);
      }
    } catch (_e) {
      // The cursor stays, so the next scroll to the end asks for the page again.
    } finally {
      setRecentPaging(false);
    }
  }, [kind, key, recentCursor, recentPaging]);

  /** One Respect tap on a RECENT row, the same optimistic-update shape
   * `CommunityHubScreen`/`CommunityProfileScreen` already use for the
   * identical `ActivityItemRow` component. */
  // The heart is `PostRow`'s (optimistic, reverts with a calm toast); this
  // keeps the page's own copy of the count in step once the call landed.
  function applyRecent(postId, turnOn) {
    setRecent((prev) => prev.map((r) => {
      if (r.post.id !== postId) return r;
      return {
        ...r,
        post: { ...r.post, reaction_count: Math.max(0, Number(r.post.reaction_count ?? 0) + (turnOn ? 1 : -1)) },
        myReaction: turnOn,
      };
    }));
  }

  // Task 6: age_band's own label is the raw key server-side (no age-band
  // prose exists anywhere in the schema, by design -- the client owns
  // this mapping); every other kind's label is already display text.
  const label = isAgeBand
    ? (data?.label ? (TP_AGE_BANDS[data.label] ?? data.label) : paramLabel)
    : (data?.label || paramLabel);

  function openProfile(card, rect) {
    if (card?.handle) {
      navigation.navigate('CommunityProfile', { handle: card.handle, __heroOrigin: rect || undefined });
    }
  }

  // Rules of Hooks: every hook below must run on every render, so the
  // two full-page early returns (age-band locked, physique suppressed)
  // sit AFTER all of them, right before the JSX that reads their values.
  const people = useMemo(() => data?.people ?? [], [data]);
  const memberCount = data?.count ?? people.length;

  // Roster mode: a board is available for this kind (task 6: every kind
  // now, gym included). Own row pinned at the bottom when off-page,
  // exactly the pattern `CommunityBoardScreen` already uses.
  const rosterMode = showBoard && !!board;
  const youOffPage = rosterMode && board.you && !board.rows.some((r) => r.isYou);
  const displayRows = useMemo(() => {
    if (!rosterMode) return [];
    const all = !youOffPage || !me?.profile ? board.rows : [...board.rows, {
      card: me.profile,
      metric: board.you.metric,
      trainedDays: [],
      trainedToday: false,
      isYou: true,
      rank: board.thresholdMet ? board.you.rank : null,
    }];
    if (!calmRoster) return all;
    // A quiet viewer: names A to Z, so the order says nothing either.
    const nameOf = (r) => String(r.card?.display_name || r.card?.handle || '');
    return [...all].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  }, [rosterMode, board, youOffPage, me, calmRoster]);
  // Cold start (section 3): with nobody else on the roster, show whatever
  // row exists (0 or 1: just the viewer) plus the honest line, rather
  // than an empty roster with no explanation.
  const rosterThin = rosterMode && displayRows.length <= 1;

  // The roster, the section break (cold-start line, "This month and
  // consistency", eyebrow RECENT) and RECENT's own paged rows all travel
  // as one list -- see the header comment for why the break cannot be a
  // ListFooterComponent. The non-board fallback (a legacy gym that is not
  // the viewer's own, or the dead "programme" link) stays a plain list,
  // exactly as before.
  const listData = useMemo(() => {
    if (!rosterMode) {
      return people.map((row) => ({ type: 'person', key: (row.card ?? row).user_id, row }));
    }
    const items = displayRows.map((row) => ({ type: 'person', key: row.card.user_id, row }));
    // "Recent" is a heading over its posts: with none to show it is not drawn (a title standing alone).
    items.push({ type: 'sectionBreak', key: 'section-break', hasRecent: recent.length > 0 });
    for (const r of recent) items.push({ type: 'recent', key: r.post.id, row: r });
    return items;
  }, [rosterMode, displayRows, people, recent]);

  // Task 6: the age-band page, locked. No count, no roster, no RECENT
  // read was even attempted (see `load`'s own early return) -- one
  // honest line and the one thing that changes it.
  if (ageBandLocked) {
    return (
      <CommunityScreen title={paramLabel || 'Your age group'}>
        <Type role="body" tone="muted" style={styles.gateLine}>
          Share your age group in your training profile to see people your age.
        </Type>
        <Band>
          <EntryRow
            first
            icon="options-outline"
            title="Training profile"
            onPress={() => navigation.navigate('CommunityTrainingProfile')}
            accessibilityLabel="Open Training profile"
          />
        </Band>
      </CommunityScreen>
    );
  }

  // Task 6(b): calm mode or an open ED flag, on a physique-division page
  // -- the header, the Beat row and one calm line, nothing else.
  if (restingPage) {
    return (
      <CommunityScreen title={label || 'Community'}>
        <Band>
          <BeatSignpostRow first />
          <Type role="body" tone="muted" style={styles.gateLine}>
            This page is resting just now.
          </Type>
        </Band>
      </CommunityScreen>
    );
  }

  // The count line, never a zero (F-350). A gym page shows the summary's own
  // lines WITHOUT its title, which the page header already prints (F-350).
  const countLine = dimensionCountLine({
    own: ownCohort,
    others: memberCount,
    rosterMode,
    trainedToday: calmRoster ? 0 : displayRows.filter((r) => r.trainedToday).length,
  });
  const summaryCountLine = ownCohort && summary ? cohortCountLine({ own: true, others: summary.count }) : null;
  // A summary that would draw nothing under the page's own title (zero count, no lines) is not a section: no
  // empty block and no gap above "People" (review of LOC-871, pair 09).
  const showSummary = isGym && !!summary && !rosterMode && gymSummaryHasContent(summary, summaryCountLine);
  const hasConfirm = !!venueId && isPendingVenue(venue);
  const hasSummaryBlock = showSummary || !!countLine || !!venueId;

  // "This month and consistency": the roster's own row, and the row after the
  // empty section when there is no roster (F-350, the approved frame).
  const boardRow = (
    <EntryRow
      first
      title="This month and consistency"
      onPress={() => navigation.navigate('CommunityBoard', {
        scope: kind, scopeKey: boardScopeKey, window: 'month', label,
      })}
      accessibilityLabel="This month and consistency"
    />
  );

  // The summary, then the people: flat sections on the page, "People" directly
  // above its own empty block.
  const header = (
    <View>
      {isPhysique ? <Band><BeatSignpostRow first /></Band> : null}
      {isPhysique ? <BandGap /> : null}
      {hasSummaryBlock ? (
        <Band style={styles.header}>
          {showSummary ? (
            <GymSummary
              hideTitle
              summary={summary}
              label={label}
              countLine={summaryCountLine}
            />
          ) : countLine ? (
            <Type role="label" tone="muted">{countLine}</Type>
          ) : null}
          {hasConfirm ? (
            <Type role="sub" tone="muted">Is this gym real?</Type>
          ) : null}
          {hasConfirm ? (
            <Button
              variant="secondary"
              size="sm"
              fullWidth={false}
              title="Confirm it"
              onPress={confirmVenue}
              disabled={confirmBusy}
              accessibilityLabel="Is this gym real? Confirm it"
            />
          ) : null}
          {venueId ? (
            <Button
              variant="tertiary"
              size="sm"
              fullWidth={false}
              trailingIcon="chevron-forward"
              title="Report a problem with this gym"
              onPress={() => setReportOpen(true)}
            />
          ) : null}
        </Band>
      ) : null}
      {hasSummaryBlock ? <BandGap /> : null}
      {/* Quiet when empty: no heading over a list with no one in it. */}
      {(rosterMode ? displayRows.length : people.length) || loading ? (
        <Band><SectionHeader title={rosterMode && !calmRoster ? 'Trained this week' : 'People'} /></Band>
      ) : null}
    </View>
  );

  const empty = loading ? (
    <Band>
      <SkeletonPersonRow />
      <SkeletonPersonRow />
      <SkeletonPersonRow />
      <SkeletonPersonRow />
      <SkeletonPersonRow />
    </Band>
  ) : error ? (
    <EmptyState
      icon="cloud-offline-outline"
      title={error === 'offline' ? 'You are offline' : `Could not load this ${KIND_NOUN[kind] ?? 'page'}`}
      text={error === 'offline'
        ? 'Community needs a connection. Your training is unaffected.'
        : COMMUNITY_SAFE_LINE}
      actionLabel="Try again"
      onAction={load}
      actionAccessibilityLabel="Try loading this again"
    />
  ) : rosterMode ? null : (
    <View>
      <EmptyState
        icon="people-outline"
        text={dimensionEmptyLine(kind)}
        stretch
        actionLabel="Find people"
        onAction={() => navigation.navigate('CommunityFindPeople')}
        actionAccessibilityLabel="Find people to follow"
      />
    </View>
  );

  return (
    <CommunityListScreen title={label || 'Community'}>
      <FlashList
        data={listData}
        keyExtractor={(item) => item.key}
        renderItem={({ item }) => {
          if (item.type === 'sectionBreak') {
            return (
              <View>
                <Band>
                  {/* Early days (spec 1.4): the person's own invite, only on
                      a cohort they belong to, with no line saying they are
                      alone (founder ruling 22 Dec 2026). */}
                  {rosterThin && ownCohort ? (
                    <View style={styles.bandAction}>
                      <Button
                        variant="tertiary"
                        size="sm"
                        fullWidth={false}
                        icon="person-add-outline"
                        title={inviteLabel({ gymLabel: isGym ? label : null, ownGymPage: isGym })}
                        onPress={invite}
                        accessibilityLabel="Invite someone to Volyume"
                      />
                    </View>
                  ) : null}
                  {/* Phase 3 (spec section 5): "Respect everyone who trained
                      today", roster scopes only. */}
                  {rosterMode && !calmRoster ? (
                    <RespectAllRow
                      style={styles.bandAction}
                      scope={kind}
                      scopeKey={boardScopeKey}
                      hasTrainedToday={displayRows.some((row) => row.trainedToday && !row.isYou)}
                    />
                  ) : null}
                  {calmRoster ? null : boardRow}
                </Band>
                {item.hasRecent ? (
                  <>
                    <BandGap />
                    <Band><SectionHeader title="Recent" /></Band>
                  </>
                ) : null}
              </View>
            );
          }
          if (item.type === 'recent') {
            return (
              <Band style={styles.postCard}>
                <PostRow
                  last
                  item={item.row}
                  onPress={() => navigation.navigate('CommunityPost', { id: item.row.post.id })}
                  onPressWithLayout={(rect) => navigation.navigate('CommunityPost', {
                    id: item.row.post.id, __heroOrigin: rect || undefined,
                  })}
                  onRespect={(next) => reactToPost(item.row.post.id, next, item.row.author?.user_id)}
                  onRespected={(next) => applyRecent(item.row.post.id, next)}
                  onOpenPerson={(author) => openProfile(author)}
                />
              </Band>
            );
          }
          const card = item.row.card ?? item.row;
          return (
            <Band>
              {rosterMode && calmRoster ? (
                <PersonRow
                  person={{ ...item.row.card, isYou: item.row.isYou }}
                  onPress={() => openProfile(item.row.card)}
                  onPressWithLayout={(rect) => openProfile(item.row.card, rect)}
                />
              ) : rosterMode ? (
                <PersonRow
                  person={{ ...item.row.card, isYou: item.row.isYou }}
                  metric={Number(item.row.metric) > 0 ? metricLabel('week', item.row.metric) : undefined}
                  days={item.row.trainedDays}
                  trainedToday={item.row.trainedToday}
                  rank={board.thresholdMet ? item.row.rank : null}
                  onPress={() => openProfile(item.row.card)}
                  onPressWithLayout={(rect) => openProfile(item.row.card, rect)}
                />
              ) : (
                <PersonRow
                  person={{ ...card, caption: personCaption(card) }}
                  onPress={() => openProfile(card)}
                  onPressWithLayout={(rect) => openProfile(card, rect)}
                />
              )}
            </Band>
          );
        }}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={recentPaging ? (
          <ActivityIndicator color={t.colors.primary} style={styles.pagingFooter} />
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
      {venueId ? (
        <GymReportSheet
          visible={reportOpen}
          onClose={() => setReportOpen(false)}
          venueId={venueId}
        />
      ) : null}
    </CommunityListScreen>
  );
}

const styles = StyleSheet.create({
  // A post is a row on the page, a gap apart.
  postCard: { marginBottom: spacing.lg },
  header: { gap: spacing.xs, paddingVertical: spacing.md },
  coldStart: { paddingVertical: spacing.md },
  bandAction: { alignItems: 'flex-start' },
  boardRow: { marginTop: spacing.md },
  pagingFooter: { paddingVertical: spacing.lg },
  reportBody: { gap: spacing.md, paddingBottom: spacing.md },
  reportChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
  // The age-band lock and the calm-mode resting state (task 6): one line,
  // never a paragraph (presentation rule 9).
  gateLine: { paddingVertical: spacing.md },
});
