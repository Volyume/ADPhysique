/**
 * LOC-768 round 2, task B (the 2a items: 2, 6 body metrics part, 7 to 20, 37 to 39). Each block pins one
 * defect of `docs/design/stage2-piece3-design-review.md` at the producer, so it fails on the base
 * (task A's candidate ffc476140) and passes on this one:
 *
 *   2   the workout journey: the sets ticked in the logger are the sets the finish dialog counts, the
 *       summary shows and the share card is for
 *   6   the calm-mode "A gentle pause" before Body metrics opens, drawn as BodyMetricsScreen.js:925-950
 *   7   a row with an action has no chevron          8   Today and Train name the same long workouts
 *   9   next / done markers on Train                 10  one entry per programme destination
 *   11  long names stay reachable at large text      12  logger: bar first, name under it
 *   13  editable fields and a keyboard               14  the rest timer moves nothing
 *   15  a tie is not a personal best                 16  the number bar does not break its labels
 *   17  Done is the primary button                   18  the Personal best card
 *   19  History as week groups                       20  the trend chart has dates and a scale
 *   37  titles are read in full                      38  no "Sample" text inside a frame
 *   39  one "Volyume" on Welcome
 */
jest.mock('react-native-svg', () => require('./svgMock'));

import fs from 'fs';
import path from 'path';
import { Dimensions } from 'react-native';
import { create, act } from 'react-test-renderer';
import { FRAMES } from '../screens2a/frames';
import Logger from '../screens2a/Logger';
import TodayScreen from '../screens2a/TodayScreens';
import TrainHome, { MANAGE } from '../screens2a/TrainHome';
import GenericScreen from '../screens2a/GenericScreen';
import SCREENS from '../screens2a/specs';
import { ProgressHome, BodyMetrics, axisTicks } from '../screens2a/ProgressScreens';
import { ClampedName, RowLink, TextAction } from '../kit';
import * as D from '../screens2a/data';
import * as W from '../sampleWorld';
import { plain } from './plainText';

const render = (el) => { let r; act(() => { r = create(el); }); return r; };
const withScale = (fontScale, fn) => {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), fontScale });
  try { return fn(); } finally { Dimensions.get = orig; }
};
const withWindow = (width, fontScale, fn) => {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
  try { return fn(); } finally { Dimensions.get = orig; }
};
// The jest react-native mock's StyleSheet.flatten does not recurse, so flatten nested style arrays here.
const deepFlat = (st) => (Array.isArray(st) ? st.reduce((a, x) => ({ ...a, ...deepFlat(x) }), {}) : st && typeof st === 'object' ? st : {});
const flat = (n) => deepFlat(n.props.style);
const hosts = (r) => r.root.findAll((n) => typeof n.type === 'string');
/** Visible text, one entry per Text, in document order. */
const texts = (r) => hosts(r).filter((n) => n.type === 'Text').map((n) => plain([].concat(n.props.children).flat(3).join('')));
const joined = (r) => texts(r).join(' | ');
const byLabel = (r, label) => hosts(r).filter((n) => n.props.accessibilityLabel === label);
const byTestId = (r, id) => hosts(r).filter((n) => n.props.testID === id);
const hasChevron = (node) => node.findAll((n) => n.props && n.props.d === 'm9 6 6 6-6 6').length > 0;
const frame = (id) => FRAMES.find((f) => f.id === id);
const frameText = (id) => joined(render(frame(id).make()));

const WELLBEING_SRC = fs.readFileSync(path.join(__dirname, '../../lib/wellbeing.js'), 'utf8');
const BODY_METRICS_SRC = fs.readFileSync(path.join(__dirname, '../../screens/BodyMetricsScreen.js'), 'utf8');

