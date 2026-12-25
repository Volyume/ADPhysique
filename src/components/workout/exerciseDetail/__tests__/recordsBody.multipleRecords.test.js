/**
 * LOC-1167 (owner section 4 and R37): a set that breaks several records names and marks EVERY one.
 *
 * 85 kg × 7 against a history of 80 × 6 and 85 × 6 breaks the best at 85 kg, the 7-rep row, the estimated max AND takes the
 * Heaviest lift card (a tie at 85 kg with more reps, which detectPR files under the rep records, not as a heavier weight).
 * Pinned against the real producer and the real Records body:
 *   - detectPR returns its records, withSetRecords keeps all of them on the record the screen hands on;
 *   - the announcement and the banner name every one (before this fix only prs[0], "New estimated max", was named);
 *   - every card that holds a broken record is outlined AND says why ("New record"), the Heaviest lift among them,
 *     and the rep row outline says why too;
 *   - one record alone still reads as one ("New record"), and a plain route record with no list still works.
 */
jest.mock('../../../../lib/haptics', () => ({ selection: jest.fn(), prAchieved: jest.fn() }));
jest.mock('../../../../lib/wellbeing', () => ({ getWellbeingMode: jest.fn(() => Promise.resolve('standard')), isCalm: jest.fn(() => false) }));

const React = require('react');
const TestRenderer = require('react-test-renderer');
const { detectSetRecords: detectPR } = require('../../../../lib/algorithms');
const { withSetRecords, recordTexts } = require('../../session/recordFeedback');
const { recordHighlights } = require('../../../../lib/exerciseDetailModel');
const RecordsBody = require('../RecordsBody').default;
const { buildExerciseHistory } = require('../../../../lib/exerciseHistory');

const HISTORY = [
  { weight: 80, actualReps: 6, setType: 'straight' },
  { weight: 85, actualReps: 6, setType: 'straight' },
];
const SET = { weight: 85, actualReps: 7, setType: 'straight' };

function earned() {
  const prs = detectPR(SET, HISTORY, { id: 'bench', loadSemantics: 'total' }, 'kg');
  return { prs, record: withSetRecords(prs, { units: 'kg', setId: 's1' }) };
}

const rec = (weight, reps, value) => ({ weight, reps, value: value ?? weight, dateLabel: '1 Dec' });
const MODEL = {
  weightForBest: 85,
  records: {
    lifetime: { heaviest: rec(85, 7), mostRepsAtWeight: rec(85, 7), bestEstimatedMax: rec(85, 7, 104.8), bestSessionVolume: rec(85, 7, 595) },
    threeMonths: {},
  },
  repRecords: { lifetime: [{ reps: 7, weight: 85, dateLabel: '1 Dec' }], threeMonths: [] },
  repsAtWeight: [],
  repsAtWeightLifetime: [],
};

function render(recordFocus, model = MODEL) {
  return TestRenderer.create(React.createElement(RecordsBody, {
    model, scope: 'lifetime', onScope: () => {}, showAllReps: true, onShowAllReps: () => {},
    weightsOpen: false, onWeightsOpen: () => {}, recordFocus, units: 'kg', onOpenRecord: () => {}, onManage: () => {},
  }));
}
const byId = (tree, id) => tree.root.findAll((n) => n.props.testID === id);
const leaves = (n) => (typeof n === 'string' ? [n] : (n.children || []).flatMap(leaves));
const bannerOf = (tree) => leaves(byId(tree, 'volyume-records-new-record')[0]).join(' | ');

