import { useState, useEffect } from 'react';
import {
  View, StyleSheet, ScrollView, Pressable,
} from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fontSize, fontWeight, spacing, radius, type, circle, letterSpacing, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { setGoalLockAdvanced, getGoalLockAdvanced, recordEngineTelemetry } from '../lib/database';
import BackHeader from '../components/BackHeader';
import { PageHeader } from '../components/Page';
import Button from '../components/Button';

/**
 * GoalLockConsentScreen (Move #2).
 *
 * Reached from the Coach tab as a self-serve edit surface (Coach -> Goal
 * lock). The onboarding interstitial that used to show this for
 * physique_competition / advanced_recomp was removed (founder,
 * 2026-05-29; see ProOnboardingScreen), so onboarding is no longer a
 * caller, the onContinue route param is kept for compatibility.
 * Locked copy: COACHING_VOICE_SYNTHESIS_LOCKED.md Surface 4 (:360-395);
 * a source guard pins the load-bearing sentences.
 *
 * The user picks one of two options:
 *
 *   advanced  -> "I have prior experience or I'm working with a coach"
 *                Raises the ED-pattern detector threshold from 2
 *                signals to 3. FFM floor still applies.
 *   standard  -> "I'm new to this and want the standard safety checks"
 *                Default. 2-signal threshold.
 *
 * Routing:
 * - Used as part of ProOnboarding stack: tap Continue advances to
 *   the next step via `route.params.onContinue` if provided.
 * - Used from Coach tab: shows a "Save" button that pops back.
 */
// The two choices, as written once: the radio's visible words and the words a screen reader
// speaks for it are the same string, so the consent copy cannot drift between them (LOC-873).
const OPTION_ADVANCED = "I've done hard cuts safely before, or I'm working with a coach. Wait for three warning signs instead of two before pausing my cut.";
const OPTION_STANDARD = "I'm new to this and want Volyume's standard safety checks to apply.";

