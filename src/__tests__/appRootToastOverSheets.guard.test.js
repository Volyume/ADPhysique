/**
 * Audit, 18 Dec 2026. The account sheet reports "Enter your email and
 * password." and every sign-in failure through a toast. The toast host used to
 * sit inside BottomSheetModalProvider, so the sheet's portal drew over it and
 * "Create account" with empty fields looked as if nothing had happened.
 *
 * Pinned: at the app root ToastProvider wraps BottomSheetModalProvider (the
 * toast is drawn after its children, so after the sheet portal), and
 * SafeAreaProvider wraps both (the toast reads the insets).
 */
const fs = require('fs');
const path = require('path');

const app = fs.readFileSync(path.join(__dirname, '..', '..', 'App.js'), 'utf8');
const toast = fs.readFileSync(path.join(__dirname, '..', 'components', 'Toast.js'), 'utf8');
const at = (tag) => {
  const i = app.indexOf(tag);
  expect(i).toBeGreaterThan(-1);
  return i;
};

test('ToastProvider wraps BottomSheetModalProvider, inside SafeAreaProvider', () => {
  expect(at('<SafeAreaProvider ')).toBeLessThan(at('<ToastProvider>'));
  expect(at('<ToastProvider>')).toBeLessThan(at('<BottomSheetModalProvider>'));
  expect(at('</BottomSheetModalProvider>')).toBeLessThan(at('</ToastProvider>'));
  expect(at('</ToastProvider>')).toBeLessThan(at('</SafeAreaProvider>'));
});

test('the toast is drawn after the provider\'s children', () => {
  expect(toast).toMatch(/\{children\}\s*<\/ToastSlotContext\.Provider>\s*\{current && !hasSlot \? renderToast/);
});
