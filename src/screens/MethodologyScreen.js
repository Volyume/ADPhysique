// COMP-006, "How your coach decides" (F-138: the brand term "Precision Coaching" is
// retired from this page; every other coach surface says "your coach").
//
// A static, offline, copy-only trust surface: the first section starts open
// and the rest are collapsible. No data dependencies, no Supabase reads, no
// personalised state, so it renders identically for every user (including with
// an ED-pattern flag open, it describes the safety system in general terms and
// names no individual state). Reached from the Coach tab, from the coach-output
// WhyBlock, and from the held-decisions card.
//
// Copy gate: every string here is reviewed before ship and is kept
// truthful against the engine. The §11 (2026-06-11) corrections are applied:
//   - the two-week cooldown carries its safety exception (rapid loss + low
//     energy can raise calories sooner, weeklyCoach.js:292),
//   - volume moves by -2..+3 sets (weeklyCoach.js:169), described as "removes
//     up to 2 or adds up to 3",
//   - the fat-free-mass floor figure (30 kcal/kg) is published; the absolute
//     calorie floor stays qualitative (no 1,200/1,500 numbers).
// This page is a living document: if the engine maths change, the copy must be
// re-reviewed against weeklyCoach.js / nutritionEngine.js.

import { useState, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useAppStore from '../store/useAppStore';
import { track } from '../lib/engineTelemetry';
import { ASK_COACH_ENABLED } from '../lib/askCoach/config';
import CollapsibleSection from '../components/CollapsibleSection';
import BackHeader from '../components/BackHeader';
import Page from '../components/Page';
import Type from '../components/Type';
import SectionHeader from '../components/SectionHeader';
import Card from '../components/Card';

// The page's one-sentence opener. It says what the page is and no more: the
// first section below carries what the coach reads (F-138: the old paragraph
// repeated that section word for word).
const INTRO = 'How your coach reads your week and decides what changes, what stays the same, and why.';

// Said plainly, where the page explains who decides (the owner, 25 Dec 2026).
const WORDS_PARAGRAPH =
  'Your coach makes every decision from fixed rules. To put some of its notes into plain sentences, the app sends ' +
  'those notes, and no personal details, to a language model run by Cloudflare. It cannot change your plan. You can ' +
  'turn this off in Coaching settings.';

// Collapsible sections. Each opens with the rule and closes with the
// mechanism (the "why the rule works", not just what it is).
const SECTIONS = [
  {
    key: 'inputs',
    title: 'What your coach reads',
    body:
      'Your coach looks at your completed workouts, your morning-weight trend, ' +
      'your nutrition target and your food diary if you use it, and the weekly ' +
      'check-in. The check-in is where you add what the numbers cannot show: ' +
      'energy, soreness, sleep, stress, joint pain, illness, travel and anything ' +
      'else that affected the week. It uses all of these together; one ' +
      'unusual number on its own should not change the plan.',
  },
  {
    key: 'cooldown',
    title: 'Why changes wait',
    body:
      'Your calorie target normally changes at most once every two weeks, so the ' +
      'weight trend has time to settle. Acting faster than that would just react to normal day-to-day ups and downs. ' +
      'The one exception is safety: if your weight is dropping faster than it should ' +
      'and your energy is low, your coach can raise your calories straight ' +
      'away, without waiting for the two weeks.',
  },
  {
    key: 'holds',
    title: 'Why some things stay the same',
    body:
      'When your weight trend is on target, when there is not enough data yet, when ' +
      'recovery is low, or when a safety check applies, your coach keeps things ' +
      'as they are rather than changing them. Your coaching decision lists what stayed the same ' +
      'and exactly which of these reasons applied. A week with no changes is your coach working, not asleep.',
  },
  {
    key: 'training',
    title: 'How your training changes',
    body:
      'Volume changes by removing up to 2 sets or adding up to 3 sets per muscle ' +
      'each week, based on how your energy, soreness and completed workouts scored ' +
      'together. If your energy and soreness scores are poor, volume stays the same or drops. ' +
      'If they are good and you hit your workouts, it adds. The same checks run every week.',
  },
  // D93 (Campaign 2, Phase 8): the level-3 statement of how recovery
  // weeks are sized. Describes BOTH states (personalised scaling and the
  // simpler protective week) as product behaviour, so it stays true for
  // every reader without revealing which state applies to them, and the
  // strain maths stays internal.
  {
    key: 'recovery',
    title: 'Recovery weeks',
    body:
      'A recovery week plans fewer sets at an easier effort on purpose. When ' +
      'personalisation is active, each muscle\'s recovery sets are scaled from ' +
      'the work it actually completed recently, so harder-worked muscles can ' +
      'ease back further than fresher ones. In calmer coaching or under a ' +
      'safety hold, the app uses a simpler protective week instead. A longer ' +
      'recovery window is only ever proposed, never started for you.',
  },
  {
    key: 'safety',
    title: 'Safety floors',
    // Locked Pattern 10 (COACHING_VOICE_SYNTHESIS_LOCKED.md): plain-mechanism
    // language, "lean mass", never "fat-free mass"/"FFM". The 30 kcal/kg
    // number and mechanism are unchanged.
    body:
      'Your coach will not suggest a calorie cut if your average intake over ' +
      'the last seven days is already at or below the energy we estimate your lean ' +
      'mass needs, or if the cut would take your target below it. That estimate is ' +
      '30 calories per kilogram of lean mass a day, taken ' +
      'from sports-medicine guidance on energy availability. Below it, the body ' +
      'starts breaking down muscle to fuel itself. A starting target can sit under ' +
      'this estimate. If yours does, your coach will not cut it further. There is also a fixed minimum ' +
      'below which your coach never suggests cutting, whatever the maths says. These checks ' +
      'are there by design. They are not bugs.',
  },
  {
    key: 'limits',
    title: 'What your coach cannot do',
    body:
      'It cannot see food you have not logged. It cannot know how a set felt unless ' +
      'you log it or say so at your check-in. It cannot tell you what is wrong if ' +
      'you are injured or ill, and it cannot measure how much of you is muscle or ' +
      'fat. It never overrules a safety hold. Unless you have chosen Coached mode in ' +
      'Settings, every change it suggests waits until you accept it.',
  },
];

// Wave A B2: land the reader on the section their entry point is about,
// instead of always defaulting to the cooldown section. Falls back to the
// first section for unknown sources so the page never opens fully closed.
//
// Wave C item 4 (whole-app coherence campaign 24, 2026-08-17,
// WAVE-C-FINDINGS.md DEAD-STALE_SURFACE): this map documents only routes
// that are real. `paywall`/`goal_lock`/`plan_reveal` were deleted: grep-
// confirmed app-wide: two live `navigate('Methodology', ...)` call sites
// exist (ProSetupCompleteScreen.js:626 with source 'setup_complete',
// CoachOutputScreen.js:2928 with source 'why_block'), and neither passes
// those source literals (GoalLockConsentScreen and the since-deleted
// upgrade screen carry no "Learn more" link into this screen today, and no "plan reveal
// moment" screen exists to wire). Wiring a real link for any of them is a
// net-new UI addition on a screen outside this wave's scope, not a
// mechanical correction; deleting the unreachable keys keeps this table
// honest without inventing a feature. If any of those screens later grow a
// Methodology "Learn more" link, re-add the key alongside it.
//
// LOC-866 (F-122): `held_decisions` is live again. The Past decisions screen
// ends with a "How your coach decides" row that passes it, so a reader who has
// just seen what stayed the same lands on "Why some things stay the same".
const SOURCE_SECTION = {
  held_decisions: 'holds',
  why_block: 'inputs',
  trial_banner: 'inputs',
  setup_complete: 'inputs',
};

export default function MethodologyScreen({ route }) {
  const t = useTheme();
  // One collapsible section starts open so the page never reads as a wall of
  // closed rows; which one depends on where the reader came from.
  const initialKey = SOURCE_SECTION[route?.params?.source] ?? SECTIONS[0].key;
  const [openKeys, setOpenKeys] = useState({ [initialKey]: true });
  const toggle = (key) => setOpenKeys(prev => ({ ...prev, [key]: !prev[key] }));

  // COMP-006: one-time trust-formation signal. source distinguishes the entry
  // point (why_block / held_decisions / you_tab / paywall); no PII.
  useEffect(() => {
    const userId = useAppStore.getState().user?.id;
    if (!userId) return;
    track(userId, 'methodology_opened', { source: route?.params?.source ?? 'unknown' })?.catch?.(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
      <Page header={<BackHeader title="How your coach decides" />}>
        <Type role="body">{INTRO}</Type>

        {/* Owner order 19 Dec 2026: the sections sit in one panel under a heading, and an open section's body is
            the 'body' role in ink, not long grey text. Same sections, same copy, same order. */}
        <View style={styles.sections}>
          <SectionHeader title="How it works" />
          <Card padding="none" style={styles.panel}>
            {SECTIONS.map((s, i) => (
              <CollapsibleSection
                key={s.key}
                first={i === 0}
                inPanel
                title={s.title}
                open={!!openKeys[s.key]}
                onToggle={() => toggle(s.key)}
              >
                <Type role="body" paragraph>{s.body}</Type>
              </CollapsibleSection>
            ))}
          </Card>
        </View>

        {ASK_COACH_ENABLED ? (
          <Type role="detail" tone="muted" style={styles.credentialNote}>{WORDS_PARAGRAPH}</Type>
        ) : null}

        <Type role="detail" tone="muted" style={styles.credentialNote}>
          Built on published training and sports-medicine science. Every change has
          a reason. Every non-change has a reason too.
        </Type>
      </Page>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  sections: { marginTop: redesignTokens.space.sectionGap, gap: redesignTokens.space.headingGap },
  panel: { paddingHorizontal: redesignTokens.space.lg },
  credentialNote: { textAlign: 'center', marginTop: redesignTokens.space.xl },
});
