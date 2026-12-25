// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * PostRow (D221 build spec 2.4; visual law V4). Pins:
 *   - the render per kind (session, pr, block, milestone, note): title, the
 *     session's figures or the other kinds' stats line, the PR mark on a record
 *     post, the note;
 *   - what was trained (owner ruling 2026-12-25): three exercises with stills in
 *     a feed, all of them and the muscle split on the post's own page;
 *   - `postTimeLabel` at its boundaries (Today, Yesterday, weekday within 7
 *     days, "12 Oct" beyond, no clock time, local calendar days);
 *   - optimistic Respect: the heart and count move on the tap and revert, with
 *     the calm toast, when the call fails; the restricted and rate-limit lines;
 *   - a source guard: the stats line never reads body weight, measurement or
 *     calorie keys;
 *   - 48 dp targets on the reaction bar.
 */

import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);
const mockToast = { show: jest.fn() };
jest.mock('../../Toast', () => ({ useToast: () => mockToast }));
jest.mock('../../../store/useAppStore', () => ({
  __esModule: true,
  default: (sel) => sel({ user: { id: 'u1' }, accessibility: { reduceMotion: true } }),
}));

jest.mock('../../../lib/community/transport', () => ({
  ...jest.requireActual('../../../lib/community/transport'),
  photoSource: jest.fn(() => null),
  photosAllowed: jest.fn(() => true),
  loadPhotoAccess: jest.fn(() => Promise.resolve()),
}));

import { loadPhotoAccess, photosAllowed, photoSource } from '../../../lib/community/transport';
import PostRow, { postRowLines } from '../PostRow';
import { postTimeLabel } from '../../../lib/community/postTime';
import { respectFailureLine } from '../../../lib/community/restriction';

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join(' ');
  return flattenText(node.children);
}
const norm = (s) => s.replace(/\s+/g, ' ').trim();

function item(over = {}, postOver = {}) {
  return {
    post: {
      id: 'p1', kind: 'session', payload: {}, caption: null, created_at: Date.now(), reaction_count: 3, comment_count: 2, ...postOver,
    },
    author: { user_id: 'u2', handle: 'sam', display_name: 'Sam', avatar_preset: null },
    myReaction: false,
    ...over,
  };
}

function render(props) {
  let tree;
  act(() => { tree = create(<PostRow {...props} />); });
  return tree;
}

const SESSION = {
  sessionName: 'Upper A', duration: 52, workingSets: 18, tonnage: 4200, prCount: 0, units: 'kg',
};

