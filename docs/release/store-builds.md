# Store builds and the commit each one carries

LOC-873 (LOC-855 piece 16), register rows F-389 and F-390. Created 5 Dec 2026.

**Why this file exists.** The repo did not record which commit a store build carried, so when the published code had to be known (3.4.0, November 2026) it was inferred from the text in a screenshot. A build is made from one commit; this table is where that commit is written down. The version-bump commit is not the build commit: the build is cut later, from whatever `main` is at the time.

## How a row is added
1. The build workflows print the exact row in the run summary (step "Print the build record row" in `build-android.yml` and `build-ios.yml`): version, platform, the commit the build was cut from, and the date. Nothing is committed by a workflow.
2. Whoever cuts the build (the owner dispatches it) or lands the release adds that row here, in the same landing, and says which store track it went to.
3. `scripts/__tests__/storeBuildRecord.guard.test.js` fails if the version in `package.json` has no row, so a version bump cannot reach a build with no place for its record.

## Builds
| Version | Platform | Build commit | Version-bump commit | Source of the build commit |
|---|---|---|---|---|
| 4.4.0 | iOS (Apple build 15) | `c72266d54674298f4cd531065ca80332e9a99f0e` | `f59bd0b5a31cc4cd02ace411c38da1d60b692bfe` | GitHub Actions run 50446377469 (Build iOS (EAS), 19 Dec 2026), submitted to TestFlight; Apple numbers builds itself |
| 4.4.0 | Android | pending | `f59bd0b5a31cc4cd02ace411c38da1d60b692bfe` | not yet cut; row to be filled from the workflow summary |
| 4.5.0 | iOS (Apple build 16) | `fceebe2c8cbb4c31813ba125fa9c47183fc39e66` | `6f71ff5c34af1ab7e6f920be55867fc809c9f62c` | GitHub Actions run 50458219692 (Build iOS (EAS), 19 Dec 2026), submitted to TestFlight |
| 4.6.0 | iOS (Apple build 17) | pending | `47aa7fef12fe2d575121aff7128d274c81947140` | not yet cut; row to be filled from the workflow summary |
| 4.6.0 | Android | pending | `47aa7fef12fe2d575121aff7128d274c81947140` | not yet cut; row to be filled from the workflow summary |
| 4.7.0 | iOS (Apple build 18) | pending | `1a4862a5f65d3edffda33084e0f129fa1bad772b` | GitHub Actions run 51534915983 (24 Dec 2026); Apple refused the delivery, ITMS-90683 missing NSHealthUpdateUsageDescription |
| 4.7.0 | Android | pending | `1a4862a5f65d3edffda33084e0f129fa1bad772b` | not yet cut; row to be filled from the workflow summary |
| 4.7.1 | iOS (Apple build 19) | `5423e237d6d91a29b2ff10338e361d1d49eb9f77` | `71a4eb8a617b5d820a12ec5ed5102711b6cd7efe` | GitHub Actions run 51537047915 (Build iOS (EAS), 24 Dec 2026), submitted to TestFlight |
| 4.7.1 | Android | pending | `71a4eb8a617b5d820a12ec5ed5102711b6cd7efe` | not yet cut; row to be filled from the workflow summary |
| 4.7.6 | iOS | pending | `bbb7f8ac37e9e012f6481acb04e2bbb4e8a69e68` | Awaiting build workflow summary |
| 4.7.6 | Android | pending | `bbb7f8ac37e9e012f6481acb04e2bbb4e8a69e68` | Awaiting build workflow summary |
| 4.7.5 | iOS | pending | `879846fe97fbd59f82d85e52601b28a860a150ce` | Awaiting build workflow summary |
| 4.7.5 | Android | pending | `879846fe97fbd59f82d85e52601b28a860a150ce` | Awaiting build workflow summary |
| 4.7.4 | iOS | pending | `d59debc4dd2607f78715e04ec4a44044a8bf3669` | Awaiting build workflow summary |
| 4.7.4 | Android | pending | `d59debc4dd2607f78715e04ec4a44044a8bf3669` | Awaiting build workflow summary |
| 4.7.3 | iOS (Apple build 107) | `11357d84ee8c759a9acf1fa2c1fd92aea6f14263` | `11357d84ee8c759a9acf1fa2c1fd92aea6f14263` | GitHub Actions run 52120547053 (27 Dec 2026), submitted to the App Store |
| 4.7.3 | Android (3604) | `11357d84ee8c759a9acf1fa2c1fd92aea6f14263` | `11357d84ee8c759a9acf1fa2c1fd92aea6f14263` | GitHub Actions run 52120530746 (27 Dec 2026), sent to Google Play production |
| 4.7.2 | iOS (Apple build 20) | pending | `c5710301fd252d20f83a943f821827eacb24b6bb` | version bump of 27 Dec 2026 (D337 landing); row to be filled from the workflow summary |
| 4.7.2 | Android | pending | `c5710301fd252d20f83a943f821827eacb24b6bb` | not yet cut; row to be filled from the workflow summary |
| 4.3.0 | iOS (Apple build 14) | pending | `90bfd30c58ca9736bf96c2859fd9ba5f2a11a5ff` | not yet cut; row to be filled from the workflow summary |
| 4.3.0 | Android | pending | `90bfd30c58ca9736bf96c2859fd9ba5f2a11a5ff` | not yet cut; row to be filled from the workflow summary |
| 4.2.0 | iOS (Apple build 100) | `f82feac020e88fde0c4299147dc9b254bf08b2cc` | `642ccc0cd212af2d287471a48b8d38765a8e9a46` | GitHub Actions run 50280588167 (Build iOS (EAS), 18 Dec 2026), EAS build 5d85267e-fe53-4021-aeb2-07e03f3d2a5f; Apple numbers builds itself, so the build is 100, not app.json's 13 |
| 4.2.0 | Android | pending | `642ccc0cd212af2d287471a48b8d38765a8e9a46` | not yet cut; row to be filled from the workflow summary |
| 4.1.0 | iOS (Apple build 12) | pending | `e7835aef0b0e2f729fc79924adefb0c897d1ae54` | not yet cut; row to be filled from the workflow summary |
| 4.1.0 | Android | pending | `e7835aef0b0e2f729fc79924adefb0c897d1ae54` | not yet cut; row to be filled from the workflow summary |
| 4.0.0 | iOS (Apple build 11) | `541118a9e111b073e3b1dde580adbf66856948f0` | `4cc478bdc31e54e50eb928a8d7f791c45fe52530` | the owner's report on LOC-855: built from main `541118a9e` |
| 4.0.0 | Android | pending | `4cc478bdc31e54e50eb928a8d7f791c45fe52530` | not yet cut; row to be filled from the workflow summary |
| 3.4.0 | Android and iOS | `942a44e0d3b282c3f25a9073a95e56c95f956e08` | `e653a1617782cc424a54598d0b3167cd1d1cc9a7` | inferred from the app's own screenshot text on 17 Nov 2026 (register F-389), not from a build record |
| 3.3.0 | Android and iOS | not recorded | `9c1a4074201d0a98b9e3cf0b125ea93a783d6168` | cannot be recovered from the repo; the 3.4.0 commit message calls itself "the release that 3.3.0 build 94 could not be" |
| 3.2.0 | Android and iOS | not recorded | `6b394a14e6f8df633610836740f47a73d16d324e` | not recorded |
| 3.1.0 | Android and iOS | not recorded | `141dcbc388aa39a49cd6f0ca4790b971910033ca` | not recorded |
| 3.0.0 | Android and iOS | not recorded | `24dd58f1f896b6b47c25e4acda6c26041cbf6ffe` | not recorded |

"Not recorded" is honest, not a placeholder to be guessed at: nothing in the repo or the workflow history this piece could read says which commit those builds were cut from. Do not fill a row from the version-bump commit.

## F-390: the group 1 fixes
The register row asked whether the group 1 fixes (the combine branch of LOC-303, including the "Yes yes" wording fix ready since 19 November) would be merged or rebuilt against the new design. That was decided when LOC-742 replaced LOC-303 (26 November 2026): the redesign was built from `main`, not from the combine branch, and shipped as 4.0.0.

Checked on this tree (5 Dec 2026): the "Yes yes" wording is no longer in `src/screens/WeeklyCheckInScreen.js`; `src/components/ScalePicker.js` (the shared scale picker the row worried would be redrawn) exists on `main` and is one of the kit components. Not checked: every other group 1 fix individually. The combine branch itself is not part of any release.
