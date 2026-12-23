/**
 * D42 (founder defect report, 2026-07-11): AppAlert's card had no maxHeight
 * cap and no scroll region, so a long alert (title + message + a stacked
 * multi-button row -- the reported case was the recurring unilateral
 * one-side-at-a-time confirm) could be taller than the viewport with the
 * action buttons rendered off-screen and unreachable, on both platforms.
 *
 * This suite pins the fix so it cannot silently regress:
 *   - the card carries a maxHeight cap and clips overflow to it, instead of
 *     growing unbounded (source-level pin: the concrete cap value is a
 *     deliberate design choice, not an implementation detail, so it is
 *     pinned exactly, matching the sup-modal's `88%` convention -- see
 *     git 60ebbd9 / ActiveWorkoutScreen.js's supSheet)
 *   - the title/message region is wrapped in a ScrollView that can shrink
 *     to fit (flexShrink: 1, minHeight: 0), so long content scrolls rather
 *     than clipping
 *   - the action buttons sit outside the BODY ScrollView, in their own
 *     bounded, non-shrinking action region (CC33 rounds 6-7): in every
 *     ordinary alert they render at full height with the message alone
 *     scrolling - the original D42 guarantee - and only a genuinely
 *     oversized stacked action list scrolls within its own maxHeight
 *     bound, so no button is ever clipped or unreachable either way
 *   - a long-message alert still renders its buttons, reachable and
 *     functional, proving the restructure did not silently drop or disable
 *     any action
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { appAlert, AppAlertHost } from '../AppAlert';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'AppAlert.js'), 'utf8');

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
}

async function mount() {
  let tree;
  await act(async () => { tree = create(<AppAlertHost />); });
  return tree;
}

function findByLabel(tree, label) {
  return tree.root.findAll((n) => n.props.accessibilityLabel === label
    && typeof n.props.onPress === 'function');
}

require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('AppAlert overflow contract (D42)', () => {
  test('the card style caps maxHeight and clips overflow to it', () => {
    const cardBlock = SOURCE.match(/card:\s*\{[^}]*\}/)?.[0] ?? '';
    expect(cardBlock).toContain("maxHeight: '88%'");
    expect(cardBlock).toContain("overflow: 'hidden'");
  });

  test('cardScroll is a shrinkable scroll wrapper (flexShrink: 1, minHeight: 0)', () => {
    const scrollBlock = SOURCE.match(/cardScroll:\s*\{[^}]*\}/)?.[0] ?? '';
    expect(scrollBlock).toContain('flexShrink: 1');
    expect(scrollBlock).toContain('minHeight: 0');
  });

  test('title and message render inside the ScrollView, and the action row is a sibling AFTER it, not a descendant', () => {
    const scrollOpen = SOURCE.indexOf('<ScrollView style={styles.cardScroll}');
    const scrollClose = SOURCE.indexOf('</ScrollView>', scrollOpen);
    const titleIdx = SOURCE.indexOf('[styles.title, styles.titleProps.style]');
    const messageIdx = SOURCE.indexOf('[styles.message, styles.messageProps.style]');
    const actionsIdx = SOURCE.indexOf('styles.actions, stacked ? styles.actionsStacked : styles.actionsRow');

    expect(scrollOpen).toBeGreaterThan(-1);
    expect(scrollClose).toBeGreaterThan(scrollOpen);
    // title/message sit between the ScrollView's open and close tags...
    expect(titleIdx).toBeGreaterThan(scrollOpen);
    expect(titleIdx).toBeLessThan(scrollClose);
    expect(messageIdx).toBeGreaterThan(scrollOpen);
    expect(messageIdx).toBeLessThan(scrollClose);
    // ...the actions row does not.
    expect(actionsIdx).toBeGreaterThan(scrollClose);
  });

  test('a long alert still renders every button, reachable and functional', async () => {
    const tree = await mount();
    const onDelete = jest.fn();
    const longMessage = 'This cannot be undone. '.repeat(60); // forces overflow past the 88% cap on any real viewport
    act(() => { appAlert('Delete workout?', longMessage, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: onDelete },
    ]); });
    await flush();

    const cancelBtn = findByLabel(tree, 'Cancel')[0];
    const deleteBtn = findByLabel(tree, 'Delete')[0];
    expect(cancelBtn).toBeTruthy();
    expect(deleteBtn).toBeTruthy();

    await act(async () => { deleteBtn.props.onPress(); });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
    await flush();

    expect(onDelete).toHaveBeenCalled();
  });

  test('CC33 rounds 6-7 (J5/R7-6): the action region is bounded by a window-based number and NEVER by flexShrink or a percentage', () => {
    // R7-6: flexShrink 1 made the actions compete with the message and squeezed
    // two-button rows. 19 Dec 2026: a percentage maxHeight on the actions
    // resolved against the AUTO-height card and clipped the last button, so the
    // bound is a number from useWindowDimensions, set inline.
    const block = SOURCE.match(/actionsScroll:\s*\{[^}]*\}/)?.[0] ?? '';
    expect(block).toContain('flexGrow: 0');
    expect(block).toContain('flexShrink: 0');
    expect(block).not.toContain('flexShrink: 1');
    expect(block).not.toMatch(/maxHeight:\s*'/);
    expect(block).not.toContain('%');
    expect(SOURCE).toContain('useWindowDimensions');
    expect(SOURCE).toContain('style={[styles.actionsScroll, { maxHeight: actionsMax }]}');
    expect(SOURCE).toContain('{ maxHeight: cardMax }');
    const cardBlock = SOURCE.match(/cardScroll:\s*\{[^}]*\}/)?.[0] ?? '';
    expect(cardBlock).toContain('flexShrink: 1');
    expect(SOURCE).toContain('contentContainerStyle={[styles.actions, stacked ? styles.actionsStacked : styles.actionsRow]}');
  });

  test('the HORIZONTAL axis is bounded too: three or more, long pairs and large text stack; a row shares equal widths', () => {
    expect(SOURCE).toContain('const combinedLabelLength = buttons.reduce((n, b) => n + String(b?.text ?? \'\').length, 0);');
    expect(SOURCE).toContain('const stacked = buttons.length > 2 || combinedLabelLength > 26 || largeText;');
    const rowBtn = SOURCE.match(/rowCell:\s*\{[^}]*\}/)?.[0] ?? '';
    expect(rowBtn).toContain('flex: 1');
    expect(rowBtn).toContain('minWidth: 0');
  });

  test('buttons are the kit Button (52 high, 48 dp touch target), not hand-rolled TouchableOpacity styles', () => {
    expect(SOURCE).toContain("import Button from './Button'");
    expect(SOURCE).not.toContain('btnPrimary');
    expect(SOURCE).not.toContain('btnCancel');
    expect(SOURCE).not.toMatch(/\n  btn: \{/);
  });
});
