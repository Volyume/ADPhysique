# paper-render

A "paper render" harness: screenshots of EVERY screen Volyume registers, at
phone size, against a real, realistic account, so the design lead and the
founder can see the app's screens without a device-build round trip. Not a
test suite, not shipped code, not picked up by CI (see "Invisible to CI"
below).

## Run it

```
bash scripts/paper-render/run.sh
```

One command. Safe to re-run any number of times (each run clears its own
working state first). Takes a few minutes end to end (seed + mount + convert
+ screenshot every render, then the Welcome, store and phone sets). Never
touches git.

Where it writes (all optional; `paths.js` is the one place that decides):

| Variable | What | Default |
|---|---|---|
| `PAPER_RENDER_SCRATCH` | working root | `<tmpdir>/paper-render` |
| `PAPER_RENDER_OUT_DIR` | full-height PNGs, `index.html`, `report.md` | `<scratch>/paper-renders` |
| `PAPER_RENDER_PHONE_DIR` | `jpg/` and `manifest.json` | `<scratch>/phone` |
| `PAPER_RENDER_CHROME` | the Chromium binary | `/opt/pw-browsers/chromium-1194/chrome-linux/chrome` |
| `PAPER_RENDER_ONLY` | `HomeScreen,CoachOutputScreen`: render only these (Jest stage only, HTML into the work dir) | all |
| `PAPER_RENDER_NO_FOLD=1` | leave the dashed 915 px "fold" marker out of the pages | marker drawn |
| `PAPER_RENDER_CONCURRENCY` | Chromium processes at once in `shoot.js` | 4 |
| `PAPER_RENDER_THEME` | `dark` or `light` (see "Palette and font scale") | `dark` |
| `PAPER_RENDER_HIGHER_CONTRAST=1` | the app's Higher contrast setting | off |
| `PAPER_RENDER_COLOR_BLIND_SAFE=1` | the app's Colour-blind safe (Okabe-Ito) setting | off |
| `PAPER_RENDER_FONT_SCALE` | the phone's own text size, 0.5 to 3 (`2` is Android's largest) | `1` |
| `PAPER_RENDER_REDESIGN=1` | draw the redesigned look (LOC-742): the Jest config maps `lib/redesign` to `redesignOn.js`, the flag on for this run only; the shipped flag in `src/lib/redesign.js` is never edited | off (the real flag decides) |
| `PAPER_RENDER_SET=kit-trial` | the kit trial's three surfaces only (see "The kit trial") | unset |
| `PAPER_RENDER_SET=safety-figures` | Nutrition and Progress in the light theme under each state of the wider safety chain (LOC-1214): `nutrition-` and `progress-` `normal`, `calm`, `scoff2`, `flag`; each state set through the app's own writers and reset after its render; run with `PAPER_RENDER_REDESIGN=1` (and `PAPER_RENDER_FONT_SCALE=2` for the largest text), then `shoot.js` and `clipCheck.js` | unset |
| `PAPER_RENDER_SET=today-states` | Today in the light theme in three states (LOC-869): `today-morning` (weigh-in not logged), `today-after-workout` (newest session this morning), `today-empty` (a new account, no programme); run with `PAPER_RENDER_REDESIGN=1`, then `shoot.js` and `clipCheck.js` | unset |

Output:

```
<out>/NNN-ScreenName.png                 one full-height PNG per registered screen (dark, persona "Alex")
<out>/NNN-ScreenName-<variant>.png       its extra states (see below)
<out>/index.html, report.md              contact sheet by group; per-screen detail
<out>/welcome/{today,train,progress}.jpg, <out>/store/{play,appstore}/NN-name.png
<phone>/jpg/NNN-ScreenName[-variant].jpg 540 px wide, quality 72, full height
<phone>/manifest.json                    one object per render (file, screen, variant, group, heightPx, state, error, ...)
```

`NNN` is the screen's number in the every-screen list (two digits, three when
the app registers more than 99 screens, as it does now). A variant shares its
screen's number.

## Palette and font scale

With none of the four variables above set, every render is exactly what it
was: dark, neither modifier, font scale 1. Set, a run renders in that palette
or text size through the app's own code, never by recolouring the output:

- the palette goes into theme.js's own `applyAccessibility()` before any
  screen module loads (the legacy singleton every `StyleSheet.create` reads,
  as `App.js` does at boot) and into the store's `accessibility`, which
  `useTheme()` resolves; the page background is `resolveTheme()`'s;
- the font scale goes into the window's `fontScale` and
  `PixelRatio.getFontScale()` (the app reads both for its own layout
  choices), and `treeToHtml.js` scales each Text as React Native's text
  renderer does: `fontSize`, `lineHeight` and `letterSpacing` times the
  scale, capped at the Text's `maxFontSizeMultiplier` (the app's
  `fontScaleCaps`), not at all under `allowFontScaling={false}`, both
  inherited by nested Text.

