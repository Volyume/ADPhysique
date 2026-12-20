/**
 * howYouTrainEntries.guard.test.js - where "Injuries and limitations" lives
 * (founder decision D134, 2026-09-03; renamed in copy by D152, 2026-09-05;
 * repo convention: fs.readFileSync + regex).
 *
 * The feature every plan is built from used to be reachable only three
 * taps deep in Settings until something was set up. It now has three
 * organic entries, pinned here so none can quietly regress:
 *  1. a row in the Train tab's Your setup group (D231: it was the first row
 *     of Plan tools), always shown, with a live one-line status;
 *  2. a tier-blind row on the Coach tab, above the Pro-only Setup, so a
 *     free account sees it (CAP-19);
 *  3. a one-time Home offer for a person with nothing set up: only once
 *     the welcome card has retired, only when no ranked banner holds the
 *     attention slot, dismissed forever by either button, and retired by
 *     itself the moment anything is set up.
 * The Settings row and every need-moment entry stay as they were.
 */
const { expandSharedScreens } = require('../../navigation/expandSharedScreens');
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
const plans = read('screens/PlansScreen.js');
const coach = read('screens/YouScreen.js');
const home = read('screens/HomeScreen.js');
const card = read('components/HomeHowYouTrainOfferCard.js');
const summary = read('lib/capability/summary.js');
const settings = read('screens/SettingsScreen.js');

