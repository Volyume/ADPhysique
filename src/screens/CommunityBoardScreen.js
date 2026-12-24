/**
 * CommunityBoardScreen (community product audit
 * `docs/community-product-audit-2026-09-07/60-DESIGN-PROGRESS-COMMUNITY.md`
 * section 2, 4; presentation law `52-research-community-presentation.md`
 * Part B/C D3, `docs/social-discovery-2026-09-06/81-VISUAL-RULINGS.md`;
 * communities revamp 2026-09-10, `docs/communities-revamp-2026-09-10/
 * 21-PHASE1-SPEC.md` section 4: "rows become PersonRow with DayDots and
 * the metric; hairlines; nothing else changes").
 *
 * One flat ranked list: rank number (hidden under the small-group
 * threshold), avatar, name, trained-day dots, right-aligned metric. The
 * caller's own row gets a `surface2` tint (`PersonRow`'s own formula) and
 * is pinned at the bottom when it is off the loaded page. No medals, no
 * all-time window, calm copy throughout.
 *
 * Decision the spec left open, flagged for the lead: `PersonRow` is
 * always a pressable row (its `accessibilityRole="button"` is not
 * conditional on `onPress` being set), and every other PersonRow usage
 * this campaign adds opens the person's profile, so a row here opens
 * `CommunityProfile` on tap too -- the plain hand-rolled row this
 * replaces had no tap target at all, and leaving one that announces as a
 * button but does nothing felt like the worse regression of the two.
 *
 * Route params: { scope ('gym'|'following'|'everyone'|'group'),
 *   scopeKey?, window? ('week'|'month'|'consistency'), label? }
 * Calm mode or an open ED flag (`useCommunityQuiet`): the screen rests (the
 * Beat row and one line, no controls) and no board is ever read; until the
 * answer arrives it shows the loading state and reads nothing.
 *
 * A 'group' scope is passed in by params (lane B2b's groups screens use
 * this same screen); this lane never opens it itself.
 *
 * LOC-871 (LOC-855 piece 14, F-351, F-349): the name is printed once, in the
 * header. The scope chips ("Who") and the window chips ("When") are two
 * labelled groups that wrap onto the page instead of scrolling sideways, all
 * three windows kept; the empty state sits inside the page side with its one
 * action.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View, StyleSheet, RefreshControl, ActivityIndicator,
} from 'react-native';
// E8 (founder decision 2026-07-02): every list in the app renders
// through FlashList, never an unrecycled FlatList.
import { FlashList } from '@shopify/flash-list';
import Type from '../components/Type';
import { usePageSide } from '../components/Page';
import CommunityScreen, { CommunityListScreen, listContent } from '../components/community/CommunityScreen';
import { BeatSignpostRow } from './CommunityDimensionScreen';
import useCommunityQuiet from '../hooks/useCommunityQuiet';
import EmptyState, { COMMUNITY_SAFE_LINE } from '../components/community/QuietEmpty';
import SkeletonPersonRow from '../components/community/SkeletonPersonRow';
import Band from '../components/community/Band';
import ChipRow from '../components/ChipRow';
import PersonRow from '../components/community/PersonRow';
import useTheme from '../hooks/useTheme';
import useCommunityMe from '../hooks/useCommunityMe';
import { spacing } from '../styles/theme';
import {
  loadBoard, metricLabel,
  BOARD_SCOPES, BOARD_SCOPE_ORDER, BOARD_WINDOWS, BOARD_WINDOW_ORDER,
  readShareSettings,
} from '../lib/community';

const PAGE = 20;

/** One row: `PersonRow` with `DayDots` and the right-aligned metric
 * (spec section 4). `onPress` opens the person's profile (see the
 * header comment); a card with no handle simply has nothing to open. */