A variant run needs `PAPER_RENDER_ONLY` or `PAPER_RENDER_SET` (the later
passes each fix their own theme). Files carry the variant in their name:
`-light`, `-hc`, `-cvd`, `-fs2`. `a11yParams.js` reads the variables;
`a11yParams.test.js` pins them (below).

## The logger's personal-best state

`NNN-ActiveWorkoutScreen-pr` is the logger the moment a personal best is logged: the "Personal best" record line
under the set table and the app's own "New personal best: ..." toast. The variant presses the screen's own Log
set button (`interactKey: 'logPersonalBest'` in `screenPlan.js`, the step in `paper-render.test.js`), twice,
because the first tap on suggested numbers only confirms them, and mounts the app's real `ToastProvider`
(`realToast: true`; `mockPreamble.js` keeps the no-op provider for every other render). The step throws if the
record line or the toast is missing, so the render shows as FAIL instead of a picture of a state not reached.
`loggerPrState.test.js` pins the wiring. The weight in the toast is the seeded persona's, not the approved frame's
sample figure.
## The stored reference, and what a run deletes (LOC-873, F-385, F-386)

**A stored reference.** `docs/design/render-reference/412-redesign.json` is the Jest
stage's result for every registered screen at 412 wide, text scale 1, the redesign on
(the shipped look), recorded from main `ad4a66da3` plus the LOC-873 branch: per screen,
did it mount, what kind of page it is (content, loading, error) and how tall the page
the converter built is. `scripts/paper-render/referenceCheck.js` records and compares:

```
# the Jest stage alone (about four minutes, no Chromium), then:
node scripts/paper-render/referenceCheck.js compare <scratch>/paper-render-work/report-data.json docs/design/render-reference/412-redesign.json
node scripts/paper-render/referenceCheck.js record  <report-data.json or phone manifest.json> <reference.json> --set=<conditions>
```

compare exits 1 when a screen is missing, stopped mounting, changed kind of page, or
changed height by more than 8%. It reads what the run records and nothing else: not a
pixel, colour or alignment. Run it before and after a screen change to see WHICH
screens moved, then look at those. **Not stored:** a 360 wide or 2.0x text reference (a
variant run is limited to `PAPER_RENDER_ONLY` or `PAPER_RENDER_SET` by design, so there
is no every-screen variant run to record), light or dark under the old flag-off look,
the four suppressed personas (calm mode, positive SCOFF, open flag, failed read), and a
performance baseline (render time on a shared server is load; cold start, keystroke
cost and frame timing are device measurements, register row F-118).

**What a run deletes.** `shoot.js` used to remove its whole output folder first. It now
removes only the PNGs of its own set (`outputClean.js`): a 2.0x text run no longer
deletes the 412 set beside it, and a folder with other files in it is not emptied. A
screen that stopped drawing still leaves no stale picture of its own set.

**Large text in a test.** `src/__tests__/helpers/fontScale.js` (`withFontScale(2, () => ...)`)
renders a component at the phone's largest text size inside a Jest test; this harness
does the same for a picture with `PAPER_RENDER_FONT_SCALE=2`.

## The kit trial

`PAPER_RENDER_SET=kit-trial` renders three surfaces and nothing else, so the
same state can be rendered from the app before the trial and from the trial
and compared: `today` (Today with the persona's plan: the session card and
the weekly check-in on the Today line, the plan update choice set aside first
with its own "Not now"), `logger` (the workout logger mid-session) and
`checkin-notice` (the Today line's check-in notice on its own: `TodayLine`
with the item `resolveTodayLine()` returns for a due check-in).

On a commit that carries the React Native Reusables kit
(`scripts/compile-kit-styles.cjs` exists), kit parts are drawn through
NativeWind class names. The Jest driver compiles them with that script (the
trial's own: NativeWind's Tailwind CLI and css-interop compiler, as its Metro
plugin does for a device bundle), injects the result into the real
css-interop runtime and sets its colour scheme to the palette's, so each
`className` resolves to the style a device draws. The trial's lucide icons
draw their real paths: `jest.config.js` drops the trial's
`lucide-react-native` stand-in mapping and `mockPreamble.js` unmocks the
repo-root `__mocks__` stand-in. On a commit without the kit none of this does
anything.

To render the app before the trial with the same harness, export that commit
outside the repo (`git archive <sha> | tar -x -C <dir>`), link a
`node_modules` installed for it, and copy this folder over its
`scripts/paper-render`.

## The clip check

