const fs = require('fs');
const path = require('path');

const SCREEN = fs.readFileSync(path.resolve(__dirname, '../ProgressPhotosScreen.js'), 'utf8');
const CONTROLLER = fs.readFileSync(path.resolve(__dirname, '../../lib/progressPhotosController.js'), 'utf8');
// Weight-privacy law re-anchor (Campaign 4, coherence-cleanup-2026-08-10,
// AUDIT-MODULES-FLAGS.md §1.4): the dead src/lib/progressScanCopy.js used to
// carry this law alone (`!suppressed && !hideExact && Number.isFinite(stats.weightKg)`
// in its scanStatsCopy). That module is deleted; the four live sites below
// are read directly so the law stays pinned on the code that actually ships.
const COMPARE = fs.readFileSync(path.resolve(__dirname, '../../components/ProgressScanCompare.js'), 'utf8');
const HISTORY_CARD = fs.readFileSync(path.resolve(__dirname, '../../components/ProgressScanHistoryCard.js'), 'utf8');
const BEFORE_AFTER_PARAMS = fs.readFileSync(path.resolve(__dirname, '../../lib/shareCard/beforeAfterParams.js'), 'utf8');

describe('ProgressPhotosScreen Progress Scan flagship guards', () => {
  test('uses enriched scan entries, not a bare latest scan row', () => {
    expect(SCREEN).toMatch(/listProgressScanEntries/);
    expect(SCREEN).toMatch(/PROGRESS_SCAN_LIBRARY_LIMIT\s*=\s*100/);
    expect(SCREEN).toMatch(/listProgressScanEntries\(userId, PROGRESS_SCAN_LIBRARY_LIMIT\)/);
    expect(SCREEN).toMatch(/formatVolyumeScore\(score\)/);
    expect(SCREEN).not.toMatch(/`index \$\{score\}`/);
    expect(SCREEN).not.toMatch(/latestScanScoreLabel/);
    expect(SCREEN).not.toMatch(/const scanStatusLabel/);
    expect(SCREEN).not.toMatch(/label: 'Last photo'/);
    expect(SCREEN).not.toMatch(/progressSignal === 'baseline' \? 'baseline'/);
    expect(SCREEN).toMatch(/function libraryScanSummary\(scan\)/);
    expect(SCREEN).toMatch(/label: 'Score'/);
    expect(SCREEN).toMatch(/label: 'Leanness'/);
    expect(SCREEN).toMatch(/label: 'Change'/);
    expect(SCREEN).not.toMatch(/label: 'Signal'/);
    expect(SCREEN).not.toMatch(/Latest scan|Latest score/);
  });

  test('has no score-hiding switch and keeps one-week scan cadence', () => {
    // F-261 (LOC-876, owner s2 11 Dec 2026): the screen now READS the shared
    // hide-exact preference so Coach and Progress photos follow one rule. The
    // ban on a switch on this screen (no setter, no "Hide score") stands.
    expect(SCREEN).not.toMatch(/setProgressScanHideExactPreference/);
    expect(SCREEN).not.toMatch(/Hide score/);
    expect(SCREEN).toMatch(/PROGRESS_SCAN_MIN_INTERVAL_MS\s*=\s*7 \* 86400000/);
    expect(SCREEN).toMatch(/Best about a week apart/);
    expect(SCREEN).toMatch(/about a week apart/);
    expect(SCREEN).toMatch(/retake sooner if you are fixing photo quality/);
    expect(SCREEN).toMatch(/save photos today/);
    expect(SCREEN).toMatch(/score may be less useful/);
    expect(SCREEN).toMatch(/Use front, back and side photos/);
    expect(SCREEN).not.toMatch(/Save without estimate/);
    expect(SCREEN).not.toMatch(/at least a week apart|at least 1 week apart/);
  });

  test('scan entries expose stored poses/photos through the existing full-size viewer', () => {
    expect(SCREEN).not.toMatch(/<ProgressScanHistoryCard/);
    expect(SCREEN).toMatch(/const scanSummary = libraryScanSummary\(scanForDay\);/);
    expect(SCREEN).toMatch(/scanSummary\.map/);
    // Pin updated for the grid -> viewer hero morph (D31): the card taps
    // through openWithMorph, which measures the tapped thumbnail's window
    // rect and opens the SAME full-size viewer for the cover photo. Volyume
    // is fully free (founder decision 2026-09-03), so there is no read-only
    // gate on the tap any more.
    // LOC-867: a photo tile (Latest set) and an Earlier sets row each hand the viewer their own rect.
    expect(SCREEN).toMatch(/onPressWithLayout=\{\(rect\) => openViewer\(photo\.name, rect\)\}/);
    expect(SCREEN).toMatch(/onPressWithLayout=\{\(rect\) => openViewer\(\(item\.cover \|\| item\.photos\[0\]\)\.name, rect\)\}/);
  });

  test('scan entries have scan-specific comparison and share surfaces', () => {
    expect(SCREEN).toMatch(/ProgressScanCompare/);
    expect(SCREEN).toMatch(/Compare two photo sets/);
    expect(SCREEN).toMatch(/scanShareItemsFromEntries/);
    expect(SCREEN).toMatch(/scanShareItems\.length >= 2 \? scanShareItems : photos/);
    expect(SCREEN).toMatch(/hideScanRange=\{false\}/);
    expect(SCREEN).toMatch(/hideWeight=\{false\}/);
    expect(SCREEN).toMatch(/Share comparison/);
  });

  test('suppression gates scan deltas while scores stay visible otherwise', () => {
    expect(SCREEN).toMatch(/const scoreValue = suppressed \? 'Hidden'/);
    expect(SCREEN).toMatch(/assessment\?\.progressSignalLabel \|\| scan\?\.deltaExplanation\?\.trendSummary/);
  });

  // Weight-privacy law (moved from the deleted src/lib/progressScanCopy.js,
  // see the file header): a scan's bodyweight is never rendered once the
  // caller has flagged it suppressed (photoSuppressed || calm) or the user
  // has hideExact on. FR-3 (whether hideExact ever gets a user-facing
  // control) is a separate, still-open founder ruling -- this pin does not
  // resolve it either way, it only locks today's rendering law.
  test('scan-set weight is withheld under suppression or hideExact on every live rendering site', () => {
    // ProgressScanCompare.scanWeightLabel: hideExact alone withholds it (the
    // screen never opens this modal while suppressed -- see the
    // "it self-suppresses too" contract at the call site).
    expect(COMPARE).toMatch(/export function scanWeightLabel\(scan, \{ hideExact = false \} = \{\}\) \{\s*\n\s*if \(hideExact\) return null;/);

    // ProgressScanHistoryCard.weightLabel: both suppressed and hideExact
    // withhold it directly.
    expect(HISTORY_CARD).toMatch(/function weightLabel\(scan, \{ suppressed = false, hideExact = false \} = \{\}\) \{\s*\n\s*if \(suppressed \|\| hideExact\) return 'Hidden';/);

    // beforeAfterParams.buildBeforeAfterParams: showWeight is the founder-
    // approved Pro before/after exception's own gate; a suppressed caller
    // never reaches this builder at all (the whole card withholds).
    expect(BEFORE_AFTER_PARAMS).toMatch(/const wt = \(kg\) => \(showWeight && kg != null && Number\.isFinite\(kg\)/);

    // ProgressPhotosScreen's own check-in card meta line reads a per-photo
    // logged weight (item.weightKg from photo capture metadata, not the
    // scan's AI-derived stats.weightKg). It used to be pinned as NOT
    // suppression-gated at this line (the self-logged capture weight versus
    // the scan-stats weight the other three sites gate).
    //
    // RE-PINNED (WAVE-D-FINDINGS.md UNIT_DEFECT, :1263, lead ruling item 2):
    // this line hard-coded a 'kg' literal regardless of the user's chosen
    // body-weight unit (bodyWeightUnits was never even read in this file).
    // Now formats through formatBodyWeight(item.weightKg, bodyWeightUnits),
    // matching the already-correct sibling BeforeAfterShareSheet.js:148.
    //
    // RE-PINNED AGAIN (S7-1, progress-tab audit second pass 2026-09-25,
    // register D200 item 7): the caption is now withheld under the same
    // calm-or-ED `suppressed` verdict as the Score, Change and Confidence
    // cells on the same row. A calm-mode user's own logged weigh-in stays
    // one tap away behind Body metrics' re-confirmation; it is no longer
    // printed on every dated card beside three "Hidden" cells. Gating more
    // under suppression strengthens the weight-privacy law this test pins.
    expect(SCREEN).toMatch(
      /const weightText = \(!suppressed && Number\.isFinite\(item\.weightKg\)\)\s*\?\s*formatBodyWeight\(item\.weightKg, bodyWeightUnits\)\s*:\s*null;/,
    );
    expect(SCREEN).toMatch(/import \{ formatBodyWeight \} from '\.\.\/lib\/units';/);
    expect(SCREEN).toMatch(/const bodyWeightUnits = useAppStore\(\(s\) => s\.bodyWeightUnits\);/);
  });

  test('capture and deletion lifecycle cleans up scan assets', () => {
    expect(SCREEN).toMatch(/import \{ SafeAreaView, useSafeAreaInsets \} from 'react-native-safe-area-context';/);
    expect(SCREEN).toMatch(/const insets = useSafeAreaInsets\(\);/);
    expect(SCREEN).toMatch(/contentContainerStyle=\{\[\s*styles\.captureRouteList,[\s\S]*insets\.bottom \+ spacing\.lg/);
    // CP-10 batch G lane 1: scanReviewFooter gained its live-theme override;
    // the inline paddingBottom-from-insets contract is unchanged.
    expect(SCREEN).toMatch(/<\/ScrollView>\s*<View style=\{\[styles\.scanReviewFooter, live\.scanReviewFooter, \{ paddingBottom: Math\.max\(spacing\.lg, insets\.bottom \+ spacing\.md\) \}\]\}>/);
    expect(SCREEN).toMatch(/scanReviewImageWrap: \{[\s\S]*minHeight: 220,[\s\S]*maxHeight: 460/);
    expect(SCREEN).toMatch(/setScanReview\(\{\s*name,\s*saved,\s*flow,\s*pose,\s*\}\);/);
    expect(SCREEN).toMatch(/previewApproved/);
    expect(SCREEN).not.toMatch(/Use this photo\?/);
    expect(SCREEN).toMatch(/cancelable: false/);
    expect(SCREEN).toMatch(/Front saved[\s\S]*cancelable: false/);
    expect(SCREEN).toMatch(/Back saved[\s\S]*cancelable: false/);
    expect(SCREEN).toMatch(/Retake/);
    expect(SCREEN).toMatch(/const deleted = await deleteProgressScanSession\(userId, scanId, \{ deleteFiles: true \}\)/);
    expect(SCREEN).toMatch(/if \(!deleted\) throw new Error\('progress_scan_discard_failed'\)/);
    expect(SCREEN).toMatch(/cleanupRetakenScanPose/);
    expect(SCREEN).toMatch(/cleanupUnattachedSavedScanPhoto/);
    expect(SCREEN).toMatch(/deleteViewerProgressPhoto/);
    expect(SCREEN).toMatch(/progress_scan_asset_save_failed/);
    expect(SCREEN).toMatch(/const scanSaveInFlightRef = useRef\(new Set\(\)\);/);
    expect(SCREEN).toMatch(/if \(saveKey && scanSaveInFlightRef\.current\.has\(saveKey\)\) return;/);
    expect(SCREEN).toMatch(/if \(saveKey && !committed\) scanSaveInFlightRef\.current\.delete\(saveKey\);/);
  });

  test('scan finish refreshes visible photos even when scoring or list refresh fails', () => {
    expect(SCREEN).toMatch(/let finished = false;/);
    expect(SCREEN).toMatch(/await finishProgressScanSession\(userId, scanId, buildProgressScanFinishPayload\(profile, bodyProfile, userSex\)\);[\s\S]*finished = true;/);
    expect(SCREEN).toMatch(/ProgressPhotos\.finishScan\.refreshScans/);
    expect(SCREEN).toMatch(/ProgressPhotos\.finishScan\.refreshPhotos/);
  });

  test('the abandon-draft helper survives for genuine abort reasons, with no tier gate (Volyume is fully free, founder decision 2026-09-03)', () => {
    expect(SCREEN).toMatch(/async function abandonLapsedScanFlow\(flow, name = null, saved = null\) \{/);
    expect(SCREEN).not.toMatch(/canWrite/);
    // Still called for a genuinely cancelled/failed pick, not a tier flip.
    expect(SCREEN).toMatch(/if \(result\?\.canceled\) \{\s*await abandonLapsedScanFlow\(flow\);/);
  });

  test('viewer delete detaches scan analysis before deleting the source photo', () => {
    expect(SCREEN).toMatch(/deleteViewerProgressPhoto\(\{/);
    expect(SCREEN).toMatch(/detachProgressScanPhoto,/);
    expect(SCREEN).toMatch(/deletePhotoMeta,/);
    expect(SCREEN).toMatch(/deleteProgressPhoto,/);
  });

  test('scan sessions capture camera preferences and finish uses canonical body profile fallback', () => {
    expect(SCREEN).toMatch(/getProgressScanCapturePreferences/);
    expect(SCREEN).toMatch(/createProgressScanSession\(userId, \{ \.\.\.capturePrefs, capturedAt \}\)/);
    expect(SCREEN).toMatch(/getUserBodyProfile\(userId\)/);
    expect(SCREEN).toMatch(/buildProgressScanFinishPayload\(profile, bodyProfile, userSex\)/);
    expect(CONTROLLER).toMatch(/heightCm: safeProfile\.heightCm \?\? safeBodyProfile\.heightCm \?\? null/);
    expect(CONTROLLER).toMatch(/trainingGoal: safeProfile\.trainingGoal \?\? safeBodyProfile\.primaryGoal \?\? null/);
  });

  test('scan imports preserve high image quality before analysis', () => {
    expect(SCREEN).toMatch(/PROGRESS_SCAN_IMAGE_QUALITY\s*=\s*0\.92/);
    expect(SCREEN).toMatch(/launchImageLibraryAsync\(\{[\s\S]*quality: PROGRESS_SCAN_IMAGE_QUALITY/);
  });

  test('empty photo hero is plain text, not a fake body placeholder', () => {
    // LOC-867 (piece 10): no hero card; the privacy line and the one-sentence explainer are plain lines on the page.
    expect(SCREEN).not.toMatch(/heroTextHeader|studioHero/);
    // LOC-867 (F-116): the screen title is the header's alone; the hero no longer repeats it as an eyebrow and a "Physique progress" title.
    expect(SCREEN).not.toMatch(/Physique progress/);
    expect(SCREEN).toMatch(/Private on this device/);
    expect(SCREEN).not.toMatch(/Private on this device unless you choose to share or export/);
    expect(SCREEN).toMatch(/Front, back and side photos once a week show change the scale cannot/);
    expect(SCREEN).not.toMatch(/Add side too if you can/);
    expect(SCREEN).not.toMatch(/Best results come from upright photos/);
    expect(SCREEN).not.toMatch(/What the Volyume Score means/);
    expect(SCREEN).not.toMatch(/Latest result/);
    expect(SCREEN).not.toMatch(/signalCard/);
    expect(SCREEN).not.toMatch(/scoreGuideCard/);
    expect(SCREEN).not.toMatch(/heroPlaceholder/);
    expect(SCREEN).not.toMatch(/heroImageFrame/);
    expect(SCREEN).not.toMatch(/heroScrim/);
    expect(SCREEN).not.toMatch(/name="body-outline"/);
  });

  test('the Latest set draws its photos as pose tiles, with no count badge or scrim over a thumbnail (LOC-867)', () => {
    expect(SCREEN).not.toMatch(/checkInCoverBadge/);
    expect(SCREEN).toMatch(/function renderPhotoTile\(m, photo, label\)/);
    expect(SCREEN).toMatch(/recyclingKey=\{photo\.name\}/);
    // front, side, back as the approved frame orders them; a photo with no pose is still a tile
    expect(SCREEN).toMatch(/PHOTO_LIBRARY_POSES_ORDER = \['front', 'side', 'back'\]/);
    expect(SCREEN).toMatch(/item\.photos\.filter\(\(p\) => !p\.pose\)\.map\(\(photo\) => renderPhotoTile\(m, photo, 'Photo'\)\)/);
  });

  test('compare action copy is specific without adding another prompt card', () => {
    expect(SCREEN).toMatch(/title="Compare"/);
    expect(SCREEN).not.toMatch(/const compareButtonTitle = 'Compare photo sets';/);
    expect(SCREEN).toMatch(/accessibilityLabel="Compare two photo sets"/);
  });

  test('photo-set sheets keep titles and date fields narrow-screen safe', () => {
    // Pin extended for the D30 dynamic-type codemod sweep (campaign item 6):
    // the sweep inserts the exact, grep-able cap
    // immediately after the tag name, before existing props. The narrow-screen
    // guarantee this test pins (single line, tail-ellipsised) is unchanged; the
    // literal is extended to the exact attribute, never weakened to a wildcard.
    // CP-10 batch G lane 1: scanDateValue gained its live-theme override;
    // the pinned single-line, tail-ellipsised contract is unchanged.
    expect(SCREEN).toMatch(/<Text style=\{\[styles\.scanDateValue, live\.scanDateValue\]\} numberOfLines=\{1\} ellipsizeMode="tail">/);
    expect(SCREEN).toMatch(/captureRouteTitle: \{ \.\.\.type\.title/);
    expect(SCREEN).toMatch(/scanDateTitle: \{ \.\.\.type\.bodyStrong/);
  });

  test('the Earlier sets controls are the shared segmented control and one tertiary date action, no loose chips (LOC-867)', () => {
    expect(SCREEN).toMatch(/<SegmentedControl[\s\S]*?accessibilityLabel="Photo library view"/);
    expect(SCREEN).toMatch(/<SegmentedControl[\s\S]*?accessibilityLabel="Photo library sort order"/);
    expect(SCREEN).toMatch(/title=\{rangeLabel\}[\s\S]*?variant="tertiary"/);
    expect(SCREEN).not.toMatch(/segmentTrack|libraryControls|dateButton/);
    expect(SCREEN).not.toMatch(/filterChipActive/);
    expect(SCREEN).not.toMatch(/sortChip/);
    expect(SCREEN).not.toMatch(/datesChip/);
  });

  test('real APK scan-signal export is hidden behind a founder-gated long press', () => {
    expect(SCREEN).toMatch(/getProgressScanCalibrationJson/);
    expect(SCREEN).toMatch(/isProgressScanCalibrationExportAllowed/);
    expect(SCREEN).toMatch(/const canExportCalibration = isProgressScanCalibrationExportAllowed\(user\);/);
    expect(SCREEN).toMatch(/onLongPress=\{canExportCalibration \? exportLatestScanCalibration : undefined\}/);
    expect(SCREEN).toMatch(/volyume_progress_scan_signals_/);
    expect(SCREEN).toMatch(/mimeType: 'application\/json'/);
    expect(SCREEN).toMatch(/dialogTitle: 'Export Volyume scan signals'/);
    expect(SCREEN).not.toMatch(/title="Export scan|title="Export signals|Scan calibration/);
  });

  test('a missing pose is a tile and one tertiary action, never a loose amber link or a local button (LOC-867)', () => {
    expect(SCREEN).toMatch(/function renderAddTile\(m, pose\)/);
    expect(SCREEN).toMatch(/accessibilityLabel=\{`Add a \$\{POSE_LABEL\[pose\]\} photo for this date`\}/);
    expect(SCREEN).toMatch(/<AddAction[\s\S]*?icon="camera-outline"[\s\S]*?accessibilityLabel=\{`Add a \$\{POSE_LABEL\[nextMissingPose\]\} photo for this date`\}/);
    expect(SCREEN).not.toMatch(/completeCheckInButton|completeCheckInText/);
    expect(SCREEN).toContain("route.recommendationLabel || 'Recommended'");
    expect(SCREEN).not.toContain("route.recommendationLabel || 'Best next'");
  });

  test('destructive scan copy says a set delete removes the full scored set', () => {
    expect(SCREEN).toMatch(/const owningScan = findScanForPhotoName\(visibleScans, name\);/);
    expect(SCREEN).toMatch(/deleteProgressScanSession\(uid, owningScan\.id, \{ deleteFiles: true \}\)/);
    expect(SCREEN).toMatch(/setViewerOpen\(false\);/);
  });

  test('camera fallback keeps the active scan pose instead of discarding the draft', () => {
    expect(SCREEN).toMatch(/pickScanPoseFromLibrary/);
    expect(SCREEN).toMatch(/onFallback=\{\(\) => \{ setCaptureOpen\(false\); if \(scanFlow\) pickScanPoseFromLibrary\(scanFlow, capturePose\); else pickFrom\('library'\); \}\}/);
    expect(SCREEN).not.toMatch(/discardScanDraft\(scanFlow\); pickFrom\('library'\)/);
  });

  test('library scan imports abandon unfinished draft sessions on every failed path', () => {
    expect(SCREEN).toMatch(/async function pickScanPoseFromLibrary\(flow = scanFlow, pose = capturePose\)/);
    expect(SCREEN).toMatch(/if \(!ImagePicker\) \{[\s\S]*await abandonLapsedScanFlow\(flow\);[\s\S]*Photo library is not available on this phone/);
    expect(SCREEN).toMatch(/if \(result\?\.canceled\) \{[\s\S]*await abandonLapsedScanFlow\(flow\);[\s\S]*return;/);
    expect(SCREEN).toMatch(/if \(!uri\) \{[\s\S]*await abandonLapsedScanFlow\(flow\);[\s\S]*return;/);
    expect(SCREEN).toMatch(/let savedPhoto = null;[\s\S]*savedPhoto = saved;/);
    expect(SCREEN).toMatch(/catch \(e\) \{[\s\S]*if \(flow\?\.scanId\) await abandonLapsedScanFlow\(flow, savedPhoto\?\.name, savedPhoto\);/);
  });

  test('scan start and score matching are idempotent and asset-owned', () => {
    expect(SCREEN).toMatch(/const captureRouteActionRef = useRef\(false\);/);
    expect(SCREEN).toMatch(/const progressScanOpeningRef = useRef\(false\);/);
    expect(SCREEN).toMatch(/if \(progressScanOpeningRef\.current\) return;/);
    expect(SCREEN).toMatch(/if \(scanDateOpen \|\| scanDatePickerOpen \|\| scanFlow \|\| progressScanOpeningRef\.current\) return;/);
    expect(SCREEN).toMatch(/if \(!route \|\| route\.disabled \|\| captureRouteActionRef\.current\) return;/);
    expect(SCREEN).toMatch(/await openProgressScan\('guided'\);/);
    expect(SCREEN).toMatch(/const scanByPhotoName = useMemo/);
    expect(SCREEN).toMatch(/const scansByDateKey = useMemo/);
    expect(SCREEN).toMatch(/function scanForCheckIn\(item\)/);
    expect(SCREEN).toMatch(/return resolveScanForCheckIn\(item, scanByPhotoName, scansByDateKey\);/);
    expect(SCREEN).toMatch(/const scanForDay = scanForCheckIn\(item\);/);
  });

  // Quick-add fence (progress-photos wave 2, founder gate F2 = tag route):
  // the set-matching function itself must reference the origin marker, so a
  // refactor cannot silently drop the fence and let a quick-add (permanently
  // unscored) photo borrow an unrelated scan's score via same-day
  // coincidence. resolveScanForCheckIn moved into progressPhotosController.js
  // for unit-testability; behavioural coverage lives in that module's test.
  test('quick-add fence: the set-matching function references the origin marker', () => {
    expect(SCREEN).toMatch(/resolveScanForCheckIn,/);
    expect(CONTROLLER).toMatch(/export function resolveScanForCheckIn\(item, scanByPhotoName, scansByDateKey\)/);
    expect(CONTROLLER).toMatch(/const hasUnscoredPhoto = \(item\?\.photos \|\| \[\]\)\.some\(\(photo\) => photo\?\.unscored\);/);
    expect(CONTROLLER).toMatch(/if \(hasUnscoredPhoto\) return null;/);
  });

  test('refresh results are guarded before committing photo and scan state', () => {
    expect(SCREEN).toMatch(/const refreshRequestRef = useRef\(0\);/);
    expect(SCREEN).toMatch(/const \[loadError, setLoadError\] = useState\(false\);/);
    expect(SCREEN).toMatch(/const isCurrentRefresh = \(\) => refreshRequestRef\.current === requestId;/);
    expect(SCREEN).toMatch(/map = await getPhotoMetaMap\(rows\.map\(\(r\) => r\.name\), userId\);[\s\S]*if \(!isCurrentRefresh\(\)\) return;[\s\S]*setPhotos\(rows\);[\s\S]*setScans\(scanRows \|\| \[\]\);[\s\S]*setLoadError\(false\);/);
    expect(SCREEN).toMatch(/setLoadError\(true\);[\s\S]*logError\('ProgressPhotos\.refresh'/);
    expect(SCREEN).toMatch(/finally \{ if \(isCurrentRefresh\(\)\) setLoading\(false\); \}/);
  });
});
