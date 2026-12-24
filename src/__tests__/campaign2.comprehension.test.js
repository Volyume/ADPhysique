const { exerciseDetailSource } = require('./helpers/exerciseDetailSource');
/**
 * campaign2.comprehension.test.js — Campaign 2 (comprehension,
 * explanation, terminology; D93) pins.
 *
 * Pins the founder's Phase 20 minimum list: the truths that make the
 * product understandable stay true. Mixed style, matching the repo
 * convention: real-module assertions where the copy is exported,
 * source-level regex guards (fs.readFileSync) where it is inline JSX.
 * Every pin is a comprehension contract, not a wording snapshot: it
 * asserts MEANING-bearing fragments, so a rewording that keeps the
 * meaning re-anchors one line, while a change that loses the meaning
 * fails loudly.
 */
import fs from 'fs';
import path from 'path';
import { GLOSSARY } from '../lib/coachGlossary';
import { checkJargon } from '../lib/whyThisTemplates';
import { buildBlockStartLines } from '../lib/blockExplain';

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
// Copy pins must not trip on code comments that DISCUSS the rule (e.g. the
// header note "no 1,200/1,500 numbers" or a D93 rationale naming the old
// label). Strip whole-line // comments and /* */ blocks before matching.
const stripComments = (src) => src
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');

describe('TRAINING comprehension', () => {
  test('the block sheet teaches the mental model: definition, climb why, next-block learning', () => {
    const src = read('components/HomeBlockShapeSheet.js');
    expect(src).toContain('GLOSSARY.mesocycle');
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(src).toMatch(/Each week the effort target moves a step closer to your limit/);
    expect(src).toMatch(/How each muscle goes this block shapes where its sets start in the next one/);
  });

  test('peak week explains expected fatigue without pretending recovery is excellent', () => {
    const src = read('lib/weeklyCoach.js');
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(src).toMatch(/Tiredness in the hardest week of your block is part of the plan, not a warning/);
  });

  test('the recovery week says it is lighter ON PURPOSE and the gloss carries the why', () => {
    expect(read('components/BlockShapeCard.js')).toMatch(/Lighter on purpose/);
    expect(GLOSSARY.deload).toMatch(/planned lighter week at the end of the block/i);
  });

  test('Repeat and Continue with adjustments are unmistakably different, and neither is framed as the wrong one', () => {
    // Re-anchored under FQ-2 (D96, founder ruling 2026-08-10), same meaning.
    // The two options are now a CONSTANT of the decision surface
    // (NEXT_BLOCK_OPTION_LABELS) instead of one CTA owned by whichever
    // branch the advisor picked, so the pinned RULE moved with them: the
    // choices stay unmistakably different and each states its true
    // behaviour. D93's button-honesty precedent is intact -- the repeat
    // label still says the plan runs again unchanged. What is deliberately
    // gone is 'Repeat this plan anyway': with both options offered as
    // equals, no option has to be framed as going against advice (FB-33).
    const src = read('lib/blockAdvisor.js');
    expect(src).toContain("repeat: 'Run this plan again, unchanged'");
    expect(src).toContain("adjust: 'Continue with adjustments'");
    const stripped = stripComments(src);
    // No branch may present the repeat as a plain "continue", and no branch
    // owns a CTA at all any more.
    expect(stripped).not.toContain("actionLabel: 'Continue this plan'");
    expect(stripped).not.toMatch(/actionLabel:/);
    expect(stripped).not.toContain('anyway');
    // The fresh-look recommendation keeps its own suggestion as the
    // secondary action, and marks NEITHER option as recommended.
    const rebuildBlock = stripped.slice(stripped.indexOf('consider_rebuild'));
    // Re-anchored (D139, programme creation masterpass, 2026-09-03): the
    // block-boundary secondaries ("Build a new plan", "Review with coach")
    // named one destination two ways; both now say what they do
    // ("Adjust training" is PlanUpdate's own header).
    expect(rebuildBlock).toContain("secondaryLabel: 'Change my training setup'");
  });

  test('a retained dose never reads as an increase; an increase names its evidence', () => {
    const src = read('lib/interBlock.js');
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(src).toMatch(/responded well to this number of sets/);
    expect(src).toMatch(/carries over unchanged/);
    expect(src).toMatch(/kept progressing in the higher-volume weeks with recovery to spare/);
  });

  test('insufficient data never claims learning; the research start claims standard recommendations only', () => {
    const src = read('lib/interBlock.js');
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(src).toMatch(/too little to judge how it responded/);
    expect(src).toMatch(/too rarely this block to judge/);
    const [line] = buildBlockStartLines({
      summary: { chest: { week1: 10, peak: 14, peakWeek: 4, deload: 6, source: 'template' } },
    });
    expect(line).toContain('because you have not finished a block yet');
    expect(line).not.toMatch(/last block|past blocks|learned/);
  });

  test('a manual setting is identified as the user\'s own', () => {
    const src = read('lib/blockExplain.js');
    expect(src).toContain("seed_manual: 'your own setting'");
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(read('lib/interBlock.js')).toMatch(/The weekly sets you chose yourself stay as they are; this is a note, not a change/);
  });

  test('every glossary entry passes the jargon blocklist (deload and tonnage included)', () => {
    for (const [key, text] of Object.entries(GLOSSARY)) {
      const verdict = checkJargon(text);
      expect({ key, clean: verdict.clean }).toEqual({ key, clean: true });
    }
  });
});