`node scripts/paper-render/clipCheck.js` (LOC-768 round 3d, the recurrence guard for design items 61 and 62). Run it
after the Jest stage; it lays out every frame's HTML in Chromium and reports each text run that is wider than the block
it sits in (`own-box`), runs past an ancestor that clips (`ancestor`, overflow hidden, clip, auto or scroll) or past the
page edge (`page`), all with a 1 px tolerance. The page edge is the phone's width, not the Chromium window: headless
Chromium holds the window at 500 px or more whatever `--window-size` says, so text ending between 360 and 500 would
otherwise pass (found in review of LOC-805). Width only. Text the design cuts on purpose (a one-line ellipsis or a
line clamp, `numberOfLines`) is listed as "cut by design", not as a hit. It prints one `HIT` line per run, a summary
line, writes `<scratch>/paper-render-work/clip-report.json` and exits 1 when anything is a hit. The page width and
text size are the Jest stage's (`PAPER_RENDER_WIDTH`, `PAPER_RENDER_FONT_SCALE`), so run the stage and then the check
once per variant (412, 360, and 360 with `PAPER_RENDER_FONT_SCALE=2`). The check (and `shoot.js`) reads the width from
`report-data.json` (`a11y.width`, `stageWidth.js`), so a second command run without the variable still measures at the
width the frames were rendered at; a `PAPER_RENDER_WIDTH` that contradicts it stops the run (exit 2). `PAPER_RENDER_CLIP_ONLY=body-metrics,logger`
limits it to frames whose label contains one of those. `PAPER_RENDER_CONCURRENCY` (default 2 here) sets the Chromium
processes. A frame with visible text but no run laid out (Chromium without `FONTCONFIG_FILE` has no font to lay text out with, see "Running Chromium without root") is reported `NOT MEASURED` and the run exits 1; it used to read "0 text runs, 0 hits" and exit 0 (LOC-816, QA). The same holds for the run: a screen that did not mount (the render stage records that and carries on), or whose HTML file is gone, is `NOT MEASURED` with the reason (exit 1), and a run that selects no frame at all, a misspelt `PAPER_RENDER_CLIP_ONLY` or an empty `report-data.json`, stops with the reason (exit 2) and never prints "0 frames, 0 hits" as a pass (LOC-816, review). `clipCheck.test.js` (beside the other harness tests, never in an `__tests__` folder) pins it on small pages with a known answer.

## Running Chromium without root (no system browser)

When `/opt/pw-browsers` is absent and packages cannot be installed:

```
mkdir -p $S/pw/chromium-1194 && cd $S
curl -sSL -o chromium-linux.zip https://cdn.playwright.dev/dbazure/download/playwright/builds/chromium/1194/chromium-linux.zip
python3 -I -c "import zipfile,sys,os; z=zipfile.ZipFile(sys.argv[1]); z.extractall(sys.argv[2]); [os.chmod(os.path.join(sys.argv[2],i.filename),(i.external_attr>>16)&0o777) for i in z.infolist() if (i.external_attr>>16)&0o777]" chromium-linux.zip $S/pw/chromium-1194
ldd $S/pw/chromium-1194/chrome-linux/chrome | grep 'not found'
```

Fetch each missing library's Debian package (the server has no apt lists;
take `Filename` and `SHA256` from the mirror's
`dists/<release>/main/binary-amd64/Packages.xz`, download from
`http://deb.debian.org/debian/<Filename>`, check the hash), unpack each with
`dpkg-deb -x <deb> $S/libroot`, and repeat `ldd` until nothing is missing.
On Debian 13 (trixie) these were enough: libglib2.0-0t64 libnspr4 libnss3
libdbus-1-3 libatk1.0-0t64 libatk-bridge2.0-0t64 libcups2t64 libxcb1
libxkbcommon0 libatspi2.0-0t64 libx11-6 libxcomposite1 libxdamage1 libxext6
libxfixes3 libxrandr2 libgbm1 libcairo2 libpango-1.0-0 libasound2t64 libxau6
libxdmcp6 libxi6 libxrender1 libatomic1 libavahi-client3 libavahi-common3
libdrm2 libfontconfig1 libfreetype6 libfribidi0 libharfbuzz0b libpixman-1-0
libpng16-16t64 libthai0 libxcb-render0 libxcb-shm0 libbsd0 libmd0 libdatrie1
libgraphite2-3 libbrotli1 libwayland-server0 libexpat1 fontconfig-config
fonts-dejavu-core. Then a `fonts.conf` with `<dir>$S/libroot/usr/share/fonts</dir>`
and a `<cachedir>`, and run with:

```
export LD_LIBRARY_PATH=$S/libroot/usr/lib/x86_64-linux-gnu:$S/libroot/lib/x86_64-linux-gnu
export FONTCONFIG_FILE=$S/fc/fonts.conf
export PAPER_RENDER_CHROME=$S/pw/chromium-1194/chrome-linux/chrome
```

Without the libraries Chromium exits 127. Every launch carries
`--disable-dev-shm-usage` (`paths.js` `CHROME_FLAGS`): with this server's
64 MB `/dev/shm`, concurrent shots crashed and stalled at random without it.

