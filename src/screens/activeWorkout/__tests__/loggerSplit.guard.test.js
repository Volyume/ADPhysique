// F-167: pins the logger split. The swap sheet's state lives in its own
// hook, and the screen's own useState count may only go down from here
// (80 before the split, 66 after the swap and sheet state moved out; raise nothing, lower this number as more moves out).
import fs from 'fs';
import path from 'path';
import React from 'react';
import { create, act } from 'react-test-renderer';
import useSwapSheetState from '../useSwapSheetState';
import useLoggerSheets from '../useLoggerSheets';

const SCREEN = fs.readFileSync(path.join(__dirname, '../../ActiveWorkoutScreen.js'), 'utf8');

test('the screen takes its swap sheet state from useSwapSheetState', () => {
  expect(SCREEN).toContain('} = useSwapSheetState();');
  expect(SCREEN).not.toMatch(/const \[(showSwapModal|swapCandidates|swapUnavailable), /);
});

test('the screen holds at most 66 useState calls', () => {
  expect((SCREEN.match(/useState\(/g) || []).length).toBeLessThanOrEqual(66);
});

test('useSwapSheetState keeps the original initial values', () => {
  const result = { current: null };
  function Probe() { result.current = useSwapSheetState(); return null; }
  act(() => { create(React.createElement(Probe)); });
  expect(result.current.showSwapModal).toBe(false);
  expect(result.current.swapCandidates).toEqual([]);
  expect(result.current.swapNarrowedCount).toBe(0);
  expect(result.current.swapStylePoolKey).toBe(null);
  expect(result.current.swapUnavailable).toBe(false);
  act(() => result.current.setSwapUnavailable(true));
  expect(result.current.swapUnavailable).toBe(true);
});

test('the screen takes its sheet flags from useLoggerSheets, every one starting closed', () => {
  expect(SCREEN).toContain('} = useLoggerSheets();');
  expect(SCREEN).not.toMatch(/const \[show(SetTypePicker|Overflow|RestSheet|WhyTarget|NotesSheet|LeaveSheet|ExercisesSheet), /);
  const result = { current: null };
  function Probe() { result.current = useLoggerSheets(); return null; }
  act(() => { create(React.createElement(Probe)); });
  const flags = Object.entries(result.current).filter(([k]) => k.startsWith('show'));
  expect(flags).toHaveLength(7);
  flags.forEach(([, v]) => expect(v).toBe(false));
  act(() => result.current.setShowLeaveSheet(true));
  expect(result.current.showLeaveSheet).toBe(true);
});
