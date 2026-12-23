// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * Settings landing: every row detail is the approved wording (LOC-1018, S1).
 *
 * What this suite pins: the detail under each Settings row is word for word the
 * line in the approved Settings frame (tag loc742-samples,
 * src/preview/b/settings/Landing.js), with no closing full stop (D13). LOC-870
 * had shortened ten of the thirteen to one short sentence each; the CEO ruled
 * the approved copy back. The one place the approved line names things that are
 * no longer on the screen is Display with the redesign on (Appearance, contrast
 * and the colour-blind palette are retired there, owner ruling D1), so that
 * row names only what is left: text size, motion and haptics. With the redesign
 * off the approved line is complete and is pinned in full.
 *
 * Written to fail on 38b3f9cb1, where ten of these rows read differently.
 */
import { create, act } from 'react-test-renderer';
import { Platform } from 'react-native';

let mockRedesign = true;
jest.mock('../../lib/redesign', () => ({
  get REDESIGN_ENABLED() { return mockRedesign; },
}));
jest.mock('../../components/SettingsPrimitives', () => {
  const React = require('react');
  const { View, Text, Pressable } = require('react-native');
  return {
    SettingsPage: ({ children }) => React.createElement(View, null, children),
    SectionHeader: ({ title }) => React.createElement(Text, { accessibilityRole: 'header' }, title),
    SettingRow: ({ label, sub, onPress }) => React.createElement(
      Pressable,
      { accessibilityRole: 'button', accessibilityLabel: label, accessibilityHint: sub, onPress },
      React.createElement(Text, null, label),
    ),
    settingsStyles: { section: {} },
    useSettingsStyles: () => ({ section: {} }),
  };
});
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));

import SettingsScreen from '../SettingsScreen';

// Copied from the approved frame (tag loc742-samples, src/preview/b/settings/Landing.js).
const APPROVED = {
  Coaching: 'Calmer coaching, workout readiness and coaching preferences',
  Workout: 'Workout length, default rest timer and rest alerts',
  'Dietary needs': 'Diet, allergies and foods to avoid',
  // LOC-1027 (F-039/F-040): the two reminder rows became one Reminders row.
  Reminders: 'Every reminder in one place',
  // Re-pinned 2026-12-20: usability round one (B8): the Units page also holds the gym weights.
  Units: 'Gym weights, body weight and food energy',
  'Home screen widget': 'How to add Volyume to your home screen',
  'Your data': 'Sync, backup, import, export',
  'Privacy and legal': 'Consent, data sharing and policy',
  'Community privacy': 'Who can follow you, what you share, and who you have blocked or muted',
  Profile: 'Picture, name, sex, height, age and diet preference',
  'Help and about': 'Feedback, rating, version',
};
const DISPLAY_FULL = 'Appearance, text size, contrast, colour-blind palette, motion and haptics';
const DISPLAY_REDESIGN = 'Text size, motion and haptics';

function details() {
  let tree;
  act(() => { tree = create(<SettingsScreen navigation={{ navigate: jest.fn() }} />); });
  const out = {};
  for (const n of tree.root.findAll((x) => x.props?.accessibilityRole === 'button' && typeof x.props.onPress === 'function')) {
    out[n.props.accessibilityLabel] = n.props.accessibilityHint;
  }
  return out;
}

describe('Settings row details are the approved wording', () => {
  const realOS = Platform.OS;
  beforeEach(() => { Platform.OS = 'android'; });
  afterEach(() => { Platform.OS = realOS; mockRedesign = true; });

  test.each(Object.entries(APPROVED))('%s', (label, approved) => {
    expect(details()[label]).toBe(approved);
  });

  test('Display names only what the redesigned screen still holds', () => {
    mockRedesign = true;
    expect(details().Display).toBe(DISPLAY_REDESIGN);
  });

  test('Display, redesign off, is the approved line in full', () => {
    mockRedesign = false;
    expect(details().Display).toBe(DISPLAY_FULL);
  });

  test('no row detail ends in a full stop (D13)', () => {
    for (const [label, sub] of Object.entries(details())) {
      if (label === 'Account') continue;
      expect(sub).not.toMatch(/[.]$/);
    }
  });
});