## What is rendered

**Every screen the app registers.** `registry.js` reads
`src/navigation/RootNavigator.js` as text (every `<Stack.Screen>` in every
stack, de-duplicated by component) and `screenPlan.js` turns that into the
list. Nothing is hand-listed, so a screen added to the navigator is rendered
on the next run (with empty route params and a name in
`screensWithoutParamsEntry` in `report-data.json`), and a screen removed from
it drops out. The dormant billing screens (ProUpgrade, Subscription,
CascadeGate, SubscriptionPolicy) are not registered, so they are not rendered.

Each is mounted with the persona seed, in the dark theme, with the route
params it reads (`screenPlan.js` PARAMS, each taken from the screen's own
`route.params` use), built from the seed's ids: the plan, the routines, the
exercises, a finished workout, the block, the week starts, the mock challenge.
A screen that needs server data the harness does not have (Community posts,
profiles, groups, messages) is rendered in whatever state it shows without
it (loading, empty, "could not load"); `manifest.json`'s `state` says which.
A screen in a tab's stack has that tab's real five-tab `VolyumeTabBar` docked
beneath it, as on a device (the ActiveWorkout route hides the band itself).

**Groups** (`group` in the manifest): the first tab, in tab order (Today,
Train, Nutrition, Coach, Community), whose stack registers the screen;
overridden to **Settings** for the Settings screens and everything
SettingsScreen opens, and to **Setup and sign-in** for the setup wizard and
screens only the signed-out, consent and onboarding stacks register. **Other**
is the fallback for a screen none of those place. `stacks` in the manifest
lists every navigator that registers the screen.

**Extra states** (suffix after the number and name):

| Suffix | Screen | State |
|---|---|---|
| `feed`, `people`, `groups`, `you` | CommunityHubScreen | the hub's four segments (the `segment` route param) |
| `history` | WorkoutSummaryScreen | a finished session reopened from history (readOnly) |
| `month`, `block` | YearOfLiftsScreen | the RecapStory route's monthly and block recaps |
| `coaching` | ProOnboardingScreen | the CoachingSetup route in the Coach stack |
| `signup` | WelcomeScreen | the sign-up sheet |
| `day0` | Today, Coach, Nutrition, Train, Recovery, Consistency, VolumeHeatmap | a brand-new account |
| `light` | Today, Coach, Nutrition, Recovery, Consistency, VolumeHeatmap | the light theme |
| `planned` | DiaryScreen | the day has a generated meal plan |
| `decision` | HomeScreen, YouScreen | this week's check-in done and its coaching decision saved (the Today decision line; Coach "This week's decision") |

Coach without this week's decision is the plain `YouScreen` render (the
persona's decision is last week's, so Past decisions shows and This week reads
"Check-in is open"). Settings and Settings > Profile are SettingsScreen and
SettingsProfileScreen like any other.

## The tab bar fixture

`TAB_DEFS` in `paper-render.test.js` is an explicit copy of RootNavigator's
five tabs: Today, Train, Nutrition, Coach, Community, with the route names
(`HomeTab`, `PlansTab`, `DiaryTab`, `ProfileTab`, `CommunityTab`), titles and
icons (the kit glyph on each `shellTabs.js` constant, one per tab, no filled twin)
RootNavigator uses. The first test parses `RootNavigator.js` and `shellTabs.js` and fails
if the fixture or the module disagree, so a future change to the tabs stops the harness instead
of quietly rendering stale ones (how it went wrong after D231).

## The Welcome screen's captures

The first-launch Welcome screen shows three real captures of the app (register
D145): Today, a set being logged, the day's nutrition. The founder,
2026-09-26: the captures were rendered by Claude Code, not taken by hand, so
they are rendered here from the current app and refreshed whenever those
screens change (register D211).

`run.sh` makes them on every run: the Welcome pass mounts Today, Train and Progress
(owner card p3, 11 Dec 2026, F-024: the Welcome screen shows the new screens; light
theme; `PAPER_RENDER_SET=welcome PAPER_RENDER_REDESIGN=1 bash run.sh` makes only these) for the same "Alex" persona as one phone screen each
(`treeToHtml` `opts.phone`: the screen fills the height, the real
`VolyumeTabBar` sits at its foot, the fold line is not drawn), on a clean
account (the how-you-train offer and the meal-reminder offer dismissed through
the storage keys their own buttons write, removed again after the pass);
`welcome.js` shoots each at 412 CSS pixels and twice the density, crops the
phone height (headless Chromium leaves the bottom of its window unpainted, so
the window is shot taller), scales to the assets' 480 x 940 and encodes JPEG
with CanvasKit, into `<out>/welcome/{today,train,progress}.jpg`. It never
writes into `assets/`: copy the three files into `assets/welcome/` after
looking at them.

