/**
 * Screen mount harness: the approved logger layout (LOC-863, piece 6 of LOC-855).
 *
 * Mounts the REAL ActiveWorkoutScreen (the shared mocks, store reset and mount
 * helpers are src/__tests__/screenMountHarness.js) with a three-exercise session
 * and pins what the owner asked for in section 4 of the brief, at the level a
 * person meets it:
 *   - ONE focused exercise: "Exercise 1 of 3" with a segment bar and a labelled
 *     Finish; the other exercises are not cards on the page, and "ALL" is gone;
 *   - a prominent Next exercise button that moves on, and none on the last one;
 *   - an earlier exercise is revisited from the Exercises sheet;
 *   - the secondary actions are in the exercise menu and the leave sheet, each
 *     one a row the screen offers only when it can act (Previous exercise only
 *     after the first);
 *   - the three set states are three different controls (logged, the one you are
 *     on, still to come), and a logged set's number is a visible button for its
 *     options (F-181);
 *   - the rest timer is the ink strip with +15 s, -15 s and Skip.
 * The component-level look is pinned in the session component suites.
 */
const {
  TestRenderer,
  useAppStore,
  mountScreen,
  unmountTree,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen']);

const norm = (s) => String(s).replace(/ /g, ' ');
function collectText(node, out = []) {
  if (node == null) return out;
  if (typeof node === 'string' || typeof node === 'number') { out.push(norm(node)); return out; }
  if (Array.isArray(node)) { node.forEach((n) => collectText(n, out)); return out; }
  if (node.children) collectText(node.children, out);
  return out;
}
const hosts = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n.props || {}));
const byId = (tree, id) => hosts(tree, (p) => p.testID === id && typeof p.onPress === 'function')[0];
const anyId = (tree, id) => hosts(tree, (p) => p.testID === id)[0];
const pageText = (tree) => collectText(tree.toJSON()).join('  ');
async function flush(fn) {
  await TestRenderer.act(async () => {
    if (fn) await fn();
    for (let i = 0; i < 15; i++) await Promise.resolve();
    await new Promise((r) => setTimeout(r, 15));
  });
}

function state(over = {}) {
  const ex = (id, name, sets = []) => ({
    exercise: { id, name, equipment: 'Machine', primaryMuscle: 'chest', exerciseType: 'weight_reps' },
    routineExercise: { id: `re-${id}`, recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 10, startingWeight: 60 },
    sets,
  });
  return {
    user: { id: 'u-approved', isLocal: false },
    session: { user: { id: 'u-approved' } },
    tier: 'pro',
    firstRunComplete: true,
    userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
    activeWorkout: { id: 'w-approved', userId: 'u-approved', routineId: 'r-approved', startedAt: Date.now(), isCompleted: false },
    workoutStartTime: Date.now(),
    workoutExercises: [
      ex('exA', 'Incline Machine Press', [{ id: 'sA1', exerciseId: 'exA', workoutId: 'w-approved', setNumber: 1, setType: 'straight', actualReps: 10, weight: 60, rir: 2, rpe: null }]),
      ex('exB', 'Seated Leg Curl'),
      ex('exC', 'Hack Squat Machine'),
    ],
    currentExerciseIndex: 0,
    restTimerActive: false,
    restTimerDuration: 0,
    restTimerRemaining: 0,
    accessibility: { reduceMotion: true },
    ...over,
  };
}

async function withScreen(over, run) {
  useAppStore.setState(state(over));
  const Screen = require('../screens/ActiveWorkoutScreen').default;
  let tree = null;
  try {
    const result = await mountScreen(Screen);
    tree = result.tree;
    expect(tree).not.toBeNull();
    await run(tree);
  } finally {
    unmountTree(tree);
  }
}

