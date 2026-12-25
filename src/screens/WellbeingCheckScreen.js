import { useState, useCallback } from 'react';
import { appAlert } from '../components/AppAlert';
import { View, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { spacing, radius, redesignTokens } from '../styles/theme';
import { selectedChoice } from '../styles/selected';
import { touchTarget } from '../styles/layout';
import useTheme from '../hooks/useTheme';
import BackHeader from '../components/BackHeader';
import { PageHeader } from '../components/Page';
import Button from '../components/Button';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { saveUserBodyProfile, getUserBodyProfile } from '../lib/database';
import { logError } from '../lib/errorLog';
import { answeredNow } from '../lib/scoffScoreRaise';
import { themedStyles } from '../hooks/useThemedStyles';

const SCOFF_QUESTIONS = [
  'Have you ever made yourself sick after eating because you felt uncomfortably full?',
  'Do you worry that you have lost control over how much you eat?',
  'Have you lost a significant amount of weight in the past three months?',
  'Do you think of yourself as overweight even when others say you are not?',
  'Would you say that thoughts about food take up a large part of your day?',
];

const ANSWERS_KEY = '@volyume_scoff_answers';

export default function WellbeingCheckScreen({ navigation }) {
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, userProfile, saveLocalProfile } = useAppStore(useShallow(s => ({
    user: s.user,
    userProfile: s.userProfile,
    saveLocalProfile: s.saveLocalProfile,
  })));
  const [answers, setAnswers] = useState([null, null, null, null, null]);
  const [saving, setSaving] = useState(false);
  // CP-10 batch F (2026-07-11): live theme (src/hooks/useTheme.js). This
  // screen never renders a FlatList/FlashList/SectionList row (a single
  // ScrollView over a fixed 5-item .map), so an unmemoised call matches
  // AddCustomFoodScreen's own precedent (batch D). ED-SAFETY-ADJACENT:
  // theming only -- every string and the calm-mode/threshold logic below are
  // byte-identical; the selected/unselected colours here are a plain UI
  // selection indicator (same primary/primaryBg pair for either a "Yes" or
  // "No" tap), not a valence mapping, so they convert mechanically.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  // Design audit 2026-12-19 (#100): under the redesign each answer is the kit's choice box (the same outlined,
  // 10-radius box as every chip and segmented choice), not a 16-radius pill. Purely how the box is drawn: the pair
  // stays identical for either answer, so a chosen "Yes" and a chosen "No" look the same (no valence).
  const choiceBox = (chosen) => (t.redesign ? [selectedChoice(t, chosen, { vertical: spacing.md }).box, styles.choiceMin] : null);

  useFocusEffect(useCallback(() => {
    AsyncStorage.getItem(ANSWERS_KEY).then(raw => {
      try {
        const saved = JSON.parse(raw);
        if (Array.isArray(saved) && saved.length === 5) {
          setAnswers(saved);
        }
      } catch (_) {}
    });
  }, []));

  const allAnswered = answers.every(a => a !== null);

  function toggle(index, value) {
    const next = [...answers];
    next[index] = value;
    setAnswers(next);
  }

  async function handleSave() {
    if (!allAnswered || saving) return;
    setSaving(true);
    try {
      const score = answers.filter(a => a === true).length;
      await AsyncStorage.setItem(ANSWERS_KEY, JSON.stringify(answers));
      if (user?.id) {
        // When it was answered travels beside the score in both copies, so the latest answer stands on every phone.
        const scoffScoreAt = answeredNow(userProfile, await getUserBodyProfile(user.id).catch(() => null));
        await saveLocalProfile(user.id, { ...(userProfile || {}), scoffScore: score, scoffScoreAt }, { screener: true });
        // SCOFF is a safety signal: the local profile write above is authoritative
        // for gating, but a swallowed cloud write left no trail (audit F-007). Log
        // the failure so a split-brain (UI says "noted" but the body-profile write
        // failed) is diagnosable. Still non-blocking: the local write governs.
        // C5-P5-03 (D96): saveUserBodyProfile writes the WHOLE row, so the
        // payload must merge the existing row first - the same shape every
        // SettingsProfileScreen caller uses. Passing only { scoffScore }
        // NULLed sex, date of birth and height on the canonical body
        // profile (and synced the nulls), silently degrading the
        // sex-specific safety inputs the moment someone completed the
        // wellbeing check. SCOFF scoring itself is unchanged.
        await getUserBodyProfile(user.id)
          .then((existing) => saveUserBodyProfile(user.id, { ...(existing || {}), scoffScore: score, scoffScoreAt }, { screener: true }))
          .catch(e => logError('WellbeingCheck.saveScoffScore', e, { uid: user?.id }));
        // Founder 2026-11-29 (LOC-784): a score of 2 or more holds the daily
        // weight reminders back and a lower one lets them resume, from the
        // person's own saved setting. The store profile written above is what
        // the shared verdict reads. Best effort; the next launch re-lays too.
        // eslint-disable-next-line global-require
        try { require('../lib/notifications/scheduler').relayWeighInFromPrefs().catch(() => {}); } catch (_) {}
        // Founder 2026-12-24: a concerning score puts a chosen calorie target that is below the engine's back up to it.
        // It never lowers one, and does nothing for a lower score (energyChoiceEnforce.js).
        // eslint-disable-next-line global-require
        try { require('../lib/energyChoiceEnforce').enforceEnergyChoice(user.id).catch(() => {}); } catch (_) {}
      }
      if (score >= 2) {
        appAlert(
          'Thank you for sharing that',
          "Some of your answers suggest it may be worth speaking to your GP or a registered dietitian alongside your training. We've noted this so Volyume focuses on performance and support rather than restriction.",
          [{ text: 'Got it', onPress: () => navigation.goBack() }],
        );
      } else {
        navigation.goBack();
      }
    } catch (_) {
      navigation.goBack();
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <PageHeader><BackHeader title="Wellbeing check" onBack={() => navigation.goBack()} /></PageHeader>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        <Text style={styles.intro}>
          Five questions about your relationship with food and eating. Your answers help shape how Volyume approaches you.
        </Text>

        <View style={styles.list}>
          {SCOFF_QUESTIONS.map((q, i) => (
            <View key={i} style={styles.item}>
              {/* AX-14 (launch accessibility audit): each question is a labelled
                  radiogroup with two mutually-exclusive radios, so a screen
                  reader hears the question as the group and each option as a
                  radio with a checked state -- instead of five identical
                  unqualified "Yes"/"No" buttons. The visible question is hidden
                  from assistive tech here because the radiogroup label already
                  carries it (otherwise it would be read twice). Answer/scoring
                  behaviour (toggle) is unchanged. */}
              <Text
                style={styles.question}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                {q}
              </Text>
              <View style={styles.btnRow} accessibilityRole="radiogroup" accessibilityLabel={q}>
                <TouchableOpacity
                  style={[styles.btn, answers[i] === true && styles.btnSelected, choiceBox(answers[i] === true)]}
                  onPress={() => toggle(i, true)}
                  activeOpacity={0.8}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: answers[i] === true }}
                  accessibilityLabel="Yes"
                >
                  <Text style={[styles.btnText, answers[i] === true && styles.btnTextSelected, styles.choiceText]}>Yes</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.btn, answers[i] === false && styles.btnSelected, choiceBox(answers[i] === false)]}
                  onPress={() => toggle(i, false)}
                  activeOpacity={0.8}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: answers[i] === false }}
                  accessibilityLabel="No"
                >
                  <Text style={[styles.btnText, answers[i] === false && styles.btnTextSelected, styles.choiceText]}>No</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>

        {/* s8 / F-434 (owner answer 11 Dec 2026): the hint sits ABOVE Save, so it
            is on screen with the disabled button rather than below the fold.
            AX-14: Save is disabled until every question is answered. Without a
            visible reason a screen-reader user (and anyone) just meets a
            greyed-out button; this caption explains it and, as a polite live
            region, is announced when it appears/clears as answers change. */}
        {!allAnswered ? (
          <Text style={styles.saveHint} accessibilityLiveRegion="polite">
            Answer all five questions to save.
          </Text>
        ) : null}

        <Button
          title="Save answers"
          size="lg"
          loading={saving}
          disabled={!allAnswered}
          onPress={handleSave}
        />

        {/* FQ-5 item 6 (D96, founder-approved wording): the raw answers stay
            local; the derived result syncs with the account so coaching
            survives a phone change. The old line claimed device-only storage
            for both, which was untrue of the synced result. */}
        <Text style={styles.privacy}>
          Your answers stay on this device. Only the overall result is saved to your account, so your coaching stays adjusted if you change phones. Neither is ever shared outside Volyume.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.background },
    content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl, paddingHorizontal: t.screenPadding },

    intro: { ...t.type.bodySm, color: t.colors.textSecondary },

    list: { gap: spacing.lg },

    item: {
      backgroundColor: t.colors.surface,
      borderRadius: radius.lg,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: t.colors.border,
      gap: spacing.md,
      ...t.redesign
        ? { backgroundColor: t.colors.surface, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, borderRadius: redesignTokens.round.panel }
        : { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    },

    question: { ...t.type.bodySm, color: t.colors.textPrimary },

    btnRow: { flexDirection: 'row', gap: spacing.md },

    btn: {
      flex: 1,
      paddingVertical: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      alignItems: 'center',
      borderColor: t.colors.border,
      backgroundColor: t.resolvedTheme === 'light' ? t.colors.background : t.colors.surface2,
    },
    btnSelected: { borderColor: t.colors.primary, backgroundColor: t.colors.primaryBg },
    // F-434: an unanswered choice reads as available, not disabled.
    btnText: { ...t.type.label, color: t.colors.textPrimary },
    btnTextSelected: { color: t.colors.primary },


    saveHint: { textAlign: 'center', ...t.type.captionTight, color: t.colors.textSecondary },
    privacy: { textAlign: 'center', ...t.type.captionTight, color: t.colors.textMuted },

    choiceText: t.redesign ? { color: t.colors.textPrimary } : null,
    // #100: 48 dp, the kit choice box's own height, so an answer is as easy to hit as every other choice.
    choiceMin: { minHeight: touchTarget.minimum, justifyContent: 'center' },
  });
}