Skia drawing (the calorie ring) renders for real: the Skia mock in
`mockPreamble.js` records each path's `moveTo`/`lineTo`/`close`, and
`treeToHtml.js` draws a `Canvas`'s `Path`s as SVG from those commands, so the
ring is the app's own geometry, not an unknown-type box.

## The store listing screenshots

D211's own "Open, founder-side" note: the Play and App Store listing pages are
separate uploads in the consoles; this harness renders a full store set the
same way it renders the Welcome captures. `run.sh` makes them on every run,
after the Welcome captures: the store pass mounts ten captures for the same
"Alex" persona in dark theme, on the same clean account -- Today, Train, a set
being logged, the workout summary, **Coach** (it was Progress before the D231
layout rework removed that tab), Recovery twice (the muscle figure and the
"Your recovery speed" card), Nutrition, the weekly coaching decision and
Community -- each as one phone screen with the real `VolyumeTabBar` at the
foot for every capture that is a tab screen. Each capture is rendered TWICE,
once per store platform's own aspect ratio at 412 CSS pixels wide: Play (1080
x 1920) and the App Store (1290 x 2796). `store.js` shoots each at the device
scale that puts that platform's target width in physical pixels, crops
Chromium's unpainted window tail and scales the result onto a CanvasKit
surface of the exact target size, into `<out>/store/play/NN-name.png` and
`<out>/store/appstore/NN-name.png` (PNG, lossless uploads). The entries live
in `REPORT.store`, never `REPORT.screens`. It never writes into the repo.

## How it works

Stages, run in sequence by `run.sh`:

1. **`paper-render.test.js`** (a Jest file, run with the harness's own
   `jest.config.js`; see "Invisible to CI"). `mockPreamble.js` mocks the
   native/Expo/navigation wall the same way `src/__tests__/screen-mount.test.js`
   does, with one real change (`expo-sqlite` is `expoSqliteShim.js`, a
   `node:sqlite`-backed shim, so `src/lib/database.js` runs its own real
   schema + migrations) and a handful of mount-fidelity fixes a crash-sweep
   mount never needed (`mockPreamble.js`'s own header lists them, each also
   called out at its `jest.mock()` site). `seedPersona.js` seeds a realistic
   user ("Alex": eleven weeks of training history, a 10-day recent block,
   three logged meals today, 14 days of weigh-ins, a decided coaching week, a
   weekly check-in ready to fill in today) through the app's OWN write
   functions -- `database.js`, `food/db.js`, `seedExercises.js` -- never a raw
   INSERT. `seedDayZeroPersona()` seeds a second, brand-new account for the
   day-zero renders. Every screen is mounted with `react-test-renderer`
   (screen-mount's own lifecycle pattern; `useRoute()` and `useNavigation()`
   return the route and navigation the screen was mounted with), converted to
   a tree (`tree.toJSON()`, or a manual walk for a screen whose
   `RefreshControl` prop makes that throw), then to a standalone HTML document
   (`treeToHtml.js`). Per-screen failures are caught and recorded rather than
   failing the whole run -- "if a screen will not mount, record why and move
   on". The test blocks: the tab-bar fixture check; the every-screen dark pass
   with its extra states; day zero; Welcome; store; Nutrition with a planned
   day; the light theme (a `jest.resetModules()` reload so `theme.js`'s legacy
   singleton reflects light colours); and, after a reload back to dark, this
   week's coaching decision (last, because it changes the persona's data).
2. **`shoot.js`** (plain Node, no Jest). Reads `report-data.json`, measures
   each page's real height in headless Chromium, screenshots it at 412 CSS px
   wide, `--force-device-scale-factor=2`, at exactly that height, crops to it
   with CanvasKit, then builds `index.html` and `report.md`.
3. **`welcome.js`**, **`store.js`**: see above.
4. **`phoneSet.js`**: scales each PNG to 540 px wide, encodes JPEG quality 72
   with CanvasKit, and writes `manifest.json`.

## The converter (`treeToHtml.js`)

Maps a `react-test-renderer` host tree onto real HTML/CSS close enough to
React Native's own Yoga layout for a design review to trust:

