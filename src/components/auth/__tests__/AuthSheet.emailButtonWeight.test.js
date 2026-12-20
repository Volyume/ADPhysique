/**
 * F-026 (LOC-1209): Apple and Google lead the create-account sheet, so the
 * closed "Continue with email" entry button is the quieter secondary variant.
 * Once its fields are open it is the sheet's one main button (F-449) and
 * submits them, so it is emphatic then. Sign-in mode opens the fields at once.
 */
import { create, act } from 'react-test-renderer';
import Button from '../../Button';

jest.mock('../../BottomSheet', () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock('../../Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../TextField', () => { const React = require('react'); return { __esModule: true, default: React.forwardRef(() => null) }; });
jest.mock('../../../lib/supabase', () => ({
  signInWithGoogle: jest.fn(), signInWithApple: jest.fn(), signInWithEmail: jest.fn(),
  signUpWithEmail: jest.fn(), resetPassword: jest.fn(),
}));
jest.mock('../../../lib/observability', () => ({ audit: jest.fn() }));
jest.mock('../../../lib/haptics', () => ({ selection: jest.fn(), impact: jest.fn(), success: jest.fn(), warning: jest.fn(), error: jest.fn() }));

import AuthSheet from '../AuthSheet';

const emailButton = (tree) => tree.root.findAllByType(Button).find((b) => /email/i.test(b.props.accessibilityLabel || '') && !/open your mail/i.test(b.props.accessibilityLabel));

// RE-PINNED 2026-12-20 (design round 5, V5-002): Google and the closed email entry are the same outline button with a leading icon;
// Apple keeps its own guideline style. Either way the closed entry is never the emphatic one.
test('closed create-account entry button is outline, not emphatic', () => {
  let tree;
  act(() => { tree = create(<AuthSheet visible initialMode="signup" onClose={() => {}} navigation={{}} />); });
  const b = emailButton(tree);
  expect(b.props.title).toBe('Continue with email');
  expect(b.props.variant).toBe('outline');
});

test('once the fields are open the button is the one main action', () => {
  let tree;
  act(() => { tree = create(<AuthSheet visible initialMode="signup" onClose={() => {}} navigation={{}} />); });
  act(() => { emailButton(tree).props.onPress(); });
  const b = emailButton(tree);
  expect(b.props.title).toBe('Create account');
  expect(b.props.variant).toBe('emphatic');
});