describe('a set that breaks several records (LOC-1167)', () => {
  test('the producer returns all of them and the screen keeps all of them', () => {
    const { prs, record } = earned();
    // detectPR itself reports all four figures the Records tab moves: the producer, not the screen, names them.
    expect(prs.map((p) => p.type).sort()).toEqual(['1rm_estimate', 'best_weight_at_reps', 'heaviest_lift', 'most_reps_at_weight']);
    expect(record.records).toHaveLength(4);
    expect(record.type).toBe(prs[0].type);
  });

  test('the announcement and banner words name every record', () => {
    const lines = recordTexts(earned().record).join(' | ');
    expect(lines).toMatch(/New estimated max/);
    expect(lines).toMatch(/Most reps at/);
    expect(lines).toMatch(/New heaviest lift/);
    expect(lines).toMatch(/Best at 7 reps/);
    // The heaviest WEIGHT did not move (85 kg was already the heaviest), so the banner must not claim it did.
    expect(lines).not.toMatch(/New heaviest weight/);
  });

  test('a really heavier weight is a heaviest weight, and only then', () => {
    const prs = detectPR({ weight: 90, actualReps: 6, setType: 'straight' }, HISTORY, { id: 'bench', loadSemantics: 'total' }, 'kg');
    expect(prs.map((p) => p.type)).toContain('heaviest_weight');
    expect(prs.map((p) => p.type)).not.toContain('heaviest_lift');
    expect(recordTexts(withSetRecords(prs, { units: 'kg' })).join(' | ')).toMatch(/New heaviest weight/);
  });

  test('a set that ties everything breaks no record of any kind', () => {
    // 85 x 6 again: it is not heavier, not more reps, and its rep row is not beaten.
    expect(detectPR({ weight: 85, actualReps: 6, setType: 'straight' }, HISTORY, { id: 'bench', loadSemantics: 'total' }, 'kg')).toEqual([]);
  });

  test('CEO ruling B: a set that moves a Records figure names it even when detectPR celebrates nothing', () => {
    const total = { loadSemantics: 'total' };
    const row = (sets, reps) => buildExerciseHistory({ sets, now: 1e12 }).repRecords.lifetime.find((r) => r.reps === reps);
    // 80 x 5 on file, set 82.5 x 2: the Heaviest lift card moves and a new 2-rep row appears.
    const h1 = [{ weight: 80, actualReps: 5, setType: 'straight' }];
    const s1 = { weight: 82.5, actualReps: 2, setType: 'straight' };
    const r1 = detectPR(s1, h1, total, 'kg');
    expect(r1.map((p) => p.type)).toEqual(['heaviest_lift', 'best_weight_at_reps']);
    expect(row(h1, 2)).toBeUndefined();
    expect(row([...h1, s1], 2).weight).toBe(82.5);
    const f1 = withSetRecords(r1, { units: 'kg' });
    expect(recordTexts(f1).join(' | ')).toMatch(/New heaviest lift[\s\S]*Best at 2\sreps/);
    const tree1 = render(f1, { ...MODEL, records: { lifetime: { heaviest: rec(82.5, 2) }, threeMonths: {} }, repRecords: { lifetime: [{ reps: 2, weight: 82.5, dateLabel: '1 Dec' }], threeMonths: [] } });
    expect(byId(tree1, 'volyume-records-card-heaviest-reason').length).toBeGreaterThan(0);
    expect(byId(tree1, 'volyume-records-reps-highlight-reason').length).toBeGreaterThan(0);
    // 100 x 3 and 80 x 5 on file, set 85 x 5: only the 5-rep row moves, 80 to 85.
    const h2 = [{ weight: 100, actualReps: 3, setType: 'straight' }, { weight: 80, actualReps: 5, setType: 'straight' }];
    const s2 = { weight: 85, actualReps: 5, setType: 'straight' };
    const r2 = detectPR(s2, h2, total, 'kg');
    expect(r2.map((p) => p.type)).toEqual(['best_weight_at_reps']);
    expect(row(h2, 5).weight).toBe(80);
    expect(row([...h2, s2], 5).weight).toBe(85);
    expect(recordTexts(withSetRecords(r2, { units: 'kg' })).join(' | ')).toMatch(/Best at 5\sreps/);
    const tree2 = render(withSetRecords(r2, { units: 'kg' }), { ...MODEL, repRecords: { lifetime: [{ reps: 5, weight: 85, dateLabel: '1 Dec' }], threeMonths: [] } });
    expect(leaves(byId(tree2, 'volyume-records-reps-highlight-reason')[0]).join('')).toMatch(/^New record: best at 5\sreps$/);
  });

  test('the logger and the pre-set line stay on detectPR\'s celebration: companion-only sets are quiet there (F-177)', () => {
    const h = [{ weight: 80, actualReps: 5, setType: 'straight' }];
    const quiet = detectPR({ weight: 82.5, actualReps: 2, setType: 'straight' }, h, { loadSemantics: 'total' }, 'kg', { celebratedOnly: true });
    expect(quiet).toEqual([]);
    // a celebrated set keeps its companions
    const loud = detectPR({ weight: 85, actualReps: 7, setType: 'straight' }, HISTORY, { loadSemantics: 'total' }, 'kg', { celebratedOnly: true });
    expect(loud.some((p) => p.companion)).toBe(true);
    expect(loud.some((p) => !p.companion)).toBe(true);
  });

  test('a set at a rep count nobody has logged before makes that row, and a set in the heaviest lift tolerance is judged exactly', () => {
    const h = [{ weight: 80, actualReps: 5, setType: 'straight' }];
    expect(detectPR({ weight: 60, actualReps: 12, setType: 'straight' }, h, { loadSemantics: 'total' }, 'kg').map((p) => p.type)).toEqual(['best_weight_at_reps']);
    // 80.05 is heavier than 80 by pickHeaviest's exact comparison, so the card moves.
    expect(detectPR({ weight: 80.05, actualReps: 3, setType: 'straight' }, h, { loadSemantics: 'total' }, 'kg').map((p) => p.type)).toContain('heaviest_lift');
  });

  test('every broken record has its highlight', () => {
    expect(recordHighlights(earned().record).map((h) => h.cardKey).sort()).toEqual(['bestEstimatedMax', 'heaviest', 'mostRepsAtWeight', 'repRow']);
  });

  test('Records names each record in the banner and marks each card and the rep row with its reason', () => {
    const tree = render(earned().record);
    expect(bannerOf(tree)).toContain('New records');
    const all = bannerOf(tree);
    expect(all).toContain('New estimated max');
    expect(all).toContain('New heaviest lift');
    expect(all).not.toContain('New heaviest weight');
    expect(all).toContain('Most reps at');
    expect(all).toMatch(/Best at 7\sreps/);
    for (const key of ['heaviest', 'mostRepsAtWeight', 'bestEstimatedMax']) {
      expect(byId(tree, `volyume-records-card-${key}-reason`).length).toBeGreaterThan(0);
    }
    expect(byId(tree, 'volyume-records-card-bestSessionVolume-reason')).toHaveLength(0);
    expect(byId(tree, 'volyume-records-reps-highlight-reason').length).toBeGreaterThan(0);
    expect(leaves(byId(tree, 'volyume-records-reps-highlight-reason')[0]).join('').replace(/[\u00A0\u2009]/g, ' ')).toBe('New record: best at 7 reps');
  });

  test('one record alone still reads as one, and a route record with no list still works', () => {
    const single = { type: 'heaviest_weight', weight: 85, reps: 7, value: 85, units: 'kg' };
    // Only the heaviest lift is this set: the other figures belong to older sets.
    const onlyHeaviest = { ...MODEL, records: { lifetime: { ...MODEL.records.lifetime, mostRepsAtWeight: rec(85, 9), bestEstimatedMax: rec(90, 5, 105) }, threeMonths: {} } };
    const tree = render(single, onlyHeaviest);
    expect(bannerOf(tree)).toContain('New record');
    expect(bannerOf(tree)).not.toContain('New records');
    expect(byId(tree, 'volyume-records-card-heaviest-reason').length).toBeGreaterThan(0);
    expect(byId(tree, 'volyume-records-card-mostRepsAtWeight-reason')).toHaveLength(0);
  });

  // R81 (LOC-1167): the producer is shared, so the other exercise kinds are pinned against it too.
  test('R81 added-bodyweight: a set breaking several records names and marks every one, as a total-load lift does', () => {
    const prs = detectPR(SET, HISTORY, { id: 'dip', loadSemantics: 'added_bodyweight' }, 'kg');
    const record = withSetRecords(prs, { units: 'kg', setId: 's1' });
    expect(record.records.length).toBeGreaterThan(1);
    expect(recordTexts(record)).toHaveLength(record.records.length);
    const tree = render(record);
    expect(bannerOf(tree)).toContain('New records');
    expect(byId(tree, 'volyume-records-card-bestEstimatedMax-reason').length).toBeGreaterThan(0);
    expect(byId(tree, 'volyume-records-card-mostRepsAtWeight-reason').length).toBeGreaterThan(0);
  });

  test('R81 reps-only and unloaded bodyweight: no weight means no record to name, so nothing is banner or outlined', () => {
    const repsOnly = detectPR({ weight: 0, actualReps: 30, setType: 'straight' }, [{ weight: 0, actualReps: 20, setType: 'straight' }], { id: 'pushup', loadSemantics: 'total' }, 'kg');
    expect(repsOnly).toEqual([]);
    expect(withSetRecords(repsOnly, { units: 'kg' })).toBeNull();
    const tree = render(null);
    expect(byId(tree, 'volyume-records-new-record')).toHaveLength(0);
  });

  test('R81 assisted: a set that breaks two assisted records names both and outlines the rep row with its reason', () => {
    // Reviewer probe: 30 kg x 6 and 40 kg x 8 on file, then 30 kg x 8: more reps at 30 AND the 8-rep row (least assistance
    // there falls from 40 to 30). Before the fix only the first was named and the row moved with no mark.
    const exercise = { id: 'assisted-pullup', loadSemantics: 'assisted' };
    const hist = [{ weight: 30, actualReps: 6, setType: 'straight' }, { weight: 40, actualReps: 8, setType: 'straight' }];
    const prs = detectPR({ weight: 30, actualReps: 8, setType: 'straight' }, hist, exercise, 'kg');
    expect(prs.map((p) => p.type)).toEqual(['most_reps_at_weight', 'best_weight_at_reps']);
    const focus = withSetRecords(prs, { units: 'kg' });
    // The real Records model agrees: the 8-rep row moves from 40 to 30.
    const before = buildExerciseHistory({ sets: hist, loadSemantics: 'assisted', now: 1e12 }).repRecords.lifetime.map((r) => [r.reps, r.weight]);
    const after = buildExerciseHistory({ sets: [...hist, { weight: 30, actualReps: 8, setType: 'straight' }], loadSemantics: 'assisted', now: 1e12 }).repRecords.lifetime.map((r) => [r.reps, r.weight]);
    expect(before).toEqual([[6, 30], [8, 40]]);
    expect(after).toEqual([[6, 30], [8, 30]]);
    const assistedModel = { ...MODEL, weightForBest: 30, records: { lifetime: { leastAssistance: rec(30, 6), mostRepsAtWeight: rec(30, 8) }, threeMonths: {} }, repRecords: { lifetime: [{ reps: 6, weight: 30, dateLabel: '1 Dec' }, { reps: 8, weight: 30, dateLabel: '1 Dec' }], threeMonths: [] } };
    const tree = TestRenderer.create(React.createElement(RecordsBody, {
      model: assistedModel, loadSemantics: 'assisted', scope: 'lifetime', onScope: () => {}, showAllReps: true, onShowAllReps: () => {},
      weightsOpen: false, onWeightsOpen: () => {}, recordFocus: focus, units: 'kg', onOpenRecord: () => {}, onManage: () => {},
    }));
    const banner = bannerOf(tree);
    expect(banner).toMatch(/Most reps at 30\skg/);
    expect(banner).toMatch(/Least assistance at 8\sreps/);
    expect(leaves(byId(tree, 'volyume-records-reps-highlight-reason')[0]).join('')).toMatch(/^New record: least assistance at 8\sreps$/);
    expect(byId(tree, 'volyume-records-reps-highlight').filter((n) => typeof n.type === 'string')).toHaveLength(1);
  });

  test('assisted: least assistance at the same rep count is a record, the same or more assistance is not', () => {
    const exercise = { loadSemantics: 'assisted' };
    const hist = [{ weight: 30, actualReps: 7, setType: 'straight' }, { weight: 40, actualReps: 6, setType: 'straight' }];
    const types = (set) => detectPR({ ...set, setType: 'straight' }, hist, exercise, 'kg').map((p) => p.type);
    // RE-POINTED (24 Dec 2026): 40 x 7 is more reps at 40, but 7 reps were already done with less help (30 kg), so the
    // row is not beaten and, since a most-reps record must beat every harder set too, there is no record at all.
    expect(types({ weight: 40, actualReps: 7 })).toEqual([]);
    // More reps than at that assistance or any lighter one is still a most-reps record.
    expect(types({ weight: 40, actualReps: 8 })).toContain('most_reps_at_weight');
    // 20 x 7 beats the 30 kg row.
    expect(types({ weight: 20, actualReps: 7 })).toContain('best_weight_at_reps');
  });

  test('the rep row companion judges the rows the rep table does: myo-reps and rest-pause rows are not in it', () => {
    // Reviewer probe: myo-reps 90 x 5, straight 80 x 5, straight 82 x 4, then straight 85 x 5. The Records 5-rep row goes
    // 80 -> 85; the excluded myo-reps 90 must not hide that record.
    const hist = [
      { weight: 90, actualReps: 5, setType: 'myo_reps' },
      { weight: 80, actualReps: 5, setType: 'straight' },
      { weight: 82, actualReps: 4, setType: 'straight' },
    ];
    const set = { weight: 85, actualReps: 5, setType: 'straight' };
    const row5 = (sets) => buildExerciseHistory({ sets, now: 1e12 }).repRecords.lifetime.find((r) => r.reps === 5).weight;
    expect(row5(hist)).toBe(80);
    expect(row5([...hist, set])).toBe(85);
    const prs = detectPR(set, hist, { loadSemantics: 'total' }, 'kg');
    const row = prs.find((p) => p.type === 'best_weight_at_reps');
    expect(row).toMatchObject({ weight: 85, reps: 5, previousValue: 80 });
  });

  test('a heavier set with fewer reps takes the Heaviest lift card, so it is named as a new heaviest lift (F-177 gap)', () => {
    // Reviewer probe: 80 x 5 on file, then 82.5 x 4. detectPR refuses heaviest_weight (fewer reps), yet the card moves.
    const hist = [{ weight: 80, actualReps: 5, setType: 'straight' }];
    const set = { weight: 82.5, actualReps: 4, setType: 'straight' };
    const prs = detectPR(set, hist, { loadSemantics: 'total' }, 'kg');
    expect(prs.map((p) => p.type)).toEqual(['1rm_estimate', 'heaviest_lift', 'best_weight_at_reps']);
    const heaviest = (sets) => buildExerciseHistory({ sets, now: 1e12 }).records.lifetime.heaviest;
    expect([heaviest(hist).weight, heaviest(hist).reps]).toEqual([80, 5]);
    expect([heaviest([...hist, set]).weight, heaviest([...hist, set]).reps]).toEqual([82.5, 4]);
    expect(recordTexts(withSetRecords(prs, { units: 'kg' })).join(' | ')).toMatch(/New heaviest lift/);
    // when detectPR already names a heavier weight, the companion is not added twice
    const heavy = detectPR({ weight: 90, actualReps: 6, setType: 'straight' }, hist, { loadSemantics: 'total' }, 'kg').map((p) => p.type);
    expect(heavy).toContain('heaviest_weight');
    expect(heavy).not.toContain('heaviest_lift');
  });

  test('the rep row companion needs whole reps, as the rep table does', () => {
    const hist = [{ weight: 80, actualReps: 5, setType: 'straight' }];
    const types = (reps) => detectPR({ weight: 85, actualReps: reps, setType: 'straight' }, hist, { loadSemantics: 'total' }, 'kg').map((p) => p.type);
    expect(types(6)).toContain('best_weight_at_reps');
    expect(types(5.5)).not.toContain('best_weight_at_reps');
  });
});