describe('EFFORT comprehension', () => {
  test('the reps-short instruction is explained in the founder\'s register, without failure worship', () => {
    // RE-ANCHORED 2026-09-22 (founder order): the reps-in-reserve gloss is
    // retired with its only call site, the block sheet. Intent kept: nothing
    // in the app claims to MEASURE reps in reserve, because nothing explains it.
    expect(GLOSSARY.rir).toBeUndefined();
  });

  test('the working-sets count is by set type, never by how the set felt', () => {
    const src = read('screens/WorkoutSummaryScreen.js');
    // RE-ANCHORED 2026-10-03 (D218, audit F-17): the tooltip now states the
    // rule the tile applies ("the sets counted in your weekly totals" was not
    // it: those totals leave explosive lifts out). Intent kept: by set type,
    // never by how the set felt.
    expect(src).toMatch(/Every set you logged in this workout except warm-ups, however it felt/);
    expect(src).not.toMatch(/is what makes a working set effective/);
  });
});

describe('PR comprehension', () => {
  test('PR has one reachable definition and it covers all three record kinds', () => {
    expect(GLOSSARY.pr).toMatch(/personal record/i);
    expect(GLOSSARY.pr).toMatch(/heaviest weight/);
    expect(GLOSSARY.pr).toMatch(/most reps/);
    expect(GLOSSARY.pr).toMatch(/estimated max/);
    expect(GLOSSARY.pr).toMatch(/never needs a one-rep max attempt/);
    // RE-POINTED (exercise detail merge): the PR definition now sits on the Records tab of the one exercise detail.
    expect(exerciseDetailSource()).toContain('GLOSSARY.pr');
    // Re-anchored under FB-16 (D96): BlockReflection's list is no longer
    // presented as records. Its rows are the best estimated max per
    // exercise WITHIN the block -- never compared against a prior block or
    // any record store -- so glossing them with the PR definition ("the
    // clearest sign your training is working") taught the wrong meaning,
    // and on a first block every row is a first-ever performance. The rows
    // are unchanged; they now carry the definition of what they are.
    const reflection = read('screens/BlockReflectionScreen.js');
    expect(reflection).toContain('GLOSSARY.estMax');
    expect(reflection).not.toContain('Records set this block');
  });

  test('the record-type labels are canonical everywhere: Est. max / Heaviest weight / Most reps', () => {
    for (const p of ['screens/ExerciseDetailScreen.js', 'screens/BlockReflectionScreen.js', 'screens/LiftProgressScreen.js']) {
      const src = p === 'screens/ExerciseDetailScreen.js' ? exerciseDetailSource() : read(p);
      expect(src).not.toContain("'Est. 1RM'");
      expect(src).not.toContain("'Heaviest set'");
      // RE-POINTED (LOC-868, F-236): the exercise page's lead is the approved "Best set" (the set that
      // gave the estimated max, a set and not a record type), drawn as its eyebrow and a stat. The
      // record rows keep the three canonical labels, pinned below for this screen.
      if (p !== 'screens/ExerciseDetailScreen.js') expect(src).not.toContain("label: 'Best set'");
    }
    // RE-PINNED (exercise detail merge): the one exercise detail's record cards are the Records tab's (the owner's
    // LOC-960 design): "Heaviest lift" and "Est. max" (a calculated figure, said as such beside them) and the
    // rep-count rows. The old three-label card is gone with the old screen; the glossary above still defines all three.
    const detail = exerciseDetailSource();
    for (const word of ["'Heaviest lift'", "'Est. max'", "'Most reps in a set'"]) expect(detail).toContain(word);
  });
});

