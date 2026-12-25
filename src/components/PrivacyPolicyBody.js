import { View, StyleSheet } from 'react-native';
import Text from './Text';
import { colors, spacing, type } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import Card from './Card';
import SectionHeader from './SectionHeader';

// The privacy policy text, on its own so two places can show it: the full
// PrivacyPolicyScreen (a route with its own header) and the AuthSheet's second
// page (F-027), which has to show the policy without leaving the sheet. The
// words are exactly what PrivacyPolicyScreen held; only where they live moved.
// The caller supplies the scroll area and the header.
const LAST_UPDATED = '25 December 2026';

export default function PrivacyPolicyBody() {
  // CP-10 batch F (2026-07-11): live theme (src/hooks/useTheme.js). This
  // body renders its sections via .map()-free static JSX (no FlatList/
  // FlashList/SectionList), so an unmemoised call matches AddCustomFoodScreen's
  // own precedent (batch D).
  const t = useTheme();
  const live = buildLiveStyles(t);
  return (
    <View>
      <Text style={[styles.updated, live.updated]}>Last updated {LAST_UPDATED}</Text>

      <Section title="What Volyume collects">
        <Body>
          Volyume collects information you provide directly: your name, email address, profile details,
          body measurements, workout logs, food diary entries, check-ins, training preferences, and the
          settings you choose. This data is used solely to run the app and give you personalised training
          and nutrition guidance.
        </Body>
        <Body>
          If you turn on tracker sync, Volyume reads the calories, protein, carbs and fat that MyFitnessPal or
          Cronometer saved in Apple Health or Health Connect on this phone, and each meal's name when the tracker
          sends one. It never writes there.
        </Body>
        <Body>
          If you use Progress Photos or Volyume Score analysis, the photo files stay on this device unless you choose
          to share or export them. The app may store local metadata and analysis outputs such as photo quality,
          result confidence, a rough range for how lean you look, Volyume Score and progress change. Volyume Score is a simple
          progress read, not a DEXA scan, diagnosis, medical assessment, or medical advice.
        </Body>
        <Body>
          If you record a short video of a set or of a workout, the video stays on this device. It is never
          uploaded, is not included in backups, and is deleted when you delete that workout or your account.
          To save space, a video is removed from this device after 7 days unless you tap Keep on it in Your
          videos; you can choose a longer time, or to keep every video, in Settings under Your data.
          The finished share image or video leaves the device only when you choose to share or save it.
        </Body>
        <Body>
          We do not sell your data. We do not share it with third parties for advertising purposes.
        </Body>
      </Section>

      <Section title="How your data is stored">
        <Body>
          Your data is stored locally on your device and, if you create an account, synchronised to our
          secure cloud storage in Dublin, Ireland, inside the European Union. All data in transit is
          encrypted. Your sign-in details are kept in your phone's secure encrypted storage.
        </Body>
        <Body>
          Cloudflare is used for putting some of your coach's notes into sentences (Ask your coach, the note on a
          finished workout, the weekly review, a plan change). It receives your coach's notes about your training
          and the question you tap. Never your name, email address, body weight, food or health data.
        </Body>
        <Body>
          One feature works differently. When the app puts some of your coach's notes into sentences, the request
          is handled by Cloudflare and may be processed outside the UK and EU. Cloudflare does not keep it after
          the answer is returned. You can switch this off in Settings under coaching ("Coach's words").
        </Body>
        <Body>
          Progress photo image files are device-local. Cloud-backed account data is locked to your
          account, so only you, and the team supporting your account when needed, can see it.
        </Body>
      </Section>

      <Section title="Nutrition and training information">
        <Body>
          Calorie targets, macro splits, and training guidance provided by Volyume are estimates based on
          established scientific principles. They are not medical advice. Always consult a qualified
          healthcare professional before making significant changes to your diet or exercise programme,
          particularly if you have a pre-existing medical condition.
        </Body>
      </Section>

      <Section title="Body metrics and sensitive data">
        <Body>
          Body weight, measurements, food logs, check-ins, eating-habits screening, progress photos and
          progress photo analysis outputs are treated as sensitive health data. They are never sold, never shared for
          advertising, and never used for third-party model training.
        </Body>
        <Body>
          If you tell Volyume in Settings that you are pregnant or have recently given birth, or that you take a
          prescribed weight-loss medicine, that answer is also sensitive health data. It is stored with your
          health data, synced to your account, and used only to keep your targets safe. You can remove it at
          any time in Settings.
        </Body>
        {/* FQ-5 item 3 (D96, founder-approved Option A): the calibration
            upload disclosed with its mechanism, so the anonymity claim is
            verifiable rather than asserted. The stored row carries no user
            id, photo, note or exact time; height and weight travel only as
            5-unit bands (progressScanCalibrationTelemetry.js). */}
        <Body>
          When you use photo analysis, Volyume sends one set of anonymous
          measurement numbers (body-shape ratios, with height and weight
          grouped into 5-unit bands) to improve scoring accuracy for every
          body type. These numbers are stored without your name, account,
          photo or exact time, and cannot be traced back to you. They are
          sent only if you have switched on Share usage data, and never while
          calm mode is on or a wellbeing flag is open.
        </Body>
      </Section>

      <Section title="Usage data">
        {/* Growth telemetry (migrate_200, review 2026-10-20): every sentence
            matches the build: counts and categories only, private screens
            reported as "Private", nothing before consent except slowness and
            failures, six months by server receipt time. */}
        <Body>
          Volyume keeps first-party usage data to see which features get used, where people get stuck and
          where the app is slow. It records which screens open and for how long, when something fails or takes
          too long, and counts of what happens in the app, such as how many sets a finished workout had or
          whether you logged food that day. It never includes the content: no weights, foods, amounts, notes,
          names or messages, and nothing about injuries and limitations or Volyume's wellbeing checks. It is
          tied to a pseudonymous account id, not your name.
        </Body>
        <Body>
          Usage data is off until you switch it on in Settings, and your choice follows your account. Until then
          nothing is recorded or sent. Once you switch it on, it is kept for six months and then deleted, and it is
          used only to improve the app.
        </Body>
        <Body>
          We do not use third-party analytics or tracking tools, and we do not
          build advertising profiles. The lawful basis is your consent, which you give by
          switching usage data on in Settings &gt; Privacy &amp; legal &gt; Share usage data.
          You can switch it off again at any time, and once off,
          nothing further is collected or sent. Crash and performance reports are sent through Sentry with
          known health, nutrition and photo fields scrubbed.
        </Body>
        {/* LOC-1024 (F-258): the in-app policy now says what the public policy table already says about
            food lookups. Same facts as lib/food/lookupDisclosure.js, which the search and scanner screens show. */}
        <Body>
          When you search for a food or scan a barcode and the food is not already on your phone, the words you
          typed or the barcode number are sent to Open Food Facts (a French association, servers in France) and, if
          that finds nothing, to USDA FoodData Central in the United States. Your name and account are not sent.
        </Body>
      </Section>

      {/* Founder order 2026-09-26 (register D194 addendum 2): workouts are
          shared to Community by default for every member, new and existing,
          and "We need that in the privacy policy also". Ruling of 17 October: nothing is posted
          automatically until the member has confirmed their first post. Every sentence here
          is checked against the code it describes: the session payload
          allow-list (posts.js buildSessionPayload), the ED/calm gate
          (ambient.js), the minor clamp and the public-link 404 for minors
          (community_upsert_profile, community-public), the three-reporter
          auto-hide (_community_auto_hide) and Leave Community
          (CommunityPrivacyScreen). */}
      <Section title="Community">
        <Body>
          Community is optional. Nothing you log is shown to other people unless you join it.
        </Body>
        <Body>
          When you join, you choose a handle and can add a display name, a short bio, your training styles and
          goal, and your area and gym. Your profile is public unless you set it to followers only, and you can
          hide your area and gym at any time. It also shows how many sessions you usually do a week, the lifts
          you focus on and your experience level, and you can hide any of these. You can choose to show more:
          the days and times you usually train, your age band, and your training consistency, such as how many
          sessions you have done this week.
        </Body>
        <Body>
          If you are 18 or over you can add a profile photo. It is cut to a small square on your phone, and
          details such as where it was taken are removed before it is sent. It is stored in the EU and shown
          only to signed-in people who can see your profile, never to anyone either of you has blocked and
          never on a public link. If someone reports you, our moderators can see it and remove it. You can
          change or remove it at any time. If you are under 18, or we do not have your date of birth, you cannot
          add a photo and you are not shown anyone else's.
        </Body>
        <Body>
          Your workouts are not posted on their own. Finished workouts are posted to Community automatically
          only after you turn the switch on yourself, or join with it on; until then nothing is posted. You can post
          a session yourself and choose who sees it. An automatic post shows the workout's name and date, how
          long it took, how many sets you did, the total weight you lifted, the exercises and how many sets you
          did of each, your best set and how many personal records you set, and up to three of those records are
          posted alongside it. It never includes your body weight, measurements, food diary, photos or check-ins. Everyone in
          Community can see these posts, except that if you are under 18 only your followers can. The switch
          is shown, already on, before you create your profile.
        </Body>
        <Body>
          You can stop sharing at any time by turning off "Share what I did" in Community, under Training
          profile, and you can remove what you have already shared at the same time. Automatic sharing also
          pauses on its own while calm mode is on, or while Volyume's safety check has paused your calorie
          changes.
        </Body>
        <Body>
          A post, profile or training plan shared with everyone can be opened from a link by people who do not
          use Volyume. Nothing from anyone under 18 is ever shown this way.
        </Body>
        <Body>
          You can also write posts, comment, give Respect, share training plans, join groups and message people
          you are connected with. Messages are private to the people in the conversation. If someone reports a
          message, our moderators can see it.
        </Body>
        <Body>
          If you tap "Use my location" in the gym finder, your phone's approximate location is used for that one
          search and then discarded. It is never stored. Community can send you notifications, for example when
          someone follows you, replies to you or messages you, and you can turn them off in Settings, under
          Notifications.
        </Body>
        <Body>
          You can block, mute and report people, posts, comments, plans, messages and groups. The Volyume team
          reviews reports, and a post, comment or plan reported by three different people is hidden
          automatically.
        </Body>
        <Body>
          You can leave Community at any time in Community, under Privacy. Leaving deletes your profile,
          photo, posts and follows; your training, plans and food diary are not touched. Deleting your account deletes
          everything you shared in Community too. Reports you made are kept for moderation, with your account
          removed from them. We use this data to run the Community features you choose to use, which is part of
          our agreement with you, and to keep Community safe, which is our legitimate interest.
        </Body>
      </Section>

      {/* Founder decision 2026-10-17: members get news emails unless they
          turn them off. Every sentence is checked against the spec
          (docs/member-email-2026-10-17/SPEC.md): the opt-out and the
          withholding under calm mode or an open safety flag are enforced
          server-side (member_email_audience), the sender is Resend in its
          Ireland region, and the rows cascade with the account. */}
      <Section title="News emails">
        <Body>
          Volyume emails members about new features, short surveys and a weekly summary. You get these
          emails unless you turn them off, and you can do that at any time in Settings, under Privacy and
          legal, or with the unsubscribe link in any email.
        </Body>
        <Body>
          No news emails are sent while Volyume's safety check has paused your calorie changes. We
          measure whether each news email is opened and which of its links are clicked.
        </Body>
        <Body>
          To choose who to email, the team can see the last day you opened the app, your app version and
          how many workouts you logged recently, never what was in them.
        </Body>
        <Body>
          We send them through Resend, which sends from Ireland and keeps its email records in the United States under the standard contract clauses. We keep your email address, your choice and
          when you made it, a log of the emails sent to you and any survey answers you give. All of it is
          deleted with your account.
        </Body>
      </Section>

      {/* Gym challenges (docs/gym-challenge-2026-10-19/SPEC.md, migrate_201,
          review round 1). Every sentence matches the build: opt-in and
          adults only, what the score reads (never amounts or weight), the
          gate, top-10 names to entrants only, the recorded draw, leaving,
          the draw record kept for checking, deletion with the account. */}
      <Section title="Gym challenges">
        <Body>
          A gym challenge is optional and runs at one gym for up to a month. You only take part if you join it
          yourself, and only adults can join.
        </Body>
        <Body>
          To score you, the challenge reads your training, your check-ins and Community posts, whether you
          logged food, whether you weighed in, and whether calm mode is on or Volyume's safety check has paused
          your calorie changes, so it never asks you to log food or weigh in at those times. It never reads what
          you ate or what you weigh.
        </Body>
        <Body>
          If you are in the top 10, the name you choose and your score are shown to the other people in that
          challenge. Nobody else sees them. Winners are picked by a recorded computer draw. If you win, we use
          your email address to tell you, and your name and county are published unless you object.
        </Body>
        <Body>
          You can leave a challenge at any time. After you leave, your records are not read for it again and you
          are taken off its board. We use this data with your explicit consent, which you give when you join.
          Completing a challenge with a final score of 50 or more earns free for life. Deleting your account deletes all of it,
          except the record of each prize draw, which is kept so the draw can be checked and no longer links to
          you once your account is gone.
        </Body>
      </Section>

      <Section title="Your rights">
        <Body>
          You can export your workouts, food diary and morning weights as one CSV file from Settings &gt; Your data &gt; Export everything (CSV).
          You can also create a JSON backup of app database records, including workout, nutrition, body
          metric, progress photo metadata and Volyume Score analysis metadata. The same Back up action also
          copies your progress photos and workout videos into the folder you choose, so you can restore them. Those
          copies are ordinary files in that folder, so keep it somewhere private.
        </Body>
        <Body>
          You can permanently delete your account from Settings &gt; Account &gt; Delete account. Cloud removal
          starts immediately and local data is wiped on this device; if final sign-in removal cannot finish
          while offline, Volyume tells you and completes it when you reconnect. Backup copies are purged
          within 30 days. This includes your Community profile and everything you shared there.
        </Body>
        <Body>
          If you are in the European Economic Area or United Kingdom, you have additional rights under GDPR,
          including the right to access, rectify, port, or erase your personal data. To exercise these
          rights, contact us at:{'\n'}support@volyume.app
        </Body>
      </Section>

      <Section title="Children">
        <Body>
          Volyume is not directed at children under 13. We do not knowingly collect data from anyone under 13.
        </Body>
        <Body>
          In Community, anyone under 18 shares with their followers only and never appears on pages shown
          outside the app.
        </Body>
      </Section>

      <Section title="Changes to this policy">
        <Body>
          We may update this policy from time to time. We will notify you of significant changes within the
          app. If you carry on using Volyume after the changes take effect, that counts as accepting the updated policy.
        </Body>
      </Section>

      <Section title="Contact">
        <Body>
          Questions or requests: support@volyume.app
        </Body>
      </Section>
    </View>
  );
}

