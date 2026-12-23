import { useState, useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../components/Text';
import Type from '../components/Type';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/useAppStore';
import { colors, spacing, radius, type } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { SettingsPage, SettingRow, SectionHeader, settingsStyles, useSettingsStyles } from '../components/SettingsPrimitives';
import TextField from '../components/TextField';
import FieldError from '../components/FieldError';
import { usesImperialHeight } from '../lib/units';
import ChipRow from '../components/ChipRow';
import HeightFeetInchesField from '../components/HeightFeetInchesField';
import AgeYearsField from '../components/AgeYearsField';
import ProfileAvatarPicker from '../components/ProfileAvatarPicker';
import { appAlert } from '../components/AppAlert';
import { isApplePrivateRelayEmail } from '../lib/appleIdentity';
import { getUserBodyProfile, saveUserBodyProfile } from '../lib/database';
import { ageYearsFromDateOfBirth, dateOfBirthFromAgeYears } from '../lib/profileAge';
import { logError } from '../lib/errorLog';
import * as haptics from '../lib/haptics';
import { useToast } from '../components/Toast';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import { SENSITIVE_NOTES } from '../lib/sensitiveFieldNotes';

// AC-08 (Codex adversarial audit, 2026-07-12): height/age feed BMR and
// calorie-floor maths same as weight/body fat, but saveHeight/saveAge below
// used to only guard falsy/zero, so a mistyped 900cm height or a 3-year-old
// age would persist unchecked. bodyMetricValidate.js doesn't export height/
// age bounds (it only covers weight/body-fat/circumference), so these two
// realistic-human ranges are defined locally, generous on purpose like that
// module's own bounds, matching the brief's fallback figures.
const HEIGHT_MIN_CM = 100;
const HEIGHT_MAX_CM = 250;
const AGE_MIN_YEARS = 13;
const AGE_MAX_YEARS = 100;

// Diet is edited in Dietary needs only (F-046, LOC-870): Profile used to carry a
// second copy of the diet chips, with a different layout. It now shows one row
// with the current diet that opens Dietary needs. The labels are the same ones
// DietaryPreferencesEditor uses, so a pescatarian reads Pescatarian here (the
// Campaign 3 finding #2 defect was a 3-option list that showed nothing selected
// for that diet).
const DIET_LABELS = {
  omnivore: 'Omnivore',
  pescatarian: 'Pescatarian',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
};

// F-043: height can be typed in cm as well as feet and inches. Both are saved
// as cm; this is only the unit on screen.
const HEIGHT_MODES = [
  { value: 'ftin', label: 'ft + in' },
  { value: 'cm', label: 'cm' },
];

const SEX_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];