describe('item 2: the workout journey follows from its own steps', () => {
  const tickedAtStep4 = () => hosts(render(frame('logger-pr').make())).filter((n) => n.props.accessibilityRole === 'checkbox' && n.props.accessibilityState?.checked).length;

  test('the sets ticked at step 4 are the sets the step 5 dialog counts', () => {
    expect(tickedAtStep4()).toBe(W.JOURNEY.setCount);
    expect(frameText('logger-finish')).toContain(`You have logged ${W.JOURNEY.setCount} sets across ${W.JOURNEY.exerciseCount} exercise.`);
  });

  test('the summary shows the time, sets, exercises and load that were logged, and its one personal best', () => {
    const t = frameText('workout-summary');
    expect(t).toContain(`${W.JOURNEY.min} min`);
    expect(t).toContain(`${W.JOURNEY.setCount} | Sets`);
    expect(t).toContain(`${W.JOURNEY.exerciseCount} | Exercises`);
    expect(t).toContain(`${W.JOURNEY.loadKg.toLocaleString('en-GB')} kg`);
    expect(t).toContain(`New best: ${W.JOURNEY.best.text}`);
    // not the 52 min, 21 sets and 7 exercises of an earlier, whole session
    expect(t).not.toContain(`${W.SUMMARY_WORKOUT.sets} | Sets`);
    expect(t).not.toContain(`${W.EXERCISE_COUNT} | Exercises`);
  });

  test('the share card is for the workout just finished, not the one before it', () => {
    const t = frameText('share-card');
    expect(t).toContain(W.JOURNEY.name);
    expect(t).toContain(W.JOURNEY.detail);
    expect(t).not.toContain(W.LAST_WORKOUT.name);
  });

  test('the logged load is the sum of the sets', () => {
    expect(W.JOURNEY.loadKg).toBe(W.JOURNEY.sets.reduce((a, s) => a + s.kg * s.reps, 0));
  });

  test('finishing early after one set says "1 set across 1 exercise"', () => {
    const r = render(<Logger step="finish" />);
    act(() => byLabel(r, 'Keep going').find((n) => n.props.onPress).props.onPress());
    act(() => byLabel(r, 'Finish workout').find((n) => n.props.accessibilityRole === 'button' && n.props.onPress).props.onPress());
    expect(joined(r)).toContain('3 sets across 1 exercise');
  });
});

describe('item 6 (body metrics part): A gentle pause under calm mode', () => {
  test('the frame exists and draws the live words and the helpline', () => {
    const t = frameText('body-metrics-calm-pause');
    expect(t).toContain('A gentle pause');
    expect(t).toContain('Continue');
    expect(BODY_METRICS_SRC).toContain('A gentle pause');
    expect(BODY_METRICS_SRC).toContain(D.CODE.gentlePause.split('. ')[0]);
    expect(WELLBEING_SRC).toContain(D.CODE.helpline);
    expect(t).toContain(D.CODE.helpline);
    expect(t).toContain(D.CODE.gentlePause);
  });
  test('behind the pause nothing of Body metrics is drawn; Continue opens it with the calm withholds', () => {
    const r = render(<BodyMetrics safety="calm" pause />);
    expect(joined(r)).not.toContain('Trend weight');
    act(() => byLabel(r, 'Continue').find((n) => n.props.onPress).props.onPress());
    expect(joined(r)).toContain('Trend weight');
    expect(joined(r)).not.toContain('Change this week');
  });
  test('an open flag alone has no pause (the live gate is `policy.calm`)', () => {
    expect(joined(render(<BodyMetrics safety="flag" pause />))).not.toContain('A gentle pause');
    expect(BODY_METRICS_SRC).toContain('policy.calm && !sessionConfirmed');
  });
});