describe('render per kind', () => {
  test('session: name, minutes, sets, lift volume; no PR mark without a record', () => {
    const text = norm(flattenText(render({ item: item({}, { kind: 'session', payload: SESSION }) }).toJSON()));
    expect(text).toContain('Sam');
    expect(text).toContain('Upper A');
    expect(text).toContain('52 min');
    expect(text).toMatch(/Time 52 min Volume 4,200\s*kg Sets 18/);
    expect(text).not.toMatch(/\bPRs?\b|Records/);
    expect(text).toContain('Today');
  });

  test('session with records: the count is the third figure in a feed; its own page keeps the sets as well', () => {
    const payload = { ...SESSION, prCount: 2 };
    const feed = norm(flattenText(render({ item: item({}, { kind: 'session', payload }) }).toJSON()));
    expect(feed).toMatch(/Time 52 min Volume 4,200\s*kg Records 2/);
    expect(feed).not.toMatch(/Sets/);
    const own = norm(flattenText(render({ item: item({}, { kind: 'session', payload }), detail: true }).toJSON()));
    expect(own).toMatch(/Records 2 Sets 18/);
    expect(postRowLines({ kind: 'session', payload }).stats).toContain('2 PRs');
  });

  test('a record post carries the PR mark', () => {
    const payload = { exerciseName: 'Squat', weight: 140, reps: 5, units: 'kg' };
    expect(norm(flattenText(render({ item: item({}, { kind: 'pr', payload }) }).toJSON()))).toMatch(/\bPR\b/);
  });

  test('pr: the lift line, the previous best, and the PR mark', () => {
    const lines = postRowLines({
      kind: 'pr', payload: { exerciseName: 'Squat', weight: 140, reps: 5, units: 'kg', previousBest: 135 }, caption: null,
    });
    expect(lines.achievement).toBe('Squat 140\u00a0kg\u2009×\u20095');
    expect(lines.stats).toBe('was 135\u00a0kg');
    expect(lines.record).toBe(true);
  });

  test('block: the plan name with weeks and sessions', () => {
    const lines = postRowLines({ kind: 'block', payload: { planName: 'Build 2', weeks: 6, sessions: 18 } });
    expect(lines).toMatchObject({ achievement: 'Build 2', stats: '6 weeks \u00B7 18 workouts', record: false });
  });

  test('milestone: the title, with its caption as the stats line', () => {
    const lines = postRowLines({ kind: 'milestone', payload: { title: '100 workouts', caption: 'Since March' } });
    expect(lines).toMatchObject({ achievement: '100 workouts', stats: 'Since March' });
  });

  test('note: the first line leads, the rest is the note; no stats', () => {
    const lines = postRowLines({ kind: 'note', payload: {}, caption: 'Knee felt fine today\nBox squats at last.' });
    expect(lines).toMatchObject({ achievement: 'Knee felt fine today', stats: '', noteRest: 'Box squats at last.' });
    const text = norm(flattenText(render({ item: item({}, { kind: 'note', caption: 'Hello there' }) }).toJSON()));
    expect(text).toContain('Hello there');
  });

  test('a long note shows "more"; a short one does not', () => {
    const long = 'word '.repeat(60);
    expect(norm(flattenText(render({ item: item({}, { kind: 'session', payload: SESSION, caption: long }) }).toJSON()))).toContain('more');
    expect(norm(flattenText(render({ item: item({}, { kind: 'session', payload: SESSION, caption: 'Short.' }) }).toJSON()))).not.toContain('more');
  });
});

describe('postTimeLabel boundaries', () => {
  const NOW = new Date(2026, 9, 8, 12, 0, 0).getTime(); // Thu 8 Oct 2026, noon
  const day = (n, hour = 9) => new Date(2026, 9, 8 - n, hour, 0, 0).getTime();

  test('today, including late last night is yesterday', () => {
    expect(postTimeLabel(day(0, 0), NOW)).toBe('Today');
    expect(postTimeLabel(NOW, NOW)).toBe('Today');
    expect(postTimeLabel(day(1, 23), NOW)).toBe('Yesterday');
    expect(postTimeLabel(day(1, 0), NOW)).toBe('Yesterday');
  });

  test('2 to 6 days back is the weekday; 7 days back is the date', () => {
    expect(postTimeLabel(day(2), NOW)).toBe('Tue');
    expect(postTimeLabel(day(6), NOW)).toBe('Fri');
    expect(postTimeLabel(day(7), NOW)).toBe('1 Oct');
    expect(postTimeLabel(new Date(2026, 8, 12, 9).getTime(), NOW)).toBe('12 Sep');
  });

  test('never a clock time; an unreadable value is empty; ISO strings work', () => {
    for (const ms of [day(0), day(1), day(3), day(20)]) expect(postTimeLabel(ms, NOW)).not.toMatch(/\d:\d/);
    expect(postTimeLabel('nonsense', NOW)).toBe('');
    expect(postTimeLabel(new Date(day(0)).toISOString(), NOW)).toBe('Today');
  });
});