// Founder ruling, 24 Dec 2026: a working set may be marked "to failure". The history cell says so beside the reps, drawn and
// spoken, and never mixes it up with a set that was not completed.
describe('the history set cell and the to-failure mark', () => {
  const { SetCell } = require('../parts');
  function cell(set, props = {}) {
    let tree;
    TestRenderer.act(() => { tree = TestRenderer.create(React.createElement(SetCell, { set, number: 2, units: 'kg', ...props })); });
    const label = tree.root.findAll((n) => typeof n.type === 'string' && n.props.accessible && n.props.accessibilityLabel)[0].props.accessibilityLabel;
    const drawn = JSON.stringify(tree.toJSON());
    TestRenderer.act(() => tree.unmount());
    return { drawn, label: label.replace(/\s/g, ' ') };
  }

  test('a marked set says it, drawn and spoken', () => {
    const { drawn, label } = cell({ weight: 60, reps: 8, rir: null, failed: false, toFailure: true });
    expect(label).toBe('Set 2, 60 kg for 8 reps, to failure');
    expect(drawn).toContain(' · to failure');
    expect(drawn).not.toContain('not completed');
  });

  test('a marked plank says it too; a plain set says nothing', () => {
    expect(cell({ weight: 0, reps: 45, toFailure: true }, { kind: 'duration' }).label).toBe('Set 2, 0:45, to failure');
    expect(cell({ weight: 60, reps: 8, rir: null }).drawn).not.toContain('failure');
  });
});