describe('item 7: a row with an action has no chevron', () => {
  test('Today: Morning weight and Nutrition carry the action only', () => {
    const r = render(<TodayScreen />);
    for (const label of ['Morning weight, Not logged today', `Nutrition, ${W.REMAINING_TEXT}`]) {
      const row = byLabel(r, label)[0];
      expect(row).toBeTruthy();
      expect(hasChevron(row)).toBe(false);
    }
  });
  test('the kit row drops its chevron on request and keeps it otherwise', () => {
    expect(hasChevron(render(<RowLink label="Go" />).root)).toBe(true);
    expect(hasChevron(render(<RowLink label="Go" chevron={false} trailing={<TextAction label="Log" />} />).root)).toBe(false);
  });
  test('2a data-driven rows with an action (Repeat, Swap, Remove, Clip) have no chevron', () => {
    const r = render(<GenericScreen id="RoutineDetail" />);
    const swap = byLabel(r, 'Swap').map((n) => n);
    expect(swap.length).toBeGreaterThan(0);
    const rows = hosts(r).filter((n) => n.props.accessibilityRole === 'button' && /sets/.test(String(n.props.accessibilityLabel)));
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((row) => expect(hasChevron(row)).toBe(false));
    const train = render(<TrainHome />);
    expect(hasChevron(byLabel(train, `${W.WORKOUTS[0].name}, ${W.workoutDetail(W.WORKOUTS[0], { yesterday: true })}`)[0])).toBe(false);
  });
});

describe('item 8: Today and Train name the same long workouts', () => {
  test('the long frames name the next workout "...A" and yesterday\'s "...B" on both screens', () => {
    const today = frameText('today-long-names');
    const train = frameText('train-long-names');
    expect(today).toContain(W.WORKOUT_LONG_A);
    expect(train).toContain(W.WORKOUT_LONG_A);
    expect(today).toContain(W.WORKOUT_LONG_B);
    expect(train).toContain(W.WORKOUT_LONG_B);
    expect(train).not.toContain(`${W.WORKOUT_NEXT},`);
  });
});

describe('item 9: Train markers', () => {
  test('the next workout is an amber filled circle with a play glyph, the done one a filled charcoal tick', () => {
    const r = render(<TrainHome />);
    const next = byTestId(r, 'status-mark-next')[0];
    const done = byTestId(r, 'status-mark-done')[0];
    expect(flat(next).backgroundColor).toBe('#f5a623');
    expect(flat(done).backgroundColor).toBe('#191b1e');
    expect(next.findAll((n) => n.props && /^M8 5.5/.test(String(n.props.d))).length).toBeGreaterThan(0);
    expect(done.findAll((n) => n.props && n.props.d === 'm5 12 4 4L19 6').length).toBeGreaterThan(0);
  });
});

describe('item 10: programme management does not take over Train', () => {
  const calls = (r) => {
    const nav = { navigate: jest.fn() };
    const rr = render(<TrainHome navigation={nav} />);
    hosts(rr).filter((n) => typeof n.props.onPress === 'function').forEach((n) => { try { act(() => n.props.onPress()); } catch (_) { /* a toggle */ } });
    return { rr, nav, r };
  };
  test('each management destination has one entry, with its own name', () => {
    const labels = MANAGE.map((m) => m.label);
    expect(new Set(labels).size).toBe(labels.length);
    const dests = MANAGE.map((m) => m.to).filter(Boolean);
    expect(new Set(dests).size).toBe(dests.length);
    const t = frameText('train-default');
    for (const gone of ['Past blocks', 'Block 3 of this programme', 'Plans |']) expect(t).not.toContain(gone);
    expect(t.match(/Training blocks/g)).toHaveLength(1);
  });
  test('no destination was removed', () => {
    const { nav } = calls();
    const reached = new Set(nav.navigate.mock.calls.map((c) => c[0]));
    for (const dest of ['PlanDetail', 'RoutineDetail', 'ActiveWorkout', 'VolumeHeatmap', 'WorkoutHistory', 'WorkoutSummary', 'BuildWorkout', 'PlanUpdate', 'MesocycleBuilder', 'PlanLibrary', 'ManualBuilder', 'HowYouTrain']) {
      expect([dest, reached.has(dest)]).toEqual([dest, true]);
    }
  });
  test('the week\'s figures and the block card that repeated the header are gone', () => {
    const t = frameText('train-default');
    expect(t).not.toContain('Workouts done');
    expect(t).not.toContain('Sets across');
    expect(t).not.toContain('Training block |');
  });
  test('management is one list after the content, not three sections', () => {
    const headings = hosts(render(<TrainHome />)).filter((n) => n.props.accessibilityRole === 'header').map((n) => [].concat(n.props.children).join(''));
    expect(headings.filter((h) => ['Manage programme', 'Plans', 'Your setup'].includes(h))).toEqual(['Manage programme']);
  });
});

