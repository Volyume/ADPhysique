import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, ScrollView, View, Linking } from 'react-native';
import Text from '../components/Text';
import Type from '../components/Type';
import TextField from '../components/TextField';
import BackHeader from '../components/BackHeader';
import { usePageSide } from '../components/Page';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import Button from '../components/Button';
import ChipRow from '../components/ChipRow';
import Card from '../components/Card';
import { SkeletonCard } from '../components/Skeleton';
import { NavRow } from '../components/NavRow';
import SectionHeader from '../components/SectionHeader';
import ConsentCheckboxRow from '../components/ConsentCheckboxRow';
import { useToast } from '../components/Toast';
import EmptyState from '../components/community/QuietEmpty';
import useAppStore from '../store/useAppStore';
import usePhotoSuppression from '../hooks/usePhotoSuppression';
import { logError } from '../lib/errorLog';
import { lookupChallenge, joinChallenge } from '../lib/challenges/api';
import {
  CHALLENGE_CONSENT_TEXT, CHALLENGE_CONSENT_VERSION, CHALLENGE_FINISHED_LINE, FREE_FOR_LIFE_JOIN_LINE,
} from '../lib/challenges/copy';
import { isChallengeFinished, joinScoring, termsLink } from '../lib/challenges/display';
import {
  normaliseChallengeCode, peekPendingChallenge, clearPendingChallenge, setChallengeActiveFlag,
} from '../lib/challenges/pending';
import { readPlannedPerWeek } from '../lib/challenges/plannedPerWeek';
import { loadMe, hasProfile } from '../lib/community/profile';
import { setGyms } from '../lib/gyms';
import { trackNow } from '../lib/telemetry/growth';
import { isCoachingSetUp } from '../lib/coachingSetup';

// Gym challenge SPEC sections 2 (step 6) and 5. Opens from a challenge link or
// a pending code, strictly AFTER the Article 9 consent gate. Nothing here
// reads what anyone ate or weighs. On the device's own wellbeing gate (calm
// mode or an open ED flag, fail closed) the scoring table leaves out the food
// and weigh-in rows and says nothing that invites either.

