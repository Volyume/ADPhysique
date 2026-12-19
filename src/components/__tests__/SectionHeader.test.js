/**
 * SectionHeader (LOC-975, D3/P3): the one section heading and the one link it carries.
 *
 * The render check found three link styles across Today, Train and Progress: muted with a chevron, muted
 * without one, and ink semibold with a chevron. The approved frames draw one: muted, regular weight, with a
 * chevron. These tests render the REAL component, so each fails on the old producers: Train's link had no
 * chevron, Progress's was a tertiary Button (ink, semibold, `Button` weight), Today's was the only match.
 *
 * `sectionHeader.guard.test.js` (src/__tests__) pins the other half: no screen declares one of its own.
 */
import { create, act } from 'react-test-renderer';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, default: mk('Svg'), Svg: mk('Svg'), Path: mk('Path'), Rect: mk('Rect'), Circle: mk('Circle') };
});
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'light', width: 412 }),
}));
jest.mock('../../store/useAppStore', () => {
  const fn = (selector) => selector({ accessibility: { reduceMotion: true } });
  return { __esModule: true, default: fn };
});

const SectionHeader = require('../SectionHeader').default;
const { resolveTheme, redesignTokens } = require('../../styles/theme');

const t = resolveTheme({ redesign: true, theme: 'light', width: 412 });
const flat = (node) => [].concat(node.props.style).flat(3).filter(Boolean).reduce((a, s) => ({ ...a, ...s }), {});
const render = (props) => { let tree; act(() => { tree = create(<SectionHeader {...props} />); }); return tree; };
const text = (tree, label) => tree.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text' && [].concat(n.props.children).join('') === label)[0];

describe('the heading', () => {
  test('the title is the 18 semibold section role and is announced as a heading', () => {
    const tree = render({ title: 'Strength' });
    const title = text(tree, 'Strength');
    expect(title.props.accessibilityRole).toBe('header');
    expect(flat(title).fontSize).toBe(redesignTokens.text.section.fontSize);
    expect(flat(title).fontFamily).toBe(redesignTokens.text.section.fontFamily);
  });

  test('no link, no press target', () => {
    expect(render({ title: 'Looking back' }).root.findAll((n) => n.props?.accessibilityRole === 'button')).toHaveLength(0);
    // a label with nothing to press is not drawn as a dead link either
    expect(render({ title: 'Strength', linkLabel: 'View exercises' }).root.findAll((n) => n.props?.accessibilityRole === 'button')).toHaveLength(0);
  });
});

describe('the link: muted, regular weight, with a chevron, everywhere (the approved frames)', () => {
  test('it is the muted link role, not ink and not semibold', () => {
    const tree = render({ title: 'Strength', linkLabel: 'View exercises', onLinkPress: () => {} });
    const link = text(tree, 'View exercises');
    expect(flat(link).color).toBe(t.colors.textMuted);
    expect(flat(link).color).not.toBe(t.colors.textPrimary);
    expect(flat(link).fontFamily).toBe(redesignTokens.text.link.fontFamily);
    expect(flat(link).fontFamily).not.toMatch(/semibold|bold/i);
    expect(flat(link).fontWeight === undefined || flat(link).fontWeight === '500' || flat(link).fontWeight === '400').toBe(true);
  });

  test('it carries the chevron, in the muted ink', () => {
    const tree = render({ title: 'Workouts', linkLabel: 'View full plan', onLinkPress: () => {} });
    const press = tree.root.findAll((n) => n.props?.accessibilityRole === 'button')[0];
    const chevron = press.findAll((n) => typeof n.type !== 'string' && n.props?.name === 'chevron')[0];
    expect(chevron).toBeTruthy();
    expect(chevron.props.color).toBe(t.colors.textMuted);
  });

  test('it is one 48 dp press target (drawn 28 plus its hit slop) with its own spoken name, and fires', () => {
    const onLinkPress = jest.fn();
    const tree = render({ title: 'Bodyweight', linkLabel: 'View trend', linkHint: 'Opens Body metrics', onLinkPress });
    const press = tree.root.findAll((n) => n.props?.accessibilityRole === 'button' && typeof n.props.onPress === 'function')[0];
    expect(press.props.accessibilityLabel).toBe('View trend. Opens Body metrics');
    // The drawn link is 28 tall (was 48: dead space above and below every heading); the hitSlop makes up the 48.
    expect(flat(press).minHeight + 2 * (press.props.hitSlop?.top ?? 0)).toBeGreaterThanOrEqual(48);
    act(() => { press.props.onPress(); });
    expect(onLinkPress).toHaveBeenCalledTimes(1);
  });

  test('an explicit spoken name wins over the hint', () => {
    const tree = render({ title: 'Recent sessions', linkLabel: 'All sessions', linkAccessibilityLabel: 'See all sessions', onLinkPress: () => {} });
    expect(tree.root.findAll((n) => n.props?.accessibilityRole === 'button')[0].props.accessibilityLabel).toBe('See all sessions');
  });

  test('at large text the link drops under the title instead of squeezing it', () => {
    const tree = render({ title: 'Training this week', linkLabel: 'View volume', onLinkPress: () => {} });
    const row = tree.root.findAll((n) => n.props?.style && flat(n).flexWrap === 'wrap')[0];
    expect(row).toBeTruthy();
  });

  test('an info node sits between the title and the link', () => {
    const { View } = require('react-native');
    const tree = render({ title: 'Trend', info: <View testID="info-node" />, linkLabel: 'More', onLinkPress: () => {} });
    const hosts = tree.root.findAll((n) => typeof n.type === 'string');
    const order = hosts.map((n) => (n.props.testID === 'info-node' ? 'info' : n.props.accessibilityRole === 'header' ? 'title' : n.props.accessibilityRole === 'button' ? 'link' : null)).filter(Boolean);
    expect(order).toEqual(['title', 'info', 'link']);
  });
});

describe('the group variant (the label over a set of Settings rows)', () => {
  // Design audit 2026-12-19 (#22): one heading style app-wide. The Settings group label is the same ink title every
  // tab section uses, not a muted 14 px eyebrow.
  test('the section title in ink, a heading to a screen reader, and it takes no link', () => {
    const tree = render({ title: 'Reminders', variant: 'group', linkLabel: 'Ignored', onLinkPress: () => {} });
    const title = text(tree, 'Reminders');
    expect(title.props.accessibilityRole).toBe('header');
    expect(flat(title).color).toBe(t.colors.textPrimary);
    const section = render({ title: 'Reminders' });
    expect(flat(title).fontSize).toBe(flat(text(section, 'Reminders')).fontSize);
    expect(tree.root.findAll((n) => n.props?.accessibilityRole === 'button')).toHaveLength(0);
  });
});