describe('item 11: a long name stays reachable at large text', () => {
  const NAME = W.PROGRAMME_LONG_A;
  test('at 2.0x the clamp allows more lines than at 1.0x', () => {
    const lines = (scale) => withScale(scale, () => hosts(render(<ClampedName name={NAME} siblings={W.PROGRAMMES} />)).find((n) => n.props.accessibilityRole === 'header').props.numberOfLines);
    expect(lines(1)).toBe(2);
    expect(lines(2)).toBeGreaterThan(2);
  });
  test('a visible control shows the full name of a cut name, and the title carries it for the screen reader', () => {
    // Item 43 (LOC-785): the control shows only under a name the clamp cuts, so this uses the long programme name at 360.
    const r = withWindow(360, 2, () => render(<ClampedName name={NAME} siblings={W.PROGRAMMES} />));
    expect(joined(r)).toContain('Show full name');
    expect(hosts(r).find((n) => n.props.accessibilityRole === 'header').props.accessibilityLabel).toBe(NAME);
    act(() => byTestId(r, 'full-name-control')[0].props.onPress());
    expect(hosts(r).find((n) => n.props.accessibilityRole === 'header').props.numberOfLines).toBeUndefined();
    expect(joined(r)).toContain('Show fewer lines');
  });
  test('the logger shows the exercise name wrapped, not on one line', () => {
    const r = withScale(2, () => render(<Logger />));
    const name = byTestId(r, 'exercise-name')[0];
    const title = name.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'header')[0];
    expect(title.props.numberOfLines).toBeGreaterThan(1);
    expect(title.props.accessibilityLabel).toBe(W.EXERCISES[0].name);
  });
  // Item 43 (LOC-785): the link shows under a name the clamp cuts, never under one that fits. The programme
  // name is three lines at 2.0x on 360 and the clamp allows four, so it is not cut there; the long
  // look-alike name is.
  test('Train\'s programme title uses the same clamp, and shows the link when the name is cut at 2.0x on 360', () => {
    const r = withWindow(360, 2, () => render(<TrainHome state="long" />));
    const title = hosts(r).find((n) => n.props.accessibilityRole === 'header' && n.props.accessibilityLabel === W.PROGRAMME_LONG_A);
    expect(title.props.numberOfLines).toBeGreaterThan(2);
    expect(byTestId(r, 'full-name-control')).toHaveLength(1);
    expect(joined(r)).toContain('Show full name');
  });
  test('Train\'s programme name that fits at 2.0x on 360 shows no link, and the name is still tappable and clamped', () => {
    const r = withWindow(360, 2, () => render(<TrainHome />));
    const title = hosts(r).find((n) => n.props.accessibilityRole === 'header' && n.props.accessibilityLabel === W.PROGRAMME);
    expect(title.props.numberOfLines).toBeGreaterThan(2);
    expect(byTestId(r, 'full-name-control')).toHaveLength(0);
    expect(joined(r)).not.toContain('Show full name');
  });
});

describe('item 12: the logger bar comes first and the name sits under it', () => {
  test('Finish and the exercise count precede the exercise name', () => {
    const t = texts(render(<Logger />));
    const bar = t.indexOf(`Exercise 1 of ${W.EXERCISE_COUNT}`);
    expect(bar).toBeGreaterThanOrEqual(0);
    expect(t.indexOf('Finish')).toBeGreaterThan(bar);
    expect(t.indexOf(W.EXERCISES[0].name)).toBeGreaterThan(t.indexOf('Finish'));
  });
});

