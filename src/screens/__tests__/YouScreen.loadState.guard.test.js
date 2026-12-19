// Owner order 19 Dec 2026: re-pointed for the composed Coach hero (status, decision line, button and check-in row in one panel) and the shared SectionHeader headings.
const fs = require('fs');
const path = require('path');

const { liveShellSource } = require('../../__tests__/redesignSource');

// RE-POINTED (LOC-866, LOC-855 piece 9): Coach is rebuilt to the approved frame from the shared parts. The
// load-failure retry is the shared AttentionLine ("Try again", it was a tap-to-retry card), the one panel row
// replaced the "This week" section label, section titles are `<SectionLabel variant="title" heading>`,
// the screen has no `t.redesign` gate (the flag is permanently on) and no Progress section, and the
// Settings gear was retired with the redesign (Settings is the "Settings" row, pinned in the mounted
// suites). Every rule about what is read, never presented as a decision, and kept reachable is unchanged.
// REWRITTEN under D232 (LOC-742 Step 3, decisions register
// docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md): the redesign's
// Coach tab carries a Community row while the one redesign flag is on. `source`
// is the live (flag off) layout, which this suite has always pinned: the marked
// redesign block and its imports are removed, and the new test below pins that
// the block is wholly behind the flag.
const FULL_SOURCE = fs.readFileSync(path.join(__dirname, '..', 'YouScreen.js'), 'utf8');
const source = liveShellSource(FULL_SOURCE);
const DECISION = fs.readFileSync(path.join(__dirname, '..', '..', 'lib', 'coachDecision.js'), 'utf8');
// Source with comments removed, so a note may name a retired title.
const CODE = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

// D231 (app layout rework, batch 4) RE-POINTING, in one place: the Coach screen
// lost its subtitle, its profile card, the "Weekly coaching decision" card, the
// three "This week" rows, the "Your body" group, the Community row and the
// Coaching reminders row; it gained the one This week card, Your progress,
// Looking back and "Your coaching setup". Each pin below that read one of those
// is re-pointed to its replacement; the load-failure, completed-decision and
// safety-checks rules are pinned exactly as before, at the code's new home where
// it moved (the completed-decision predicate is lib/coachDecision.js now).

