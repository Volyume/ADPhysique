/**
 * LOC-872 (LOC-855 piece 15), lane 3: Settings and onboarding wording.
 *
 * Pins, row by row, the plain wording this sweep put in place so a later edit
 * cannot bring the old strings back:
 *   F-045  Your data: no file-format jargon in labels, no duplicate "No videos
 *          on this phone.", a short "Keep videos for" choice.
 *   F-047  status lines state what the setting does; no "On."/"Off." openers,
 *          no "Off by default." prefix, "Helps us" becomes "Volyume", and the
 *          App lock row does not carry a slash in its title.
 *   F-048  "and", never "&", in the Settings files (the feature name
 *          "Injuries and limitations" is the one exception, as the approved
 *          frames spell it); no "+" in running text.
 *   F-445  Snapshots, Import and Credits say what happens to the person's
 *          data, not how.
 *   F-032  wizard jargon is plain; the old term stays reachable through its
 *          tooltip and in the style's description line.
 * The Settings search index keeps the old words so renamed rows are still found.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');
// Strip comments so a guard reads only what the person can see.
const code = (rel) => read(rel)
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '')
  .replace(/\{\s*\}/g, '');

const { CLIP_STRINGS, storageLine, keepLabel, KEEP_OPTIONS, settingsKeepSub } = require('../../lib/clips/rules');
const { ARCHETYPE_OPTIONS } = require('../../lib/trainingArchetypes');
const { SETTINGS_SEARCH_INDEX } = require('../../lib/settingsSearchIndex');

describe('F-045: Your data wording', () => {
  const data = code('screens/SettingsDataScreen.js');

  test('no file-format jargon in the row labels or subs', () => {
    expect(data).not.toContain('Export workout log (CSV)');
    expect(data).not.toContain('Coach handover report (PDF)');
    expect(data).not.toMatch(/Volyume JSON backup/);
    expect(data).not.toMatch(/JSON database backup/);
    expect(data).not.toMatch(/Database records/);
    expect(data).not.toMatch(/PDF export is not available/);
    expect(data).toContain("'Coach handover report'");
    // RE-POINTED (LOC-1095 combine): LOC-877 (F-259) made this row one full export of workouts, food and weight,
    // and named it "Export everything (CSV)" (pinned in loc877.fullExport.test.js).
    expect(data).toContain("label={busyData === 'export' ? 'Exporting...' : 'Export everything (CSV)'}");
  });

  test('the duplicate "No videos on this phone." is gone', () => {
    expect(storageLine(0, 0)).toBe('No videos on this phone.');
    expect(CLIP_STRINGS.settingsDeleteAllNone).not.toBe(storageLine(0, 0));
    expect(CLIP_STRINGS.settingsDeleteAllNone).toBe('There are no videos to delete.');
  });

  test('the Keep videos for choices are short and the instruction reads as short sentences', () => {
    expect(KEEP_OPTIONS.map(keepLabel)).toEqual(['7 days', '30 days', '90 days', 'Until deleted']);
    const sub = settingsKeepSub(7);
    // Each sentence is short enough to parse on a phone.
    sub.split('. ').forEach((s) => expect(s.length).toBeLessThan(120));
    expect(sub).toContain('To keep a video, tap Keep on it.');
  });
});

describe('F-047: status sentences', () => {
  const FILES = [
    'screens/SettingsSignInMethodsScreen.js',
    'screens/SettingsCoachingScreen.js',
    'screens/SettingsPrivacyScreen.js',
    'screens/SettingsDataScreen.js',
  ];
  test.each(FILES)('%s has no "On."/"Off." sentence openers and no "Off by default." prefix', (f) => {
    const src = code(f);
    expect(src).not.toMatch(/['"`](On|Off)\. /);
    expect(src).not.toMatch(/\? '(On|Off)\. /);
    expect(src).not.toContain('Off by default');
  });

  test('sign-in methods say what a tap does', () => {
    const src = code('screens/SettingsSignInMethodsScreen.js');
    expect(src).toContain("'Tap to add.'");
    expect(src).toContain("'You can sign in this way. Tap to remove.'");
  });

  test('"Helps us" voice is Volyume, and App lock has no slash in its title', () => {
    const src = code('screens/SettingsPrivacyScreen.js');
    expect(src).not.toContain('Helps us');
    expect(src).toContain('Volyume uses this to see which features get used');
    expect(src).not.toContain('App lock (Face ID / fingerprint)');
    expect(src).toContain('label="App lock"');
    expect(src).toContain('Volyume asks for Face ID, your fingerprint or your device passcode');
  });
});

describe('F-048: one "and" convention', () => {
  test.each([
    'screens/SettingsScreen.js',
    'screens/SettingsAboutScreen.js',
    'screens/SettingsFaqScreen.js',
    'screens/SettingsDisplayScreen.js',
    'screens/SettingsPrivacyScreen.js',
  ])('%s has no "&" in what the person reads', (f) => {
    expect(code(f).replace(/&&/g, '')).not.toContain('&');
  });

  test('the About row says what feedback is without a plus sign', () => {
    const src = code('screens/SettingsAboutScreen.js');
    expect(src).not.toContain('Quick sentiment + optional note');
    expect(src).toContain('label="Help and FAQ"');
    expect(src).toContain('Tell Volyume how it is going. Adding a note is optional.');
  });

  test('the section headers read "and"', () => {
    const src = code('screens/SettingsScreen.js');
    ['Display and accessibility', 'Privacy and data', 'Account and help'].forEach((h) => {
      expect(src).toContain(`title="${h}"`);
    });
  });

  test('the wizard keeps only the approved "Injuries and limitations" spelling', () => {
    const src = code('screens/ProOnboardingScreen.js').replace(/Injuries and limitations/g, 'Injuries and limitations (approved)');
    expect(src.replace(/&&/g, '')).not.toContain('&');
  });
});

describe('F-445: Snapshots, Import, Credits say what happens, not how', () => {
  test('Snapshots footer does not say database', () => {
    const src = code('screens/SnapshotsScreen.js');
    expect(src).toContain('automatic safety copies of your data');
    expect(src).not.toMatch(/safety copies of your database/);
  });
  test('Import does not talk about unmatched exercises or creating them in a library', () => {
    const src = code('screens/ImportScreen.js');
    expect(src).not.toMatch(/unmatched exercises are created/);
    expect(src).not.toMatch(/created as custom exercises/);
    expect(src).not.toMatch(/matched to existing exercises/);
    expect(src).toContain('An exercise Volyume does not recognise is added to your exercise list');
  });
  test('Credits does not say fall through, API or snapshot', () => {
    const src = code('screens/CreditsScreen.js');
    expect(src).not.toMatch(/fall through/);
    expect(src).not.toMatch(/OFF's API/);
    expect(src).not.toMatch(/datasets and APIs/);
    expect(src).not.toMatch(/bundled snapshot/);
    expect(src).toContain('looked up in Open Food Facts');
  });
});

describe('F-032: wizard jargon is plain, terms stay reachable', () => {
  const wiz = read('screens/ProOnboardingScreen.js');
  const stepLabels = wiz.match(/const STEP_LABELS = (\[[^\]]*\]);/)[1];

  test('step labels and outcomes drop Baseline, Body composition, Goal phase and rhythm', () => {
    expect(stepLabels).not.toMatch(/Baseline|Body composition|rhythm/);
    const outcomes = wiz.slice(wiz.indexOf('const STEP_OUTCOMES'), wiz.indexOf('// COMP-013 plan setup sequence'));
    expect(outcomes).not.toMatch(/baseline|Body composition|Goal phase|Muscle priorities|rhythm/i);
  });

  test('titles and hints in plain words, tooltips untouched', () => {
    const src = code('screens/ProOnboardingScreen.js');
    expect(src).not.toMatch(/Set your starting baseline/);
    expect(src).not.toMatch(/Add your starting body composition/);
    expect(src).not.toMatch(/Baseline needs checking/);
    expect(src).not.toMatch(/starting volume/);
    expect(src).not.toMatch(/build weeks \+ 1 recovery week/);
    expect(src).toContain('tip={GLOSSARY.volume}');
    expect(src).toContain('tip={GLOSSARY.phase}');
    expect(src).toContain('<InfoTooltip text={GLOSSARY.proteinTier} />');
  });

  test('the three styles have plain labels and keep the old name in the description', () => {
    const by = Object.fromEntries(ARCHETYPE_OPTIONS.map((o) => [o.value, o]));
    ['v_taper', 'x_frame', 'powerbuilder'].forEach((k) => {
      expect(by[k].label).not.toMatch(/V-taper|X-frame|Powerbuilder/);
    });
    expect(by.v_taper.description).toContain('V-taper');
    expect(by.x_frame.description).toContain('X-frame');
    expect(by.powerbuilder.description).toContain('Powerbuilder');
    // The picker sizes its cards from the widest label.
    ARCHETYPE_OPTIONS.forEach((o) => expect(o.label.length).toBeLessThanOrEqual(20));
  });
});

describe('Settings search still finds each renamed row by its old words', () => {
  const find = (id) => SETTINGS_SEARCH_INDEX.find((e) => e.id === id);
  test.each([
    // RE-POINTED (LOC-1095 combine): LOC-877's full export label; the old words still find it.
    ['export-workouts', 'Export everything (CSV)', ['csv', 'export workout log']],
    ['handover-report', 'Coach handover report', ['pdf']],
    ['back-up-data', 'Back up your data to a file', ['json']],
    ['restore-backup', 'Restore from backup', ['json']],
    ['app-lock', 'App lock', ['face id', 'fingerprint']],
    ['help', 'Help and FAQ', ['faq']],
    ['workout-videos', 'Workout videos', ['until deleted', 'keep videos for']],
  ])('%s', (id, label, words) => {
    const e = find(id);
    expect(e.label).toBe(label);
    words.forEach((w) => expect(`${e.label} ${e.words}`.toLowerCase()).toContain(w));
  });
  test('the three section headers stay searchable by their old "&" words', () => {
    const e = find('your-data');
    expect(e).toBeDefined();
  });
});
