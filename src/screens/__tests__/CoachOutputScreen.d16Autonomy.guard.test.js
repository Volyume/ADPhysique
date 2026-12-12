/**
 * Ultimate-Audit item 11 (D16, founder ruling 2026-07-10): named autonomy
 * modes -- Coached / Collaborative / Manual -- wired into CoachOutputScreen.
 *
 * Source read in full for this build:
 * - docs/ultimate-audit-2026-06-13/pass3-v2-founder-decisions.md:166
 *   ("Named autonomy modes (AC/SC) -- Coached/Collaborative/Manual toggle
 *   (manual control already exists; name it)") and :186-187 (NA-coaching-10:
 *   "Coached never auto-applies while a safety hold / ED-flag / suppression
 *   is active -- the decision is shown for the user to confirm; auto-apply
 *   resumes only when clear.").
 * - docs/ultimate-audit-2026-06-13/pass4-blueprints-coaching-progress.md
 *   :191-377 (ULTIMATE-AUTONOMY-01 mapping + implementation blueprint).
 * - D16 (this run) refines NA-coaching-10 into the exact named hold set:
 *   deload, poor recovery, safety hold, FFM floor, ED flag, rapid loss, calm
 *   mode -- enforced in ONE place, weeklyCoach.js's `autoApplyHoldActive`
 *   (see weeklyCoach.d16AutonomyHold.test.js for the engine-side contract).
 *
 * This screen cannot be safely `require`'d in Jest (expo-notifications,
 * Reanimated, the live zustand store; no existing mock scaffold -- see
 * CoachOutputScreen.progressScanAssessment.test.js and
 * CoachOutputScreen.d15ExceededEscalation.guard.test.js, both source-guard-
 * only for the same reason). This suite follows that same established house
 * convention: fs.readFileSync + regex against the real source.
 *
 * Pins:
 *  1. coachAutonomy is read the same local-only way coachTone is (default
 *     'collaborative', so existing users see no behaviour change).
 *  2. Manual strips every onApply* prop passed into the adjustment cards (no
 *     Apply control renders); Coached and Collaborative both keep them wired
 *     identically -- confirm-then-apply remains the only write path in every
 *     mode; a more autonomous mode only changes WHO triggers it.
 *  (LOC-876 s5, 11 Dec 2026: pins 3 and 4 are re-pinned below. Nothing is
 *  applied without a tap in any mode; the walk starts from the combined
 *  Apply and its order lives in lib/coachOutput/applyAll.js.)
 *  3. The Coached auto-apply effect gates on `coachAutonomy === 'coached'`
 *     AND `!output.autoApplyHoldActive` (D16's single enforcement point) and
 *     invokes the SAME handlers Collaborative's tap does -- no parallel
 *     compute path, no bypass of any handler's own guards.
 *  4. Deload supersedes the incremental training-volume push in Coached mode
 *     the same way the render already does (TrainingNextWeekCard shows one
 *     or the other, never both).
 */
const fs = require('fs');
const path = require('path');

const SCREEN = fs.readFileSync(path.resolve(__dirname, '../CoachOutputScreen.js'), 'utf8');

describe('D16: coachAutonomy read + default', () => {
  test('read the same local-only way coachTone is (default collaborative)', () => {
    expect(SCREEN).toMatch(
      /const coachAutonomy = userProfile\?\.coachAutonomy \?\? 'collaborative';/,
    );
  });

  test('applyDisabled is derived from Manual only', () => {
    expect(SCREEN).toMatch(/const applyDisabled = coachAutonomy === 'manual';/);
  });
});

describe('D16: Manual strips every onApply* prop; Coached/Collaborative keep them wired', () => {
  test('every adjustment card receives its handler through rowApply, which Manual strips', () => {
    // RE-PINNED (LOC-876 s5 / F-071, F-072): the handlers go through rowApply,
    // which returns nothing in Manual, the combined Apply on the hero row when
    // no hold is open, and the row's own handler under a hold.
    for (const line of [
      "onApply={rowApply(handleApplyTraining, 'training')}",
      "onApplyDeload={rowApply(handleApplyDeload, 'training')}",
      "onApplyCalories={rowApply(handleApplyCalories, 'calories')}",
      "onApply={rowApply(handleApplyDietBreak, 'dietBreak')}",
    ]) {
      expect(SCREEN).toContain(line);
    }
    const fn = SCREEN.slice(SCREEN.indexOf('const rowApply = (handler, kind) => {'));
    expect(fn.slice(0, 300)).toMatch(/if \(applyDisabled\) return undefined;\s+if \(!combinedApply\) return handler;\s+return kind === heroApplyKind \? handleApplyAll : undefined;/);
  });

  test('no handler is ever passed unconditionally (the old un-gated wiring is fully replaced)', () => {
    const unconditional = [
      'onApply={handleApplyTraining}',
      'onApplyDeload={handleApplyDeload}',
      'onApplyCalories={handleApplyCalories}',
      'onApply={handleApplyDietBreak}',
    ];
    for (const line of unconditional) {
      expect(SCREEN).not.toContain(line);
    }
  });
});

