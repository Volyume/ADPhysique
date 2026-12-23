import { useState } from 'react';
import { StyleSheet } from 'react-native';
import Text from '../components/Text';
import { colors, spacing, type, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { SettingsPage } from '../components/SettingsPrimitives';
import CollapsibleSection from '../components/CollapsibleSection';
import Card from '../components/Card';

// CP-9 (design-usability audit 2026-07-09, coverage-06-competitive-hps.md;
// ruled D16 in docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md):
// "Help & FAQ" was entirely missing from Settings > About - no FAQ, no help
// path, while every competitor (Hevy, MyFitnessPal, Cronometer) carries one.
// This is a static, offline, copy-only trust surface, the same idiom as
// MethodologyScreen: no data dependencies, no personalised state, so it
// renders identically for every user. Every answer is written tier-neutral
// (it never describes a Pro feature as something the reader already has),
// since Help must stay reachable from Free.
//
// Every claim in FAQS is verified against the live code before being
// written; see the FAQ build notes for the file/line checked per entry.
// Reuses the app's existing collapsible idiom (CollapsibleSection, lifted
// out of MethodologyScreen) rather than inventing a new one. Multiple
// entries can be open at once, matching MethodologyScreen's openKeys shape.
export const FAQS = [
  {
    key: 'first-plan',
    q: 'How do I get my first training plan?',
    a: 'Answer a few quick questions about your experience, training days, equipment and goal, and Volyume builds a starting plan for you. If you would rather build your own from scratch, use the Plan Library or the manual builder instead. Either way, you can start logging straight away.',
  },
  {
    key: 'log-workout',
    q: 'How do I log a workout?',
    a: 'Start a workout from Today, then log each set as you go: weight, reps, and done. You can tap any logged set afterwards to edit or delete it, so a mistyped number is never stuck. Your personal records and progress stats update automatically from what you log.',
  },
  {
    key: 'rest-timer',
    q: 'How does the rest timer work?',
    a: 'The rest timer starts on its own after you log a set, counting down to your chosen rest period. You can adjust it by 15 seconds either way or skip it outright. Set your own default rest time, and switch auto-start on or off, from Settings > Workout.',
  },
  {
    key: 'weekly-coach',
    q: 'How does Precision Coaching decide what changes each week?',
    a: 'Precision Coaching follows clear, fixed rules, never a guess. Each week it reads your logged training, your weight trend, your food data if you use the food diary, and your weekly check-in answers. Then it decides what should change and what should stay the same, and explains why. A week with no change is still Precision Coaching at work. "How Precision Coaching works" has the full explanation, and you can reach it from any coaching decision.',
  },
  {
    key: 'food-diary',
    q: 'How do I use the food diary, and mark meals as eaten?',
    a: "Log food by searching, scanning a barcode, or adding your own foods and meals. If you have built a meal plan, tick each planned meal off as you eat it, or mark everything eaten at once from the bottom of the day. Either way works; pick whichever fits how your day goes.",
  },
  {
    key: 'dietary-needs',
    q: 'Can Volyume work around allergies or foods I want to avoid?',
    a: 'Yes. Set your diet type and the FSA allergen categories you need to avoid in Settings > Dietary needs, and every suggestion respects them. If a specific food keeps turning up in a meal plan you do not want, choose "don\'t suggest it" on it directly, and it is left out from then on. The food stays in your search and your diary; only the suggestions change.',
  },
  {
    key: 'barcode-scan',
    q: 'How does barcode and label scanning work?',
    a: "Point the camera at a barcode to look it up automatically, or scan a nutrition label when there is no barcode or the lookup misses. A miss on the barcode scan hands you straight into the label scan with the barcode already filled in, so you are not starting over.",
  },
  {
    key: 'photo-privacy',
    q: 'Are my progress photos private?',
    // C6 T-16 (D97-24): privacy AND its consequence, stated together -
    // the old answer framed local-only purely as a privacy property, and
    // nothing anywhere warned that the photo files do not come back after
    // a reinstall or a new phone.
    a: "Yes. Progress photos are private on this device: they are never uploaded anywhere. Because of that, the image files do not come back after a reinstall or on a new phone; everything else syncs, photos stay where they were taken. To take them with you, use \"Back up your data to a file\" in Settings > Your data. It saves your data, progress photos, scan scores and workout videos to a folder you choose. The photos and videos are saved as ordinary files, so keep the folder somewhere private. On a new phone, copy the whole folder across, then use \"Restore from backup\".",
  },
  {
    key: 'data-privacy',
    q: 'Where is my data stored, and can I export or back it up?',
    a: 'Your data lives on your device first, and syncs to a European (Dublin) server so it follows you across devices. The one exception is progress photo and scan image files, which stay only on this device. From Settings > Your data you can export everything as a CSV, create a full backup file, or restore a safety snapshot from before a recent app update.',
  },
  {
    key: 'delete-account',
    q: 'How do I delete my account?',
    a: 'Go to Settings > Account > Delete account. This permanently removes your account and app data, both on your device and in the cloud, and cannot be undone.',
  },
  {
    key: 'notifications',
    q: 'How do notifications and quiet hours work?',
    a: 'Volyume can remind you about training, meals and weekly check-ins; choose what you want from Settings > Reminders. Quiet hours set a window where none of these land, whatever else is due.',
  },
  {
    key: 'widgets',
    q: 'Are there home screen widgets?',
    a: 'Yes, on Android: two home screen widgets, your next workout and this week\'s consistency. Open Settings, then Home screen widget, for the steps. iOS widgets are not available yet.',
  },
  {
    key: 'app-lock',
    q: 'Can I lock the app with Face ID or a fingerprint?',
    a: "Yes, if you want an extra layer on a shared or borrowed phone. Turn on App lock in Settings > Privacy and legal and Volyume asks for your device's Face ID, fingerprint or passcode every time you open it or return to it. It is off by default and needs a biometric or passcode already set up on your device.",
  },
  {
    key: 'calmer-coaching',
    q: 'Can I make the coaching feel gentler?',
    a: 'Yes. Turn on Calmer coaching in Settings > Coaching for quieter progress prompts and coaching that never pushes for more while it is on. It sits alongside the safety checks Precision Coaching always runs for everyone, and you can turn it off again any time.',
  },
];

export default function SettingsFaqScreen() {
  const [openKeys, setOpenKeys] = useState({});
  const toggle = (key) => setOpenKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  // CP-10 batch F (2026-07-11): live theme (src/hooks/useTheme.js). This
  // screen renders its FAQ list via .map() inside a plain ScrollView
  // (SettingsPage's own chrome, no FlatList/FlashList/SectionList), so an
  // unmemoised call matches AddCustomFoodScreen's/MealPlanScreen's own
  // precedent (batch D/E).
  const t = useTheme();
  const live = buildLiveStyles(t);

  return (
    <SettingsPage title="Help and FAQ">
      <Text style={[styles.intro, live.intro]}>
        Answers to what people ask most. Nothing here needs a connection.
      </Text>
      {/* Design audit 2026-12-19 (#95): the same accordion as How your coach decides, so it sits in the same filled
          panel with the panel's own hairlines, not as bare rows on the page. */}
      <Card padding="none" style={styles.panel}>
        {FAQS.map((item, i) => (
          <CollapsibleSection
            key={item.key}
            first={i === 0}
            inPanel
            title={item.q}
            body={item.a}
            open={!!openKeys[item.key]}
            onToggle={() => toggle(item.key)}
          />
        ))}
      </Card>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  intro: { ...type.body, color: colors.textPrimary, marginBottom: spacing.md },
  panel: { paddingHorizontal: redesignTokens.space.lg },
});

// CP-10 batch F (2026-07-11): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values. `panel`
// is a pure layout key (padding only, no colour) and is correctly omitted -- there
// is nothing to unfreeze for it. Same pattern as AddCustomFoodScreen.js's
// buildLiveStyles (batch D).
function buildLiveStyles(t) {
  return {
    intro: { ...t.type.body, color: t.colors.textPrimary },
  };
}