const NAME_MAX = 30;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function dayLabel(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key ?? ''));
  if (!m) return '';
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? ''}`;
}

export function datesLine(startsOn, endsOn) {
  const a = dayLabel(startsOn);
  const b = dayLabel(endsOn);
  return a && b ? `${a} to ${b}` : '';
}

export default function ChallengeJoinScreen({ navigation, route }) {
  const t = useTheme();
  const pageSide = usePageSide();
  const toast = useToast();
  const userId = useAppStore((s) => s.user?.id);
  const firstName = useAppStore((s) => s.userProfile?.firstName);
  const busy = useRef(false);
  // The device's own gate: true (withheld) until it has confirmed calm mode is
  // off and no ED flag is open.
  const deviceWithheld = usePhotoSuppression(userId);

  const paramCode = normaliseChallengeCode(route?.params?.code);
  const [code, setCode] = useState(paramCode);
  // Telemetry: how the person got here (the gym invite says so; a typed
  // code sets 'code'; a poster link or the install referrer is 'link').
  const sourceRef = useRef(route?.params?.source === 'gym_invite' ? 'gym_invite' : 'link');
  // loading | ready | notfound | error
  const [phase, setPhase] = useState('loading');
  const [challenge, setChallenge] = useState(null);
  const [me, setMe] = useState(null);
  const [mode, setMode] = useState('name');
  const [name, setName] = useState(typeof firstName === 'string' ? firstName.slice(0, NAME_MAX) : '');
  const [adult, setAdult] = useState(false);
  const [joining, setJoining] = useState(false);
  const [typed, setTyped] = useState('');
  const [loadOffline, setLoadOffline] = useState(false);

  const inOnboarding = !!navigation?.getState?.()?.routeNames?.includes('StartChoice');

  // The code: the route param, else whatever is pending on the device.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (paramCode) return;
      const pending = await peekPendingChallenge();
      if (cancelled) return;
      if (pending) setCode(pending); else setPhase('ready');
    })();
    return () => { cancelled = true; };
  }, [paramCode]);

  const load = useCallback(async (c) => {
    setPhase('loading');
    try {
      const [row, mine] = await Promise.all([
        lookupChallenge(c),
        loadMe().then((r) => r.me).catch(() => null),
      ]);
      setMe(mine);
      if (!row) { setChallenge(null); setPhase('notfound'); return; }
      setChallenge(row);
      setPhase('ready');
      try { trackNow('challenge_join_viewed', { source: sourceRef.current, status: row.status }); } catch (_) { /* telemetry only */ }
    } catch (e) {
      if (e?.code === 'not_found') { setChallenge(null); setPhase('notfound'); return; }
      logError('ChallengeJoinScreen.load', e);
      // The challenge client reports a missing connection as 'network'.
      setLoadOffline(e?.code === 'network');
      setPhase('error');
    }
  }, []);

  useEffect(() => { if (code) load(code); }, [code, load]);

  // True when this stack has a screen beneath this one. `navigation.canGoBack()`
  // alone is not enough: it also counts the parent tab navigator, so after a
  // link opens the Community tab for the first time it still says yes and
  // going back lands on the first tab, not where the person was heading.
  const canPop = useCallback(() => {
    const routes = navigation?.getState?.()?.routes;
    if (Array.isArray(routes)) return routes.length > 1;
    return !!navigation?.canGoBack?.();
  }, [navigation]);

  // Onboarding goes on to StartChoice. Elsewhere the person goes back, or, with
  // nothing beneath (a link opened this screen first), on to the challenge they
  // joined, or the Community hub when there is none.
  const continueOn = useCallback((challengeId) => {
    if (inOnboarding) { navigation.replace('StartChoice'); return; }
    if (canPop()) { navigation.goBack(); return; }
    if (challengeId) { navigation.replace('Challenge', { id: challengeId }); return; }
    if (navigation?.getState?.()?.routeNames?.includes('Community')) navigation.replace('Community');
  }, [inOnboarding, navigation, canPop]);

  async function notNow() {
    await clearPendingChallenge();
    continueOn();
  }

  const profileExists = hasProfile(me);
  const handle = me?.profile?.handle ?? null;
  const nameOk = mode === 'handle' || name.trim().length >= 1;
  const canJoin = !!challenge && adult && nameOk && !joining;

  async function join() {
    if (!canJoin || busy.current) return;
    busy.current = true;
    setJoining(true);
    let joined = false;
    try {
      const planned = await readPlannedPerWeek(userId);
      await joinChallenge({
        code: challenge.code,
        displayMode: mode,
        displayName: name,
        plannedPerWeek: planned,
        consentVersion: CHALLENGE_CONSENT_VERSION,
        adult: true,
      });
      joined = true;
      try {
        // eslint-disable-next-line global-require
        const profile = require('../store/useAppStore').default.getState()?.userProfile;
        trackNow('challenge_joined', { source: sourceRef.current, coaching: isCoachingSetUp(profile) });
      } catch (_) { /* telemetry only */ }
      await setChallengeActiveFlag(userId);
      await clearPendingChallenge();
      // A person with a Community profile and no gym yet gets this gym. Best
      // effort: the join itself has already worked.
      await setPrimaryGymIfNone();
      // If the screen stays up, it must not offer Join a second time.
      setChallenge((cur) => (cur ? { ...cur, joined: true, withdrawn: false } : cur));
      toast.show("You're in.", { variant: 'success' });
    } catch (e) {
      if (!joined) {
        logError('ChallengeJoinScreen.join', e);
        toast.show(
          e?.code === 'network'
            ? 'No connection just now. Try again in a moment.'
            : 'That did not go through. Try again in a moment.',
          { variant: 'error' },
        );
      } else {
        logError('ChallengeJoinScreen.afterJoin', e);
      }
    } finally {
      busy.current = false;
      setJoining(false);
    }
    if (joined) {
      try {
        continueOn(challenge.id);
      } catch (e) {
        // The join worked; the screen now says so and offers the challenge.
        logError('ChallengeJoinScreen.continue', e);
      }
    }
  }

  // Sets the challenge's gym as the primary gym only for a person with a
  // Community profile and no gym yet, and passes their other gyms through
  // (`setGyms` replaces the whole list). Reads the profile fresh so a stale
  // cache can never overwrite a gym set elsewhere; any doubt writes nothing.
  async function setPrimaryGymIfNone() {
    try {
      if (!challenge.gym_id) return;
      const { me: fresh } = await loadMe({ force: true, userId });
      if (!hasProfile(fresh) || fresh?.profile?.gym_id) return;
      const current = fresh.profile.other_gym_ids;
      const others = (Array.isArray(current) ? current : [])
        .filter((id) => typeof id === 'string' && id !== challenge.gym_id);
      await setGyms(challenge.gym_id, others);
    } catch (e) {
      logError('ChallengeJoinScreen.setGym', e);
    }
  }

  function openChallenge() {
    if (inOnboarding) { continueOn(); return; }
    if (canPop()) navigation.navigate('Challenge', { id: challenge.id });
    else navigation.replace('Challenge', { id: challenge.id });
  }

  // The terms open exactly as the server gave them; with none, no button shows.
  function openTerms() {
    const url = termsLink(challenge);
    if (!url) return;
    Linking.openURL(url).catch(() => {
      toast.show('Could not open the terms just now.', { variant: 'error' });
    });
  }

  const secondary = { color: t.colors.textSecondary };
  const primary = { color: t.colors.textPrimary };

  // F-435: ONE main action per state, drawn once at the foot of the body (the
  // design system allows one primary button a screen). `body()` returns what to
  // show and, for that state, the main action and whether "Not now" sits under it.
  function body() {
    if (phase === 'loading') {
      return {
        content: (
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading the challenge">
            <SkeletonCard height={132} />
            <SkeletonCard height={180} style={styles.gap} />
          </View>
        ),
      };
    }
    if (phase === 'error') {
      return {
        content: (
          <EmptyState
            title={loadOffline ? 'You are offline' : 'Could not load the challenge'}
            text={loadOffline ? 'Community needs a connection. Your training is unaffected.' : 'Check your connection and try again.'}
            actionLabel="Try again"
            onAction={() => load(code)}
          />
        ),
        // No "Not now" here: Back in the header already leaves, and a second door under a failure is one too many.
      };
    }
    if (!code || phase === 'notfound') {
      const typedCode = normaliseChallengeCode(typed);
      return {
        content: (
          <View>
            <Text style={[t.type.body, secondary]}>
              {code
                ? 'We could not find that challenge. Check the code and try again.'
                : 'Have a challenge code? Type it here.'}
            </Text>
            <TextField
              value={typed}
              onChangeText={setTyped}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Challenge code"
              returnKeyType="search"
              onSubmitEditing={() => { const c = normaliseChallengeCode(typed); if (c) { sourceRef.current = 'code'; setCode(c); } }}
              accessibilityLabel="Challenge code"
              surface="surface"
              containerStyle={styles.field}
            />
          </View>
        ),
        main: {
          title: 'Find challenge',
          onPress: () => { const c = normaliseChallengeCode(typed); if (c) { sourceRef.current = 'code'; setCode(c); } },
          disabled: !typedCode,
          disabledReason: !typedCode ? 'Enter the challenge code' : undefined,
        },
        notNow: true,
      };
    }

    const c = challenge;
    const inIt = c.joined && !c.withdrawn;
    // Over: no Join, no scoring table and no free-for-life offer, only a calm
    // word. Someone who took part can still open the challenge to see where
    // they finished.
    if (isChallengeFinished(c)) {
      return {
        content: (
          <View>
            <Type role="section" accessibilityRole="header">{c.title}</Type>
            <Text style={[t.type.body, styles.gapText, secondary]}>{CHALLENGE_FINISHED_LINE}</Text>
          </View>
        ),
        main: inIt
          ? { title: inOnboarding ? 'Continue' : 'Go to the challenge', onPress: openChallenge }
          : { title: inOnboarding ? 'Continue' : 'Go back', onPress: notNow },
      };
    }
    if (inIt) {
      return {
        content: (
          <View>
            <Type role="section" accessibilityRole="header">{c.title}</Type>
            <Text style={[t.type.body, styles.gapText, secondary]}>You're already in this challenge</Text>
          </View>
        ),
        main: { title: inOnboarding ? 'Continue' : 'Go to the challenge', onPress: openChallenge },
      };
    }

    const scoring = joinScoring(deviceWithheld);
    const line = redesignTokens.color.lineInPanel;
    const scoreRow = (r, i) => (
      <View key={r.label} style={[styles.scoreRow, i > 0 && styles.rowNext, i > 0 && { borderTopColor: line }]}>
        <Text style={[t.type.body, styles.scoreLabel, primary]}>{r.label}</Text>
        <Text style={[t.type.body, secondary]}>{r.points}</Text>
      </View>
    );
    const terms = termsLink(c);
    // Design audit r13 R6: the line under the scoring is the panel's last row, not a paragraph floating below it.
    const scoreNote = (
      <Text style={[t.type.bodySm, styles.panelText, styles.rowNext, { borderTopColor: line }, secondary]}>{scoring.note}</Text>
    );

    return {
      content: (
        <View>
          <Type role="section" accessibilityRole="header">{c.title}</Type>
          <Text style={[t.type.body, styles.gapText, secondary]}>
            {[c.gym_name, datesLine(c.starts_on, c.ends_on)].filter(Boolean).join(' · ')}
          </Text>

          {/* Design audit 2026-12-19 (round 2): each section is the kit heading over one filled panel, and the rows in a
              panel are split by in-panel hairlines (as the challenge screen's own Your points and With coaching), not
              a bold label inside the panel over bare rows. */}
          {c.prize_main || c.prize_second ? (
            <>
              <SectionHeader title="Prizes" style={styles.sectionHead} />
              <Card padding="none" style={styles.panel}>
                {c.prize_main ? (
                  <Text style={[t.type.body, styles.panelText, secondary]}>
                    {`Main prize draw, ${c.main_threshold} points and above: ${c.prize_main}`}
                  </Text>
                ) : null}
                {c.prize_second ? (
                  <Text style={[t.type.body, styles.panelText, c.prize_main ? styles.rowNext : null, { borderTopColor: line }, secondary]}>
                    {`Second prize draw, ${c.second_threshold} points and above: ${c.prize_second}`}
                  </Text>
                ) : null}
              </Card>
            </>
          ) : null}

          <SectionHeader title="How you score" style={styles.sectionHead} />
          <Card padding="none" style={styles.panel}>
            {scoring.core.map((r, i) => scoreRow(r, i))}
            {scoring.coaching.length ? null : scoreNote}
          </Card>
          {/* F-435: "with coaching" is said once, over the rows it applies to,
              not on the end of every one of them. */}
          {scoring.coaching.length ? (
            <>
              <SectionHeader title="With coaching" style={styles.sectionHead} />
              <Card padding="none" style={styles.panel}>
                {scoring.coaching.map((r, i) => scoreRow(r, i))}
                {scoreNote}
              </Card>
            </>
          ) : null}

          <SectionHeader title="How you appear on the board" style={styles.sectionHead} />
          <Card style={styles.panelForm}>
            <ChipRow
              style={styles.modeRowFirst}
              options={[
                { value: 'name', label: 'My name', accessibilityLabel: 'Show my first name and initial' },
                ...(profileExists && handle ? [{ value: 'handle', label: 'My handle', accessibilityLabel: 'Show my Community handle' }] : []),
              ]}
              value={mode}
              onChange={setMode}
              accessibilityLabel="How you appear on the board"
            />
            {mode === 'name' ? (
              <TextField
                value={name}
                onChangeText={(v) => setName(v.slice(0, NAME_MAX))}
                maxLength={NAME_MAX}
                placeholder="e.g. Sam K"
                returnKeyType="done"
                onSubmitEditing={() => join()}
                accessibilityLabel="Your first name and initial"
                surface="surface2"
                containerStyle={styles.field}
              />
            ) : (
              <Text style={[t.type.body, styles.gapText, secondary]}>{`@${handle}`}</Text>
            )}
          </Card>

          {/* Design audit r13 V-132: the 18+ box, the wording it agrees to and the way to the full terms are ONE panel
              (the terms are its last row), not a box, a floating paragraph and a bare link. The words are unchanged. */}
          <Card padding="none" style={[styles.panel, styles.consentPanel]}>
            <View style={styles.consentCheck}>
              <ConsentCheckboxRow
                checked={adult}
                onPress={() => setAdult((v) => !v)}
                label="I am 18 or over"
                size="md"
                variant="inline"
              />
            </View>
            <Text verbatim style={[t.type.bodySm, styles.panelText, styles.rowNext, { borderTopColor: line }, secondary]}>{CHALLENGE_CONSENT_TEXT}</Text>
            <Text style={[t.type.bodySm, styles.panelText, styles.rowNext, { borderTopColor: line }, secondary]}>{FREE_FOR_LIFE_JOIN_LINE}</Text>
            {terms ? <NavRow inPanel label="Read the full terms" onPress={openTerms} /> : null}
          </Card>
        </View>
      ),
      main: {
        title: 'Join the challenge',
        onPress: join,
        disabled: !canJoin,
        loading: joining,
        disabledReason: !adult
          ? 'Tick the box to confirm you are 18 or over'
          : (!nameOk ? 'Enter a name to join' : undefined),
      },
      notNow: true,
    };
  }

  const view = body();
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.colors.background }]}>
      {/* F-435: a header with a back control that does exactly what "Not now" does. */}
      <BackHeader title="Gym challenge" onBack={notNow} />
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: pageSide }]} keyboardShouldPersistTaps="handled">
        {view.content}
        {view.main ? (
          <Button
            variant="emphatic"
            title={view.main.title}
            onPress={view.main.onPress}
            disabled={view.main.disabled}
            loading={view.main.loading}
            disabledReason={view.main.disabledReason}
            accessibilityLabel={view.main.title}
            style={styles.gap}
          />
        ) : null}
        {view.notNow ? (
          <Button title="Not now" variant="tertiary" onPress={notNow} style={styles.gap} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingTop: spacing.md, paddingBottom: spacing.xxl },
  card: { marginTop: redesignTokens.space.sectionGap },
  gap: { marginTop: spacing.md },
  gapText: { marginTop: spacing.sm },
  consent: { marginTop: spacing.md },
  field: { marginTop: spacing.md },
  // The kit rhythm: 24 from the section above to a heading, 12 from the heading to its panel.
  sectionHead: { marginTop: redesignTokens.space.sectionGap },
  panel: { marginTop: redesignTokens.space.headingGap, paddingHorizontal: spacing.lg },
  consentPanel: { marginTop: redesignTokens.space.sectionGap },
  consentCheck: { paddingVertical: spacing.xs },
  panelForm: { marginTop: redesignTokens.space.headingGap },
  panelText: { paddingVertical: spacing.md },
  rowNext: { borderTopWidth: StyleSheet.hairlineWidth },
  scoreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, paddingVertical: spacing.md, gap: spacing.md },
  scoreLabel: { flexShrink: 1 },
  modeRowFirst: {},
});
