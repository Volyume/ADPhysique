# Over-the-air updates runbook

How to send a fix to installed apps without a store build. Nothing has been published this way yet.

## What may go out over the air

Lead's ruling of 25 December 2026, under the founder's approval of an emergency update channel.

**Only:** crash fixes, display bugs and wording corrections.

**Never**, these go through a store build:
- the coaching engine
- the personal health safety system or screener
- consent or privacy flows
- health wording covered by the medical-wording rule
- anything needing a database change
- payments
- new features

**Each publish needs the founder's go for that publish.** A go for one publish does not cover the next, or a re-publish or rollback.

**Updates are not code-signed** (signing needs a paid plan): anyone who got hold of the Expo account or its token could send their own code to installed apps, so guard both.

**A publish sends all of main's JavaScript and assets, not just the fix.** The workflow runs on main only. If main holds anything from the "Never" list since the store build was cut, do not publish; ship a store build instead.

## Before publishing (checklist)

1. The founder has said go for this publish.
2. Find the commit the store build was cut from (`docs/release/store-builds.md`) and read every change since: `git diff <that commit>..origin/main -- App.js index.js src assets modules app.json supabase`. Everything that will ship must be in the "Only" list.
3. The fix is on main and its tests are green.
4. Copy the runtime version **the build itself carries** from its job summary: "In this build" (Android) or "Recorded by EAS" (iOS). Do not copy the computed value. If the build's value is missing or differs from the computed one, do not publish until it is confirmed on expo.dev.
5. Check that the build was not made with an `EXPO_PUBLIC_*` value held on EAS that the workflow does not set (for example an `EXPO_PUBLIC_ASK_COACH` off switch): an update is bundled without it.
6. Think about rollback: note the update group that is live now, if any.

## Publish

Actions tab, "Publish update (over the air)", Run workflow on `main`. Give the platform, a plain reason and the expected runtime version for each platform chosen.

The workflow works out the runtime version of the checkout and stops before publishing if it differs from the value you pasted. It then publishes to the `production` channel, uploads source maps to Sentry, and writes the update group id to the job summary.

Do not run `eas update` from a laptop: a plain checkout does not have the Android build patch or the build's `EXPO_PUBLIC_*` values.

If the run fails after a publish step started, check expo.dev: that platform's update may already be live. With `all`, a failure after the Android publish (including a Sentry upload) stops the iOS publish: run again for `ios` alone.

## Which builds can receive updates

- Only store builds made **from the next store build onward**, after `fingerprint.config.js` landed. Builds already installed keep their old runtime version, and this workflow cannot publish to them.
- A build receives an update only when the runtime versions match. A native change (module, config plugin, native `app.json` setting, SDK bump, or an edit to `eas.json` or `.gitignore`, which are part of the fingerprint) gives a new runtime version, so it needs a store build.
- A version, `versionCode` or `buildNumber` change alone does not change the runtime version.
- The Android build pins SQLCipher on in `expo-sqlite` (`scripts/force-sqlcipher-android.cjs`), which does change the Android runtime version; the publish workflow applies the same patch. Any new build patch must be added to both workflows.
- Each build's job summary shows the runtime version. If its two values differ, publishing to that build will be refused.

## How a fix arrives

`App.js` checks once at each launch of a production build, downloads in the background, and applies the update on the **next** cold start. So a fix takes **two launches**. There is no restart prompt, and `checkAutomatically` is `NEVER`.

**Limit:** because of `NEVER`, expo-updates does not fetch a fix while recovering from a crash. A crash that happens before the launch check has run cannot be repaired over the air. An update that crashes on its first launch should fall back to the last working bundle (not proven on our builds).

## Roll back

Needs the founder's go, like a publish. These two commands bundle no new code, so they may be run by hand. A device picks a rollback up the same way as an update: download at launch, apply on the next cold start.

- Back to what shipped inside the store build: `eas update:roll-back-to-embedded --channel production --platform <ios|android> --runtime-version <value> --message "<why>"`
- Back to an earlier good update: `eas update:republish --group <update group id> --message "<why>"` (ids are in earlier job summaries and on expo.dev)

## Configuration

- `app.json`: `runtimeVersion.policy` is `fingerprint`; `updates.url` is this project's EAS Update URL; channel `production` by request header.
- `eas.json`: the `production` build profile has `channel: production`.
- Failures are reported to Sentry as `App.otaUpdate` with the stage (`check` or `fetch`).
- Expo's free plan is limited to 1,000 updating users a month; what happens beyond that is not proven here.
