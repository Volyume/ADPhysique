/**
 * Every built-in exercise done one side at a time carries laterality
 * 'unilateral', which is what the logger reads to offer per-side logging.
 */
const { CORPUS, corpusEntryToSeedRow } = require('../exerciseCorpus');
const { deriveLaterality } = require('../exerciseMetadata');

const ROWS = CORPUS.map(corpusEntryToSeedRow);
const BY_NAME = new Map(ROWS.map((r) => [r.name, r]));
const MARKER = /\b(single|one)[- ](arm|leg)\b|\bunilateral\b/i;

// Rows whose names carry no marker; only the corpus override flags them.
const BY_MOVEMENT = [
  'Kickstand Hip Thrust', 'Meadows Row', 'Plate Neck Lateral Flexion',
  'Dumbbell Row', 'Kroc Row', 'Windmill', 'Dumbbell Side Bend', 'Leaning Lateral Raise',
  'Preacher Curl (Dumbbell)', 'Dumbbell Pronation/Supination', 'Dumbbell Side-Lying Rear Delt',
  'Egyptian Lateral Raise', 'Half-Kneeling Shoulder Press', 'Incline Lateral Raise (Bench)',
  'Bayesian Curl', 'Cable Lateral Raise', 'Cable Lateral Raise (Behind the Back)',
  'Leaning Cable Lateral Raise', 'Cable Overhead Bicep Curl', 'Cross-Body Cable Tricep Extension',
  'Serratus Punch', 'Cable Hip Abduction', 'Cable Hip Adduction', 'Hip Extension (Cable)',
  'Leg Curl (Cable)', 'Cable Side Bend', 'Cable Woodchop', 'Cable Woodchop (Half-Kneeling)',
  'Cable Woodchop (High to Low)', 'Cable Woodchop (Low to High)',
  'Cable Reverse Woodchop (Kneeling)', 'Pallof Press', 'Pallof Press (Kneeling)',
  'Half-Kneeling Pallof Press', 'Tall-Kneeling Pallof Press', 'Half-Kneeling Cable Row',
  'Standing Leg Curl', 'Hand Gripper', 'Neck Machine Lateral Flexion',
  'Copenhagen Adduction', 'Side-Lying Adduction',
  'Oblique V-Up', 'Donkey Kick', 'Eccentric Calf Raise (Bodyweight)',
  'Adductor Rock-Back (Kneeling)', 'Neck Lateral Flexion', 'Terminal Knee Extension',
  'Band Leg Curl', 'Band Tibialis Raise', 'Band Wrist Curl', 'Band Wrist Extension',
  'Kettlebell Clean and Press', 'Kettlebell Snatch', 'Turkish Get-Up', 'Kettlebell Floor Press',
  'Landmine Lateral Raise',
];

describe('single-side flags', () => {
  test('every name with a single-side marker is flagged', () => {
    const missing = ROWS
      .filter((r) => MARKER.test(r.name) && !/\balternating\b/i.test(r.name))
      .filter((r) => r.laterality !== 'unilateral')
      .map((r) => r.name);
    expect(missing).toEqual([]);
  });

  test('rows done one side at a time without a marker in the name stay flagged', () => {
    const missing = BY_MOVEMENT.filter((n) => BY_NAME.get(n)?.laterality !== 'unilateral');
    expect(missing).toEqual([]);
  });

  test('a custom exercise named with a spaced marker is read as single-side', () => {
    expect(deriveLaterality('One Arm Row')).toBe('unilateral');
    expect(deriveLaterality('Unilateral Press')).toBe('unilateral');
    expect(deriveLaterality('Prone Leg Curl')).toBe('bilateral');
  });
});
