/** Emulator defects, 2026-12-25: the chooser, a held limitation, one length rule, and the cut plate caption. */
import fs from 'fs';
import path from 'path';
import React from 'react';
import { act, create } from 'react-test-renderer';
import BlockDecisionPanel from '../components/train/BlockDecisionPanel';
import { shortOptions, workoutMinutes } from '../lib/shortOnTime';
import { captionRevealY } from '../lib/plateCaption';

jest.mock('../components/Button', () => () => null);
jest.mock('../components/BottomSheet', () => ({ __esModule: true, default: ({ visible, children }) => (visible ? children : null) }));
jest.mock('../components/Type', () => () => null);
jest.mock('../components/InfoTooltip', () => () => null);

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');

describe('a deliberate "Choose next block" opens the chooser', () => {
  test('the panel opens it with no further press, once', async () => {
    const onChooserOpened = jest.fn();
    let tree;
    await act(async () => {
      tree = create(React.createElement(BlockDecisionPanel, {
        advice: { action: 'post_recovery', headline: 'Your block is done', nextBlock: {} },
        decided: null, options: [{ intent: 'repeat', label: 'Repeat this block' }], reachableCount: 1,
        ledgerStory: null, adjustPreview: null, canShowSummary: false, preparing: false,
        onChoose: jest.fn(), onChange: jest.fn(), onSummary: jest.fn(), onSnooze: jest.fn(),
        openChooser: true, onChooserOpened,
      }));
    });
    expect(tree.root.findAll((n) => n.props?.title === 'Repeat this block').length).toBeGreaterThan(0);
    expect(onChooserOpened).toHaveBeenCalledTimes(1);
  });
  test('Train lets the tap override the snooze, and snoozing again hides the decision', () => {
    const plans = read('screens/PlansScreen.js');
    expect(plans).toMatch(/setBlockAskedFor\(true\);\n\s*setOpenChooser\(true\);/);
    expect(plans).toContain('(!blockSnoozed || blockAskedFor) && !coachingPaused');
    expect(plans).toMatch(/setBlockSnoozed\(true\);\n\s*setBlockAskedFor\(false\);/);
  });
});

describe('one rule for a shortened workout\'s length', () => {
  const slot = (sets, i) => ({ rowId: i, name: `Lift ${i}`, sets, restSec: 120, compound: i === 0 });
  const five = [4, 3, 3, 3, 3].map(slot);
  test('fewer sets, fewer lifts or shorter rest never reads longer', () => {
    const full = workoutMinutes(five);
    expect(shortOptions(five).fullMinutes).toBe(full);
    for (const fewer of [five.slice(0, 3), five.map((s) => ({ ...s, sets: 2 })), five.map((s) => ({ ...s, restSec: 84 }))]) {
      expect(workoutMinutes(fewer)).toBeLessThanOrEqual(full);
    }
    for (const o of shortOptions(five).options) expect(o.minutes).toBeLessThan(full);
  });
  test('the logger has no estimate of its own', () => {
    const logger = read('screens/ActiveWorkoutScreen.js');
    expect(logger).not.toMatch(/\/ 60 \+ 0\.75/);
    expect(logger).toContain('const newEstimate = workoutMinutes(');
  });
});

describe('the plate caption is never left cut by the rest panel', () => {
  test('a cut caption is scrolled up by the hidden part', () => {
    expect(captionRevealY({ top: 380, height: 40, offset: 0, viewport: 400 })).toBe(20);
  });
  test('whole on show, or wholly below the edge: nothing moves', () => {
    expect(captionRevealY({ top: 300, height: 40, offset: 0, viewport: 400 })).toBeNull();
    expect(captionRevealY({ top: 420, height: 40, offset: 0, viewport: 400 })).toBeNull();
    expect(captionRevealY({ top: 380, height: 40, offset: 0, viewport: 0 })).toBeNull();
  });
  test('the chips over the table are never left cut by that move: it goes just past them, and an open one stays put', () => {
    const cut = { top: 380, height: 40, offset: 0, viewport: 400 };
    expect(captionRevealY({ ...cut, whole: { top: 0, height: 40 } })).toBe(40);
    expect(captionRevealY({ ...cut, whole: { top: 0, height: 15 } })).toBe(20);
    expect(captionRevealY({ ...cut, whole: { top: 30, height: 40 } })).toBe(20);
    expect(captionRevealY({ ...cut, whole: { top: 0, height: 180 } })).toBeNull();
    expect(read('screens/ActiveWorkoutScreen.js')).toContain('whole: lead ?');
  });
  test('while a set is typed the list never goes past the row: with no room for the caption it is left wholly off', () => {
    const cut = { top: 380, height: 40, offset: 0, viewport: 400 };
    expect(captionRevealY({ ...cut, maxY: 30 })).toBe(20);
    expect(captionRevealY({ ...cut, top: 390, offset: 25, viewport: 380, maxY: 30 })).toBe(10); // 390 is the new bottom edge
    expect(captionRevealY({ ...cut, maxY: 10 })).toBeNull();
    expect(captionRevealY({ ...cut, whole: { top: 0, height: 40 }, maxY: 30 })).toBeNull();
    const logger = read('screens/ActiveWorkoutScreen.js');
    expect(logger).toContain('if (spare) y = clearOfTheEdge(');
    // The step bar and the keyboard resize the list, and the caption changes with the number: both run it again.
    expect(logger).toMatch(/if \(inputOpenRef\.current\) \{\n\s*if \(inputRowRef\.current\) scrollRowAboveBar\(inputRowRef\.current, spacing\.sm, 152\);/);
  });
  test('the Add set row under the caption is kept whole with it', () => {
    const logger = read('screens/ActiveWorkoutScreen.js');
    expect(logger).toContain('onFooterLayout={(box) => { footerBoxRef.current = box; revealCaption(); }}');
    expect(logger).toContain('const last = footer ?? caption;');
    expect(read('components/workout/session/SetTable.js')).toContain('onFooterLayout({ y: e.nativeEvent.layout.y');
  });
  test('the logger runs it when the list or the table moves, resting or not', () => {
    const logger = read('screens/ActiveWorkoutScreen.js');
    expect(logger).toContain('else revealCaption({ resized: true });');
    expect(logger).toContain('tableYRef.current = e?.nativeEvent?.layout?.y ?? 0; revealCaption(); }}');
    // The Rest length row cuts it before a set is logged too (01c_logger), so no rest is needed.
    expect(logger).toContain(': clearOfTheEdge(scrollOffsetRef.current);\n    if (y != null) scrollRef.current?.scrollTo({ y, animated: true });');
  });
});
