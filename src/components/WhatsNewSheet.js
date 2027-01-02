/**
 * WhatsNewSheet, the v3 programme's "lightweight What's new" sharpener.
 * One dismissible sheet, shown ONCE on the first launch after an update,
 * never on first install (a brand-new user has no update to hear about)
 * and never again for the same version. No nagging: dismissing is final
 * for that version, and a version with no entry shows nothing.
 *
 * Content lives in the WHATS_NEW map below: user-facing lines only, calm
 * register, British English, no celebration. Adding a release means adding
 * one entry; stale versions can be pruned freely (the sheet only ever
 * reads the current version's entry).
 */
import { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from './Text';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import Ionicons from '@expo/vector-icons/Ionicons';
import BottomSheet from './BottomSheet';
import Button from './Button';
import { colors, spacing, fontSize, fontWeight, type } from '../styles/theme';
import useTheme from '../hooks/useTheme';

const LAST_SEEN_KEY = '@volyume_whats_new_last_seen';

// Per-version release notes. Keys are the marketing version
// (Application.nativeApplicationVersion). Keep each list short: three to
// five lines a user would actually notice.
export const WHATS_NEW = {
  '1.2.0': [
    { icon: 'timer-outline', text: 'Rest alerts can now land to the second. Allow exact alarms when asked, or from Settings.' },
    { icon: 'play-circle-outline', text: 'A live session bar keeps your workout in view on every tab. Tap it to jump back in.' },
    { icon: 'search-outline', text: 'Food search is much better now, whether you type a brand, half a word, or several words at once.' },
    { icon: 'speedometer-outline', text: 'Long lists scroll smoother across the app.' },
    { icon: 'apps-outline', text: 'A home screen widget shows your next session or weekly consistency (Android). Add it from Settings.' },
  ],
  // 1.2.1 clears the backlog L04-10 (design audit 2026-07-09) recorded here.
  // That note could not add a key because it could not know the next version
  // string, and several releases then shipped under the unchanged 1.2.0 key,
  // so this sheet never fired for them and none of that work was ever
  // announced. The lines below are chosen from that backlog plus the work
  // since, on one rule: a user would notice it without being told where to
  // look. Everything else stays unannounced rather than padding the list.
  '1.2.1': [
    { icon: 'barbell-outline', text: 'Updating your plan now respects the equipment you have. Change it to machines and cables, and barbell work is replaced, not carried over.' },
    { icon: 'volume-medium-outline', text: 'Rest countdown cues now sound with the app minimised, on any rest length.' },
    { icon: 'create-outline', text: 'Tap any logged set to edit or delete it, so a mistyped number is never stuck.' },
    { icon: 'medkit-outline', text: 'Movements you need to avoid can be set for a few days, the rest of the block, or indefinitely.' },
    { icon: 'image-outline', text: 'Share cards have been rebuilt, with your own photo, four formats and a sticker export.' },
  ],
  // 1.3.0 is a minor bump because the capability lane shipped whole in it:
  // naming what to train around, the condition and injury directory, per-side
  // restrictions, and the adapted setup notes. Five lines chosen on the same
  // one rule as 1.2.1, that a user would notice the change without being told
  // where to look. The plain-English copy pass and the record-detection fixes
  // are felt rather than announced, so only the record one earns a line.
  '1.3.0': [
    { icon: 'medkit-outline', text: 'You can tell Volyume about injuries, pain, conditions or disabilities, and which side they affect. Find it under the Coach tab or Settings, then Injuries and limitations.' },
    { icon: 'search-outline', text: 'Looking for a specific condition or injury finds better questions to ask you. You never need a name to get the same support.' },
    { icon: 'body-outline', text: 'Where an exercise is set up differently for you, the setup notes now say how instead of assuming one way of doing it.' },
    { icon: 'trophy-outline', text: 'Personal records show every time you beat your best, including the first time you meet an exercise.' },
    { icon: 'stats-chart-outline', text: 'Your weekly volume targets come from your own plan and profile, not a general starting table.' },
  ],
  // 2.4.0 (founder's number, D203). 2.3.0 was burned (founder 2026-09-26:
  // "2.3.0 has been burned. Use 2.4.0"), so its notes carry over whole. The
  // first line is the in-app notice both privacy policy copies promise for a
  // material change ("we ... notify
  // signed-in users in the app"): the policy gained its Community section on
  // 2026-09-26 (register D194 addendum 2). The rest are the changes a user
  // would notice without being told where to look (D208, D210, D206, D209).
  '2.4.0': [
    { icon: 'shield-checkmark-outline', text: 'Our privacy policy now covers Community: what a shared workout shows, who can see it, and how to turn sharing off. Read it in Settings, under Privacy and legal.' },
    { icon: 'battery-charging-outline', text: 'Recovery has its own place. Tap Recovery at the top of Progress to see how each muscle is recovering.' },
    { icon: 'trending-up-outline', text: 'Recovery can now learn how quickly you recover, from how your workouts go. ‘Your recovery speed’, under Recovery by muscle, shows how far it has got.' },
    { icon: 'pulse-outline', text: 'Your weekly coaching decision is easier to read, with each fact shown once.' },
    { icon: 'share-social-outline', text: 'Share images look like the app now. Choose which lifts to show, and move or zoom your photo so it sits right.' },
  ],

  // 2.5.0 (founder's word, 2026-09-27: "Bump the version also again"). The
  // sheet shows the notes for the exact running version, and whether 2.4.0
  // reached anyone is not known here, so its notes carry over, the promised
  // privacy notice first; the share line adds the photo looks and the light
  // or dark image (D213).
  '2.5.0': [
    { icon: 'shield-checkmark-outline', text: 'Our privacy policy now covers Community: what a shared workout shows, who can see it, and how to turn sharing off. Read it in Settings, under Privacy and legal.' },
    { icon: 'battery-charging-outline', text: 'Recovery has its own place. Tap Recovery at the top of Progress to see how each muscle is recovering.' },
    { icon: 'trending-up-outline', text: 'Recovery can now learn how quickly you recover, from how your workouts go. ‘Your recovery speed’, under Recovery by muscle, shows how far it has got.' },
    { icon: 'pulse-outline', text: 'Your weekly coaching decision is easier to read, with each fact shown once.' },
    { icon: 'share-social-outline', text: 'Share images look like the app now. Choose which lifts to show, move and zoom your photo, give it a look such as black and white, and choose light or dark.' },
  ],

  // 2.6.0 (founder's word, 2026-10-03: "Bump version number now also, so that
  // I can upload to TestFlight"). The privacy notice stays first, since whether
  // 2.5.0 reached everyone is the founder's fact; then the changes since 2.5.0
  // a person would notice without being told where to look: the Progress
  // rebuild (D214), Body metrics, the reminders that stand down (D215) and the
  // morning-weight keyboard fix.
  '2.6.0': [
    { icon: 'shield-checkmark-outline', text: 'Our privacy policy now covers Community: what a shared workout shows, who can see it, and how to turn sharing off. Read it in Settings, under Privacy and legal.' },
    { icon: 'stats-chart-outline', text: 'Progress has been rebuilt in plain English: your plan week first, then Recovery, Consistency and the Volume heatmap, each with one clear answer before the detail.' },
    { icon: 'body-outline', text: 'Body metrics now shows one trend weight, where your weight is heading over the last two weeks, and your maintenance calories once there is enough data.' },
    { icon: 'notifications-off-outline', text: 'Reminders stand down once you have done what they ask. A weigh-in, a logged meal or a finished session means that reminder stays quiet for the rest of the day.' },
    { icon: 'keypad-outline', text: 'The keyboard stays open while you type your morning weight.' },
  ],

  // 2.7.0 (founder's word, 2026-10-06: "Please bump the version"). The privacy
  // notice stays first, since a person updating straight from 2.5.0 sees only
  // this entry; then the changes since 2.6.0 a person would notice without
  // being told where to look: the plan builder rebuilt on recovery (D219), the
  // current plan updated once, swaps for one workout or the plan, a focus
  // muscle's sets never cut, the Volume targets editor removed, and every
  // logged exercise listed and counted (D217, D218).
  '2.7.0': [
    { icon: 'shield-checkmark-outline', text: 'Our privacy policy now covers Community: what a shared workout shows, who can see it, and how to turn sharing off. Read it in Settings, under Privacy and legal.' },
    { icon: 'barbell-outline', text: 'New plans are built around how quickly each muscle recovers, with your sessions in the order that suits them. Where a muscle may not be fully recovered for a session, the plan says so.' },
    { icon: 'refresh-outline', text: 'Your current plan is updated once, the next time you open it. Your training days and your week in the block stay the same, your exercises are kept where they fit, and a card shows what changed.' },
    { icon: 'swap-horizontal-outline', text: 'When you swap an exercise you can choose this workout only, or your plan from now on. The new exercise keeps the sets and reps of the one it replaces.' },
    { icon: 'flag-outline', text: 'A muscle you choose to bring up keeps all of its sets. If that makes a session run long, the plan tells you.' },
    { icon: 'options-outline', text: 'The Volume targets editor has been removed. Every screen now judges your weekly sets against your plan\'s own ranges.' },
    { icon: 'list-outline', text: 'Every exercise you log is listed and counted after your workout, including ones that have since been renamed in the exercise library.' },
  ],

  // 2.8.0 (founder's word, 2026-10-08: "Please bump the version number"). The
  // privacy notice stays first, since the sheet shows only the running
  // version's notes; then the changes since 2.7.0 a person would notice: the
  // workout logger rebuilt (D220: the set table, the row check, the keypad,
  // last session beside every row) and Community as its own tab (D221: the
  // Hub, scopes and sort, training now, group chat, challenges, link
  // previews, the privacy panel).
  '2.8.0': [
    { icon: 'shield-checkmark-outline', text: 'Our privacy policy now covers Community: what a shared workout shows, who can see it, and how to turn sharing off. Read it in Settings, under Privacy and legal.' },
    { icon: 'barbell-outline', text: 'Logging a workout has been rebuilt. Each exercise is a table of sets with last session beside every row, the coach\'s numbers filled in, and one tap on the row\'s tick to log it.' },
    { icon: 'keypad-outline', text: 'A keypad sits at the bottom of the logger for weight, reps, time and distance, so your sets are typed without the phone keyboard covering the screen.' },
    { icon: 'trophy-outline', text: 'The smallest set that would be a record is marked on the row before you lift it, and your history and best reps at each weight are one tap away on the exercise.' },
    { icon: 'people-outline', text: 'Community is now its own tab, with Feed, People, Groups and You. Choose whose training you see: people you follow, your gym, your groups or everyone, newest first or most respected.' },
    { icon: 'pulse-outline', text: 'Message your groups and set a sessions challenge with them. Showing that you are training right now is off until you turn it on in Community, under You.' },
    { icon: 'link-outline', text: 'A link to a profile, a post or an open group now shows a short preview outside the app. Never a note, a weight or a measurement.' },
  ],

  // 2.9.0 (founder's word, 2026-10-09: "Bump the version number", then "The
  // what's new needs cleaned, there's too much on there now. Need just the
  // community level up and the logger rebuild"). Two entries. The privacy
  // notice the policy promises rides inside the Community line, since the
  // sheet shows only the running version's notes.
  // 2.11.0 (founder, 2026-10-10): no plan-builder line, on the founder's
  // word ("Remove what's new for plan change"). The privacy notice rides
  // inside the Community line, as in 2.9.0 and 2.10.0.
  // 2.12.0 (founder, 2026-10-10: "Bump version number again"): the plan
  // builder's standard per category (register D219 addendum 3). No plan
  // line, as for 2.11.0 on the founder's word; the privacy notice rides
  // inside the Community line.
  // 2.13.0 (founder, 2026-10-10): men's physique trains legs once a week
  // (register D219 addendum 4). No plan line, as for 2.11.0 and 2.12.0 on
  // the founder's word; the privacy notice rides inside the Community line.
  // 2.14.0 (2026-10-12): the new plan builder (register D222) and the
  // calorie choice inside the range (D226); the privacy notice rides inside
  // the Community line.
  // 3.2.0 (2026-10-20): founder, "Keep the same sheet and details ...
  // nobody has even had 3 yet": the logger, set videos and Community lines.
  // The video line is the founder's (2026-10-20): "say these videos remain
  // private on your device only, unless you choose to share them. The whole
  // point of it is sharing their videos in share cards." The old "never
  // uploaded ... privacy policy" clause is gone (untrue once shared). Plain
  // British English, no technical terms (founder 2026-10-20: "PR is fine,
  // technical terms is not"): no "share cards"; the user is told what it is
  // and what it adds, not our names for it. What's
  // new changes only when the founder bumps the main version with new
  // user-facing features.
  // 4.0.0 (2026-12-01, LOC-742, owner order: a new major version for the
  // redesign): new user-facing features only, plain British English, no
  // technical terms and no privacy-policy wording (founder 2026-10-20): the
  // new look and the five tabs (D232: Community is not one of them).
  // 4.1.0 (2026-12-18): empty on the owner's order ("I don't want what's new
  // popping up"). An empty list keeps the sheet silent for this version.
  '4.4.0': [],
  '4.5.0': [],
  '4.6.0': [],
  '4.7.0': [],
  '4.7.6': [],
  '4.7.5': [],
  '4.7.4': [],
  '4.7.3': [],
  '4.7.2': [],
  '4.7.1': [],
  '4.3.0': [],
  '4.2.0': [],
  '4.1.0': [],
  '4.0.0': [
    { icon: 'color-palette-outline', text: 'A fresh new look across the whole app: lighter, calmer and easier to read.' },
    { icon: 'apps-outline', text: 'Five tabs along the bottom: Today, Train, Nutrition, Progress and Coach. Community opens from the people icon on Today and from Coach.' },
  ],
  // 3.4.0 (2026-10-21): the same four lines as 3.3.0. App Store Connect
  // rejected 3.3.0 build 94 (a placeholder URL scheme, ITMS-90158), so 3.3.0
  // never reached iPhone users and the release ships as 3.4.0.
  // D231 (owner 2026-10-23, "3.4.0 plus a What's new line"): the layout
  // rework leads, in the owner's approved words.
  '3.4.0': [
    { icon: 'grid-outline', text: 'Progress now sits inside Coach, and Today shows only what needs you.' },
    { icon: 'log-in-outline', text: 'More ways to sign in: Apple now works on Android, and you can add or remove sign-in methods in your account. You can also set a new password from a reset email.' },
    { icon: 'restaurant-outline', text: 'Meal plans are easier to read, and adding a plan to your diary now fills only the meals you have not logged yet. You can also choose how many oily fish meals a week your plan includes.' },
    { icon: 'chatbubbles-outline', text: 'Your weekly coaching now says what it saw, what changes and when your coach looks again.' },
    { icon: 'settings-outline', text: 'Settings are grouped more clearly, with one place for your units and a new switch for vibration.' },
  ],
  // 3.3.0 (2026-10-21): the October customer-facing release. New features
  // only, plain words: sign-in on every phone, meal plans that fill only
  // empty meals plus the oily fish choice, clearer weekly coaching, and the
  // regrouped Settings with the vibration switch.
  '3.3.0': [
    { icon: 'log-in-outline', text: 'More ways to sign in: Apple now works on Android, and you can add or remove sign-in methods in your account. You can also set a new password from a reset email.' },
    { icon: 'restaurant-outline', text: 'Meal plans are easier to read, and adding a plan to your diary now fills only the meals you have not logged yet. You can also choose how many oily fish meals a week your plan includes.' },
    { icon: 'chatbubbles-outline', text: 'Your weekly coaching now says what it saw, what changes and when your coach looks again.' },
    { icon: 'settings-outline', text: 'Settings are grouped more clearly, with one place for your units and a new switch for vibration.' },
  ],
  '3.2.0': [
    { icon: 'barbell-outline', text: 'The workout logger has been completely revamped. Logging, fixing a set and finishing a workout are all quicker and smoother.' },
    { icon: 'videocam-outline', text: 'Record videos of your sets and share them on social media with your workout stats on top: your best lifts, PRs, total weight lifted and more. Add a filter, a quote or your own words, and trim it to the best part. Your videos stay private on your device unless you choose to share them.' },
    { icon: 'people-outline', text: 'Community has been improved, with smoother feeds, chats and profiles.' },
  ],
  // 3.1.0 (2026-10-18): the Android setup fix (setup no longer stalls on the
  // spinner). The same three founder lines as 3.0.0, the privacy notice
  // inside them as before; a new Android user stuck on 3.0.0 never saw them.
  '3.1.0': [
    { icon: 'barbell-outline', text: 'The workout logger has been completely revamped. Logging, fixing a set and finishing a workout are all quicker and smoother.' },
    { icon: 'videocam-outline', text: 'Record videos of your sets and share them, with your lifts and PRs on top. Videos stay on your phone and are never uploaded; our privacy policy says so, in Settings, under Privacy and legal.' },
    { icon: 'people-outline', text: 'Community has been improved, with smoother feeds, chats and profiles.' },
  ],
  // 3.0.0 (2026-10-17): founder, "this is version 3 now because it's a huge
  // level up": the same three founder lines (the logger, set videos with the
  // privacy line, Community). 2.21.0 had gone to iOS with the wrong entry.
  '3.0.0': [
    { icon: 'barbell-outline', text: 'The workout logger has been completely revamped. Logging, fixing a set and finishing a workout are all quicker and smoother.' },
    { icon: 'videocam-outline', text: 'Record videos of your sets and share them, with your lifts and PRs on top. Videos stay on your phone and are never uploaded; our privacy policy says so, in Settings, under Privacy and legal.' },
    { icon: 'people-outline', text: 'Community has been improved, with smoother feeds, chats and profiles.' },
  ],
  // 2.21.0 (2026-10-17): founder order, verbatim: "I told you the three
  // things that should be on it for this version": the logger revamp, set
  // videos (with the privacy line) and Community. The same three lines as
  // 2.20.0, which few people received, and nothing else.
  '2.21.0': [
    { icon: 'barbell-outline', text: 'The workout logger has been completely revamped. Logging, fixing a set and finishing a workout are all quicker and smoother.' },
    { icon: 'videocam-outline', text: 'Record videos of your sets and share them, with your lifts and PRs on top. Videos stay on your phone and are never uploaded; our privacy policy says so, in Settings, under Privacy and legal.' },
    { icon: 'people-outline', text: 'Community has been improved, with smoother feeds, chats and profiles.' },
  ],
  // 2.20.0 (2026-10-17): founder order, "simplify it ... keep it high level
  // as to what the user sees": the logger revamp, recording and sharing
  // set videos, and Community improvements. The privacy line rides inside
  // the videos line, as the policy promises.
  '2.20.0': [
    { icon: 'barbell-outline', text: 'The workout logger has been completely revamped. Logging, fixing a set and finishing a workout are all quicker and smoother.' },
    { icon: 'videocam-outline', text: 'Record videos of your sets and share them, with your lifts and PRs on top. Videos stay on your phone and are never uploaded; our privacy policy says so, in Settings, under Privacy and legal.' },
    { icon: 'people-outline', text: 'Community has been improved, with smoother feeds, chats and profiles.' },
  ],
  // 2.19.0 (2026-10-16): the same two things, with the food audit (register
  // D230 landing note): a note on any food, your own portions, the history
  // import, a recipe's cooked weight, and an edit that keeps an entry's
  // figures. The privacy line rides inside the videos line, as the policy
  // promises.
  '2.19.0': [
    { icon: 'videocam-outline', text: 'Record a video of a set from an exercise\'s menu, or after the workout, and share it the way you share an image: your videos from the workout are on the share screen, and the looks, framing, top lifts, quotes and PRs all work on a video. Press play to watch it with your look, and slide the trim to the part you want. A video is kept for 7 days unless you tap Keep on it, and you can change that in Settings, under Your data. Videos stay on your phone and are never uploaded; our privacy policy says so, in Settings, under Privacy and legal.' },
    { icon: 'restaurant-outline', text: 'Food has been rebuilt. Every day is one workspace, the rings show what is planned and what is eaten, and adding food is quicker, with saved meals and yesterday\'s meals a tap away. You can add a note to any food, give your own foods their own portions, import your food history, and add a recipe\'s cooked weight to log it in grams. Changing an entry keeps the figures it was added with.' },
  ],
  // 2.18.0 (2026-10-16): the same two things, as the share screen now does
  // them (D229 addenda 17 and 18): the share screen kept whole with video
  // added as a background, this workout's videos on it, the preview that
  // plays with your look, the trim; and the rebuilt food area. The privacy
  // line rides inside the videos line, as the policy promises.
  '2.18.0': [
    { icon: 'videocam-outline', text: 'Record a video of a set from an exercise\'s menu, or after the workout, and share it the way you share an image: your videos from the workout are on the share screen, and the looks, framing, top lifts, quotes and PRs all work on a video. Press play to watch it with your look, and slide the trim to the part you want. A video is kept for 7 days unless you tap Keep on it, and you can change that in Settings, under Your data. Videos stay on your phone and are never uploaded; our privacy policy says so, in Settings, under Privacy and legal.' },
    { icon: 'restaurant-outline', text: 'Food has been rebuilt. Every day is one workspace, the rings show what is planned and what is eaten, and adding food is quicker, with saved meals and yesterday\'s meals a tap away.' },
  ],
  // 2.17.0 (2026-10-16): the two things this build is about (founder,
  // 2026-10-16: "the ability to record videos and share them including in
  // workout PRs and so on. And that Food has been rebuilt"); the privacy
  // line rides inside the videos line, as the policy promises.
  '2.17.0': [
    { icon: 'videocam-outline', text: 'Record a video of a set from an exercise\'s menu, or after the workout, and share it the way you share an image: on your session or on a PR, with your top lifts, a quote and the same looks. A video is kept for 7 days unless you tap Keep on it, and you can change that in Settings, under Your data. Videos stay on your phone and are never uploaded; our privacy policy says so, in Settings, under Privacy and legal.' },
    { icon: 'restaurant-outline', text: 'Food has been rebuilt. Every day is one workspace, the rings show what is planned and what is eaten, and adding food is quicker, with saved meals and yesterday\'s meals a tap away.' },
  ],
  // 2.16.0 (2026-10-15): video shares (register D229 and its addenda):
  // a short video of a set or of the workout as the share background, the
  // full-screen share and the pinned preview, the logger keyboard going
  // away by itself; the policy's new video line and the standing Community
  // privacy notice ride inside the Community line.
  '2.16.0': [
    { icon: 'videocam-outline', text: "Record a short video of a set from an exercise's menu, or after the workout, and use it as the background of your share. Videos stay on your phone, are never uploaded, and are deleted with the workout." },
    { icon: 'image-outline', text: 'Your share can now fill the whole screen, and the preview stays in view while you choose what goes on it. In the logger, the keyboard goes away by itself after a few seconds.' },
    { icon: 'people-outline', text: 'Before your first session posts to Community, Volyume asks once who should see them. Our privacy policy now covers Community and your workout videos, including how to turn sharing off. Find it in Settings, under Privacy and legal.' },
  ],
  // 2.15.0 (2026-10-15): the coherence survey (register D228 and its
  // addendum): the first-post question, the calm and flag tiers, the plan
  // refusal chooser, style plans at a block boundary; the privacy notice
  // rides inside the Community line.
  '2.15.0': [
    { icon: 'people-outline', text: 'Before your first session posts to Community, Volyume asks once who should see them, and the Community tab tells you who that is. Our privacy policy now covers Community, including how to turn sharing off. Find it in Settings, under Privacy and legal.' },
    { icon: 'leaf-outline', text: 'Calmer coaching now keeps your totals and averages while the judgement words go quiet, in Food insights and the weekly check-in.' },
    { icon: 'barbell-outline', text: 'A plan that cannot be built the way you asked now says what is short and offers the ways forward. Kettlebell and circuit plans keep their own workouts from one block to the next. The weekly volume review is one tap from Recovery.' },
  ],
  '2.14.0': [
    { icon: 'barbell-outline', text: 'Plans are built a new way. Every session is checked so no muscle is trained hard two days running, sessions keep to the length you choose, and if a plan needs more time or more days, it asks you first.' },
    { icon: 'nutrition-outline', text: 'You can now choose your daily calorie target anywhere inside your estimated range, and your macros follow.' },
    { icon: 'people-outline', text: 'Community has its own tab. See what the people you follow are training, join groups, chat with them and take on a challenge together. Our privacy policy now covers Community, including how to turn sharing off. Find it in Settings, under Privacy and legal.' },
  ],
  '2.13.0': [
    { icon: 'people-outline', text: 'Community has its own tab. See what the people you follow are training, join groups, chat with them and take on a challenge together. Our privacy policy now covers Community, including how to turn sharing off. Find it in Settings, under Privacy and legal.' },
  ],
  '2.12.0': [
    { icon: 'people-outline', text: 'Community has its own tab. See what the people you follow are training, join groups, chat with them and take on a challenge together. Our privacy policy now covers Community, including how to turn sharing off. Find it in Settings, under Privacy and legal.' },
  ],
  '2.11.0': [
    { icon: 'people-outline', text: 'Community has its own tab. See what the people you follow are training, join groups, chat with them and take on a challenge together. Our privacy policy now covers Community, including how to turn sharing off. Find it in Settings, under Privacy and legal.' },
  ],
  '2.10.0': [
    { icon: 'barbell-outline', text: 'Logging a set is one tap quicker: type your reps and press Log, and the set is saved. Every set shows what you lifted last time beside it, dumbbells step to the next weight on the rack, and pull-ups, planks and runs now have their own history and records.' },
    { icon: 'text-outline', text: 'Volyume follows your phone\'s text size, within limits that keep every screen readable, and fits a little more on smaller phones.' },
    { icon: 'people-outline', text: 'Community has its own tab. See what the people you follow are training, join groups, chat with them and take on a challenge together. Our privacy policy now covers Community, including how to turn sharing off. Find it in Settings, under Privacy and legal.' },
  ],
  '2.9.0': [
    { icon: 'barbell-outline', text: 'The workout logger has been completely redesigned. Your whole session is on one screen now, not one exercise at a time: every exercise and every set, with what you lifted last time beside each one. Tap any set to change it, tap the tick to save it, and the exercise\'s history and records are one tap away.' },
    { icon: 'people-outline', text: 'Community has its own tab now. See what the people you follow are training, join groups, chat with them and take on a challenge together. Our privacy policy now covers Community, including how to turn sharing off. Find it in Settings, under Privacy and legal.' },
  ],
};

export default function WhatsNewSheet() {
  // CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
  // theme (src/hooks/useTheme.js). See buildLiveStyles' header comment
  // (defined further down this file, after the frozen `styles` block).
  const t = useTheme();
  const live = buildLiveStyles(t);
  const [visible, setVisible] = useState(false);
  const [items, setItems] = useState([]);
  const version = Application.nativeApplicationVersion;

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (!version) return;
        const lastSeen = await AsyncStorage.getItem(LAST_SEEN_KEY);
        if (!lastSeen) {
          // First install (or the feature's own first ship): record and
          // stay silent. There is no update to announce.
          await AsyncStorage.setItem(LAST_SEEN_KEY, version);
          return;
        }
        if (lastSeen === version) return;
        // An update landed. Mark seen FIRST so a crash mid-show can never
        // turn the sheet into a nag loop, then show if we have copy for it.
        await AsyncStorage.setItem(LAST_SEEN_KEY, version);
        const entry = WHATS_NEW[version];
        if (active && entry?.length) {
          setItems(entry);
          setVisible(true);
        }
      } catch (_) { /* never block launch over release notes */ }
    })();
    return () => { active = false; };
  }, [version]);

  // Bug fix (D36b aside, taskboard verify pass, 2026-07-10): this used to
  // `if (!visible) return null` here, which unmounted <BottomSheet> itself
  // the instant `visible` flipped false, before BottomSheet ever saw a
  // visible={false} render. That skipped BottomSheet's own dismiss()-driven
  // close animation entirely (see BottomSheet.js's effect at the top of the
  // file: dismiss() only fires on a visible prop transition while mounted).
  // Every other BottomSheet consumer (QuickAddSheet, FoodDetailSheet,
  // FeedbackSheet, PeekMenu) always renders <BottomSheet visible={...}>
  // unconditionally and lets BottomSheet own its own present/dismiss
  // lifecycle; this now matches that pattern. `items` is never cleared on
  // close (only ever set by the effect above), so the content stays intact
  // through the close animation exactly like FeedbackSheet's `config`.
  // Reduce Motion still collapses the animation to instant (BottomSheet's
  // own REDUCE_MOTION_CONFIG), unaffected by this change.
  return (
    <BottomSheet visible={visible} onClose={() => setVisible(false)} accessibilityLabel="What's new">
      <Text style={[styles.title, live.title]}>What&apos;s new</Text>
      <Text style={[styles.sub, live.sub]}>Version {version}</Text>
      <View style={styles.list}>
        {items.map((item) => (
          <View key={item.text} style={styles.row}>
            <Ionicons name={item.icon} size={18} color={t.colors.primary} style={styles.rowIcon} />
            <Text style={[styles.rowText, live.rowText]}>{item.text}</Text>
          </View>
        ))}
      </View>
      <Button title="Nice one" onPress={() => setVisible(false)} style={styles.btn} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { ...type.h2, color: colors.textPrimary },
  sub: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: spacing.xxs },
  list: { marginTop: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  rowIcon: { marginTop: 1 },
  rowText: { ...type.body, color: colors.textSecondary, flex: 1, fontWeight: fontWeight.regular },
  btn: { marginTop: spacing.xl },
});

// CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
// override for the frozen `styles` block above, same "frozen base + live
// override" pattern as WorkoutSummaryScreen.js's buildLiveStyles.
function buildLiveStyles(t) {
  return {
    title: { ...t.type.h2, color: t.colors.textPrimary },
    sub: { fontSize: t.fontSize.xs, color: t.colors.textMuted },
    rowText: { ...t.type.body, color: t.colors.textSecondary },
  };
}
