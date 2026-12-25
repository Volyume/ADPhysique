import { useState, useCallback, useEffect, useRef } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Switch from '../components/Switch';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/useAppStore';
import { withAlpha, alpha, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import * as haptics from '../lib/haptics';
import { getUserBodyProfile } from '../lib/database';
import { getWellbeingMode, setWellbeingMode } from '../lib/wellbeing';
import { afterCalmModeChange } from '../lib/community/calmSync';
import { enforceEnergyChoice } from '../lib/energyChoiceEnforce';
import { getCycleTracking, setCycleTracking } from '../lib/cyclePrefs';
import { deleteUserPref, setUserPref } from '../lib/sync';
import { SettingsPage, SettingRow, SectionHeader, settingsStyles, useSettingsStyles } from '../components/SettingsPrimitives';
import SettingsChoice from '../components/SettingsChoice';
import { COACH_VOICE_OPTIONS, effectiveVoice, getCoachVoice, setCoachVoice } from '../lib/askCoach/voice';
import { ASK_COACH_ENABLED } from '../lib/askCoach/config';
import { mayAskCoach } from '../lib/askCoach/client';
import { readCoachWords, setCoachWordsOff, subscribeCoachWords } from '../lib/askCoach/consent';
import { WORDS_ROW_LABEL, WORDS_ROW_SUB } from '../lib/askCoach/copy';
import ChipRow from '../components/ChipRow';
import ScalePicker from '../components/ScalePicker';
import Type from '../components/Type';
import CollapsibleSection from '../components/CollapsibleSection';
import { ICON_MEANING } from '../lib/iconMeaning';
import { useToast } from '../components/Toast';
import useCoachingPause from '../hooks/useCoachingPause';
import useReturnToTab from '../hooks/useReturnToTab';
import { PAUSE_COPY, isCutPhase, pauseRowAvailable, pausedProfile, resumedProfile } from '../lib/coachingPause';
import { BODY_ANSWER_COPY, onWeightLossMedicine, pregnancyAnswerOf, withBodyAnswers } from '../lib/bodyAnswers';
import { currentProteinApproach, saveGoalPhase } from '../lib/goalPhaseSave';
import { isCoachingSetUp } from '../lib/coachingSetup';
import { appAlert } from '../components/AppAlert';
import { noteTargetInputsChanged } from '../lib/targetInputsSignal';
import { COACH_TONE_OPTIONS, COACH_AUTONOMY_OPTIONS, CALM_INTRO, calmFactLines, optionSub, autonomyChoiceKey } from '../lib/coachingSettingsCopy';

// Coaching: the levers that shape what the coach asks for and adjusts.
// The menstrual cycle row (cycle tracking) shows for users whose body profile
// records a female sex.
export default function SettingsCoachingScreen({ navigation, route }) {
  // Opened across tabs with `returnToTab`: Back goes to the tab it was opened from.
  useReturnToTab(navigation, route);
  // Train's "Ill or on holiday" opens this screen with `section: 'pause'`, and the screen scrolls to that row once its
  // place is known (as Reminders does). No param: unchanged. The row sits inside the last panel, so its place is two
  // measurements. A change of height long after opening (the person opened a list above) does not scroll again.
  const scrollRef = useRef(null);
  const [placeY, setPlaceY] = useState({});
  const firstScrollAt = useRef(null);
  const wantedSection = route?.params?.section;
  useEffect(() => {
    if (wantedSection !== 'pause' || placeY.panel == null || placeY.pause == null) return undefined;
    firstScrollAt.current ??= Date.now();
    if (Date.now() - firstScrollAt.current > 1500) return undefined;
    const go = () => scrollRef.current?.scrollTo?.({ y: Math.max(0, placeY.panel + placeY.pause - 8), animated: false });
    go();
    // The row is the last on the page, and the page has not its final height yet on the first layout: go again once it has.
    const again = setTimeout(go, 300);
    return () => clearTimeout(again);
  }, [wantedSection, placeY]);
  const markPlace = (key) => (e) => {
    const y = e.nativeEvent.layout.y;
    setPlaceY((prev) => (prev[key] === y ? prev : { ...prev, [key]: y }));
  };
  const { user, userProfile, saveLocalProfile } = useAppStore(
    useShallow(s => ({
      user: s.user,
      userProfile: s.userProfile,
      saveLocalProfile: s.saveLocalProfile,
    })),
  );

  const toast = useToast();
  const pause = useCoachingPause();
  const [calmEnabled, setCalmEnabled] = useState(false);
  const [calmFactsOpen, setCalmFactsOpen] = useState(false);
  const [cycleEnabled, setCycleEnabled] = useState(false);
  const [bioSex, setBioSex] = useState(null);
  // C1/C2 (founder decision #2): coaching tone register + the opt-in science
  // layer. Both are profile fields with NO dedicated cloud column (the
  // profiles pull merge spreads local first, so they survive it). They are
  // NOT device-only: they ride @volyume_user_profile_<uid> into user_prefs
  // via the bulk pref push (sync.js:1362 shouldSyncPref, :1455
  // _pushAllUserPrefs) and come back on a pull. Never build a user-facing
  // "stays on this device" claim on this comment.
  const [coachTone, setCoachToneState] = useState(userProfile?.coachTone ?? 'automatic');
  const [showScience, setShowScience] = useState(userProfile?.showScience === true);
  // The coach's voice (25 Dec 2026): how the coach's own words are worded, never what it decides. 'Strict' is offered
  // only once the coach is known to be allowed to answer this person and calmer coaching is off; until then it is not.
  const [coachVoice, setCoachVoiceState] = useState('straight');
  const [mayStrict, setMayStrict] = useState(false);
  useEffect(() => {
    if (!ASK_COACH_ENABLED) return undefined;
    let alive = true;
    getCoachVoice().then((v) => { if (alive) setCoachVoiceState(v); });
    mayAskCoach(user?.id).then((may) => { if (alive) setMayStrict(may === true); }, () => { if (alive) setMayStrict(false); });
    return () => { alive = false; };
  }, [user?.id, calmEnabled, userProfile]);
  const strictAllowed = mayStrict && !calmEnabled;
  const voiceShown = effectiveVoice(coachVoice, strictAllowed);
  const voiceOptions = COACH_VOICE_OPTIONS.filter((o) => o.key !== 'strict' || strictAllowed);

  // Coach's words (25 Dec 2026): off stops every note and question that would be put into words by a model.
  const [wordsOn, setWordsOn] = useState(true);
  useEffect(() => {
    if (!ASK_COACH_ENABLED) return undefined;
    let alive = true;
    readCoachWords().then(({ off }) => { if (alive) setWordsOn(!off); });
    const unswitch = subscribeCoachWords(({ off }) => { if (alive) setWordsOn(!off); });
    return () => { alive = false; unswitch(); };
  }, []);

  async function toggleWords(value) {
    haptics.selection();
    setWordsOn(value);
    await setCoachWordsOff(!value);
  }

  async function setVoice(next) {
    haptics.selection();
    setCoachVoiceState(next);
    await setCoachVoice(next).catch(() => {}); // best-effort: the app's own voice is what a failed write leaves
  }
  // Ultimate-Audit item 11 (D16, founder ruling 2026-07-10,
  // pass3-v2-founder-decisions.md:166): named autonomy modes governing
  // apply-control (WHO confirms an adjustment), orthogonal to Coaching
  // tone above (which is voice register only). Same field pattern as
  // coachTone/showScience: no dedicated cloud column, survives the profiles
  // pull merge, still shipped inside the profile blob by pref sync. Default
  // 'collaborative' so existing users see no behaviour change.
  const [coachAutonomy, setCoachAutonomyState] = useState(userProfile?.coachAutonomy ?? 'collaborative');

  async function setTone(next) {
    haptics.selection();
    setCoachToneState(next);
    if (user?.id) {
      await saveLocalProfile(user.id, { ...(userProfile || {}), coachTone: next });
    }
  }

  async function setAutonomy(next) {
    haptics.selection();
    setCoachAutonomyState(next);
    if (user?.id) {
      await saveLocalProfile(user.id, { ...(userProfile || {}), coachAutonomy: next });
    }
  }

  async function toggleScience(value) {
    haptics.selection();
    setShowScience(value);
    if (user?.id) {
      await saveLocalProfile(user.id, { ...(userProfile || {}), showScience: value });
    }
  }

  async function toggleCalmMode(value) {
    haptics.selection();
    const mode = value ? 'calm' : 'normal';
    await setWellbeingMode(mode);
    setCalmEnabled(value);
    // Community: the server's mirror of calm mode, the published counters and
    // presence follow at once. Not awaited; it never throws.
    if (user?.id) afterCalmModeChange(user.id, mode);
    // D226: calm mode puts the engine's own calorie target back at once,
    // everywhere (best effort; the foreground check repeats it).
    if (value && user?.id) enforceEnergyChoice(user.id).catch(() => {});
    // Founder 2026-11-29 (LOC-784): the daily weight reminders are held back
    // in calm mode and come back when it ends, from the person's own saved
    // setting. Laid one-shots fire in the background where no handler runs,
    // so the change takes them down (on) or re-lays them (off) at once.
    // Writes nothing; best effort, the next launch re-lays the same way.
    // eslint-disable-next-line global-require
    try { require('../lib/notifications/scheduler').relayCalmGatedReminders().catch(() => {}); } catch (_) {}
  }

  // Lane F6 (N-027): "Pause coaching". Reversible, so turning it on asks nothing: it shows a toast with Undo. The
  // switch writes the one profile field (coachingPausedAt) and nothing else, then takes the coaching pushes down
  // (on) or lays them again (off). It is a gate around when the coach runs; no safety behaviour reads it.
  async function setPaused(on, { quiet = false } = {}) {
    haptics.selection();
    if (!user?.id) return;
    const current = useAppStore.getState().userProfile || userProfile || {};
    await saveLocalProfile(user.id, on ? pausedProfile(current, Date.now()) : resumedProfile(current));
    // eslint-disable-next-line global-require
    try { require('../lib/notifications/scheduler').relayCoachingPauseReminders().catch(() => {}); } catch (_) {}
    if (quiet) return;
    toast.show(on ? PAUSE_COPY.toastOn : PAUSE_COPY.toastOff, {
      variant: on ? 'undo' : 'success',
      action: on ? { label: PAUSE_COPY.undo, onPress: () => { setPaused(false, { quiet: true }); } } : undefined,
    });
  }

  // The two body answers (bodyAnswers.js, founder ruling 24 Dec 2026). A pregnancy answer raises a target below maintenance
  // at once (App.js listens to the signal) and takes the weigh-in reminders down; taking it back lays them again.
  const pregnancy = pregnancyAnswerOf(userProfile);
  const medicine = onWeightLossMedicine(userProfile);
  // Nothing is kept until Save: the statement first, then the save (founder ruling, 24 Dec 2026).
  function answerBody(answers) {
    haptics.selection();
    if (!user?.id || !userProfile) return;
    const removes = !Object.values(answers).some(Boolean);
    if (removes && !('pregnancyAnswer' in answers ? pregnancy : medicine)) return; // nothing to take back
    const lifts = removes && 'pregnancyAnswer' in answers && isCoachingSetUp(userProfile);
    appAlert(
      removes ? BODY_ANSWER_COPY.clearTitle : BODY_ANSWER_COPY.saveTitle,
      removes ? [BODY_ANSWER_COPY.clearBody, lifts ? BODY_ANSWER_COPY.liftBody : null].filter(Boolean).join(' ') : BODY_ANSWER_COPY.saveBody,
      [
        { text: BODY_ANSWER_COPY.cancel, style: 'cancel' },
        { text: BODY_ANSWER_COPY.save, onPress: () => { saveBodyAnswer(answers, lifts); } },
      ],
    );
  }
  async function saveBodyAnswer(answers, lifts) {
    try {
      // Taking the answer back never resumes an old cut: the goal goes to maintenance while the hold still stands, and the
      // person chooses one again.
      if (lifts) {
        const held = useAppStore.getState().userProfile;
        await saveGoalPhase({
          user, userProfile: held, selectedPhase: 'maintain', proteinApproach: await currentProteinApproach(user.id, held),
          saveLocalProfile, notify: (text, options) => toast.show(text, options),
        });
      }
      const current = useAppStore.getState().userProfile;
      if (!current) throw new Error('no profile to save on');
      await saveLocalProfile(user.id, withBodyAnswers(current, answers, Date.now()));
    } catch (_) {
      toast.show(BODY_ANSWER_COPY.notSaved, { variant: 'error' });
      return;
    }
    if (!('pregnancyAnswer' in answers)) return;
    noteTargetInputsChanged(user.id);
    // eslint-disable-next-line global-require
    try { require('../lib/notifications/scheduler').relayWeighInFromPrefs().catch(() => {}); } catch (_) { /* the next launch lays them */ }
  }

  async function toggleCycleTracking(value) {
    haptics.selection();
    await setCycleTracking(value);
    setCycleEnabled(value);
  }

  // D2 (founder decision 2026-07-03, Option A): the readiness ask before each
  // session. ON asks; OFF starts sessions immediately with no readiness
  // signal, so session adjustments never fire (absent input is never filled
  // in). Stored inverted ('@volyume_intent_prompt_off') because asking is the
  // default.
  const [readinessAsk, setReadinessAsk] = useState(true);
  async function toggleReadinessAsk(value) {
    haptics.selection();
    setReadinessAsk(value);
    try {
      // C14 job 2: turning the ask back ON deletes the key, and a delete
      // that only happens locally is undone by the next pull - the cloud
      // still holds 'true', so the prompt silently switches itself off
      // again. deleteUserPref tombstones the cloud copy too.
      if (value) await deleteUserPref(user?.id, '@volyume_intent_prompt_off');
      else await setUserPref(user?.id, '@volyume_intent_prompt_off', 'true');
    } catch (_) { /* the Home start path re-reads each session */ }
  }

  useFocusEffect(
    useCallback(() => {
      getWellbeingMode().then(m => setCalmEnabled(m === 'calm'));
      getCycleTracking().then(setCycleEnabled).catch(() => {});
      AsyncStorage.getItem('@volyume_intent_prompt_off')
        .then(v => setReadinessAsk(v !== 'true')).catch(() => {});
      if (user?.id) getUserBodyProfile(user.id).then(p => setBioSex(p?.sex ?? null)).catch(() => {});
    }, [user?.id]),
  );

  // CP-10 stage 3: live theme (src/hooks/useTheme.js). `live` is the shared
  // settingsStyles override (SettingsPrimitives.js).
  const t = useTheme();
  const live = useSettingsStyles();
  const narrow = useWindowDimensions().width < 400;

  return (
    <SettingsPage title="Coaching" scrollRef={scrollRef}>
      {/* Design audit r13 V-111: no heading over a panel whose first row carries the same words as its label. */}
      <View style={[settingsStyles.section, live.section]}>
        {/* W-3 / W-4 (D96, wording only): the row was described in nine
            words for a mode that changes behaviour on a dozen surfaces, and
            "coaching never pushes for more WHILE IT'S ON" invited exactly
            the inference the Phase 4 question asks about - that the safety
            rules differ between modes. They do not: the calorie floors, the
            FFM floor, the rapid-loss gate and the ED-flag suppressions are
            mode-blind and tier-blind (proGate.js, CLAUDE.md Section 2). Two
            consequence clauses and one true statement about existing
            behaviour. No gate, no threshold, no detector text, and no
            detector mechanics exposed. */}
        <SettingRow
          icon="heart-outline"
          label="Calmer coaching"
          sub={CALM_INTRO}
          showArrow={false}
          rightElement={
            <Switch
              value={calmEnabled}
              onValueChange={toggleCalmMode}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={calmEnabled ? t.colors.primary : t.colors.textMuted}
            />
          }
        />
        {/* F-087: what calm mode changes, as separate sentences under the
            switch instead of six bullets run into one paragraph. */}
        {/* The safety line stays visible whether the list is open or not. */}
        <View style={styles.calmSafety} testID="calm-safety-line">
          <Type role="detail" tone="muted">{calmFactLines()[calmFactLines().length - 1]}</Type>
        </View>
        <View style={styles.calmCollapsible}>
          <CollapsibleSection
            inPanel
            title="What calmer coaching changes"
            open={calmFactsOpen}
            onToggle={() => setCalmFactsOpen(v => !v)}
          >
            <View style={styles.calmFacts} testID="calm-facts">
              {calmFactLines().slice(0, -1).map((line, i) => (
                <Type
                  key={line}
                  role="detail"
                  tone="muted"
                  style={i > 0 ? styles.calmFactItem : undefined}
                >
                  {i > 0 ? `\u2022 ${line}` : line}
                </Type>
              ))}
            </View>
          </CollapsibleSection>
        </View>
        {ASK_COACH_ENABLED ? (
          <SettingsChoice label="Coach's voice" sub={optionSub(voiceOptions, voiceShown)} testID="coach-voice">
            <ChipRow
              accessibilityLabel="Coach's voice"
              options={voiceOptions.map(({ key, label }) => ({ value: key, label, accessibilityLabel: `Coach's voice ${label}` }))}
              value={voiceShown}
              onChange={setVoice}
              columns={narrow ? 1 : undefined}
            />
          </SettingsChoice>
        ) : null}
        {ASK_COACH_ENABLED ? (
          <SettingRow
            icon="text-outline"
            label={WORDS_ROW_LABEL}
            sub={WORDS_ROW_SUB}
            showArrow={false}
            rightElement={
              <Switch
                value={wordsOn}
                onValueChange={toggleWords}
                accessibilityLabel={WORDS_ROW_LABEL}
              />
            }
          />
        ) : null}
      </View>
      <SectionHeader title="Workout readiness" />
      <View style={[settingsStyles.section, live.section]}>
        <SettingRow
          icon={ICON_MEANING.readiness}
          label="Questions before a workout"
          sub={readinessAsk
            // Volyume is fully free (founder ruling): session adjustment
            // from these answers (ActiveWorkoutScreen readinessTweak)
            // applies to everyone, so the ON copy always names it.
            // C10D: the ON copy names the DIRECTION, matching the
            // pre-session sheet: poor recovery can ease the session, and a
            // good answer never adds work above the plan.
            ? 'Asks how you are feeling before each workout. Poor sleep or heavy soreness can ease that workout; answering well never adds work above the plan.'
            // RC-4 (D96, Review C): the off state names its SECOND
            // consequence too - these answers are the block ledger's main
            // recovery evidence, so leaving them off keeps next-block set
            // targets where they are. Stated once, on the control that
            // causes it, never as a nag.
            // C10D: "Sessions start straight away" described the UI
            // consequence but not the behavioural one - turning this off
            // removes the input used to EASE a session after poor
            // recovery. Both consequences are now named.
            : 'Workouts start straight away. When coaching is active that also means no readiness answers to ease a workout after poor recovery, and your next block\'s set targets stay where they are rather than moving based on what the block showed.'}
          showArrow={false}
          rightElement={
            <Switch
              value={readinessAsk}
              onValueChange={toggleReadinessAsk}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={readinessAsk ? t.colors.primary : t.colors.textMuted}
            />
          }
        />
      </View>
      <SectionHeader title="Your body" />
      <View style={[settingsStyles.section, live.section]}>
        {/* An answer already given is always shown, whatever sex is recorded, so it can be taken back. */}
        {userProfile && ((bioSex ?? userProfile.sex) !== 'male' || pregnancy) ? (
          <SettingsChoice
            label={BODY_ANSWER_COPY.pregnancyLabel}
            sub={pregnancy ? `${BODY_ANSWER_COPY.pregnancySub} ${BODY_ANSWER_COPY.pregnancySignpost}` : BODY_ANSWER_COPY.pregnancySub}
            testID="pregnancy-answer"
          >
            <ChipRow
              accessibilityLabel={BODY_ANSWER_COPY.pregnancyLabel}
              options={BODY_ANSWER_COPY.pregnancyOptions.map((o) => ({ ...o, accessibilityLabel: `${BODY_ANSWER_COPY.pregnancyLabel}: ${o.label}` }))}
              value={pregnancy ?? 'none'}
              onChange={(v) => { answerBody({ pregnancyAnswer: v === 'none' ? null : v }); }}
              columns={narrow ? 1 : undefined}
            />
          </SettingsChoice>
        ) : null}
        <SettingRow
          icon="medkit-outline"
          label={BODY_ANSWER_COPY.medicineLabel}
          sub={medicine && pregnancy ? BODY_ANSWER_COPY.bothSignpost : BODY_ANSWER_COPY.medicineSub}
          showArrow={false}
          rightElement={
            <Switch
              value={medicine}
              disabled={!userProfile}
              onValueChange={(v) => { answerBody({ weightLossMedicine: v }); }}
              accessibilityLabel={BODY_ANSWER_COPY.medicineLabel}
            />
          }
        />
      </View>
      <SectionHeader title="Coaching preferences" />
      <View onLayout={markPlace('panel')} style={[settingsStyles.section, live.section]}>
        {/* C1: coaching tone register. Same facts, same decisions, same
            honesty rules in every tone; only the prose shape changes.
            Safety copy is identical whatever is chosen. F-087: plain option
            names, and the chosen one's sentence said once, under the label. */}
        <SettingsChoice label="Coaching tone" sub={optionSub(COACH_TONE_OPTIONS, coachTone)}>
          {/* Design audit r8 V-111: three equal chips on one line, not two and an orphan. */}
          <ChipRow
            accessibilityLabel="Coaching tone"
            options={COACH_TONE_OPTIONS.map(({ key, label }) => ({ value: key, label, accessibilityLabel: `Coaching tone ${label}` }))}
            value={coachTone}
            onChange={setTone}
            // Design audit r13 R2: "Explain more" and "Keep it short" do not fit a third of a 360 row on one line, so a narrow phone stacks them one to a line.
            columns={narrow ? 1 : undefined}
          />
        </SettingsChoice>
        {/* Ultimate-Audit item 11: autonomy (apply-control). Every mode
            shows the same decision and reason; only who confirms it
            differs. A safety hold (deload, poor recovery, safety hold,
            FFM floor, ED flag, rapid loss, calm mode) always forces
            confirm-first, whatever mode is chosen (D16). LOC-876 F-121:
            nothing applies without a tap, so the choices are two. */}
        <SettingsChoice label="Who applies changes" sub={optionSub(COACH_AUTONOMY_OPTIONS, autonomyChoiceKey(coachAutonomy))}>
          <ScalePicker
            accessibilityLabel="Who applies changes"
            options={COACH_AUTONOMY_OPTIONS.map(({ key, label }) => ({ value: key, label, accessibilityLabel: `Autonomy ${label}` }))}
            value={autonomyChoiceKey(coachAutonomy)}
            onChange={setAutonomy}
          />
        </SettingsChoice>
        {/* C2: the opt-in science layer. Off by default; everything stays
            plain English. On adds the technical term in brackets after the
            plain one on the coach's explanation surfaces. */}
        {/* F-037 (LOC-870): plain names for the two technical labels
            ("Show the science", "Cycle tracking"). Search still finds them by
            the old words (settingsSearchIndex.js). */}
        <SettingRow
          icon="flask-outline"
          label="Show reasons"
          // RC-5 (D96, Review C): the old sub promised plural "terms"
          // on plural "explanations"; the layer's one live mapping is
          // the weight-trend term. Say what it does. (No live coach
          // sentence states a "weekly target range" today, so the
          // doc-example MEV/MRV pair has nothing to attach to; wiring
          // it stays recorded in the register for the day one does.)
          sub="Adds the technical name in brackets where your coach reports your weight trend. Everything else stays in plain English."
          showArrow={false}
          rightElement={
            <Switch
              value={showScience}
              onValueChange={toggleScience}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={showScience ? t.colors.primary : t.colors.textMuted}
            />
          }
        />
        {/* D94 (Campaign 3, F10): cycle tracking's only consumer is the
            weekly check-in, which everyone now has (Volyume is fully
            free); the sex gate is unchanged (Article 9 surface). */}
        {bioSex === 'female' && (
          <SettingRow
            icon="calendar-outline"
            label="Menstrual cycle in coaching"
            sub="Adds an optional weekly check-in question so your coach can steady targets around your period."
            showArrow={false}
            rightElement={
              <Switch
                value={cycleEnabled}
                onValueChange={toggleCycleTracking}
                trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
                thumbColor={cycleEnabled ? t.colors.primary : t.colors.textMuted}
              />
            }
          />
        )}
        {pauseRowAvailable(userProfile) && (
          <View onLayout={markPlace('pause')}>
            <SettingRow
              icon="pause"
              label={PAUSE_COPY.rowLabel}
              sub={pause.flagged && pause.standsDownFor ? `${PAUSE_COPY.rowSub} ${PAUSE_COPY.rowStandsDown}` : `${isCutPhase(userProfile?.goalPhase) ? PAUSE_COPY.rowSubCut : PAUSE_COPY.rowSub} ${PAUSE_COPY.rowSubEnd}`}
              showArrow={false}
              rightElement={
                <Switch
                  value={pause.flagged}
                  onValueChange={(v) => { setPaused(v); }}
                  accessibilityLabel={PAUSE_COPY.rowLabel}
                />
              }
            />
          </View>
        )}
      </View>
    </SettingsPage>
  );
}

const S = redesignTokens.space;

const styles = StyleSheet.create({
  // F-087: the calm-mode facts sit under the switch row inside the panel.
  calmFacts: { paddingBottom: S.md, gap: S.xs },
  calmFactItem: { paddingLeft: S.xs },
  // The section pays the row inset itself (the rows above carry their own), so the title and rule line up with them.
  calmCollapsible: { paddingHorizontal: S.lg },
  calmSafety: { paddingHorizontal: S.lg, paddingBottom: S.md },
});