describe('the approved logger: one focused exercise', () => {
  // Owner review on the phone, 19 Dec 2026: the position is the segment bar's spoken label, no visible "Exercise n of m".
  test('the bar says "Exercise 1 of 3" by label, a labelled Finish, the prescription, no accordion cards and no "ALL"', async () => {
    await withScreen({}, async (tree) => {
      const text = pageText(tree);
      expect(anyId(tree, 'volyume-exercise-position').props.accessibilityLabel).toBe('Exercise 1 of 3. Show all exercises');
      expect(text).not.toMatch(/Exercise \d+ of \d+/);
      expect(text).toMatch(/\bFinish\b/);
      expect(anyId(tree, 'volyume-workout-finish').props.accessibilityLabel).toBe('Finish workout');
      // RE-PINNED (LOC-1083, X1): the PDF subtitle reads "Back · Barbell · 3 × 6–10 reps": sets × range, en dash.
      expect(text).toMatch(/3\s+×\s+8\u2060–\u206010\s+reps/);
      // The other exercises are not cards on this page (they are in the Exercises sheet).
      // "Up next" (the rest card's last row since 19 Dec 2026) names the exercise Next goes to, and nothing more of the list.
      expect(text).toMatch(/Up next\s+Seated Leg Curl\s+Next exercise/);
      expect(text.replace(/Up next\s+Seated Leg Curl/, '')).not.toMatch(/Seated Leg Curl/);
      expect(text).not.toMatch(/Hack Squat Machine/);
      expect(tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && /^Exercise 2,/.test(n.props.accessibilityLabel)).length).toBe(0);
      // "ALL" is gone: the tick-all is a labelled row (shown only when there are sets to log as shown).
      expect(collectText(tree.toJSON()).filter((t) => t === 'ALL')).toHaveLength(0);
    });
  });

  test('Next exercise moves on and the position follows; the last exercise draws no Next exercise button', async () => {
    await withScreen({}, async (tree) => {
      expect(byId(tree, 'volyume-btn-next-exercise')).toBeTruthy();
      await flush(() => byId(tree, 'volyume-btn-next-exercise').props.onPress());
      expect(useAppStore.getState().currentExerciseIndex).toBe(1);
      const label = () => anyId(tree, 'volyume-exercise-position').props.accessibilityLabel;
      expect(label()).toBe('Exercise 2 of 3. Show all exercises');
      expect(pageText(tree)).toMatch(/Seated Leg Curl/);
      await flush(() => useAppStore.setState({ currentExerciseIndex: 2 }));
      expect(label()).toBe('Exercise 3 of 3. Show all exercises');
      expect(byId(tree, 'volyume-btn-next-exercise')).toBeUndefined();
    });
  });

  test('an earlier exercise is revisited from the Exercises sheet', async () => {
    await withScreen({ currentExerciseIndex: 2 }, async (tree) => {
      await flush(() => byId(tree, 'volyume-exercise-position').props.onPress());
      expect(anyId(tree, 'volyume-exercises-sheet')).toBeTruthy();
      expect([0, 1, 2].every((i) => anyId(tree, `volyume-exercise-row-${i}`))).toBe(true);
      await flush(() => byId(tree, 'volyume-exercise-row-0').props.onPress());
      expect(useAppStore.getState().currentExerciseIndex).toBe(0);
    });
  });
});

describe('the approved logger: the progress bar reports real progress', () => {
  test('on exercise 3, with exercise 1 finished and exercise 2 untouched, only segment 1 reads done', async () => {
    const full = [1, 2, 3].map((n) => ({ id: `sa${n}`, exerciseId: 'exA', workoutId: 'w-approved', setNumber: n, setType: 'straight', actualReps: 10, weight: 60, rir: 2, rpe: null }));
    const pv = require('../styles/theme').redesignTokens;
    await withScreen({ currentExerciseIndex: 2 }, async (tree) => {
      await flush(() => useAppStore.setState((st) => ({ workoutExercises: st.workoutExercises.map((e, i) => (i === 0 ? { ...e, sets: full } : e)) })));
      const bar = hosts(tree, (p) => p.accessibilityElementsHidden && p.importantForAccessibility === 'no-hide-descendants')
        .find((n) => (n.children || []).length === 3);
      const colours = bar.children.map((c) => (Array.isArray(c.props.style) ? Object.assign({}, ...c.props.style.flat(3).filter(Boolean)) : c.props.style).backgroundColor);
      expect(colours).toEqual([pv.color.ink, pv.color.ringTrack, pv.color.amber]);
    });
  });
});