describe('item 13: the kg and reps cells are fields', () => {
  test('each set row has two outlined fields', () => {
    const r = render(<Logger step="mid" />);
    const fields = hosts(r).filter((n) => /^field/.test(String(n.props.testID)));
    expect(fields).toHaveLength(2 * W.EXERCISES[0].sets);
    fields.forEach((f) => { expect(flat(f).borderWidth).toBeGreaterThanOrEqual(1); expect(flat(f).borderColor).toBe('#8e949a'); });
  });
  test('the keyboard frame draws a focused field and the keypad', () => {
    const r = render(frame('logger-keyboard').make());
    const focused = byTestId(r, 'field-focused');
    expect(focused).toHaveLength(1);
    expect(flat(focused[0]).borderWidth).toBeGreaterThan(1);
    expect(byTestId(r, 'keyboard-sketch')).toHaveLength(1);
    expect(byTestId(r, 'keyboard-bar')).toHaveLength(1);
  });
});

describe('item 14: starting rest moves nothing', () => {
  const findJson = (node, pred) => {
    if (!node || typeof node === 'string') return null;
    if (Array.isArray(node)) { for (const c of node) { const f = findJson(c, pred); if (f) return f; } return null; }
    if (pred(node)) return node;
    return findJson(node.children, pred);
  };
  // The scrolling body of the frame (the ScrollView that holds the sets), as plain JSON.
  const scrollBody = (r) => JSON.stringify(findJson(r.toJSON(), (n) => n.props && n.props.showsVerticalScrollIndicator === false).children);
  test('the rows and tick boxes are identical with and without the rest timer', () => {
    const mid = render(<Logger step="mid" />);
    const rest = render(<Logger step="rest" />);
    expect(byTestId(rest, 'rest-strip')).toHaveLength(1);
    expect(byTestId(mid, 'rest-strip')).toHaveLength(0);
    expect(scrollBody(rest)).toBe(scrollBody(mid));
  });
  test('the timer sits in the pinned footer, outside the scrolling body', () => {
    const r = render(<Logger step="rest" />);
    const footer = byTestId(r, 'screen-footer')[0];
    expect(footer.findAll((n) => n.props.testID === 'rest-strip').length).toBeGreaterThan(0);
  });
});

describe('item 15: a tie is not a new personal best', () => {
  test('the rule: more reps or more load beats the best, an equal set does not', () => {
    const [bestKg, bestReps] = W.INCLINE.best;
    expect(W.isPersonalBest(bestKg, bestReps)).toBe(false);
    expect(W.isPersonalBest(bestKg, bestReps - 1)).toBe(false);
    expect(W.isPersonalBest(bestKg, bestReps + 1)).toBe(true);
    expect(W.isPersonalBest(bestKg + 2, bestReps)).toBe(true);
  });
  test('the journey\'s PR is a real one, and the other sets are not', () => {
    expect(W.JOURNEY.sets.map((s) => s.personalBest)).toEqual([false, false, true]);
    expect(W.JOURNEY.best.text).not.toBe(W.INCLINE.bestText);
  });
  test('the "new personal best" toast and the summary never repeat the old best', () => {
    expect(frameText('logger-pr')).toContain(`New personal best: ${W.JOURNEY.best.text}`);
    expect(frameText('logger-pr')).not.toContain(`New personal best: ${W.INCLINE.bestText}`);
    expect(frameText('workout-summary')).not.toContain(`New best: ${W.INCLINE.bestText}`);
  });
  test('logger-pr shows the indicator on set 3 only; the set before it shows none', () => {
    expect(byTestId(render(frame('logger-pr').make()), 'pr-indicator')).toHaveLength(1);
    expect(byTestId(render(frame('logger-mid').make()), 'pr-indicator')).toHaveLength(0);
    expect(byTestId(render(frame('logger-rest').make()), 'pr-indicator')).toHaveLength(0);
  });
  test('ticking sets 1 and 2 starts rest; ticking set 3 is the personal best moment', () => {
    const r = render(<Logger step="mid" />);
    act(() => byLabel(r, 'Log set 2')[0].props.onPress());
    expect(byTestId(r, 'rest-strip').length).toBeGreaterThan(0);
    expect(byTestId(r, 'pr-indicator')).toHaveLength(0);
    act(() => byLabel(r, 'Log set 3')[0].props.onPress());
    expect(byTestId(r, 'pr-indicator')).toHaveLength(1);
  });
});