// Profile: the handful of things the user types or picks about themselves, and
// their picture. D231 (app layout rework, 2026-10-22): the profile picture
// (photo from the phone, a Volyume avatar, or clear) moved here from the retired
// Athlete profile screen, on the same storage (avatarUri / avatarPreset on the
// stored profile).
export default function SettingsProfileScreen({ navigation }) {
  const { user, userProfile, saveLocalProfile, bodyWeightUnits } = useAppStore(
    useShallow(s => ({
      bodyWeightUnits: s.bodyWeightUnits,
      user: s.user,
      userProfile: s.userProfile,
      saveLocalProfile: s.saveLocalProfile,
    })),
  );
  const [editName, setEditName] = useState(userProfile?.firstName ?? '');
  const [sex, setSex] = useState(userProfile?.sex ?? null);
  // CP-8 (2026-07-09 UX audit, coverage-06-competitive-hps.md): height and
  // date of birth used to be editable in exactly one place, the Pro-only
  // Nutrition Targets form. A free user (or a Pro user just fixing a typo)
  // had no direct edit path anywhere in Settings. These two fields give
  // free-tier reachability, reusing the exact same input components,
  // validation and persistence shape the Pro form uses (heightFt/heightIn ->
  // heightCm via the same conversion, age -> date of birth via the same
  // lib/profileAge helpers onboarding already uses both ways).
  const [heightFt, setHeightFt] = useState('');
  const [heightIn, setHeightIn] = useState('');
  // F-043: the unit the height is typed in. Always saved as cm.
  const [heightMode, setHeightMode] = useState(() => (usesImperialHeight(bodyWeightUnits) ? 'ftin' : 'cm'));
  const [heightCmText, setHeightCmText] = useState('');
  const [age,      setAge]      = useState('');
  // What is stored for each typed field, as the field reads, so only a changed value says "Saved".
  const savedRef = useRef({ name: userProfile?.firstName ?? '', height: null, age: '' });
  const [heightError, setHeightError] = useState(null);
  const [ageError, setAgeError] = useState(null);
  const toast = useToast();
  // Only the initial inside the picture mark reads this. The e-mail fallback
  // is a nicety for people whose address carries their name. Apple's Hide My
  // Email gives a random token instead, so skip it and say Athlete.
  const displayName = userProfile?.firstName
    || (isApplePrivateRelayEmail(user?.email)
      ? null
      : user?.email?.split('@')[0]?.replace(/[^a-zA-Z]/g, ' ').trim())
    || 'Athlete';
  // CP-10 stage 3: live theme (src/hooks/useTheme.js). `live` is the shared
  // settingsStyles override (SettingsPrimitives.js); `liveText` covers this
  // screen's own colour/type-bearing style keys the same way.
  const t = useTheme();
  const live = useSettingsStyles();
  const SAVE_FAILED = 'That was not saved. Try again in a moment.';
  const liveText = {
    dietBlock: { borderBottomColor: t.colors.borderSubtle },
  };

  // Prefill from the same source NutritionTargetsScreen prefills from
  // (user_body_profile), using the identical heightCm -> ft/in and
  // dateOfBirth -> age conversions, so the two surfaces always agree.
  useEffect(() => {
    async function prefill() {
      if (!user?.id) return;
      try {
        const profile = await getUserBodyProfile(user.id).catch(() => null);
        if (profile?.heightCm) {
          const totalIn = Math.round(profile.heightCm / 2.54);
          setHeightFt(String(Math.floor(totalIn / 12)));
          setHeightIn(String(totalIn % 12));
          setHeightCmText(String(Math.round(profile.heightCm)));
          savedRef.current.height = Math.round(profile.heightCm);
        }
        if (profile?.dateOfBirth) {
          const ageNum = ageYearsFromDateOfBirth(profile.dateOfBirth);
          if (ageNum > 0 && ageNum < 100) {
            setAge(String(ageNum));
            savedRef.current.age = String(ageNum);
          }
        }
      } catch (_) {}
    }
    prefill();
  }, [user?.id]);

  // Height feeds BMR/calorie targets same as sex, but unlike sex (a discrete
  // either/or tap) it's free text entry, so save on blur rather than behind
  // a confirmation dialog, matching the first-name field above. Validation
  // mirrors NutritionTargetsScreen's handleCalculate exactly: ft*30.48 +
  // in*2.54, blank/zero is not persisted. Persists to BOTH the profile (used
  // by blockAdvisor's masters check and the progress-photos fallback) and
  // the body profile (the engine's source, and what Nutrition Targets
  // prefills from), merging into the existing body-profile row so sex/DOB
  // are preserved.
  async function saveHeight(ft, inches) {
    const ftNum = parseInt(ft, 10) || 0;
    const inNum = parseDecimalInput(inches) || 0;
    await persistHeight(ftNum * 30.48 + inNum * 2.54);
  }

  // F-043: the same save from the cm field. parseDecimalInput reads a comma
  // decimal on a comma-locale phone; blank is not saved; the same 100-250 check.
  async function saveHeightCm(cmText) {
    await persistHeight(parseDecimalInput(cmText) || 0);
  }

  async function persistHeight(heightCm) {
    if (!user?.id) return;
    if (!heightCm) return;
    // AC-08: reject an out-of-range height rather than persisting it. This
    // feeds BMR/calorie-floor maths same as weight, so a mistyped figure
    // must never reach saveUserBodyProfile.
    if (heightCm < HEIGHT_MIN_CM || heightCm > HEIGHT_MAX_CM) {
      setHeightError('That height looks off. Enter a realistic figure.');
      toast.show('That height looks off. Enter a realistic figure and try again.', { variant: 'error' });
      return;
    }
    setHeightError(null);
    try {
      await saveLocalProfile(user.id, { ...(userProfile || {}), heightCm });
      const existing = await getUserBodyProfile(user.id).catch(() => null);
      await saveUserBodyProfile(user.id, { ...(existing || {}), heightCm });
      if (savedRef.current.height !== Math.round(heightCm)) {
        savedRef.current.height = Math.round(heightCm);
        toast.show('Saved.', { variant: 'success' });
      }
    } catch (e) {
      logError('SettingsProfile.saveHeight', e, {});
      toast.show(SAVE_FAILED, { variant: 'error' });
    }
  }

  // Switching the unit carries what is typed across, and saves nothing: the
  // save is still on blur of the field the person types in.
  function switchHeightMode(mode) {
    if (mode === heightMode) return;
    haptics.selection();
    if (mode === 'cm') {
      const cm = (parseInt(heightFt, 10) || 0) * 30.48 + (parseDecimalInput(heightIn) || 0) * 2.54;
      if (cm) setHeightCmText(String(Math.round(cm)));
    } else {
      const cm = parseDecimalInput(heightCmText) || 0;
      if (cm) {
        const totalIn = Math.round(cm / 2.54);
        setHeightFt(String(Math.floor(totalIn / 12)));
        setHeightIn(String(totalIn % 12));
      }
    }
    setHeightMode(mode);
  }

  // Date of birth is captured as age everywhere in the app (there is no date
  // picker), converted with the same lib/profileAge helpers onboarding uses.
  // Same save-on-blur shape as height, same dual-write (profile + body
  // profile) as changeSex below.
  async function saveAge(ageStr) {
    if (!user?.id) return;
    const ageNum = parseInt(ageStr, 10);
    if (!ageNum) return;
    // AC-08: reject an out-of-range age rather than persisting it. Age feeds
    // BMR/calorie-floor maths same as weight, so a mistyped figure must never
    // reach saveUserBodyProfile.
    if (ageNum < AGE_MIN_YEARS || ageNum > AGE_MAX_YEARS) {
      setAgeError('That age looks off. Enter a realistic figure.');
      toast.show('That age looks off. Enter a realistic figure and try again.', { variant: 'error' });
      return;
    }
    setAgeError(null);
    const dateOfBirth = dateOfBirthFromAgeYears(ageNum);
    try {
      await saveLocalProfile(user.id, { ...(userProfile || {}), age: ageNum });
      const existing = await getUserBodyProfile(user.id).catch(() => null);
      await saveUserBodyProfile(user.id, { ...(existing || {}), dateOfBirth });
      if (savedRef.current.age !== String(ageNum)) {
        savedRef.current.age = String(ageNum);
        toast.show('Saved.', { variant: 'success' });
      }
    } catch (e) {
      logError('SettingsProfile.saveAge', e, {});
      toast.show(SAVE_FAILED, { variant: 'error' });
    }
  }

  // Changing sex moves the ED calorie floor + BMR. Persist to BOTH the profile
  // (for sync via users_profile) and the body profile (the engine's source),
  // merging into the existing body-profile row so height/DOB are preserved
  // (saveUserBodyProfile writes the whole row). Targets are not recomputed here:
  // per founder direction the next weekly check-in picks up the new sex.
  async function changeSex(value) {
    if (!user?.id || (value !== 'male' && value !== 'female')) return;
    haptics.selection();
    const previous = sex;
    setSex(value);
    try {
      await saveLocalProfile(user.id, { ...(userProfile || {}), sex: value });
      const existing = await getUserBodyProfile(user.id).catch(() => null);
      await saveUserBodyProfile(user.id, { ...(existing || {}), sex: value });
    } catch (e) {
      setSex(previous);
      logError('SettingsProfile.changeSex', e, {});
      toast.show(SAVE_FAILED, { variant: 'error' });
    }
  }

  function requestSexChange(value) {
    if (value === sex) return;
    const label = SEX_OPTIONS.find((opt) => opt.value === value)?.label || value;
    appAlert(
      'Change biological sex?',
      `Set biological sex to ${label}. This affects your daily calorie estimate, your minimum calories and your future nutrition targets. Your current targets are not recalculated until the next weekly check-in.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Update', onPress: () => changeSex(value) },
      ],
    );
  }

  async function saveName() {
    const name = editName.trim();
    if (!user?.id) return;
    try {
      await saveLocalProfile(user.id, { ...(userProfile || {}), firstName: name || undefined });
      if (savedRef.current.name !== name) {
        savedRef.current.name = name;
        toast.show('Saved.', { variant: 'success' });
      }
    } catch (e) {
      logError('SettingsProfile.saveName', e, {});
      toast.show(SAVE_FAILED, { variant: 'error' });
    }
  }

  // Leaving with the keyboard up never blurs the field, so a typed value that is not stored yet is saved on the way out.
  const flushRef = useRef(null);
  flushRef.current = () => {
    if (editName.trim() !== savedRef.current.name) saveName();
    const typedCm = heightMode === 'cm'
      ? parseDecimalInput(heightCmText) || 0
      : (parseInt(heightFt, 10) || 0) * 30.48 + (parseDecimalInput(heightIn) || 0) * 2.54;
    // The fields show whole inches or centimetres, so an untouched one reads within 2 cm of the stored height.
    if (typedCm && Math.abs(typedCm - (savedRef.current.height ?? 0)) >= 2) persistHeight(typedCm);
    if (age && age !== savedRef.current.age) saveAge(age);
  };
  useEffect(() => navigation?.addListener?.('beforeRemove', () => flushRef.current()), [navigation]);

  const diet = userProfile?.dietPreference ?? 'omnivore';
  const dietLabel = DIET_LABELS[diet] || diet;

  return (
    <SettingsPage title="Profile" keepTapsWithKeyboard>
      <View style={[settingsStyles.section, live.section]}>
        <ProfileAvatarPicker
          userId={user?.id}
          userProfile={userProfile}
          saveLocalProfile={saveLocalProfile}
          displayName={displayName}
        />
        <View style={styles.nameRow}>
          {/* F-043: a visible label, not only the placeholder (which vanishes
              once a name is typed). The accessible name still reads "first name". */}
          <TextField
            containerStyle={styles.nameField}
            label="First name"
            value={editName}
            onChangeText={setEditName}
            placeholder="Your first name"
            placeholderTextColor={t.colors.textMuted}
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            accessibilityLabel="Your first name"
            onBlur={saveName}
          />
        </View>
        {/* Gym weight units, body weight units, and bar weight rows
            removed at user request. UK defaults: gym + bar = kg;
            body weight units come from onboarding (the morning-weight
            setup screen). The store still holds these values; they
            just aren't user-editable from Settings any more. */}
        <View style={[styles.dietBlock, liveText.dietBlock]}>
          <View style={styles.dietHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[settingsStyles.settingLabel, live.settingLabel]}>Biological sex</Text>
              <Text style={[settingsStyles.settingSub, live.settingSub]}>Used for calorie floors and nutrition targets. Changes apply on your next weekly check-in.</Text>
            </View>
          </View>
          <ChipRow
            options={SEX_OPTIONS.map((opt) => ({ ...opt, accessibilityLabel: `Biological sex ${opt.label}` }))}
            value={sex}
            onChange={requestSexChange}
            accessibilityLabel="Biological sex"
          />
        </View>
        <View style={[styles.dietBlock, liveText.dietBlock]}>
          <View style={styles.dietHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[settingsStyles.settingLabel, live.settingLabel]}>Height</Text>
              <Text style={[settingsStyles.settingSub, live.settingSub]}>Used for calorie floors and nutrition targets.</Text>
            </View>
          </View>
          {/* F-043: ft + in or cm. Saved as cm either way. */}
          <ChipRow options={HEIGHT_MODES} value={heightMode} onChange={switchHeightMode} accessibilityLabel="Height unit" style={styles.heightSegment} />
          {heightMode === 'ftin' ? (
            <HeightFeetInchesField
              feet={heightFt}
              onChangeFeet={setHeightFt}
              onBlurFeet={() => saveHeight(heightFt, heightIn)}
              inches={heightIn}
              onChangeInches={setHeightIn}
              onBlurInches={() => saveHeight(heightFt, heightIn)}
            />
          ) : (
            <View style={styles.cmRow}>
              <TextField
                surface={t.colors.inputBg}
                fieldStyle={styles.cmField}
                inputStyle={styles.cmInput}
                placeholderTextColor={t.colors.textMuted}
                value={heightCmText}
                onChangeText={setHeightCmText}
                onBlur={() => saveHeightCm(heightCmText)}
                error={heightError}
                placeholder="178"
                keyboardType="decimal-pad"
                maxLength={5}
                accessibilityLabel="Height, centimetres"
                containerStyle={styles.cmFill}
                trailing={<Type role="detail" tone="muted">cm</Type>}
              />
            </View>
          )}
          {heightMode === 'ftin' ? <FieldError message={heightError} /> : null}
        </View>
        <View style={[styles.dietBlock, liveText.dietBlock]}>
          <View style={styles.dietHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[settingsStyles.settingLabel, live.settingLabel]}>Age</Text>
              <Text style={[settingsStyles.settingSub, live.settingSub]}>Enter your age. Used for calorie floors and nutrition targets.</Text>
            </View>
          </View>
          <AgeYearsField value={age} onChangeText={(v) => { setAgeError(null); setAge(v); }} onBlur={() => saveAge(age)} />
          <FieldError message={ageError} />
        </View>
        {/* F-043: the "who can see this" line, once, at the end of the
            personal-details panel. Sex and height share this exact sentence
            (SENSITIVE_NOTES, unmodified); age is saved the same way, as a
            date of birth in the same account. */}
        <Text style={[settingsStyles.settingSub, live.settingSub, styles.footnote]}>{SENSITIVE_NOTES.sex}</Text>
      </View>
      {/* F-046: diet is edited in Dietary needs only; this row shows it and
          opens that screen. */}
      <SectionHeader title="Food" />
      <View style={[settingsStyles.section, live.section]}>
        <SettingRow
          icon="nutrition-outline"
          label="Diet"
          sub={dietLabel}
          accessibilityLabel={`Diet: ${dietLabel}`}
          onPress={() => { haptics.selection(); navigation?.navigate?.('SettingsDietary'); }}
        />
      </View>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  // F-043: the one "who can see this" line, at the end of the panel.
  footnote: { padding: spacing.lg },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  nameField: { flex: 1 },
  dietBlock: {
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  dietHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginBottom: spacing.md,
  },
  // The ft + in | cm choice is the same ChipRow as Biological sex above it (design audit 2026-12-19, #90).
  heightSegment: { marginBottom: spacing.md },
  // The cm field matches HeightFeetInchesField's number fields.
  cmRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cmField: { borderRadius: radius.md },
  cmFill: { flex: 1 },
  cmInput: { ...type.body, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  // The unit inside the field, as Add custom food and the ft + in fields draw it (design audit 2026-12-19, #91).
});