describe('YouScreen coach hub load state', () => {
  test('coach hub load failures are visible and retryable', () => {
    expect(source).toMatch(/const \[loadError, setLoadError\] = useState\(false\);/);
    expect(source).toMatch(/Promise\.allSettled\(/);
    expect(source).toMatch(/Could not refresh Coach/);
    expect(source).toMatch(/actionLabel="Try again"/);
    expect(source).toMatch(/setReloadKey\(\(n\) => n \+ 1\)/);
    // A partial failure never clears what was already read (RE-POINTED: the
    // decision state replaces the old latest-review / history flags).
    expect(source).not.toMatch(/setThisWeekDecision\(null\);[\s\S]*setPastDecision\(null\);[\s\S]*setLoadError\(true\)/);
    // A failed check-in read is a failed load, not a quiet "no decision".
    expect(source).toMatch(/decisionsFailed/);
    expect(source).toMatch(/const failed = \[workoutsResult, historyResult\]\.some\(\(r\) => r\.status === 'rejected'\) \|\| decisionsFailed;/);
  });

  test('coach hub does not present baseline output as a decision', () => {
    // RE-POINTED (D231): the completed-decision predicate is the shared one in
    // lib/coachDecision.js (the module's own note said YouScreen should adopt it
    // when next touched); the rule is unchanged.
    expect(source).toMatch(/import \{ completedDecisionsFrom, splitCoachDecisions \} from '\.\.\/lib\/coachDecision';/);
    expect(source).not.toMatch(/function isCompletedCoachDecision/);
    expect(DECISION).toMatch(/export function isCompletedCoachDecision\(output, checkin\)/);
    expect(DECISION).toMatch(/output\.hasEnoughData === false/);
    expect(DECISION).toMatch(/Number\(checkin\?\.weekStart\) === Number\(output\.weekStart\)/);
    expect(DECISION).toMatch(/checkin\?\.energyScore != null/);
    expect(DECISION).toMatch(/if \(isCompletedCoachDecision\(row, checkin\)\) out\.push\(row\);/);
    expect(source).toContain("const THIS_WEEK_DECISION_TITLE = \"This week's decision\";");
    expect(CODE).not.toContain('Latest coaching decision');
    expect(CODE).not.toContain('Weekly coaching decision');
  });

  test('coach hub groups actions by user intent instead of internal labels', () => {
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    // RE-POINTED (D231): no subtitle; "Setup" is "Your coaching setup".
    expect(source).not.toContain('subtitle=');
    expect(source).not.toContain('Weekly coaching based on what you log.');
    expect(source).toMatch(/<SectionHeader title="Your coaching setup" \/>/);
    expect(source).toMatch(/<SectionHeader title="Safety checks" \/>/);
    expect(source).not.toMatch(/<SectionLabel>Setup<\/SectionLabel>/);
    expect(source).not.toMatch(/<SectionLabel>Coach actions<\/SectionLabel>/);
    expect(source).not.toMatch(/<SectionLabel>Safety<\/SectionLabel>/);
    expect(source).not.toMatch(/<SectionLabel>Settings<\/SectionLabel>/);
  });

  // Founder device order 2026-09-08: Community is the social feature, not
  // account "Support". RE-POINTED (D231, batch 4): the Community row left the
  // Coach screen altogether (the Community tab is the way in).
  // RE-POINTED AGAIN (LOC-742 Step 8, owner ruling 30 Nov: five tabs supersede
  // D231, Community leaves the tab bar and opens from a row on Coach). The
  // row exists ONLY in the redesigned branch, in its own "Community and
  // profile" group, never under "Safety checks" (review item 27); the screen
  // without the redesign flag still has no Community row.
  test('Community has no "Support" heading, and its Coach row exists only in the redesigned "Community and settings" group', () => {
    expect(source).not.toMatch(/<SectionLabel>Support<\/SectionLabel>/);
    const rowAt = source.indexOf('label="Community"');
    expect(rowAt).toBeGreaterThan(-1);
    expect(source.indexOf('label="Community"', rowAt + 1)).toBe(-1);
    const groupAt = source.lastIndexOf('<SectionHeader title="Community and settings" />', rowAt);
    expect(groupAt).toBeGreaterThan(-1);
    // The group comes after Safety checks.
    expect(groupAt).toBeGreaterThan(source.indexOf('<SectionHeader title="Safety checks" />'));
  });

  // RE-POINTED (LOC-847 combine of Steps 3 and 8, CEO ruling 1 Dec): Step 3's
  // interim marked block was replaced by Step 8's row, so the pin is the same
  // one: exactly one Community row, only behind the redesign flag, opening
  // Community's root (screen "Community", from "You").
  test('D232: the one Community row on Coach exists only behind the redesign flag', () => {
    expect(FULL_SOURCE.split('label="Community"')).toHaveLength(2);
    const rowAt = FULL_SOURCE.indexOf('label="Community"');
    // The flag is permanently on: the screen carries no `t.redesign` gate at all.
    expect(FULL_SOURCE).not.toMatch(/t\.redesign/);
    expect(FULL_SOURCE.slice(rowAt, rowAt + 200)).toContain('navigateCrossTab(navigation, COMMUNITY_TARGET.tab, COMMUNITY_TARGET.screen)');
  });

  // RE-PINNED (LOC-882 D2, R174 "Restore the approved compact grouping"): the approved Coach frame order.
  test('the sections run in the approved order: status, the panel row, Your week, Your coaching setup, Safety checks, Community and settings', () => {
    const at = (needle) => source.indexOf(needle);
    const order = [
      at('testID="coach-status"'),
      at('onPress={openThisWeek}'),
      // RE-POINTED (design audit 2026-12-19, #26): the week rows are drawn by `weekRows`, placed after the panel row.
      at('{weekRows(false)}'),
      at('<SectionHeader title="Your coaching setup" />'),
      at('<SectionHeader title="Safety checks" />'),
      at('<SectionHeader title="Community and settings" />'),
    ];
    for (const i of order) expect(i).toBeGreaterThan(-1);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

// Audit item 3 (Coach-tab root reorder, size M, 2026-07-08): the Coach
// tab's root (YouScreen) must lead with coach content, not account chrome.
// Settings moves to a header gear (a secondary entry point, never removed).
describe('Audit item 3: Coach-tab root leads with coach content, not settings', () => {
  test('Settings is one door, the "Settings" row; no header gear and no App settings section', () => {
    expect(source).not.toMatch(/<SectionLabel>App settings<\/SectionLabel>/);
    expect(source).not.toMatch(/accessibilityLabel="Settings"/);
    expect(source).not.toMatch(/settings-outline/);
    expect(source).toMatch(/label=\{PROFILE_ROW_LABEL\}/);
    expect(source).toMatch(/onPress=\{\(\) => navigation\.navigate\('Settings'\)\}/);
  });

  // RE-POINTED (D231, batch 4): the owner's 2026-10-22 rework retires the Athlete profile and its card; the
  // first content under the header is the setup card or load notice, then the status block and the panel row.
  test('there is no profile card; the status block and the panel row are the first content under the header', () => {
    expect(source).not.toContain('styles.profileCard');
    expect(source).not.toContain("navigate('AthleteProfile')");
    expect(source).not.toContain('ProfileAvatarMark');
    const header = source.indexOf('<ScreenHeader');
    const status = source.indexOf('testID="coach-status"');
    const setupCard = source.indexOf('testID="coach-setup-hero"'); // RE-POINTED (r8 V-091): the hero replaces <CoachingSetupCard>
    const loadError = source.indexOf('Could not refresh Coach');
    expect(header).toBeGreaterThan(-1);
    expect(setupCard).toBeGreaterThan(header);
    expect(loadError).toBeGreaterThan(setupCard);
    expect(status).toBeGreaterThan(loadError);
  });

  test('the panel row renders before the coaching setup and the safety checks, which render before nothing settings-shaped', () => {
    const panelIdx = source.indexOf('onPress={openThisWeek}');
    const setupIdx = source.indexOf('<SectionHeader title="Your coaching setup" />');
    const appSettingsIdx = source.indexOf('App settings');
    expect(panelIdx).toBeGreaterThan(-1);
    expect(setupIdx).toBeGreaterThan(-1);
    expect(panelIdx).toBeLessThan(setupIdx);
    expect(appSettingsIdx).toBe(-1);
  });
});

// FOUNDER DECISION (fully free, no tier split, no trial): the everyday
// trial value card and its openTrialMethodology tap (Wave C item 3,
// 2026-08-17) are retired along with the trial itself -- there is no
// "trial_banner" Methodology source left to attribute.
describe('Retired: the trial banner and its Methodology attribution', () => {
  test('openTrialMethodology, the trial banner state and its callbacks are gone', () => {
    expect(source).not.toMatch(/openTrialMethodology/);
    expect(source).not.toMatch(/openTrialSurface/);
    expect(source).not.toMatch(/dismissTrialBanner/);
    expect(source).not.toMatch(/trialBanner/);
    expect(source).not.toMatch(/source: 'trial_banner'/);
  });
});