describe('optimistic Respect', () => {
  beforeEach(() => { mockToast.show.mockClear(); });

  function heart(tree) {
    return tree.root.findAll(
      (n) => /Respect/.test(n.props?.accessibilityLabel ?? '') && typeof n.props.onPress === 'function',
    )[0];
  }

  test('the count moves on the tap and the call is made with the next state', async () => {
    const onRespect = jest.fn(() => Promise.resolve());
    const onRespected = jest.fn();
    const tree = render({ item: item({}, { payload: SESSION }), onRespect, onRespected });
    await act(async () => { await heart(tree).props.onPress(); });
    expect(onRespect).toHaveBeenCalledWith(true);
    expect(onRespected).toHaveBeenCalledWith(true);
    expect(heart(tree).props.accessibilityState.selected).toBe(true);
    expect(norm(flattenText(tree.toJSON()))).toContain('4');
  });

  test('a failed call reverts the heart and count and shows the calm toast', async () => {
    const onRespect = jest.fn(() => Promise.reject(Object.assign(new Error('x'), { code: 'offline' })));
    const tree = render({ item: item({}, { payload: SESSION }), onRespect });
    await act(async () => { await heart(tree).props.onPress(); });
    expect(heart(tree).props.accessibilityState.selected).toBe(false);
    expect(mockToast.show).toHaveBeenCalledWith('Could not send that. Try again in a moment.', { variant: 'error' });
  });

  test('the toast lines: rate limit, restricted, everything else', () => {
    expect(respectFailureLine('rate_limited')).toBe('You have given a lot of Respect today. It will be back tomorrow.');
    expect(respectFailureLine('profile_restricted')).toBe(respectFailureLine('profile_suspended'));
    expect(respectFailureLine('profile_restricted')).not.toMatch(/try again/i);
    expect(respectFailureLine('offline')).toBe('Could not send that. Try again in a moment.');
  });

  test('a reader without a profile is routed by onRespectBlocked, never the call', async () => {
    const onRespect = jest.fn();
    const onRespectBlocked = jest.fn();
    const tree = render({ item: item({}, { payload: SESSION }), onRespect, onRespectBlocked });
    await act(async () => { await heart(tree).props.onPress(); });
    expect(onRespectBlocked).toHaveBeenCalled();
    expect(onRespect).not.toHaveBeenCalled();
  });
});

describe('targets and source guards', () => {
  const raw = fs.readFileSync(path.resolve(__dirname, '../PostRow.js'), 'utf8');
  const code = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

  test('the reaction bar targets are 48 dp', () => {
    expect(code).toMatch(/reaction: \{[^}]*minHeight: touchTarget\.minimum[^}]*minWidth: touchTarget\.minimum/);
  });

  test('the stats line never reads body weight, weight_kg, measurements, calories or kcal', () => {
    expect(code).not.toMatch(/bodyweight|body_weight|bodyWeight|weight_kg|weightKg|measurement|calorie|kcal/i);
    expect(code).not.toMatch(/private|notes?_private/i);
  });

  test('payload fields are read by name, never spread', () => {
    expect(code).not.toMatch(/\.\.\.\s*(p|post\.payload|payload)\b/);
  });

  test('only the allow-listed payload keys are read', () => {
    const { POST_PAYLOAD_KEYS } = require('../../../lib/community/validation');
    const allowed = new Set(Object.values(POST_PAYLOAD_KEYS).flat());
    const read = [...code.matchAll(/\bp\.([A-Za-z]+)/g)].map((m) => m[1]);
    for (const key of read) expect({ key, ok: allowed.has(key) }).toEqual({ key, ok: true });
  });
});