function BoardRow({ row, window, ranked, onOpenPerson }) {
  return (
    <Band>
      <PersonRow
        person={{ ...row.card, isYou: row.isYou }}
        metric={Number(row.metric) > 0 ? metricLabel(window, row.metric) : undefined}
        days={row.trainedDays}
        trainedToday={row.trainedToday}
        // The small-group rule (boards.js): below the threshold, no rank numbers.
        rank={ranked ? row.rank : null}
        onPress={row.card?.handle ? () => onOpenPerson(row.card) : undefined}
        onPressWithLayout={row.card?.handle ? (rect) => onOpenPerson(row.card, rect) : undefined}
      />
    </Band>
  );
}

const COHORT_CHIP = '__cohort';

export default function CommunityBoardScreen({ navigation, route }) {
  const t = useTheme();
  const side = usePageSide();
  const { me } = useCommunityMe();
  const scope = route?.params?.scope ?? 'gym';
  const scopeKey = route?.params?.scopeKey ?? null;
  const label = route?.params?.label ?? null;
  const isGroup = scope === 'group';

  const [window, setWindow] = useState(
    BOARD_WINDOWS[route?.params?.window] ? route.params.window : 'week',
  );
  // Task 7 (communities revamp 2026-09-10): scope and scopeKey already
  // travel generically (loadBoard forwards whatever it is given, and
  // community_board now accepts area/style/discipline/age_band the same
  // way it always accepted gym/following/everyone) -- the only gap was
  // the CHIP row, which only ever offered the three universal boards.
  // Captured ONCE, on mount: the cohort the screen was opened FOR stays a
  // selectable chip even after the reader taps away to one of the three
  // universal boards, so they can tap straight back to it. `null` for
  // group boards and for the three scopes that already have their own
  // fixed chip.
  const [arrivingCohort] = useState(() => {
    const initialScope = route?.params?.scope ?? 'gym';
    if (BOARD_SCOPE_ORDER.includes(initialScope)) return null;
    return {
      scope: initialScope,
      scopeKey: route?.params?.scopeKey ?? null,
      label: route?.params?.label || BOARD_SCOPES[initialScope] || 'This board',
    };
  });
  const [rows, setRows] = useState([]);
  const [you, setYou] = useState(null);
  const [thresholdMet, setThresholdMet] = useState(true);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [paging, setPaging] = useState(false);
  const [error, setError] = useState(null);
  const [sharing, setSharing] = useState(true);

  const uid = me?.profile?.user_id ?? null;
  const quietState = useCommunityQuiet(uid);
  const open = quietState === 'open';

  useEffect(() => {
    let alive = true;
    readShareSettings(uid).then((s) => { if (alive) setSharing(!!s?.consistency); }).catch(() => {});
    return () => { alive = false; };
  }, [uid]);

  const load = useCallback(async () => {
    // Never read a board for a viewer not yet cleared to see one.
    if (!open) return;
    setLoading(true);
    try {
      const page = await loadBoard({ scope, scopeKey, window, limit: PAGE });
      setRows(page.rows);
      setYou(page.you);
      setThresholdMet(page.thresholdMet);
      setCursor(page.cursor);
      setError(null);
    } catch (e) {
      setError(e?.code ?? 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [open, scope, scopeKey, window]);

  useEffect(() => { load(); }, [load]);

  const onEndReached = useCallback(async () => {
    if (!open || paging || !cursor || !rows.length) return;
    setPaging(true);
    try {
      const page = await loadBoard({ scope, scopeKey, window, cursor, limit: PAGE });
      if (page.rows.length) {
        setRows((prev) => [...prev, ...page.rows]);
        setCursor(page.cursor);
      } else {
        setCursor(null);
      }
    } catch (_e) {
      // The cursor stays, so the next scroll to the end asks for the page again.
    } finally {
      setPaging(false);
    }
  }, [open, cursor, paging, rows.length, scope, scopeKey, window]);

  // Pin the caller's own row at the bottom of the loaded page when the
  // server says they are off it (design 60 §4).
  const youOffPage = you && !rows.some((r) => r.isYou);
  const displayRows = useMemo(() => {
    if (!open) return [];
    if (!youOffPage || !me?.profile) return rows;
    return [...rows, {
      card: me.profile,
      metric: you.metric,
      trainedDays: [],
      trainedToday: false,
      isYou: true,
      rank: thresholdMet ? you.rank : null,
    }];
  }, [open, rows, youOffPage, you, me, thresholdMet]);

  const scopeChips = BOARD_SCOPE_ORDER;
  const boardLabel = label || BOARD_SCOPES[scope] || 'Board';

  function openProfile(card, rect) {
    if (card?.handle) {
      navigation.navigate('CommunityProfile', { handle: card.handle, __heroOrigin: rect || undefined });
    }
  }

  // The controls are two labelled groups of wrapping chips ("Who", "When"),
  // never a title repeating the header's and never a sideways scroller. The
  // chip rows keep their spoken names ("Scope", "Window").
  const listHeader = (
    <View style={styles.controls}>
      {!isGroup ? (
        <View style={styles.group}>
          <Type role="eyebrow" tone="muted">Who</Type>
          <ChipRow
            options={[
              ...scopeChips.map((key) => ({ value: key, label: BOARD_SCOPES[key] })),
              ...(arrivingCohort ? [{ value: COHORT_CHIP, label: arrivingCohort.label }] : []),
            ]}
            value={arrivingCohort && scope === arrivingCohort.scope && scopeKey === arrivingCohort.scopeKey ? COHORT_CHIP : scope}
            onChange={(key) => {
              if (key === COHORT_CHIP) {
                navigation.setParams({
                  scope: arrivingCohort.scope, scopeKey: arrivingCohort.scopeKey, label: arrivingCohort.label,
                });
              } else if (key !== scope) {
                navigation.setParams({ scope: key, scopeKey: null, label: null });
              }
            }}
            columns={arrivingCohort ? 2 : undefined}
            accessibilityLabel="Scope"
          />
        </View>
      ) : null}
      <View style={styles.group}>
        <Type role="eyebrow" tone="muted">When</Type>
        <ChipRow
          options={BOARD_WINDOW_ORDER.map((key) => ({ value: key, label: BOARD_WINDOWS[key] }))}
          value={window}
          onChange={setWindow}
          accessibilityLabel="Window"
        />
      </View>
    </View>
  );

  const empty = loading || !open ? (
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
      title={error === 'offline' ? 'You are offline' : 'Could not load this board'}
      text={error === 'offline'
        ? 'Community needs a connection. Your training is unaffected.'
        : COMMUNITY_SAFE_LINE}
      actionLabel="Try again"
      onAction={load}
      actionAccessibilityLabel="Try loading this board again"
    />
  ) : (
    <EmptyState
      icon="podium-outline"
      text={sharing
        ? 'Your weeks show here beside the people you follow.'
        : 'Share your consistency to appear here.'}
      stretch
      actionLabel={sharing ? undefined : 'Share my consistency'}
      onAction={sharing ? undefined : () => navigation.navigate('CommunityTrainingProfile')}
      actionAccessibilityLabel={sharing ? undefined : 'Share my consistency in Training profile'}
    />
  );

  // The same resting state as a physique-division page.
  if (quietState === 'quiet') {
    return (
      <CommunityScreen title={boardLabel}>
        <Band>
          <BeatSignpostRow first />
          <Type role="body" tone="muted" style={styles.gateLine}>
            This page is resting just now.
          </Type>
        </Band>
      </CommunityScreen>
    );
  }

  return (
    <CommunityListScreen title={boardLabel}>
      <FlashList
        data={displayRows}
        keyExtractor={(item) => item.card.user_id}
        renderItem={({ item }) => (
          <BoardRow row={item} window={window} ranked={thresholdMet} onOpenPerson={openProfile} />
        )}
        ListHeaderComponent={listHeader}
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
  controls: { gap: spacing.md, paddingBottom: spacing.md },
  group: { gap: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  footer: { paddingVertical: spacing.lg },
  gateLine: { paddingVertical: spacing.md },
});