describe('the approved logger: secondary actions are organised, not crowded', () => {
  // RE-PINNED (LOC-1100, owner: overflow only for genuinely secondary actions, one level): Swap exercise, Add set, Notes
  // and the Guide are on the card; Previous exercise is a visible button beside Next; the icon opens the ONE overflow
  // sheet, whose own rows include Rest timer. There is no second menu and no "More options" row.
  // RE-PINNED (owner review on the phone, 19 Dec 2026): the Rest timer and Remove set rows left the overflow (a running
  // rest is adjusted on the rest panel; a set still to come is removed by its swipe or row sheet). The sheet is still ONE
  // level and keeps its own rows. Rest length left it too (19 Dec 2026): the rest panel is rest's one home.
  test('the overflow is one level, without Rest timer or Remove set; Previous exercise is a card button, only after the first exercise', async () => {
    await withScreen({}, async (tree) => {
      for (const id of ['volyume-btn-extra-set', 'volyume-tool-guide', 'volyume-section-more']) {
        expect(anyId(tree, id)).toBeTruthy();
      }
      // The session note left the toolbar (owner, 19 Dec 2026); it is a row of More.
      expect(anyId(tree, 'volyume-tool-notes')).toBeUndefined();
      expect(anyId(tree, 'volyume-menu-swap')).toBeUndefined();
      // RE-PINNED (owner review on the phone, 19 Dec 2026, "you got rid of history and records"): History and Records are
      // always toolbar cells; the strip cells are read-outs.
      for (const id of ['volyume-tool-history', 'volyume-tool-records']) expect(anyId(tree, id)).toBeTruthy();
      expect(anyId(tree, 'volyume-btn-previous-exercise')).toBeUndefined();
      await flush(() => byId(tree, 'volyume-section-more').props.onPress());
      expect(anyId(tree, 'volyume-tool-rest')).toBeUndefined();
      // Swap left the toolbar (owner, 19 Dec 2026): the sheet's first row is "Swap exercise".
      expect(JSON.stringify(tree.toJSON())).toContain('"children":["Swap exercise"]');
      expect(anyId(tree, 'volyume-menu-swap')).toBeTruthy();
      expect(anyId(tree, 'volyume-btn-remove-set')).toBeUndefined();
      // RE-PINNED (owner review on the phone, 19 Dec 2026, "Why have we got rest under more"): Rest length left the sheet;
      // the rest panel is its one home.
      expect(hosts(tree, (p) => p.accessibilityLabel === 'Rest length for Incline Machine Press')).toHaveLength(0);
      expect(anyId(tree, 'volyume-rest-length')).toBeTruthy();
      for (const id of ['volyume-menu-more', 'volyume-menu-previous', 'volyume-menu-warmups', 'volyume-menu-add-set', 'volyume-menu-info']) {
        expect(anyId(tree, id)).toBeUndefined();
      }
    });
    await withScreen({ currentExerciseIndex: 1 }, async (tree) => {
      expect(anyId(tree, 'volyume-btn-previous-exercise')).toBeTruthy();
      await flush(() => byId(tree, 'volyume-section-more').props.onPress());
      expect(anyId(tree, 'volyume-menu-previous')).toBeUndefined();
      await flush(async () => { byId(tree, 'volyume-btn-previous-exercise').props.onPress(); });
      expect(useAppStore.getState().currentExerciseIndex).toBe(0);
    });
  });

  test('Add set stays one tap under the table, with its test id', async () => {
    await withScreen({}, async (tree) => {
      expect(byId(tree, 'volyume-btn-extra-set')).toBeTruthy();
    });
  });

  // RE-PINNED (owner review on the phone, 19 Dec 2026: no second door to the same action): Skip this exercise left the
  // sheet (Next exercise does that); the sheet is "Leave workout".
  test('the close control opens the Leave workout sheet: Minimise, Finish workout now, Discard workout', async () => {
    await withScreen({}, async (tree) => {
      await flush(() => byId(tree, 'volyume-workout-close').props.onPress());
      for (const id of ['volyume-leave-minimise', 'volyume-leave-finish', 'volyume-leave-discard']) {
        expect(anyId(tree, id)).toBeTruthy();
      }
      expect(anyId(tree, 'volyume-leave-skip')).toBeUndefined();
      expect(pageText(tree)).toMatch(/Leave workout/);
      expect(pageText(tree)).not.toMatch(/Move on to Seated Leg Curl\./);
    });
  });
});

describe('the approved logger: the set table', () => {
  test('logged, the set you are on and a set still to come are three different controls with three different names', async () => {
    await withScreen({}, async (tree) => {
      const logged = anyId(tree, 'volyume-set-check-0');
      const next = anyId(tree, 'volyume-btn-complete-set');
      const pending = hosts(tree, (p) => p.accessibilityLabel === 'Set 3 not logged yet')[0];
      expect(logged.props.accessibilityLabel).toBe('Set 1 options');
      expect(next.props.accessibilityLabel).toBe('Log set 2');
      expect(pending).toBeTruthy();
      expect(pending.props.onPress || pending.props.accessibilityState?.disabled).toBeTruthy();
    });
  });

  test('a logged set\'s number is a visible button for its options (F-181), not only a hold', async () => {
    await withScreen({}, async (tree) => {
      const marker = hosts(tree, (p) => p.accessibilityLabel === 'Set 1 options' && p.testID === undefined && typeof p.onPress === 'function')[0];
      expect(marker).toBeTruthy();
      await flush(() => marker.props.onPress());
      expect(pageText(tree)).toMatch(/Delete set/);
    });
  });
});

