/**
 * RoutineStructureSheet: the "What changed" list shows the plan's own reason
 * under a change it questions, and a change its rules block as not applicable.
 */
import { create, act } from 'react-test-renderer';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(), impactAsync: jest.fn(), notificationAsync: jest.fn(),
  ImpactFeedbackStyle: {}, NotificationFeedbackType: {},
}));

const RoutineStructureSheet = require('../RoutineStructureSheet').default;

const text = (r) => JSON.stringify(r.toJSON());
async function mount(props) {
  let r;
  await act(async () => {
    r = create(<RoutineStructureSheet visible hasRoutine canUpdate routineName="Push" onChoose={jest.fn()} {...props} />);
  });
  return r;
}

describe('RoutineStructureSheet changes', () => {
  test('plain lines still render', async () => {
    const t = text(await mount({ changes: ['Added Cable fly'] }));
    expect(t).toContain('What changed');
    expect(t).toContain('Added Cable fly');
  });
  test('a questioned change shows the plan reason under it', async () => {
    const t = text(await mount({ changes: [{ line: 'Removed Row', reason: 'With this change back would go under its minimum.', blocked: false }] }));
    expect(t).toContain('Removed Row');
    expect(t).toContain('With this change back would go under its minimum.');
    expect(t).not.toContain('Not applicable');
  });
  test('a blocked change is listed as not applicable with its reason', async () => {
    const t = text(await mount({ changes: [{ line: 'Removed Row', reason: 'the plan would break one of its checks', blocked: true }] }));
    expect(t).toContain('Not applicable: the plan would break one of its checks');
  });
  test('when every change is blocked, Update existing workout is not offered', async () => {
    const t = text(await mount({ canUpdate: false, changes: [{ line: 'Removed Row', reason: 'x', blocked: true }] }));
    expect(t).not.toContain('Update existing workout');
  });
});

describe('carrying the change back to the plan', () => {
  const press = async (r, label) => {
    const node = r.root.findAll((n) => n.props && (n.props.label === label || n.props.title === label) && typeof n.props.onPress === 'function')[0];
    await act(async () => { node.props.onPress(); });
  };

  test('one tap on Update existing workout updates it', async () => {
    const onChoose = jest.fn();
    const r = await mount({ onChoose, changes: ['Added Cable fly'] });
    expect(onChoose).not.toHaveBeenCalled();
    await press(r, 'Update existing workout');
    expect(onChoose).toHaveBeenCalledTimes(1);
    expect(onChoose).toHaveBeenCalledWith({ mode: 'update' });
  });

  test('keeping the plan is still the default and one tap on Continue', async () => {
    const onChoose = jest.fn();
    const r = await mount({ onChoose });
    await press(r, 'Continue');
    expect(onChoose).toHaveBeenCalledWith({ mode: 'session' });
  });
});