function Section({ title, children }) {
  // CP-10 batch F (2026-07-11): sibling function-component scope (not
  // prop-drilled `live`/`t` from PrivacyPolicyBody, matching
  // AddCustomFoodScreen's Field/NumField precedent from batch D), own
  // useTheme() call and shared buildLiveStyles(t).
  // Design round 4 (2026-12-20, X-049): a section is the app's section (the kit heading over ONE panel, 12 between them, 24
  // between sections), so the long policy reads as panels and not one run of loose text. The words are untouched.
  return (
    <View style={styles.section}>
      <SectionHeader title={title} />
      <Card style={styles.panel}>{children}</Card>
    </View>
  );
}

function Body({ children }) {
  // CP-10 batch F (2026-07-11): sibling function-component scope, own
  // useTheme() call, same reasoning as Section above.
  const t = useTheme();
  const live = buildLiveStyles(t);
  return <Text verbatim style={[styles.body, live.body]}>{children}</Text>;
}

const styles = StyleSheet.create({
  updated: { ...type.bodySm, color: colors.textMuted, marginBottom: spacing.xl },
  section: { marginBottom: spacing.xl, gap: spacing.md },
  panel: { gap: spacing.sm },
  sectionTitle: {
    ...type.label,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  body: {
    ...type.bodySm,
    color: colors.textSecondary,
  },
});

// CP-10 batch F (2026-07-11): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, shared
// by this file's three function-component scopes (PrivacyPolicyScreen,
// Section, Body) so they can never drift out of step with each other or the
// frozen block. Pure layout keys (flex/padding/height, no token) are
// correctly omitted -- there is nothing to unfreeze for them. Same pattern
// as AddCustomFoodScreen.js's buildLiveStyles (batch D).
function buildLiveStyles(t) {
  return {
    updated: { ...t.type.bodySm, color: t.colors.textMuted },
    // Design audit r8 V-118: a policy heading is the app's section-heading size (h3, 20), not the 13 px label.
    sectionTitle: { ...t.type.h3, color: t.colors.textPrimary },
    body: { ...t.type.bodySm, color: t.colors.textSecondary },
  };
}