describe('READINESS comprehension', () => {
  test('both subjective-input surfaces state their purpose', () => {
    // C10C sharpened the PRE-SESSION line: it now names the direction of
    // effect, which was the part a user needed in order to answer
    // honestly. Both surfaces still say what the answers are for, and both
    // still keep the "when coaching is active" truthfulness caveat.
    // RE-POINTED (D231, app layout rework batch 2): the pre-session sheet's copy
    // moved verbatim to components/SessionIntentSheet.js.
    // lead ruling 2026-12-23: the screens say "workout".
    expect(read('components/SessionIntentSheet.js')).toMatch(/When coaching is active, poor sleep or heavy soreness can ease today's workout/);
    expect(read('screens/WorkoutSummaryScreen.js')).toMatch(/when coaching is active, whether next workout's workload still makes sense/);
  });

  test('the purpose lines never teach direction (no set-count rewards revealed)', () => {
    // "Direction" here means the MECHANICS a user could game - set counts
    // and loads - never the honest statement that poor recovery can ease a
    // session. C10C requires that statement; this still forbids the
    // mechanics, on both surfaces.
    const home = read('components/SessionIntentSheet.js').match(/Takes a second\.[^<]*/)[0];
    const summary = read('screens/WorkoutSummaryScreen.js').match(/Your answers shape how your recovery[^<]*/)[0];
    for (const s of [home, summary]) {
      expect(s).not.toMatch(/fewer sets|more sets|adds? a set|extra set/i);
    }
    // And the pre-session line must never imply good answers earn more.
    expect(home).toMatch(/never makes it harder than planned/);
  });
});

describe('NUTRITION comprehension', () => {
  test('the data hold demands distinct mornings, matching the engine\'s count', () => {
    expect(read('lib/weeklyCoach.js')).toMatch(/Your coach needs morning weigh-ins on at least 3 different days/);
    expect(read('lib/coachLedger.js')).toMatch(/mornings with a weigh-in in the last 7 days/);
  });

  test('the displayed trend never claims to be the decision metric', () => {
    // D93 required the scale chip to disclose that the decision used a
    // different number. C10F went further and SHOWS that number, so the
    // requirement is now met by a labelled "Coaching trend" chip beside
    // it rather than by a disclaimer alone. Both halves are pinned: the
    // scale chip says what it is, and the decision rate is on screen.
    const src = read('screens/CoachOutputScreen.js');
    expect(src).toMatch(/This is the scale reading\./);
    // RE-ANCHORED 2026-09-26 (founder order on the Coaching decision screen,
    // register D206: "Redesign it in line with the rest of the app ... Cut
    // the duplicate."). The
    // chips became the "Your week" rows; the decision rate is its own
    // labelled row, built from the same value.
    expect(src).toMatch(/label: 'Weight trend'/);
    expect(src).toMatch(/value: formatCoachingRateWeight\(trend\.coachingRatePct, trend\.ewma7, bodyWeightUnits \|\| .st.\)/);
  });

  test('Methodology never publishes the absolute calorie floors', () => {
    const src = stripComments(read('screens/MethodologyScreen.js'));
    expect(src).not.toMatch(/\b1[,.]?[25]00\b/);
    expect(src).toMatch(/fixed minimum[\s\S]{0,20}below which your coach never suggests cutting/);
  });
});

describe('RECOVERY comprehension', () => {
  test('Methodology states both recovery-week sizing states and the proposal-only rule', () => {
    const src = read('screens/MethodologyScreen.js');
    expect(src).toMatch(/scaled from[\s\S]{0,80}the work it actually completed/);
    expect(src).toMatch(/simpler protective week/);
    expect(src).toMatch(/only ever proposed, never started for you/);
  });
});

describe('AUTOMATION comprehension', () => {
  test('Coached mode discloses that safety waits for confirmation (D16 made user-visible)', () => {
    // RE-POINTED (LOC-866, F-087): the three autonomy sentences moved from the screen to
    // lib/coachingSettingsCopy.js with the plain option names.
    // RE-POINTED (LOC-876, owner s5 11 Dec 2026): "Apply for me" is retired, nothing
    // applies without a tap, and the disclosure sits on "Ask me first".
    expect(read('lib/coachingSettingsCopy.js'))
      .toMatch(/Anything safety-related waits for you to confirm each change/);
  });

  test('holds are stated as the coach WORKING, not asleep (not-changing is a decision)', () => {
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    // RE-ANCHORED (LOC-866, F-138): the brand term is "your coach" on this page; same sentence.
    expect(read('screens/MethodologyScreen.js')).toMatch(/A week with no changes is your coach working, not asleep/);
  });
});
