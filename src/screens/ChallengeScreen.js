/**
 * ChallengeScreen: the gym challenge, for an entrant (gym challenge SPEC
 * sections 3 and 4; server `supabase/migrate_201`: `gym_challenge_score`,
 * `gym_challenge_board`, `gym_challenge_mine`, `gym_challenge_set_target`,
 * `gym_challenge_withdraw`).
 *
 * Built from the Community group page's own pieces (CommunityGroupScreen):
 * `BackHeader`, a summary `Band` (label line, 2 dp neutral bar), `SectionHeader`
 * bands, `EntryRow` rows, `PersonRow` for the board and the house skeleton.
 * The coaching rows are replaced by one plain line while coaching is not set
 * up (F-262: the set-up offer itself is made on the Coach screen only).
 *
 * Safety (SPEC 3.3, CLAUDE.md section 2): a withheld caller (open ED flag or
 * calm mode, decided by the server OR by this device's own gate, whichever
 * says so, each failing closed) gets no food or weigh-in row, no prompt to log
 * either, and no board and no word about why. Nothing here reads or shows what
 * anyone ate or weighs.
 *
 * Route params: { id: challengeId }.
 */
import { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Text from '../components/Text';
import Type from '../components/Type';
import BackHeader from '../components/BackHeader';
import { PageHeader, usePageSide } from '../components/Page';
import EmptyState from '../components/community/QuietEmpty';
import SectionHeader from '../components/community/SectionHeader';
import Band, { BandGap, BandLine } from '../components/community/Band';
import EntryRow from '../components/community/EntryRow';
import PersonRow from '../components/community/PersonRow';
import SkeletonPersonRow from '../components/community/SkeletonPersonRow';
import SkeletonPostRow from '../components/community/SkeletonPostRow';
import { useToast } from '../components/Toast';
import { appAlert } from '../components/AppAlert';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import useCoachingSetUp from '../hooks/useCoachingSetUp';
import useAppStore from '../store/useAppStore';
import usePhotoSuppression from '../hooks/usePhotoSuppression';
import { spacing, radius, fontScaleCaps } from '../styles/theme';
import { logError } from '../lib/errorLog';
import {
  myChallenges, challengeScore, challengeBoard, setChallengeTarget, withdrawFromChallenge,
} from '../lib/challenges/api';
import { readPlannedPerWeek } from '../lib/challenges/plannedPerWeek';
import {
  partRows, showCoachingCard, isWithheld, termsLink, daysLeftLine, drawLines, countsLine,
  tierLabel, pointsText, challengeTelemetryFields,
} from '../lib/challenges/display';
import { datesLine } from './ChallengeJoinScreen';
import { trackNow } from '../lib/telemetry/growth';

const COACHING_CARD_BODY = 'Coaching adds up to 20 more points to your score. Without it you can still reach 80.';

export default function ChallengeScreen({ navigation, route }) {
  const t = useTheme();
  const large = useStackAtLargeText();
  const side = usePageSide();
  const toast = useToast();
  const challengeId = route?.params?.id ?? null;
  const userId = useAppStore((s) => s.user?.id);
  const coachingSetUp = useCoachingSetUp();
  // The device's own gate (calm mode or an open ED flag): true until it has
  // confirmed neither applies. Either this or the server withholds the person.
  const deviceWithheld = usePhotoSuppression(userId);

  const [challenge, setChallenge] = useState(null);
  const [score, setScore] = useState(null);
  const [board, setBoard] = useState(null);
  // loading | ready | notfound | error
  const [phase, setPhase] = useState('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [loadOffline, setLoadOffline] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const load = useCallback(async () => {
    if (!challengeId) { setPhase('notfound'); return; }
    try {
      const [mine, s] = await Promise.all([myChallenges(), challengeScore(challengeId)]);
      const c = mine.find((row) => row?.id === challengeId) ?? null;
      if (!c) { setPhase('notfound'); return; }
      setChallenge(c);
      setScore(s);
      setPhase('ready');
      try { trackNow('challenge_viewed', { status: c.status, ...challengeTelemetryFields(s) }); } catch (_) { /* telemetry only */ }
      // The board is its own best-effort read: a failure never costs the page.
      // A withheld caller's board is null, and nothing says why.
      challengeBoard(challengeId).then(setBoard).catch((e) => {
        logError('ChallengeScreen.board', e);
        setBoard(null);
      });
      // The weekly target follows the plan (it may only rise). Best effort.
      if (c.status === 'upcoming' || c.status === 'active') {
        readPlannedPerWeek(userId)
          .then((n) => setChallengeTarget(challengeId, n))
          .catch(() => {
            // best-effort: the target set at join stands.
          });
      }
    } catch (e) {
      if (e?.code === 'not_found') { setPhase('notfound'); return; }
      logError('ChallengeScreen.load', e);
      // The challenge client reports a missing connection as 'network'.
      setLoadOffline(e?.code === 'network');
      setPhase('error');
    }
  }, [challengeId, userId]);

  useEffect(() => { load(); }, [load]);

  function openTerms() {
    const url = termsLink(challenge);
    if (!url) return;
    Linking.openURL(url).catch(() => {
      toast.show('Could not open the terms just now.', { variant: 'error' });
    });
  }

  async function doLeave() {
    if (leaving) return;
    setLeaving(true);
    try {
      await withdrawFromChallenge(challengeId);
      try { trackNow('challenge_withdrawn'); } catch (_) { /* telemetry only */ }
      toast.show('You left the challenge.');
      navigation.goBack();
    } catch (e) {
      if (e?.code === 'not_found') { navigation.goBack(); return; }
      logError('ChallengeScreen.leave', e);
      toast.show('Could not leave just now. Try again in a moment.', { variant: 'error' });
    } finally {
      setLeaving(false);
    }
  }

  function confirmLeave() {
    appAlert(
      'Leave the challenge?',
      'You stop being scored and you leave the board. Your training is untouched, and you can join again while the challenge is open.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Leave challenge', style: 'destructive', onPress: doLeave },
      ],
    );
  }

  const secondary = { color: t.colors.textSecondary };
  const closed = challenge?.status === 'closed';

  function renderPart(p, first) {
    return (
      <EntryRow
        key={p.key}
        first={first}
        title={p.label}
        subtitle={p.detail}
        trailing={(
          <Text style={[t.type.num('label'), { color: t.colors.textPrimary }]}>
            {`${pointsText(p.points)} of ${pointsText(p.max)}`}
          </Text>
        )}
        accessibilityLabel={`${p.label}. ${p.detail}. ${pointsText(p.points)} of ${pointsText(p.max)} points`}
      />
    );
  }

  function body() {
    if (phase === 'loading') {
      return (
        <View>
          <Band style={styles.skeletonScreen}>
            <SkeletonPersonRow />
            <SkeletonPersonRow />
          </Band>
          <BandGap />
          <Band style={styles.postCard}><SkeletonPostRow /></Band>
          <Band style={styles.postCard}><SkeletonPostRow /></Band>
        </View>
      );
    }
    if (phase === 'error') {
      return (
        <EmptyState
          icon="cloud-offline-outline"
          title={loadOffline ? 'You are offline' : 'Could not load the challenge'}
          text={loadOffline ? 'Community needs a connection. Your training is unaffected.' : 'Check your connection and try again in a moment.'}
          actionLabel="Try again"
          onAction={() => { setPhase('loading'); load(); }}
          actionAccessibilityLabel="Try loading the challenge again"
        />
      );
    }
    if (phase === 'notfound') {
      return (
        <EmptyState
          icon="information-circle-outline"
          title="This challenge is not available"
          text="You may have left it, or it has finished."
        />
      );
    }

    const c = challenge;
    const { core, coaching } = partRows(score, { coachingSetUp, deviceWithheld });
    const coachingCard = showCoachingCard(score, coachingSetUp, deviceWithheld);
    const draws = drawLines(score, c);
    const total = Number(score?.total) || 0;
    // No board, no winners and no counts for a withheld person, whatever the
    // server sent: the device's own gate can say so when the server did not.
    const shownBoard = isWithheld(score, deviceWithheld) ? null : board;
    const topRows = Array.isArray(shownBoard?.top) ? shownBoard.top : [];
    const winners = closed && Array.isArray(shownBoard?.winners) ? shownBoard.winners : [];
    const youOffBoard = shownBoard && !shownBoard.me?.in_top;
    const terms = termsLink(c);

    return (
      <View>
        {/* Design audit r13 V-133: the title, the score and the draw line are one panel, as every section below it. */}
        <Band panel style={styles.summary}>
          {/* Design audit 2026-12-19 (#107): the challenge's name in the section role, as on the join screen. */}
          <Type role="section" accessibilityRole="header">{c.title}</Type>
          <Text style={[t.type.label, secondary]}>
            {[c.gym_name, datesLine(c.starts_on, c.ends_on)].filter(Boolean).join(' · ')}
          </Text>
          <Text style={[t.type.bodySm, secondary]}>{daysLeftLine(c)}</Text>
          {/* The Hub and the Community row say "Your score: N of 100" (scoreLine); this says the same words. */}
          <Text style={[t.type.label, secondary]}>{closed ? 'Final score' : 'Your score'}</Text>
          <View style={[styles.scoreRow, large && { gap: spacing.md }]}>
            <Text style={[t.type.numHero, { color: t.colors.textPrimary }]} maxFontSizeMultiplier={fontScaleCaps.numeral}>{total}</Text>
            <Text style={[t.type.label, secondary]}>of 100</Text>
          </View>
          <View style={[styles.track, { backgroundColor: t.colors.surface2 }]}>
            <View
              style={[styles.fill, {
                backgroundColor: t.colors.textSecondary,
                width: `${Math.round(Math.min(1, total / 100) * 100)}%`,
              }]}
            />
          </View>
          {draws.map((line) => (
            <Text key={line} style={[t.type.bodySm, { color: t.colors.textPrimary }]}>{line}</Text>
          ))}
        </Band>
        <BandGap />

        <Band>
          <SectionHeader title="Your points" />
          <Band panel>{core.map((p, i) => renderPart(p, i === 0))}</Band>
        </Band>

        {coaching.length ? (
          <>
            <BandGap />
            <Band>
              <SectionHeader title="With coaching" />
              <Band panel>{coaching.map((p, i) => renderPart(p, i === 0))}</Band>
            </Band>
          </>
        ) : null}

        {coachingCard ? (
          <>
            <BandGap />
            <View testID="challenge-coaching-note">
              <Band panel><BandLine text={COACHING_CARD_BODY} /></Band>
            </View>
          </>
        ) : null}

        {/* Quiet when empty: no board until someone is on it. */}
        {shownBoard && (topRows.length || youOffBoard) ? (
          <>
            <BandGap />
            <Band>
              <SectionHeader title={boardTitle(topRows.length)} />
              {/* Design audit 2026-12-19 (#2, #50): the board is one filled panel, as Your points above. */}
              <Band panel>
              {topRows.map((r, i) => (
                <PersonRow
                  // eslint-disable-next-line react/no-array-index-key
                  key={`${i}-${r.name}`}
                  inBand
                  person={{
                    user_id: `${i}`, display_name: r.name, isYou: !!r.me, caption: r.me ? 'You' : null,
                  }}
                  metric={String(Number(r.score) || 0)}
                  metricRole="score"
                  rank={i + 1}
                />
              ))}
              {youOffBoard ? (
                <PersonRow
                  inBand
                  person={{ user_id: 'me', display_name: 'You', isYou: true }}
                  metric={String(Number(shownBoard.me?.score) || 0)}
                  metricRole="score"
                />
              ) : null}
              {/* The counts line is the panel's last row, not a caption floating under it. */}
              {Number(shownBoard.counts?.main) > 0 || Number(shownBoard.counts?.second) > 0
                ? <BandLine text={countsLine(shownBoard.counts, challenge)} /> : null}
              </Band>
            </Band>
          </>
        ) : null}

        {winners.length ? (
          <>
            <BandGap />
            <Band>
              <SectionHeader title="Winners" />
              <Band panel>
              {winners.map((w, i) => (
                <PersonRow
                  // eslint-disable-next-line react/no-array-index-key
                  key={`${i}-${w.name}`}
                  inBand
                  person={{ user_id: `w${i}`, display_name: w.name, caption: tierLabel(w.tier) }}
                />
              ))}
              </Band>
            </Band>
          </>
        ) : null}

        {terms ? (
          <>
            <BandGap />
            <Band panel>
              <EntryRow
                first
                icon="document-text-outline"
                title="Terms and prizes"
                onPress={openTerms}
                accessibilityLabel="Read the challenge terms and prizes"
              />
            </Band>
          </>
        ) : null}
        {/* Design audit r13 R3: leaving is the last panel, under its own heading, the same anatomy as Delete account. */}
        {!closed ? (
          <>
            <BandGap />
            <Band>
              <SectionHeader title="Leaving the challenge" />
              <Band panel>
                <EntryRow
                  first
                  icon="exit-outline"
                  title="Leave the challenge"
                  destructive
                  disabled={leaving}
                  onPress={confirmLeave}
                />
              </Band>
            </Band>
          </>
        ) : null}
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <PageHeader>
      <BackHeader title="Challenge" />
      {/* The one screen gutter is the page side; Band, the headings and the rows add none inside it (owner order 19 Dec 2026). */}
      <ScrollView
        contentContainerStyle={[styles.list, { paddingHorizontal: side }]}
        refreshControl={phase === 'ready' ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              try { await load(); } finally { setRefreshing(false); }
            }}
            tintColor={t.colors.textMuted}
            colors={[t.colors.primary]}
          />
        ) : undefined}
      >
        {body()}
      </ScrollView>
      </PageHeader>
    </SafeAreaView>
  );
}

// Item 32: the board's title counts the rows it shows. The server lists at most
// ten, so fewer than ten reads "Top 4", never "Top 10" over four names. With no
// rows the title is "Leaderboard" and the line under it says nobody is on the board.
const BOARD_SIZE = 10;
export function boardTitle(rowCount) {
  if (!rowCount) return 'Leaderboard';
  return rowCount < BOARD_SIZE ? `Top ${rowCount}` : `Top ${BOARD_SIZE}`;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  postCard: { marginBottom: spacing.lg },
  skeletonScreen: {},
  // CommunityGroupScreen `summary`.
  summary: { paddingVertical: spacing.lg, gap: spacing.xs },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  // CommunityGroupScreen `togetherTrack` / `togetherFill`: the neutral 2 dp bar.
  track: { height: radius.hair, borderRadius: radius.hair, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.hair },
});
