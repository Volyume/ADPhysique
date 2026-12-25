import fs from 'fs';
import path from 'path';

const SOURCE = fs.readFileSync(
  path.join(__dirname, '..', 'ProOnboardingScreen.js'),
  'utf8',
);

describe('ProOnboardingScreen premium polish guards', () => {
  test('final setup copy stays plain, British and rule-based', () => {
    expect(SOURCE).toContain('Volyume uses your morning weigh-ins and weekly check-in to shape coaching.');
    // Same-meaning re-anchor (C5-P36-02, D96): step 6 stated the
    // recovery-drives-volume idea four times in one scroll, and the header
    // sub was the copy with no tooltip anchor of its own. The clause is
    // deleted there; D228 Q5-A (2026-10-15) then removed the recovery field
    // whose hint carried it, so the hint is re-pointed from "present" to
    // "gone". The reminders half is unchanged.
    expect(SOURCE).toContain('Reminders keep coaching consistent.');
    expect(SOURCE).not.toContain('Recovery affects your plan volume.');
    expect(SOURCE).not.toContain('This sets how much volume your plan includes, so it can protect your recovery.');
  });

  test('optional body composition can seed the first plan while staying honest about certainty', () => {
    // Same-meaning re-anchor (C5-P36-01 + C5-P36-03, D96): the group sub that
    // carried "Your best current estimate helps the first plan" repeated the
    // header sub five lines above it and then advertised Progress Photos and
    // the Volyume Score inside a body-fat question (onboarding-as-advertising,
    // an explicit non-goal, and body-image adjacent with none of the framing
    // those surfaces carry). The honest-about-certainty promise this test
    // exists to pin now rests on the header sub and the field hint, both of
    // which are stronger carriers of it.
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    // RE-ANCHORED (LOC-870, F-035): the header sub and the field hint disagreed
    // ("Skip this if you are not sure" / "Leave it blank only if you genuinely do
    // not know"). There is ONE instruction, on the field, and it matches the Skip
    // for now button that carries it out.
    expect(SOURCE).toContain('An honest estimate makes your first plan more accurate.');
    expect(SOURCE).not.toContain('Skip this if you are not sure.');
    expect(SOURCE).not.toContain('Leave it blank only if you genuinely do not know.');
    // RE-POINTED (founder ruling 25 Dec 2026, a shorter first run): body fat is an
    // optional row on step 2 with no Skip button of its own, so the one instruction names
    // what declining is there: leaving it blank.
    expect(SOURCE).toContain('Not sure? Leave it blank.');
    expect(SOURCE).toContain('title="Body fat (optional)"');
    expect(SOURCE).toContain('const [bodyFatOpen, setBodyFatOpen] = useState(false);');
    expect(SOURCE).not.toContain('Progress Photos can refine physique change later');
    expect(SOURCE).toContain('Enter your best current estimate or a measured value.');
    expect(SOURCE).toContain('const BODY_FAT_SOURCE_OPTIONS = [');
    expect(SOURCE).toContain("{ label: 'Best estimate', value: 'visual' }");
    expect(SOURCE).not.toContain("{ label: 'Visual', value: 'visual' }");
    expect(SOURCE).not.toContain('Do not guess it.');
  });

  test('step chrome components stay outside the screen render so Android inputs keep focus', () => {
    // RE-POINTED (founder ruling 25 Dec 2026, a shorter first run): no run has the
    // Community step, so the header needs no `skipGym`; the count is the same at any age.
    // Coaching-first onboarding (founder brief 2026-10-19): `coaching` rides
    // it too, so the streamlined setup counts its own steps.
    expect(SOURCE).toContain('function ProOnboardingHeader({ step, title, sub, onBack, coaching = false, stepLabel: stepLabelOverride = null, onSkip = null })');
    // The one skip of the optional injuries step sits in the header (D152: one, never two).
    expect(SOURCE).toContain('onSkip={capabilityRecorded ? null : advanceFrom6}');
    expect(SOURCE).not.toContain('title="Skip for now"');
    expect(SOURCE).toContain('function QuestionGroup({ icon, title, sub, children })');

    const screenBody = SOURCE.slice(SOURCE.indexOf('export default function ProOnboardingScreen'));
    expect(screenBody).not.toContain('function Header(');
    expect(screenBody).not.toContain('function QuestionGroup(');
    expect(screenBody).not.toContain('function ProgressBar(');
  });

  test('the header says what a step sets as one plain muted line, and dense rows are shrink-safe on phones', () => {
    // Re-pinned under Campaign 27 Pillar A (D104, founder-approved
    // 2026-08-17): the chip label's numberOfLines={1} clamp is removed -
    // wrap-first law; the chip has no fixed height and grows. The
    // shrink-safety contract (flexShrink on the label, wrap-capable rows)
    // is unchanged and still pinned below.
    // RE-WRITTEN (LOC-870, F-034): the outcome CHIPS (rounded, bordered-looking
    // pills that read as tappable and were not) are one plain muted line, which
    // wraps whole like any Text, so the chip shrink-safety pins have no subject.
    expect(SOURCE).toContain('`Sets: ${outcomes.join(\', \')}`');
    expect(SOURCE).not.toMatch(/outcomeChip|This step sets/);
    // D146 (2026-09-04): paired inputs share their row equally, whichever
    // pair it is, so every box on the step is the same box.
    // The label-to-field gap is ONE value (spacing.sm) everywhere (F-034).
    expect(SOURCE).toMatch(/pairRow: \{ flexDirection: 'row', gap: spacing\.md, marginTop: spacing\.sm \}/);
    expect(SOURCE).toMatch(/pairHalf: \{ flex: 1 \}/);
    expect(SOURCE).toMatch(/notifCopy: \{ flex: 1, minWidth: 0 \}/);
    // The hour and day choices are the shared Chip (48 dp minimum, rounded rectangle).
    expect(SOURCE).toMatch(/<Chip\s+key=\{h\}/);
    expect(SOURCE).not.toMatch(/hourChip/);
  });

  test('final step title is clean and no recovery gate remains', () => {
    // D228 Q5-A (2026-10-15): the recovery-level question left onboarding, so
    // the title that named it ("Recovery and reminders"), its box error
    // (D146) and its line under Continue left with it. Re-pointed from the
    // old assertions; the new question-free pins live in
    // ProOnboardingScreen.noRecoveryQuestion.guard.test.js.
    expect(SOURCE).toContain('title="Your reminders"');
    expect(SOURCE).not.toContain('title="Recovery and reminders"');
    expect(SOURCE).not.toContain("errs.recovery = 'Choose your recovery level.'");
    expect(SOURCE).not.toContain('Still needed: your recovery level.');
  });

  test('plan-generation failure copy points to the current Today flow', () => {
    expect(SOURCE).toContain('Open Train, tap Choose plan, then Plan built from your answers to retry.');
    expect(SOURCE).not.toContain('Open Home and tap "Build my plan" to retry.');
  });

  test('coaching reminders are timing choices, not break-the-loop toggles', () => {
    // RE-POINTED (founder ruling 25 Dec 2026, a shorter first run): the check-in day
    // arrives chosen, and only a yes to reminders asks for a time.
    expect(SOURCE).toContain('If you say yes, pick a morning time, and your phone will ask to allow notifications when you continue.');
    expect(SOURCE).toContain('your coaching reminder settings');
    expect(SOURCE).not.toContain('Settings &gt; Coaching reminders');
    // REWRITTEN (LOC-876, F-144, owner s9 11 Dec 2026): reminders are asked for,
    // not part of the coaching by default, so the "Part of your coaching" line is gone.
    expect(SOURCE).toContain('morningEnabled: wanted');
    expect(SOURCE).toContain('checkinEnabled: wanted');
    // Founder ruling 25 Dec 2026: unanswered returns before any reminder setting is written.
    expect(SOURCE).toMatch(/if \(remindersWanted === null\) \{\s*weightOfferedRef\.current = false;\s*await saveChangedCheckinDay\(existingPrefs\);\s*return;\s*\}/);
    // FR-4/D7: pill copy softened to "Part of your coaching"; the reminder
    // itself stays non-optional (morningEnabled/checkinEnabled true, no
    // toggle handlers below) - tone only, gate assertions unchanged.
    // CP-10 batch G lane 1: requiredPillText gained its live-theme override.
    // RE-WRITTEN (LOC-870, F-034): the pill (rounded, bordered) is a plain muted
    // line; the words are unchanged.
    expect(SOURCE).not.toContain('Part of your coaching</Text>');
    expect(SOURCE).not.toContain('styles.requiredPill,');
    expect(SOURCE).toContain('accessibilityRole="radiogroup" accessibilityLabel="Morning weight reminder time"');
    expect(SOURCE).toContain('accessibilityRole="radiogroup" accessibilityLabel="Weekly check-in day"');
    // The shared Chip carries the radio state itself (`checked`, from `selected`).
    expect(SOURCE).toContain('selected={morningHour === h}');
    expect(SOURCE).toContain('selected={checkinDay === i}');
    expect(SOURCE).toMatch(/accessibilityRole="radio"\s+accessibilityLabel=\{`Remind me at/);
    expect(SOURCE).not.toContain('setMorningEnabled(v => !v)');
    expect(SOURCE).not.toContain('setCheckinEnabled(v => !v)');
    expect(SOURCE).not.toContain('accessibilityLabel="Morning weight reminder"');
    expect(SOURCE).not.toContain('accessibilityLabel="Weekly check-in reminder"');
  });

  test('final submit never builds targets from fallback body data', () => {
    expect(SOURCE).toContain('Volyume will not build targets from fallback body data.');
    expect(SOURCE).toContain('const safeWeightKg = bwKg;');
    expect(SOURCE).toContain('const safeAge = ageNum;');
    expect(SOURCE).not.toContain('const safeWeightKg = (!isNaN(bwKg) && bwKg > 0) ? bwKg : 80;');
    expect(SOURCE).not.toContain('const safeAge = ageNum || 28;');
  });
});
