/**
 * Runtime version (fingerprint) settings, read by @expo/fingerprint for builds and for over-the-air publishes.
 *
 * ExpoConfigVersions: a version, versionCode or buildNumber change alone does not change the runtime version
 * (the Android build workflow rewrites versionCode).
 * PackageJsonAndroidAndIosScriptsIfNotContainRun: the library default, repeated because setting sourceSkips
 * replaces it; expo prebuild rewrites the package.json "android" and "ios" scripts.
 *
 * The expo-sqlite patch (scripts/force-sqlcipher-android.cjs) DOES change the Android runtime version, so the
 * publish workflow applies it too. See docs/release/OTA-RUNBOOK.md.
 */
module.exports = {
  sourceSkips: ['ExpoConfigVersions', 'PackageJsonAndroidAndIosScriptsIfNotContainRun'],
};