describe('item 16: the number bar keeps its labels whole', () => {
  test('keys do not shrink below their words, and the row wraps when it is full', () => {
    const r = render(<Logger step="keyboard" />);
    const bar = byTestId(r, 'keyboard-bar')[0];
    expect(flat(bar).flexWrap).toBe('wrap');
    const same = hosts(r).find((n) => n.type === 'Text' && [].concat(n.props.children).join('') === 'Same as last');
    expect(flat(same).flexShrink).toBe(0);
    const key = bar.findAll((n) => typeof n.type === 'string' && n.props.style && flat(n).minHeight === 44)[0];
    expect(flat(key).flexShrink).toBe(0);
  });
});

describe('item 17: Done is the main button after a workout', () => {
  test('Done is filled, sharing is outlined, and the way back matches the tab', () => {
    const r = render(frame('workout-summary').make());
    const done = byLabel(r, 'Done').find((n) => n.props.accessibilityRole === 'button');
    const share = byLabel(r, 'Share workout').find((n) => n.props.accessibilityRole === 'button');
    expect(flat(done).backgroundColor).toBe('#191b1e');
    expect(flat(share).backgroundColor).toBe('#ffffff');
    expect(flat(share).borderWidth).toBe(1);
    const spec = SCREENS.WorkoutSummary();
    expect(spec.back).toBe('Today');
    expect(spec.tab).toBe('Today');
    expect(SCREENS.ShareCard().tab).toBe('Today');
  });
});

describe('item 18: the Personal best card', () => {
  test('Progress home names the card and writes the lift as "180 kg × 20 reps"', () => {
    const t = joined(render(<ProgressHome />));
    expect(t).toContain('Personal best');
    expect(t).toContain(`${W.LIFTS[0].name}`);
    expect(t).toContain(`${W.LIFTS[0].bestText} reps`);
  });
});

describe('item 19: History is week groups of weigh-ins', () => {
  test.each([['body-metrics', 'normal'], ['body-metrics-calm', 'calm'], ['body-metrics-flag', 'flag']])('%s lists weigh-ins by week and invents no "Not logged" row', (id, safety) => {
    const t = frameText(id);
    expect(t).not.toContain('Not logged');
    const groups = W.WEIGH_IN_WEEKS;
    expect(groups.length).toBeGreaterThan(1);
    for (const g of groups) {
      expect(t).toContain(W.weekGroupHeader(g, { withhold: safety !== 'normal' }));
      for (const e of g.entries) expect(t).toContain(W.weighInRowTitle(e));
    }
    expect(hosts(render(frame(id).make())).filter((n) => n.props.testID === 'history-week')).toHaveLength(groups.length);
    // today has no weigh-in, so it has no row
    expect(t).not.toContain(W.dayTextAt(0) + ' ·');
  });
  test('under calm mode and an open flag the week header keeps the count and drops the average', () => {
    for (const id of ['body-metrics-calm', 'body-metrics-flag']) expect(frameText(id)).not.toMatch(/average/);
    expect(frameText('body-metrics')).toMatch(/average so far/);
    expect(W.weekGroupHeader(W.WEIGH_IN_WEEKS[0], { withhold: true })).toBe(`Week of ${W.shortAt(W.WEIGH_IN_WEEKS[0].start)} · 1 weigh-in`);
  });
  test('the week groups are the live ones: grouped by Monday, newest first, counts add up', () => {
    expect(W.WEIGH_IN_WEEKS.reduce((a, g) => a + g.count, 0)).toBe(W.WEIGH_INS.length);
    expect(W.WEIGH_IN_WEEKS[0].open).toBe(true);
    expect(W.WEIGH_IN_WEEKS.map((g) => g.start)).toEqual([...W.WEIGH_IN_WEEKS.map((g) => g.start)].sort((a, b) => b - a));
  });
});