describe('1. Train tab: a row in Manage plan, always shown', () => {
  // RE-POINTED (LOC-864, piece 7): the Injuries and limitations row is the last row of the approved Manage plan
  // list (the former "Your setup" group is one list now), always shown with or without a plan, still carrying the
  // live line, and the three always-on lines from Today sit under it. Avoided movements has no row of its own;
  // HowYouTrain offers it.
  test('the row sits in Manage plan and carries the live line', () => {
    const manage = plans.slice(plans.indexOf("title={activePlan ? 'Plan' : 'Plans'}"));
    const rowAt = manage.indexOf('label="Injuries and limitations"');
    expect(rowAt).toBeGreaterThan(-1);
    const block = manage.slice(manage.lastIndexOf('<NavRow', rowAt), manage.indexOf('/>', rowAt) + 2);
    expect(block).toContain("onPress={() => navigation.navigate('HowYouTrain')}");
    expect(block).toContain('sub={hytSummary.empty ? undefined : (hytSummary.sub || undefined)}');
    // Always shown: no count or state condition wraps it (unlike Adjust training plan, which needs a plan).
    const before = manage.slice(manage.lastIndexOf('<NavRow', rowAt) - 40, manage.lastIndexOf('<NavRow', rowAt));
    expect(before).not.toMatch(/&&\s*\(?\s*$|\?\s*\(?\s*$/);
    // The lines from Today follow the row inside the same group.
    expect(manage.indexOf('<InjuryLines', rowAt)).toBeGreaterThan(rowAt);
  });
  test('Avoided movements has no row on Train; HowYouTrain offers it', () => {
    expect(plans).not.toContain('avoidedMovementsCount');
    expect(plans).not.toMatch(/label="Avoided movements|Avoided movements ·|Avoided movements, \$/);
    expect(read('screens/HowYouTrainScreen.js')).toMatch(/label="Movements you would rather not do"[\s\S]{0,700}navigation\.navigate\('AvoidedMovements'\)/);
  });
  test('the line is refreshed on every focus from the real capability state', () => {
    expect(plans).toContain('loadHowYouTrainSummary();');
    expect(plans).toContain('loadCapabilityState(user.id)');
    expect(plans).toContain("import { howYouTrainSummary } from '../lib/capability/summary';");
  });
});

// RE-POINTED (D231, app layout rework batch 4): "Injuries and limitations" leaves
// the Coach tab (its home is Train, section 1 above; Settings lost its row in
// batch 5). The Coach screen carries no row for it, no door to HowYouTrain and no
// read of the capability summary; HowYouTrain stays registered in the Coach stack
// because screens that open it from there (Settings) and the capability sweep
// need it.
describe('2. Coach tab: no Injuries and limitations row (home: Train)', () => {
  test('the Coach screen has no Injuries and limitations row, no "Your body" group and no door to HowYouTrain', () => {
    // RE-POINTED (LOC-872, F-429): the redesigned row now carries the feature's one
    // name, "Injuries and limitations" (the approved Coach frame's spelling), so the
    // literal may appear once, and only inside the gated row checked below.
    // RE-POINTED (LOC-1118, R226): the Coach row says "Injuries and limitations" (the frame's wording); "&" against
    // "and" app-wide is an open owner question (owner question 3), so either spelling appears exactly once.
    // C1 (2026-12-19): one spelling, "and"; the old "&" alternative is retired.
    expect(coach.split('label="Injuries and limitations"').length - 1).toBe(1);
    expect(coach).not.toContain('<SectionLabel>Your body</SectionLabel>');
    // RE-POINTED (LOC-847 combine of Step 8): the redesigned Coach draws one
    // "Injuries and limitations" row (suggestion S7), only when a limitation is
    // recorded and only behind the redesign flag. The live screen has no door.
    const door = coach.indexOf("navigate('HowYouTrain')");
    expect(coach.split("navigate('HowYouTrain')")).toHaveLength(2);
    // RE-POINTED (LOC-866): the flag is permanently on, so the gate is the recorded count alone.
    const gateAt = coach.lastIndexOf('{limitationsLine(limitationCount) ? (', door);
    expect(gateAt).toBeGreaterThan(-1);
    expect(coach.slice(gateAt, door)).not.toContain(') : null}');
    expect(coach.indexOf('label="Injuries and limitations"')).toBeGreaterThan(gateAt);
    expect(coach).not.toContain('hytSummary');
    expect(coach).not.toContain('howYouTrainSummary');
  });
  test('HowYouTrain is still registered in the Coach stack', () => {
    const nav = expandSharedScreens(read('navigation/RootNavigator.js'));
    const stack = nav.slice(nav.indexOf('function ProfileStack('), nav.indexOf('\nfunction MainTabs'));
    expect(stack).toContain('<Stack.Screen name="HowYouTrain"');
  });
});


describe('3. Home: one calm, one-time offer', () => {
  test('gated on nothing set up, the first session logged (or the old welcome flag), and an empty offer slot', () => {
    // RE-POINTED (D231, app layout rework batch 1): the Welcome card is gone, so
    // "the welcome card retired" is "the first session logged, or the old
    // welcome-dismissed flag set for an existing user" (the same condition,
    // unchanged); "an empty attention slot" is the one offer slot, where this
    // question ranks second after the full "Set up coaching" card.
    expect(home).toContain('howYouTrain: !initialLoading && hytNothingSetUp && !hytOfferDismissed');
    expect(home).toContain('&& (totalSessions > 0 || welcomeDismissed),');
    // Re-pinned 2026-12-20 (design round 4, Z-015): one nudge at a time, so the offer also waits for the Today line to be absent.
    expect(home).toContain("{shownOfferKey === 'howYouTrain' && !todayLineItem ? (");
  });
  test('"nothing" means no rows at all, history included, so a person who ended things is never re-offered', () => {
    expect(home).toContain('setHytNothingSetUp(!full.unavailable && !full.baseline.length && !full.episodes.length && !full.history.length)');
  });
  test('either button dismisses forever; Set it up opens the add wizard', () => {
    expect(home).toContain("onSetUp={() => { haptics.selection(); dismissHytOffer(); navigation.navigate('HowYouTrainAdd'); }}");
    expect(home).toContain('onDismiss={() => { haptics.selection(); dismissHytOffer(); }}');
    expect(home).toContain("const hytOfferKey = user?.id ? `@volyume_hyt_offer_${user.id}` : null;");
    expect(home).toContain("if (hytOfferKey) AsyncStorage.setItem(hytOfferKey, 'true').catch(() => {});");
    // Defaults dismissed so it never flashes before the stored flag is read.
    expect(home).toContain('const [hytOfferDismissed, setHytOfferDismissed] = useState(true);');
  });
  test('the card is an offer in the person\'s words, never a question about the person', () => {
    expect(card).toContain('Anything Volyume should build your training around?');
    expect(card).toContain('Injuries, pain, long-term conditions or disabilities.');
    expect(card).toContain('Entirely optional');
    expect(card).not.toMatch(/are you disabled|do you have a disability/i);
    expect(card).not.toMatch(/—/);
  });
});

describe('the live line and the entries that stay', () => {
  test('the summary never uses diagnosis or restriction vocabulary and offers rather than asks', () => {
    expect(summary).toContain("export const HOW_YOU_TRAIN_OFFER = 'Injuries, pain, long-term conditions or disabilities that affect your training.';");
    // Scoped to what a person can read: the string literals, not the
    // comments that explain the law.
    const text = (summary.match(/'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g) ?? []).join(' ');
    expect(text).not.toMatch(/restricted|modified|diagnos/i);
  });
  // RE-POINTED (D231, app layout rework batch 5): the Settings row left (the
  // owner answered "Remove both"); the feature is reached from Train, Today's
  // need-moment rows and the offer, which other assertions here pin.
  test('the Settings row is gone', () => {
    expect(settings).not.toContain('label="Injuries and limitations"');
    expect(settings).not.toContain("navigation.navigate('HowYouTrain')");
  });
  test('no em dash in any of the new copy', () => {
    for (const src of [plans, coach, home, card, summary]) expect(src).not.toMatch(/—/);
  });
});