describe('a session post shows its top lift and its exercises (CR-05)', () => {
  const names = ['Bench press', 'Row', 'Overhead press', 'Curl', 'Dip'];
  const payload = {
    ...SESSION, exercises: names, exerciseCount: 9, topSet: { weight: 100, reps: 5, exerciseName: 'Bench press' }, planName: 'Block A',
  };
  const lines = (p, opts) => postRowLines({ kind: 'session', payload: p }, opts);

  test('feed: the top lift, three names and the rest counted', () => {
    const out = lines(payload);
    expect(out.topLift).toMatch(/^Top lift: Bench press 100\s?kg/);
    expect(out.exercises).toBe('Bench press · Row · Overhead press and 6 more');
  });

  test('detail: every carried name, and more only when the count exceeds them', () => {
    expect(lines(payload, { detail: true }).exercises).toBe(`${names.join(' · ')} and 4 more`);
    expect(lines({ ...payload, exerciseCount: 5 }, { detail: true }).exercises).toBe(names.join(' · '));
  });

  test('the viewer\'s units apply to the top lift', () => {
    expect(lines(payload, { viewerUnits: 'lbs' }).topLift).toMatch(/lb/);
  });

  test('no line without a name, positive reps and a positive weight', () => {
    for (const topSet of [null, { weight: 0, reps: 5, exerciseName: 'A' }, { weight: 10, reps: 0, exerciseName: 'A' },
      { weight: 10, reps: 5, exerciseName: '  ' }, { weight: 10, reps: 5 }]) {
      expect(lines({ ...payload, topSet }).topLift).toBe('');
    }
  });

  test('old or malformed payloads: non-strings dropped, trimmed, at most 8, nothing thrown', () => {
    expect(lines(SESSION).exercises).toBe('');
    expect(lines(SESSION).topLift).toBe('');
    expect(lines({ exercises: 'Squat', exerciseCount: 'x', topSet: 'y' }).exercises).toBe('');
    expect(lines({ exercises: [null, 4, ' Squat ', '', {}] }).exercises).toBe('Squat');
    expect(lines({ exercises: Array.from({ length: 12 }, (_, i) => `E${i}`) }, { detail: true }).exercises.split(' · ')).toHaveLength(8);
  });

  test('drawn in order on its own page: title, line, figures, top lift, plan, muscles, exercises', () => {
    const library = { ...payload, exercises: ['Barbell Bench Press', ...names.slice(1)] };
    const tree = render({ item: item({}, { payload: library, caption: 'Felt strong' }), detail: true });
    const text = norm(flattenText(tree.toJSON()));
    const at = ['Sam', 'Upper A', 'Felt strong', '52 min', 'Top lift:', 'Plan: Block A', 'Muscles worked', 'Exercises Barbell Bench Press', 'Dip', '4 more exercises']
      .map((x) => text.indexOf(x));
    expect(at.every((v) => v >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  test('the top lift is read aloud after the figures, in a feed and on its own page', () => {
    for (const detail of [false, true]) {
      const spoken = render({ item: item({}, { payload }), detail }).root
        .findAll((n) => typeof n.type === 'string' && /^Sam, Upper A/.test(n.props?.accessibilityLabel ?? ''));
      expect(spoken).toHaveLength(1);
      expect(spoken[0].props.accessibilityLabel).toMatch(/52 min.*\. Top lift: Bench press 100\s?kg/);
    }
  });
});

describe('what was trained (owner ruling 2026-12-25)', () => {
  const { muscleSplit: splitRows, postExercises } = require('../../../lib/community/postExercises');
  const { canonicalExerciseId } = require('../../../lib/exercise/canonicalId');
  const muscleSplit = (names, exerciseSets) => splitRows(postExercises({ exercises: names, exerciseSets }, 8));
  const { loopSlug } = require('../../../lib/exerciseLoops');
  const ExerciseThumb = require('../../ExerciseThumb').default;
  const ProfileAvatarMark = require('../../ProfileAvatarMark').default;
  const LIB = ['Barbell Bench Press', 'Dumbbell Lateral Raise', 'Leg Press', 'Romanian Deadlift (Barbell)', 'My own press'];
  const payload = { ...SESSION, exercises: LIB, exerciseCount: 5 };
  const labels = (tree) => tree.root
    .findAll((n) => typeof n.type === 'string' && n.props?.accessible === true && n.props.accessibilityLabel)
    .map((n) => n.props.accessibilityLabel);

  test('feed: three exercises, each beside its still, then the rest as a cue', () => {
    const tree = render({ item: item({}, { payload }), onPress: () => {} });
    expect(tree.root.findAllByType(ExerciseThumb).map((n) => n.props.exercise.name)).toEqual(LIB.slice(0, 3));
    const text = norm(flattenText(tree.toJSON()));
    expect(text).toContain('See 2 more exercises');
    expect(text).not.toContain('Romanian');
    expect(text).not.toContain('Muscles worked');
    // The name alone finds the picture; the lookup is the thumbnail's own.
    expect(LIB.slice(0, 3).every((n) => loopSlug(n))).toBe(true);
  });

  test('the names a post is built from are the library\'s own, so the picture and the muscle are found', () => {
    const { buildSessionReport } = require('../../../lib/sessionReport');
    const { buildExerciseLookup } = require('../../../lib/exercise/lookup');
    const { CORPUS, corpusEntryToSeedRow } = require('../../../lib/exerciseCorpus');
    const row = { ...corpusEntryToSeedRow(CORPUS.find((e) => e.name === LIB[0])), id: 'e1' };
    const sets = [{ id: 's1', exerciseId: 'e1', weight: 100, actualReps: 5, setType: 'straight', completed: true }];
    const names = buildSessionReport(sets, buildExerciseLookup([row])).allExerciseNames;
    expect(names).toEqual([LIB[0]]);
    expect(loopSlug(names[0])).toBe('barbell-bench-press');
    expect(muscleSplit(names).rows[0].key).toBe('chest');
  });

  test('one more reads in the singular, and a preview that does not open never says See', () => {
    const text = norm(flattenText(render({ item: item({}, { payload: { ...payload, exercises: LIB.slice(0, 4), exerciseCount: 4 } }) }).toJSON()));
    expect(text).toMatch(/1 more exercise(?!s)/);
    expect(text).not.toContain('See ');
  });

  test('feed read-out: name, title, day, the line, the figures, then the exercises', () => {
    const spoken = labels(render({ item: item({}, { payload, caption: 'Felt strong' }), onPress: () => {} })).find((l) => l.startsWith('Sam'));
    expect(spoken).toMatch(/^Sam, Upper A\. Today\. Felt strong\. 52 min · 18 sets · 4,200\s?kg\. Barbell Bench Press · .* and 2 more$/);
  });

  test('own page: every exercise and every muscle bar is its own stop, muscles first', () => {
    const all = labels(render({ item: item({}, { payload }), detail: true }));
    expect(all.filter((l) => LIB.includes(l))).toEqual(LIB);
    expect(all.indexOf('Chest, 25%')).toBeGreaterThan(-1);
    expect(all.indexOf('Chest, 25%')).toBeLessThan(all.indexOf(LIB[0]));
  });

  test('the split is by exercise, largest first; a custom exercise is left out and said so', () => {
    expect(muscleSplit(['Leg Press', 'Barbell Bench Press', 'Barbell Bench Press', 'My own press'])).toEqual({
      bySets: false,
      known: 3,
      rows: [
        { key: 'chest', label: 'Chest', value: 2, valueText: '67%' },
        { key: 'quads', label: 'Quads', value: 1, valueText: '33%' },
      ],
    });
    expect(muscleSplit(null).rows).toEqual([]);
    // A bar fills by its share of the whole, so four equal muscles are four quarter bars, not four full ones.
    expect(JSON.stringify(render({ item: item({}, { payload }), detail: true }).toJSON()).match(/"width":"25%"/g)).toHaveLength(4);
    const text = (exercises) => norm(flattenText(render({ item: item({}, { payload: { ...SESSION, exercises } }), detail: true }).toJSON()));
    expect(text(LIB)).toContain('Main muscle of 4 of 5 exercises');
    expect(text(LIB.slice(0, 2))).toContain('Main muscle of each exercise');
    expect(text(['My own press'])).not.toContain('Muscles worked');
    expect(text(['My own press'])).toContain('My own press');
  });

  test('a figure the post does not carry is left out, and a body or food figure in a payload is never drawn', () => {
    const bare = norm(flattenText(render({ item: item({}, { payload: { sessionName: 'Upper A' } }), detail: true }).toJSON()));
    expect(bare).not.toMatch(/Time|Volume|Records|Sets|Top lift|Muscles|Exercises/);
    const tree = render({ item: item({}, { payload: { ...payload, bodyWeight: 987, calories: 6543, measurements: { waist: 321 } } }), detail: true });
    expect(norm(flattenText(tree.toJSON())) + labels(tree).join(' ')).not.toMatch(/987|6,?543|321/);
  });

  describe('a post with set counts (owner ruling 2026-12-25, amends CR-05)', () => {
    const counted = {
      ...payload,
      workingSets: 10,
      // An old name with the exercise's id, two library exercises, and the person's own exercise under a library name.
      exercises: ['Flat bench', 'Leg Press', 'Dumbbell Lateral Raise', 'Leg Press'],
      exerciseSets: [
        { id: canonicalExerciseId('Barbell Bench Press'), sets: 6 }, { id: canonicalExerciseId('Leg Press'), sets: 2 },
        { id: canonicalExerciseId('Dumbbell Lateral Raise'), sets: 1 }, { id: null, sets: 1 },
      ],
      exerciseCount: 4,
    };
    const pictures = (tree) => tree.root.findAllByType(ExerciseThumb).map((n) => n.props.exercise);

    test('rows read "3 sets Bench Press", drawn and spoken, with the picture found by id', () => {
      const own = render({ item: item({}, { payload: counted }), detail: true });
      expect(norm(flattenText(own.toJSON()))).toMatch(/6 sets Flat bench 2 sets Leg Press 1 set Dumbbell Lateral Raise 1 set Leg Press/);
      expect(labels(own)).toContain('6 sets Flat bench');
      expect(pictures(own)).toEqual([
        { name: 'Barbell Bench Press' }, { name: 'Leg Press' }, { name: 'Dumbbell Lateral Raise' }, { name: 'Leg Press', isCustom: true },
      ]);
      const spoken = labels(render({ item: item({}, { payload: counted }), onPress: () => {} })).find((l) => l.startsWith('Sam'));
      expect(spoken).toMatch(/6 sets Flat bench · 2 sets Leg Press · 1 set Dumbbell Lateral Raise and 1 more$/);
    });

    test('the split is by share of sets, and says when some sets are not in it', () => {
      expect(muscleSplit(counted.exercises, counted.exerciseSets)).toMatchObject({ bySets: true, known: 9 });
      const text = norm(flattenText(render({ item: item({}, { payload: counted }), detail: true }).toJSON()));
      expect(text).toContain('Main muscle of 9 of 10 sets');
      expect(text).toMatch(/Chest 67%/);
      const all = { ...counted, workingSets: 9, exercises: counted.exercises.slice(0, 3), exerciseSets: counted.exerciseSets.slice(0, 3), exerciseCount: 3 };
      expect(norm(flattenText(render({ item: item({}, { payload: all }), detail: true }).toJSON()))).toContain('Share of sets by main muscle');
    });

    test('an exercise with warm-ups only shows its name; an id this build does not know falls back to the name', () => {
      const rows = postExercises({ exercises: ['Leg Press', 'New move'], exerciseSets: [{ id: canonicalExerciseId('Leg Press'), sets: 0 }, { id: 'ffffffff-0000-4000-8000-000000000000', sets: 2 }] }, 8);
      expect(rows.map((x) => [x.label, x.picture])).toEqual([['Leg Press', { name: 'Leg Press' }], ['2 sets New move', { name: 'New move' }]]);
    });

    test('counts that do not line up with the names, or are not counts, are ignored', () => {
      for (const exerciseSets of [[{ id: null, sets: 3 }], 'x', null, {}]) {
        expect(postExercises({ exercises: LIB, exerciseSets }, 8).map((x) => x.label)).toEqual(LIB);
      }
      expect(postExercises({ exercises: ['Row'], exerciseSets: [{ sets: '3 at 60' }] }, 8)[0].label).toBe('Row');
      expect(postExercises({ exercises: ['Row'], exerciseSets: [null] }, 8)[0].label).toBe('Row');
    });
  });

  test('no picture: the initial stands at 44; no author still has a mark; a note has the same header and no workout parts', () => {
    const mark = (tree) => tree.root.findByType(ProfileAvatarMark).props;
    const plain = render({ item: item({}, { payload }) });
    expect(mark(plain)).toMatchObject({ size: 44, presetKey: null });
    expect(norm(flattenText(plain.toJSON()))).toMatch(/^S Sam Today/);
    expect(norm(flattenText(render({ item: item({ author: null }, { payload }) }).toJSON()))).toMatch(/^A A lifter Today/);
    const note = render({ item: item({}, { kind: 'note', caption: 'Hello there' }) });
    expect(mark(note).size).toBe(44);
    expect(norm(flattenText(note.toJSON()))).toMatch(/^S Sam Today Hello there/);
    expect(note.root.findAllByType(ExerciseThumb)).toHaveLength(0);
  });
});

describe('the member\'s photo (owner ruling 2026-12-25)', () => {
  const PHOTO = 'u2/face.jpg';
  const withPhoto = (avatar_photo) => item({ author: { user_id: 'u2', handle: 'sam', display_name: 'Sam', avatar_preset: null, avatar_photo } });
  const faces = (tree) => tree.root.findAll((n) => n.type === 'Image' && n.props.testID === 'community-photo');
  const source = (p) => (p ? { uri: `https://x/${p}`, headers: {}, cacheKey: p } : null);
  const mounted = async (post) => {
    let tree;
    await act(async () => { tree = create(<PostRow item={post} />); });
    return tree;
  };
  afterEach(() => { photoSource.mockReset().mockReturnValue(null); loadPhotoAccess.mockReset().mockResolvedValue(); });

  test('is drawn over the initial, which stays underneath', async () => {
    photoSource.mockImplementation(source);
    const tree = await mounted(withPhoto(PHOTO));
    expect(faces(tree)).toHaveLength(1);
    expect(faces(tree)[0].props).toMatchObject({ source: source(PHOTO), recyclingKey: PHOTO, transition: 0 });
    // The box is the mark's own size, so a parent that stretches its children cannot stretch the face.
    expect(faces(tree)[0].parent.parent.props.style).toEqual({ width: 44, height: 44 });
    expect(norm(flattenText(tree.toJSON()))).toMatch(/^S\b/);
  });

  test('waits for the sign-in, then appears', async () => {
    loadPhotoAccess.mockImplementation(async () => { photoSource.mockImplementation(source); });
    expect(faces(await mounted(withPhoto(PHOTO)))).toHaveLength(1);
  });

  test('no photo, a blocked viewer (the server sends null) or no connection: the initial, and nothing is asked for', async () => {
    expect(faces(await mounted(withPhoto(null)))).toHaveLength(0);
    expect(faces(await mounted(withPhoto(undefined)))).toHaveLength(0);
    expect(loadPhotoAccess).not.toHaveBeenCalled();
    loadPhotoAccess.mockRejectedValue(new Error('offline'));
    const tree = await mounted(withPhoto(PHOTO));
    expect(faces(tree)).toHaveLength(0);
    expect(norm(flattenText(tree.toJSON()))).toMatch(/^S\b/);
  });

  test('a viewer who turns out to be under 18 is shown the initial, whatever the card says', async () => {
    photoSource.mockImplementation(source);
    const tree = await mounted(withPhoto(PHOTO));
    expect(faces(tree)).toHaveLength(1);
    photosAllowed.mockReturnValue(false);
    await act(async () => { tree.update(<PostRow item={withPhoto(PHOTO)} />); });
    expect(faces(tree)).toHaveLength(0);
    photosAllowed.mockReturnValue(true);
  });

  test('a file the server refuses falls back to the initial, and a reused row never keeps the last face', async () => {
    photoSource.mockImplementation(source);
    const tree = await mounted(withPhoto(PHOTO));
    await act(async () => { tree.update(<PostRow item={withPhoto('u3/other.jpg')} />); });
    expect(faces(tree)[0].props.source.cacheKey).toBe('u3/other.jpg');
    await act(async () => { faces(tree)[0].props.onError(); });
    expect(faces(tree)).toHaveLength(0);
    await act(async () => { tree.update(<PostRow item={withPhoto(null)} />); });
    expect(faces(tree)).toHaveLength(0);
  });
});