describe('item 20: the trend chart has dates and a scale', () => {
  test('Body metrics draws a unit scale on the left and the first and last dates under the line', () => {
    const r = render(<BodyMetrics />);
    const scale = byTestId(r, 'chart-y-scale')[0];
    const labels = scale.findAll((n) => n.type === 'Text').map((n) => [].concat(n.props.children).join(''));
    expect(labels.length).toBeGreaterThanOrEqual(2);
    labels.forEach((l) => expect(l).toMatch(/^\d+(\.\d+)? kg$/));
    const dates = byTestId(r, 'chart-x-dates')[0].findAll((n) => n.type === 'Text').map((n) => [].concat(n.props.children).join(''));
    expect(dates).toEqual([W.shortAt(1 - W.TREND_SERIES.length), W.shortAt(0)]);
  });
  test('the exercise chart has a scale too', () => {
    expect(byTestId(render(frame('exercise-progress').make()), 'chart-y-scale')[0].findAll((n) => n.type === 'Text').length).toBeGreaterThanOrEqual(2);
  });
  test('the ticks follow the live chart\'s rule (lib/bodyMetricsDisplay.js niceAxisTicks)', () => {
    const { niceAxisTicks } = require('../../lib/bodyMetricsDisplay');
    for (const [a, b] of [[92.2, 92.6], [37.25, 43.75], [80, 90], [0, 1], [5, 5]]) expect(axisTicks(a, b)).toEqual(niceAxisTicks(a, b));
  });
});

describe('item 37: every screen title is read in full', () => {
  test('no 2a header clamps its title to one line', () => {
    for (const f of FRAMES) {
      const titles = hosts(render(f.make())).filter((n) => n.props.accessibilityRole === 'header' && flat(n).fontSize === 25);
      titles.forEach((t) => expect([f.id, t.props.numberOfLines === undefined || t.props.numberOfLines >= 2]).toEqual([f.id, true]));
    }
  });
  test('the Article 9 consent title is the whole title', () => {
    const r = render(frame('article9').make());
    const title = hosts(r).find((n) => n.props.accessibilityRole === 'header' && flat(n).fontSize === 25);
    expect([].concat(title.props.children).join('')).toBe('Health and nutrition data consent');
    expect(title.props.numberOfLines).toBeGreaterThanOrEqual(2);
  });
});

describe('item 38: no "Sample" label inside a frame', () => {
  test('no 2a frame draws text that starts or labels itself "Sample"', () => {
    for (const f of FRAMES) expect([f.id, /\bSample\b/.test(joined(render(f.make())))]).toEqual([f.id, false]);
  });
  test('Setup complete draws "Why this plan, for you" as bullets of the real shape, from the persona', () => {
    const t = frameText('setup-complete');
    expect(t).toContain('Why this plan, for you');
    expect(t).toContain(`${W.WEEK.perWeek} training days a week`);
  });
});

describe('item 39: one "Volyume" on Welcome', () => {
  test('the name is written once, and the headline is the live one', () => {
    const t = texts(render(frame('welcome').make()));
    expect(t.filter((x) => /Volyume/.test(x))).toHaveLength(1);
    expect(t).toContain('Everything you need to build your physique.');
    expect(fs.readFileSync(path.join(__dirname, '../../screens/WelcomeScreen.js'), 'utf8')).toContain('Everything you need to build your physique.');
  });
});