export default function GoalLockConsentScreen({ navigation, route }) {
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user } = useAppStore(useShallow(s => ({
    user: s.user,
  })));
  const onContinue = route?.params?.onContinue;
  const editMode = route?.params?.editMode === true;
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);
  // CP-10 batch F (2026-07-11): live theme (src/hooks/useTheme.js). This
  // screen never renders a FlatList/FlashList/SectionList row (a single
  // ScrollView), so an unmemoised call matches AddCustomFoodScreen's own
  // precedent (batch D). Consent gate logic, ordering and copy below are
  // untouched -- colours only.
  const t = useTheme();
  const live = buildLiveStyles(t);

  // In edit mode we want to show the current value as the default.
  useEffect(() => {
    let cancelled = false;
    if (!editMode || !user?.id) return;
    (async () => {
      try {
        const current = await getGoalLockAdvanced(user.id);
        if (!cancelled) setChoice(current ? 'advanced' : 'standard');
      } catch (_) {}
    })();
    return () => { cancelled = true; };
  }, [editMode, user?.id]);

  async function save() {
    if (!choice || busy) return;
    setBusy(true);
    const advanced = choice === 'advanced';
    try {
      if (user?.id) {
        await setGoalLockAdvanced(user.id, advanced);
        await recordEngineTelemetry(user.id, advanced ? 'goal_lock_set' : 'goal_lock_cleared', {
          source: editMode ? 'you_tab_edit' : 'onboarding',
        }).catch(() => {});
      }
      if (onContinue) {
        onContinue(advanced);
      } else if (navigation?.goBack) {
        navigation.goBack();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <PageHeader><BackHeader title="Goal lock" /></PageHeader>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingHorizontal: t.screenPadding }]}>
        <Text style={[styles.title, live.title]}>A note on aggressive cuts</Text>
        {/* Voice: Surface 4 register (COACHING_VOICE_SYNTHESIS_LOCKED §5):
            Precision Coaching named as the decider, signals named plainly,
            no vague personification. */}
        <Text style={[styles.body, live.body]}>
          You picked a goal that involves an aggressive cut. Precision Coaching can support that, with one tradeoff you should know about. Volyume has safety checks: if signs of under-eating and rapid weight loss show up together, Precision Coaching holds the calorie target so the cut doesn't get sharper.
        </Text>
        {/* Founder device order 2026-08-18: plain understandable British
            English throughout this screen - "threshold"/"signals" jargon
            replaced with warning-sign counts a user can picture. The
            MECHANISM is unchanged (the detector's 2-signal gate moves to 3
            on the experienced choice; the FFM floor never moves). Locked
            doc amended in the same commit. */}
        <Text style={[styles.body, live.body]}>
          These checks are there for the at-risk users that calorie-tracking apps have historically harmed. If you know what you are doing, you can ask Volyume to wait for one more warning sign before it steps in, so a planned hard cut is not paused earlier than it needs to be.
        </Text>

        <Text style={[styles.fieldLabel, live.fieldLabel]}>Confirm one of these</Text>

        <View accessibilityRole="radiogroup" accessibilityLabel="Confirm your experience with aggressive cuts">
        <Pressable
          onPress={() => setChoice('advanced')}
          style={({ pressed }) => [styles.optionCard, live.optionCard, choice === 'advanced' && [styles.optionCardActive, live.optionCardActive], pressed && { opacity: 0.7 }]}
          accessibilityRole="radio"
          accessibilityLabel={OPTION_ADVANCED}
          accessibilityState={{ selected: choice === 'advanced' }}
        >
          <View style={[styles.radio, live.radio, choice === 'advanced' && [styles.radioActive, live.radioActive]]}>
            {choice === 'advanced' ? <View style={[styles.radioDot, live.radioDot]} /> : null}
          </View>
          <Text style={[styles.optionText, live.optionText]}>{OPTION_ADVANCED}</Text>
        </Pressable>

        <Pressable
          onPress={() => setChoice('standard')}
          style={({ pressed }) => [styles.optionCard, live.optionCard, choice === 'standard' && [styles.optionCardActive, live.optionCardActive], pressed && { opacity: 0.7 }]}
          accessibilityRole="radio"
          accessibilityLabel={OPTION_STANDARD}
          accessibilityState={{ selected: choice === 'standard' }}
        >
          <View style={[styles.radio, live.radio, choice === 'standard' && [styles.radioActive, live.radioActive]]}>
            {choice === 'standard' ? <View style={[styles.radioDot, live.radioDot]} /> : null}
          </View>
          <Text style={[styles.optionText, live.optionText]}>{OPTION_STANDARD}</Text>
        </Pressable>
        </View>

        <Text style={[styles.body, live.body]}>
          Whichever you choose, one limit never moves: Volyume will never coach you below the minimum amount of food your body needs.
        </Text>

        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={14} color={t.colors.textMuted} />
          <Text style={[styles.noteText, live.noteText]}>
            You can change this any time from You → Goal lock.
          </Text>
        </View>

        <Button variant="emphatic"
          title={editMode ? 'Save' : 'Continue'}
          onPress={save}
          disabled={!choice}
          loading={busy}
          size="lg"
          style={styles.cta}
          accessibilityLabel={editMode ? 'Save' : 'Continue'}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  // Demoted from type.h2 (audit 2026-07-04 §2.3): the BackHeader now carries
  // the page title ("Goal lock"), so this in-body heading for the specific
  // content below reads as a section lead, not a rival second header.
  title: {
    ...type.title,
    color: colors.textPrimary,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  body: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: spacing.md,
  },
  fieldLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: letterSpacing.overline,
    fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionCardActive: {
    borderColor: colors.primary,
  },
  optionText: {
    ...type.bodySm,
    flex: 1,
    color: colors.textPrimary,
  },
  radio: {
    width: 22, height: 22,
    borderRadius: circle(22),
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.hair,
  },
  radioActive: { borderColor: colors.primary },
  radioDot: {
    width: 10, height: 10, borderRadius: circle(10),
    backgroundColor: colors.primary,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  noteText: { ...type.caption, color: colors.textMuted, flex: 1 },
  cta: { marginTop: spacing.lg },
});

// CP-10 batch F (2026-07-11): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, so the
// screen carries no static island under a live theme toggle. Pure layout
// keys (flex/gap/padding/borderWidth/lineHeight/textTransform/letterSpacing,
// no token) and fontWeight (not part of useTheme()'s shape) are correctly
// omitted -- there is nothing to unfreeze for them. Same pattern as
// AddCustomFoodScreen.js's buildLiveStyles (batch D). Consent gate logic,
// ordering and copy are untouched -- colours only.
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    title: { ...t.type.title, color: t.colors.textPrimary },
    body: { fontSize: t.fontSize.md, color: t.colors.textSecondary },
    fieldLabel: { fontSize: t.fontSize.xs, color: t.colors.textSecondary },
    optionCard: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    optionCardActive: { borderColor: t.colors.primary },
    optionText: { ...t.type.bodySm, color: t.colors.textPrimary },
    radio: { borderColor: t.colors.border },
    radioActive: { borderColor: t.colors.primary },
    radioDot: { backgroundColor: t.colors.primary },
    noteText: { ...t.type.caption, color: t.colors.textMuted },
  };
}