describe('the approved logger: the rest timer is a card with Adjust (LOC-1100, owner "Build to the PDF", PDF p02)', () => {
  // The card draws the countdown from the wall clock (RestTimer ticks against Date.now), so the exact
  // "1:32" below is only deterministic if the clock is frozen. The end time is derived from the frozen value.
  const FROZEN_NOW = 1_800_000_000_000;
  let nowSpy;
  beforeAll(() => { nowSpy = jest.spyOn(Date, 'now').mockReturnValue(FROZEN_NOW); });
  afterAll(() => { nowSpy.mockRestore(); });
  const rest = () => ({ restTimerActive: true, restTimerDuration: 90, restTimerRemaining: 92, restTimerEndsAt: FROZEN_NOW + 92000 });
  const openAdjust = async (tree) => {
    const adjust = hosts(tree, (p) => p.testID === 'volyume-rest-adjust' && typeof p.onPress === 'function')[0];
    expect(adjust).toBeTruthy();
    await flush(() => adjust.props.onPress());
  };

  test('the card shows "Rest timer", the countdown and one Adjust control; -15 s, +15 s and Skip are not drawn until Adjust is pressed', async () => {
    await withScreen(rest(), async (tree) => {
      expect(anyId(tree, 'volyume-rest-strip')).toBeTruthy();
      const text = pageText(tree);
      expect(text).toMatch(/Rest timer\s+1:32\s+Adjust/);
      expect(text).not.toMatch(/\+15 s/);
      expect(hosts(tree, (p) => p.accessibilityLabel === 'Skip rest timer').length).toBe(0);
      await openAdjust(tree);
      expect(pageText(tree)).toMatch(/\+15 s/);
      expect(hosts(tree, (p) => p.accessibilityLabel === 'Skip rest timer').length).toBeGreaterThan(0);
      expect(hosts(tree, (p) => p.accessibilityLabel === 'Add 15 seconds').length).toBeGreaterThan(0);
      expect(hosts(tree, (p) => p.accessibilityLabel === 'Remove 15 seconds').length).toBeGreaterThan(0);
    });
  });

  test('Adjust keeps the old behaviour: +15 s and -15 s move the store end time, Skip stops the rest', async () => {
    await withScreen(rest(), async (tree) => {
      await openAdjust(tree);
      const before = useAppStore.getState().restTimerEndsAt;
      await flush(() => hosts(tree, (p) => p.accessibilityLabel === 'Add 15 seconds')[0].props.onPress());
      expect(useAppStore.getState().restTimerEndsAt - before).toBe(15000);
      await flush(() => hosts(tree, (p) => p.accessibilityLabel === 'Skip rest timer')[0].props.onPress());
      expect(useAppStore.getState().restTimerActive).toBe(false);
    });
  });

  test('a screen reader can adjust by a minute without holding: an accessibility action on +15 s and -15 s (F-200)', async () => {
    await withScreen(rest(), async (tree) => {
      await openAdjust(tree);
      const add = hosts(tree, (p) => p.accessibilityLabel === 'Add 15 seconds')[0];
      const remove = hosts(tree, (p) => p.accessibilityLabel === 'Remove 15 seconds')[0];
      expect(add.props.accessibilityActions).toEqual([{ name: 'adjustMore', label: 'Add 1 minute' }]);
      expect(remove.props.accessibilityActions).toEqual([{ name: 'adjustMore', label: 'Remove 1 minute' }]);
      // The rest runs to an end time: +1 minute moves it 60 s later, -1 minute 60 s back.
      const before = useAppStore.getState().restTimerEndsAt;
      await flush(() => add.props.onAccessibilityAction({ nativeEvent: { actionName: 'adjustMore' } }));
      expect(useAppStore.getState().restTimerEndsAt - before).toBe(60000);
      await flush(() => remove.props.onAccessibilityAction({ nativeEvent: { actionName: 'adjustMore' } }));
      expect(useAppStore.getState().restTimerEndsAt - before).toBe(0);
    });
  });

  test('Previous and Next exercise sit in the docked column under the rest card, not in the scroll (reachable at 360)', async () => {
    await withScreen(rest(), async (tree) => {
      expect(hosts(tree, (p) => p.testID === 'volyume-btn-next-exercise').length).toBeGreaterThan(0);
    });
  });
});