// RE-PINNED (LOC-876 s5 / F-121, owner answer 11 Dec 2026): Coached mode no
// longer applies anything without a tap. The walk is the same, over the same
// handlers, but it starts only from the combined Apply. Its order and guards
// moved into the pure pendingApplyKeys (src/lib/coachOutput/applyAll.js),
// which is tested behaviourally in src/lib/__tests__/coachOutputApplyAll.test.js;
// these pins hold the screen's side.
describe('LOC-876: the tap-started apply walk', () => {
  function effectBody() {
    const start = SCREEN.indexOf("    if (!applyAllRequested) return;");
    expect(start).toBeGreaterThan(-1);
    const end = SCREEN.indexOf('  }, [applyAllRequested, coachAutonomy, output, applyingKey, nextTrainingWeekId, nextWeekIsDeload, user?.id]);', start);
    expect(end).toBeGreaterThan(start);
    return SCREEN.slice(start, end);
  }

  test('F-121: nothing gates an apply on Coached mode any more; the walk needs the tap', () => {
    expect(SCREEN).not.toMatch(/coachAutonomy !== 'coached'/);
    expect(SCREEN).not.toMatch(/coachAutonomy === 'coached'/);
    expect(effectBody()).toMatch(/^ {4}if \(!applyAllRequested\) return;/);
    expect(SCREEN).toMatch(/const handleApplyAll = \(\) => \{[\s\S]*?setApplyAllRequested\(true\);/);
  });

  test('D16: an open hold stops the walk -- the ONE enforcement point', () => {
    expect(effectBody()).toMatch(/if \(output\.autoApplyHoldActive\) \{ setApplyAllRequested\(false\); return; \}/);
  });

  test('re-entrancy: will not fire a second apply while one is already in flight', () => {
    expect(effectBody()).toMatch(/if \(applyingKey\) return;/);
  });

  test('the walk and the button read the same pure order (pendingApplyKeys), never a copy of it', () => {
    const body = effectBody();
    expect(body).toMatch(/pendingApplyKeys\(output, \{/);
    expect(SCREEN).toMatch(/const applyAllKeys = pendingApplyKeys\(output, \{/);
    expect(body).not.toMatch(/output\.volumeSignal &&/);
  });

  test('invokes the SAME apply handlers a row tap uses, not a parallel compute path', () => {
    const body = effectBody();
    for (const handler of ['handleApplyDeload();', 'handleApplyTraining();', 'handleApplyCalories();', 'handleApplyDietBreak();']) {
      expect(body).toContain(handler);
    }
    expect(body).not.toMatch(/macroCycle|refeed/);
  });
});

describe('D16: SettingsCoachingScreen carries the mode selector (sibling-file check)', () => {
  const SETTINGS = fs.readFileSync(
    path.resolve(__dirname, '../SettingsCoachingScreen.js'),
    'utf8',
  );

  test('persists via saveLocalProfile the same way coachTone does (local-only field)', () => {
    expect(SETTINGS).toMatch(
      /const \[coachAutonomy, setCoachAutonomyState\] = useState\(userProfile\?\.coachAutonomy \?\? 'collaborative'\);/,
    );
    expect(SETTINGS).toMatch(
      /await saveLocalProfile\(user\.id, \{ \.\.\.\(userProfile \|\| \{\}\), coachAutonomy: next \}\);/,
    );
  });

  test('exposes two honest choices; a stored Coached reads as Ask me first', () => {
    // RE-PINNED (LOC-876 s5 / F-121, owner answer 11 Dec 2026): nothing applies
    // without a tap, so "Apply for me" would be untrue and is retired from the
    // choices. The stored keys are unchanged: 'coached' stays a valid saved
    // value and is shown, and behaves, as 'collaborative'.
    const COPY = fs.readFileSync(path.resolve(__dirname, '../../lib/coachingSettingsCopy.js'), 'utf8');
    const { COACH_AUTONOMY_OPTIONS } = require('../../lib/coachingSettingsCopy');
    expect(COACH_AUTONOMY_OPTIONS.map((o) => o.key)).toEqual(['collaborative', 'manual']);
    expect(COACH_AUTONOMY_OPTIONS.map((o) => o.label)).not.toContain('Apply for me');
    expect(COPY).toMatch(/key: 'collaborative', label: 'Ask me first'/);
    expect(COPY).toMatch(/key: 'manual', label: 'I apply it'/);
    expect(COPY).toContain('One tap on Apply makes them. Anything safety-related waits for you to confirm each change.');
    expect(COPY).toContain('Your coach shows each change and the reason. You make the change yourself.');
    const { autonomyChoiceKey } = require('../../lib/coachingSettingsCopy');
    expect(autonomyChoiceKey('coached')).toBe('collaborative');
    expect(autonomyChoiceKey('collaborative')).toBe('collaborative');
    expect(autonomyChoiceKey('manual')).toBe('manual');
    expect(SETTINGS).toContain('value={autonomyChoiceKey(coachAutonomy)}');
  });

  test('no em dash in the new copy (British English, no em/en dashes)', () => {
    const COPY = fs.readFileSync(path.resolve(__dirname, '../../lib/coachingSettingsCopy.js'), 'utf8');
    expect(COPY).not.toMatch(/—/);
    expect(SETTINGS).not.toMatch(/—/);
  });
});