| RN concept | HTML/CSS |
|---|---|
| `View` (and other container-like types: `ScrollView`, `Pressable`, `TouchableOpacity`, `FlatList`, `SafeAreaView`, `GestureDetector`, `WebView`, `Swipeable`, `KeyboardGestureArea`, ...) | `<div>` with RN's own Yoga defaults (`display:flex;flex-direction:column;align-items:stretch;flex-shrink:0;box-sizing:border-box;position:relative;min-width:0`) as the base, RN style props layered on top |
| `flex: n` | `flex: n 1 0%` (RN's own resolved shorthand, not CSS's) |
| `StyleSheet.hairlineWidth` | already resolved to `1` by the time the converter sees it (it's just a numeric style value); shadows are not mapped |
| `Text` | its own box (size, flex, margin, padding, border, background, as a View's but without the container defaults), `fontSize`→px, `lineHeight`→px, `letterSpacing`→px, each times the font scale as React Native applies it (see "Palette and font scale"), `color` (a Text of its own with **no** colour renders **black**, RN's own default -- surfaced honestly, never hidden behind a fallback; a nested Text with none inherits its parent's colour, font and line height, as in RN), `textAlign`, `numberOfLines`→`-webkit-line-clamp`, `fontVariant: ['tabular-nums']`→`font-variant-numeric:tabular-nums` |
| Custom fonts | by FACE name only, never numeric `fontWeight` (RN reads `fontWeight` for the OS accessibility bold-text setting, not to pick a face on a custom font registered face-by-face). `font-synthesis: none`. Faces: `Inter-Regular` 400, `Inter-Medium` 500, `Inter-SemiBold` 600, `Inter-Bold` 700, `Inter-ExtraBold` 800, `InterDisplay-Bold` 700, `InterDisplay-ExtraBold` 800, loaded from `assets/fonts/*.ttf`. **CSS string values are single-quoted** (`font-family:'Inter-Regular'`), not double-quoted -- see "Bugs found" below. |
| `Ionicons` | a `<span>` in the real Ionicons TTF (`node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf`), codepoint looked up from that package's own glyph map JSON |
| `react-native-svg` (`Svg`, `Path`, `Rect`, `Circle`, `Ellipse`, `Line`, `G`, `Defs`, `LinearGradient`, `Stop`, `ClipPath`, nested `Text`) | real inline `<svg>` |
| `Image` | the image file, embedded as a data URI `<img>` at the node's size with its `contentFit` / `resizeMode` (`tintColor` as a mask). The source resolves through the harness's Jest config (`{ testUri: <absolute path> }`, see below), a `file://` or absolute `uri`, or a `data:` URI. A remote URL, a numeric asset id or a missing file keeps a `#1c1b19` box with a `1px solid #2a2926` border and is counted as `image-unresolved:<why>` in `report.md` section 3. |
| `Switch` | a 51×31 pill, track/thumb colours from props |
| `TextInput` | a `<div>` showing `value`, or `placeholder` in a muted colour when empty |
| Anything else | a `<div>` with a small grey type-name label in the corner (position/size/count all deliberate), so a genuinely unhandled type is visible and countable rather than silently blank. `report.md` section 3 lists every one seen, with counts. |
| `zeego/context-menu`'s `ContextMenuItem*`/`ContextMenuSeparator`/etc. | **hidden entirely** (rendered as nothing) -- the one exception to "unknown types get a label". See "Bugs found" below. |

### Images

package.json's jest config maps every image `require` to
`__mocks__/asset-stub.js`, which exports the number `1`, so under the real
test suite `require('../../assets/volyume-v-compact.png')` is `1` and the
file is lost. The harness's own `jest.config.js` (package.json's `jest` block,
with the changes its header lists) sends images through `assetTransform.js` instead, which
returns react-native's own `{ testUri: <path> }`, with an absolute path. The
converter reads the file from there. Nothing under package.json is touched;
`npm test` still sees `1`.

### Height

Chromium's headless `--screenshot` is a fixed-viewport capture, not a
full-page one. `treeToHtml.js` puts a small script in every page that reports
the laid-out height once the fonts are in (`data-pr-height`); `shoot.js` reads
it with `--dump-dom`, shoots a window of that height plus Chromium's measured
window-to-viewport gap, and crops the PNG to exactly the page height. Pages
cap at 30,000 CSS px (a 60,000 px PNG); one that hits the cap is flagged in
`report.md`. (The converter's own height estimate, `pageHeightPx`, is kept in
`report-data.json` as a fallback if a measurement fails.)

## Bugs found this way, fixed in this harness's own files

Opening real renders with the Read tool (not just reading the diff) surfaced
real defects, all fixed in `treeToHtml.js` / `mockPreamble.js` / the driver,
none in `src/`:

1. **Every screen's type scale was invisible.** `style="..."` attributes
   embedded a literal `"Name"` inside `font-family` (and Ionicons' own
   `"Ionicons"`), which closes an HTML **double-quoted** attribute early --
   silently dropping `font-family` itself plus every CSS property listed
   after it. Fixed by single-quoting those CSS string values.
2. **ActiveWorkoutScreen's long-press menu leaked onto the row.** The shared
   repo-root mock for `zeego/context-menu` renders `Root`/`Content` as an
   always-visible passthrough with no open/closed state. Fixed with a small
   `HIDDEN_TYPES` set in `treeToHtml.js`.
3. **Every Image was a dark box**, so the header brand mark and avatars looked
   broken. Now drawn from the real file (see "Images").
4. **The harness went stale when D231 changed the tabs** (six tabs, a Progress
   tab, two deleted screens). The tab fixture is now checked against
   `RootNavigator.js` and the screen list is read from it.
5. **Every Text lost its own box** (LOC-649): only its font properties were
   mapped, so a Text's `width`, `flex`, `margin` and `padding` were dropped.
   This was the cause of the logger's SET/LAST/KG/REPS header looking bunched
   left (its column widths are on the labels), long recorded as a harness
   artefact; and the kit trial's alert text, indented by its own padding, ran
   under its icon. A clamped Text with padding now clamps inside the padding
   (Chromium otherwise paints the clipped line into it).
6. **A nested Text with no colour drew black** (LOC-649) instead of
   inheriting its parent's colour, font and line height.
7. **Concurrent shots stalled at random** (LOC-649): see the Chromium section.

## State coverage

Every registered screen, in every state that changes what is drawn, in dark, light and largest text. A separate pass
beside the run above (`PAPER_RENDER_STATES=1`); it changes nothing the normal run produces.

The states (`states.js`), each one mechanism for every screen:

| State | What it is |
|---|---|
| `full` | the default persona; Community screens see a filled Community |
| `empty` | a brand-new account (the day-zero persona), alone in the database |
| `loading` | the first commit, before any awaited read resolves |
| `error` | every `get*`, `read*`, `list*`, `load*`, `fetch*`, `search*` export of `src/lib/database`, `src/lib/food/db` and `src/lib/community/*` rejects, and so do the gym challenge reads; writes work |
| `offline` | NetInfo reports no connection, `fetch` rejects, the Supabase mock answers as supabase-js does when it cannot reach the server, the challenge calls reject; local reads work |
| `calm` | calm mode on |
| `flag` | an open ED flag |
| `paused` | coaching paused |
| `firstWeek` | only the last three days of weigh-ins (the persona otherwise unchanged) |

Every mount is a cold start: modules reloaded, database and AsyncStorage put back to the account's snapshot, ids
reseeded. The toast and alert hosts are mounted above every screen, as `App.js` does. A frame whose HTML is
byte-identical to the screen's `full` frame in the same appearance is recorded as `sameAs: "full"`, which shows the
state does not change what is drawn there; it is not photographed. A mount that fails fails the run (once, at the end,
with the whole list). Only each screen's base route is drawn, not the extra variants above.

```
export PAPER_RENDER_CHROME=/path/to/chrome   # if the default in paths.js is not there
PAPER_RENDER_STATES=1 bash scripts/paper-render/run.sh                                    # all screens, dark light fs2
PAPER_RENDER_STATES=1 PAPER_RENDER_ONLY=HomeScreen PAPER_RENDER_APPEARANCES=dark bash scripts/paper-render/run.sh
```

`PAPER_RENDER_ONLY` writes `results.json` only (no screenshots, no index). `PAPER_RENDER_NO_SHOTS=1` skips the
screenshots. Output, under `$PAPER_RENDER_SCRATCH`:

```
state-renders/<dark|light|fs2>/NNN-Screen--<state>.png   the full frame and every frame that differs from it
state-renders/<appearance>/results.json                  per screen and state: mounted, hash, sameAs, text, errors
state-coverage.json                                      the three appearances merged
```

To refresh the committed index after a change that moves a frame or registers a screen: run all three appearances,
then copy the merged file and check it.

```
cp "$PAPER_RENDER_SCRATCH/state-coverage.json" docs/design/render-coverage/state-coverage.json
node scripts/paper-render/coverageCheck.js check
```

`src/__tests__/renderCoverage.guard.test.js` reads that file in `npm test` and fails when a screen, state or appearance
has no entry. It does not run the harness, so it cannot see that a frame has changed: `coverageCheck.js diff
<committed> <fresh>` does that, after a fresh run.

## Invisible to CI

```
npx jest --listTests | grep -c paper-render
```

prints `0`: `package.json`'s `jest.testMatch` only matches `**/__tests__/**`
and `**/tests/**`, and `paper-render.test.js` lives directly under
`scripts/paper-render/` (every harness test sits there, none in an `__tests__`
folder: `clipCheck.test.js` once did and made `run.sh` refuse, LOC-805). The
harness's own Jest config
(`scripts/paper-render/jest.config.js`) is passed explicitly with `--config`;
Jest only auto-discovers a config in the root directory. `run.sh` checks the
`listTests` line itself before every run and refuses to continue if it ever
stops being true. `src/__tests__/paperRenderInvisible.guard.test.js` pins the same
rule in `npm test`, so a misplaced harness test fails there first.

`npm run lint` does not lint this folder (`eslint.config.js` ignores
`scripts/**`).

## Known limitations (also in `report.md`, per-run)

- **`Canvas` drawing other than paths** (`@shopify/react-native-skia`, mocked
  to a bare string host type): paths are drawn from their recorded commands;
  any other Skia drawing has no HTML equivalent and renders as the generic
  unknown-type box. The surrounding card's own labels and values are real text
  either way.
- **Server data is not faked.** Community feeds, profiles, groups and
  messages come back empty from the mocked Supabase, so those screens show
  their loading, empty or "could not load" state. The gym challenge API is
  the one network edge mocked with plausible data.
- **Cameras and native pickers do nothing.** A screen that opens the camera
  (barcode and label scanners, the clip camera) shows whatever it shows with
  the camera modules mocked; see its entry in the manifest.
- **`CoachOutputScreen` recomputes its decision live** via the real,
  deterministic `runWeeklyCoach()` engine on mount and re-persists it (by
  design). It mounts after Today and Coach in the dark pass, so those show the
  seed's hand-authored decision (read first), while CoachOutputScreen itself
  and the later passes show the engine's own recomputed one.
- **Disclosed data-layer bypasses** (Community "me" profile,
  `@volyume_notification_prefs.checkinDay`, the coach decision's authored
  content, this week's authored decision for the `decision` renders): no local
  write function exists for the first two -- both are client-only/cache-only
  state -- and the coach decision would need the live engine's ~20
  interdependent inputs correctly wired. All are named in `seedPersona.js`'s
  own `report.bypassedWrites` and repeated in `report.md` section 1.

## Journeys

```
PAPER_RENDER_JOURNEYS=1 bash scripts/paper-render/run.sh
```

Six core flows (first log, a session, a weigh-in, a check-in, a meal plan, a Community post) walked screen by screen.
Off by default; the normal and state passes are unchanged. Each step presses the screen's real control (its `onPress`
or `onChangeText`), the next screen is mounted from the navigation call the app made, with that call's params, and the
step asserts what is on screen and, where it writes, the row in the database. A failed assertion fails that
journey's Jest test with the journey and step named. Output, under `$PAPER_RENDER_SCRATCH/journey-renders/`:
`<journey>/<nn>-<step>.html` and `.png`, and `journeys.json` (steps, controls, assertions, findings, any "needs a
phone" stop). `PAPER_RENDER_JOURNEY=weigh-in,session` runs some of them; `PAPER_RENDER_NO_SHOTS=1` skips the PNGs.

What it does not cover: native parts (camera, keyboard, system sheets, gestures), animation, and the server. The
Community post is answered by the harness's stand-in server. A screen is remounted when the person goes back to it,
where a phone keeps it mounted.

To add a step, add to the journey in `journeyFlows.js`:

```js
await j.step('Name of the step', 'the control pressed', () => j.press('Its spoken label'), async (t) => {
  t.see('text that must be on screen');
  t.gone('text that must not be');
  t.equal(await rows('SELECT ...', [userId]), [expected], 'what was written');
});
```

`j.press` takes a label, testID, title or visible words (or a RegExp); `j.type(field, text)` types; `j.tab(title, route)`
taps a tab; `j.untilNavigated()` waits for a press whose navigation comes later; `j.needsPhone(why)` stops a journey at
a step only a phone can do. A new journey is an entry in the list at the foot of that file, with the account it starts
in (`full`, `empty`, or one built in `accounts` there). `journeyEngine.js` holds the walking, `accounts.js` the seeded
accounts (shared with State coverage).

## Files

- `run.sh` -- the one command.
- `paper-render.test.js` -- Jest driver.
- `journeys.js`, `journeyFlows.js`, `journeyEngine.js` -- the journey pass; `accounts.js` -- the account snapshots it
  shares with the state pass.
- `jest.config.js`, `assetTransform.js` -- the harness's own Jest config and
  image transform.
- `registry.js`, `screenPlan.js` -- the every-screen list (from
  RootNavigator.js), groups, route params, tab bar placement, extra states.
- `seedPersona.js` -- realistic persona + day-zero account, real write functions.
- `mockPreamble.js` -- the mock wall.
- `expoSqliteShim.js`, `dbCryptoPassthrough.js` -- the real-SQLite data layer.
- `treeToHtml.js` -- the converter.
- `shoot.js` -- screenshots + `index.html` + `report.md`.
- `welcome.js`, `store.js` -- the Welcome captures and the store screenshots.
- `phoneSet.js` -- the 540 px JPEGs and `manifest.json`.
- `paths.js` -- where everything is read and written, and the Chromium flags.
- `a11yParams.js` -- the palette and font scale a run renders in;
  `a11yParams.test.js` pins it, the converter's font scaling and Text box,
  and the shared Chromium flags (run it with `npx jest --config
  scripts/paper-render/jest.config.js scripts/paper-render/a11yParams.test.js`).
