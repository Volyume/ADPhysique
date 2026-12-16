// U-B-9 / U-F-5 / U-D-3 / U-E-1 / U-E-2 (M1): the single static, authored
// glossary for the jargon-translation layer. Tooltip-length, British English,
// founder-signed-off 2026-06-13 (_SPEC-006). NO dynamic generation, NO AI; a
// deterministic map only. Each gloss is grounded in the Methodology page or a
// shipping tooltip where one existed; the rest are founder-authored.
//
// Surfaces read these via InfoTooltip / on-screen legends. The U-B-9 tone layer
// decides WHETHER to show a gloss (Supportive/free → show; Precise → native
// numbers), it does not change the strings.
export const GLOSSARY = {
  precisionCoaching:
    'Every week it reads your weight trend, check-in and training, compares what happened to what was expected, and explains the decision. Nothing is left to chance.',
  volume:
    'The total work for a muscle: the number of sets you do for it in a week, not counting warm-ups.',
  deload:
    'Recovery week: a planned lighter week at the end of the block. It has fewer sets, lighter weights and easier effort targets, so tiredness can clear. It is not a week for setting new personal records (PRs). Sets done in it do not count towards the block\'s progress.',
  maintenanceCalories:
    'The daily calories that keep your weight steady. Any change to your calorie target is measured from this starting point.',
  // C5-P14-03 (D96): the basis clause used to read "worked out from your
  // recent sets", which overstates it on the surface where the term is first
  // met. SetEntry renders Est. max live from the single set currently dialled
  // in, before it is even logged, so on a first-ever set there are no "recent
  // sets" at all. The maths is untouched and honest; only the claim about
  // what it is derived from is corrected, and the new wording stays true on
  // the history-backed surfaces (LiftProgress, BlockReflection) too.
  estMax:
    'An estimate of the most you could lift once, worked out from the weight and reps of a set. You never have to test it.',
  // D93 (Campaign 2, Phase 3): the app's most-repeated achievement term
  // finally gets its definition. One meaning everywhere: a PR is any of
  // the three record kinds, and never requires a max-out attempt.
  pr:
    'A personal record: a new best for you on an exercise. It can be your heaviest weight, your most reps at a weight, or a new estimated max. Any of the three counts, and it never needs a one-rep max attempt. PRs are the clearest sign your training is working.',
  // D214 addendum 9 (census K2): "is planned to feel", not "should feel". The gloss
  // describes the block's effort ladder, which is a prescription (the D93 note on
  // the removed `rir` entry below), and a surface describes, it never instructs.
  effort:
    'How close to your limit each set is planned to feel: 5 means you could not do another rep, 0 means very easy.',
  // `volumeBands` is read by the Manual Builder's Plan balance card (a plan being
  // built, not sets done) and stays about a plan; the Volume heatmap's legend
  // reads `volumeHeatmapBands` just below, whose words are about sets DONE in a
  // window. D219 (design 5.3): neither says a muscle has too many sets; the
  // heatmap's names the evidence bands of volumeJudgement.js.
  volumeBands:
    'How many sets a week your plan gives each muscle, against the fewest that still grow it. Empty dot: none yet. Half dot: fewer than that. Full dot: at least that many.',
  // D214 addendum 9 (census 0.21, H10), re-worded under D219: the Volume heatmap
  // legend's (i). It says what the figure counts (sets, this week so far or a
  // weekly average over 2 or 4 weeks) and what the four colours are.
  volumeHeatmapBands:
    'How many sets you have done for a muscle, this week so far or as a weekly average over 2 or 4 weeks.\n\nUnder 2 sets a week is too few to hold a muscle\'s size. 2 to 6 holds it, and 6 to 10 holds it with some growth. 10 to 20 is the usual range for growth. 20 to 30 is the higher range, for a muscle you picked to bring up. 30 to 42 is close to the upper limit, and past 42 extra sets are more than needed.\n\nA muscle you picked as a focus in your plan is read against the higher range. Each row\u2019s bar runs from 2 to 42 sets and marks the range your plan aims at.',
  repRegression:
    'Your average reps for a lift have trended down over recent weeks.',
  adaptiveTdee:
    'The daily calories you logged at times when your weight stayed roughly steady. It is an estimate from your food and weight logs, not a direct measurement of your metabolism.',
  ewma:
    'A smoothed version of your weight that evens out the day-to-day ups and downs.',
  mesocycle:
    'A training block: a few weeks that ease in, build, push, then recover.',
  // D93 (Campaign 2, Phase 5): the why is the block's effort ladder - a
  // PRESCRIPTION, not a user report (per-set RIR entry is settled-removed),
  // so the gloss claims planning, never measurement.
  // `rir` (the reps-in-reserve gloss, D93) was removed on the founder's order of
  // 2026-09-22 (first given 2026-09-17): the block sheet was its only call site
  // and the block sheet does not explain reps in reserve.
  strengthLevel:
    'Where your estimated max sits against typical lifters at your bodyweight.',
  // U-E-1 onboarding term (drafted 2026-06-13, grounded in the methods themselves;
  // founder reviewing wording per _SPEC-006).
  bodyFatMethod:
    'How a body fat % was measured: Visual (eyeballed), BIA (a bioelectrical scale or handheld), Caliper (a skinfold pinch), DEXA (a clinical scan, the most accurate).',
  // U-E-1 / U-D-3 / U-F-5 terms: founder approved drafts 2026-06-13 (_SPEC-006).
  engineLog:
    'A plain record of what Precision Coaching changed in your training, and why.',
  division:
    "The category you'd compete in (e.g. bodybuilding, classic physique, bikini); your plan is built around what that division is judged on.",
  phase:
    'Your current aim: lose fat (cut), gain muscle slowly (lean-gain) or hold steady (maintain).',
  macros:
    'Protein, carbs and fat: the three nutrients your daily calories are made of.',
  proteinTier:
    'How much protein you aim for: Standard, Optimised (the recommended choice) or Advanced (more, for hard cuts and competitors). Based on your bodyweight, or your lean mass if you have logged a measured body-fat reading.',
  recomposition:
    'Your weight held steady while your shape or strength kept changing. A sign fat and muscle are both changing, even though the scale is not moving.',
  // Footer credential line ("volume landmarks, autoregulation, and RED-S
  // safety limits"): founder-approved copy, 2026-07-09.
  autoregulation:
    "Adjusting your training and targets week to week based on how you're actually recovering and performing, rather than following a fixed plan regardless.",
  redS:
    'Relative Energy Deficiency in Sport: when the body runs on too little energy, for too long, to fully support training and health. Your coach watches for the early signals so your plan stays safe.',
  // NV-2 (ux-world-class-audit-2026-07-09/cohesion-02-novice-psychology.md):
  // matches the live-session "Superset coming up" walkthrough
  // (ActiveWorkoutScreen.js's supersetHeadsUp modal) so the builder and the
  // session teach the same thing.
  superset:
    'Two or more exercises done back-to-back with no rest between them, then a full rest before repeating.',
  // EL-9 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md): the
  // circuit's own gloss, mirroring the superset entry above so the builder
  // and the live session teach the same thing.
  circuit:
    'A round of exercises done back-to-back with no rest between stations, then a full rest before the next round.',
  // NV-4: baseline vocabulary glosses for the "never lifted" persona, so the
  // two most foundational training words in the product are defined
  // somewhere. Self-naming (like rir/redS above) since these surface as a
  // standalone note rather than beside an already-labelled term.
  set:
    'A set is a number of reps done one after another, then a rest before the next set.',
  rep:
    'A rep is one full repetition of an exercise, like one push-up or one squat.',
  // O2 (comprehension-and-trust audit 2026-08-06): the Volyume Score's
  // one-time meaning moment (ProgressScanMeaningMoment.js, exact copy in
  // progressScanResultsContract.js's MEANING_MOMENT_BODY) is shown once ever
  // and never reachable again, so a persistent InfoTooltip with the same
  // framing is needed on every surface that renders the score. Reused
  // verbatim across ProgressPhotosScreen's score grid (the retired Athlete
  // profile's score tile moved there, D231) and ProgressScanTrend's marker
  // legend so the explanation can never diverge. Body-image-adjacent: no
  // praise/shame language, no targets. The marker-shape clause matches
  // ProgressScanTrend.js's real encoding (markerShapeForTier in
  // progressScanTrendViewModel.js): solid for high/moderate confidence,
  // hollow for low, dashed when there was not enough to score.
  // s4 and p9 (owner answer 11 Dec 2026, F-100, F-105): no score and no
  // band are shown any more, so the tip explains the photo reading, the
  // change word and the confidence tag. It repeats the before-your-first-
  // photos text, so that text can always be read again.
  volyumeScore:
    'Volyume reads your own photos, with your height and weight, to show broad change between photo sets taken the same way. It gives no score and no body rating. The change word says only whether a change was seen, never whether it is better or worse. The confidence tag shows how reliable the reading is. On the trend view, a filled marker means high or moderate confidence, a hollow one means low confidence, and a dashed one means there was not enough to read. It is not a body fat measurement, a medical assessment, or a comparison with anyone else.',
  // O22 (comprehension-and-trust audit 2026-08-06): BlockReflectionScreen's
  // stat row has zero tooltips on the one screen meant to summarise a block
  // in plain language. workingSets is deliberately NOT the "effort checked"
  // framing O27 flagged as wrong elsewhere (WorkoutSummaryScreen.js's own
  // Working Sets tooltip) -- counting is by set TYPE (warm-up vs not), never
  // by how a set felt.
  workingSets:
    'Every set you logged this block, not counting warm-ups.',
  // Distinct from GLOSSARY.volume (a muscle's weekly hard-set count): this is
  // the block's total weight moved, the same tonnage concept T24/O20 renamed
  // elsewhere to "Total lifted". BlockReflectionScreen keeps its own
  // "Volume" label (out of this finding's scope) but this tooltip stops it
  // being confused with the app's other Volume.
  tonnage:
    "The total weight moved: every set's weight times reps, added up across the block.",
};
