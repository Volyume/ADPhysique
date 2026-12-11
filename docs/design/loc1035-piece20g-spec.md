# LOC-1035 piece 20g: progress photos encrypted at rest; photos, scan scores and clips join the backup (F-057, F-056)

Source: the owner's card e8cd6940, item p1, 11 Dec 2026 06:36 UTC (document `owner-answers` on LOC-855), rows F-057 and F-056 of `docs/design/volyume-fixes-register.md`, and the ruling by ceo-fable-1 (D33) in the description of LOC-1035. The task's `gap-list` document lists every read and write site and the change for each.

## What the owner approved
"progress photos are encrypted at rest; photos, scan scores and clips join the backup."

## Ruling: F-057, option (a)
Encrypt progress photo files with the platform's own crypto (iOS CryptoKit, Android `javax.crypto`), AES-256-GCM, inside an in-repo Expo module (`modules/progress-scan-image`). No npm or third-party dependency. OS file protection alone is rejected.
1. The key is generated on the device and held in SecureStore AFTER_FIRST_UNLOCK, as `src/lib/dbCrypto.js` holds the database key. It is never logged, never sent anywhere, never in a backup.
2. One producer (`src/lib/progressPhotos.js`) writes and reads photo files; every reader gets the image through it.
3. No lasting plaintext on disk. Where a native or Image consumer needs a file, a cache copy is used and swept.
4. Existing photos are migrated: encrypt, decrypt again and compare byte for byte, only then delete the plain file. Any failure keeps the plain file and retries later. A device where the native module is missing keeps today's behaviour and logs it; it never deletes or hides photos.
5. EXIF/GPS stripping, the iOS backup exclusion, calm mode and open-ED-flag withholds are unchanged.

## Ruling: F-056, one backup, data and media together
The user's existing Backup action produces the data file plus the photos, scan scores and clips in one action, and the matching Restore brings both back. `src/lib/deviceOnlyMediaBackup.js` is reused for the media part; the 25 MB cap on the JSON part stays. Media go into the backup decrypted and are re-encrypted on restore. A restore never overwrites newer local media without saying so.

## Limits
No cloud migration, no new table or column, no engine change, no new dependency. At most 3 commits over `origin/main`.
