/**
 * D255: an unsent line is kept per thread while the app is open, cleared on send, and words typed while a send is
 * in flight are not erased when it completes.
 */
jest.mock('../../../store/useAppStore', () => ({ __esModule: true, default: { getState: () => ({ user: { id: 'u1' } }), setState: () => {}, subscribe: () => () => {} } }));

const React = require('react');
const { act } = require('react');
const { TestRenderer } = require('../../../__tests__/screenMountHarness');
const useThreadDraft = require('../drafts').default;

const render = async (el) => {
  let tree;
  await act(async () => { tree = TestRenderer.create(el); });
  return tree;
};

test('keeps, restores, and clears only what was sent', async () => {
  let api;
  function Probe({ k }) { api = useThreadDraft(k); return null; }
  const first = await render(React.createElement(Probe, { k: 'dm:a' }));
  await act(async () => { api[1]('see you at six'); });
  await act(async () => { first.unmount(); });
  await render(React.createElement(Probe, { k: 'dm:a' }));
  expect(api[0]).toBe('see you at six');
  await act(async () => { api[1]('see you at six, bring straps'); });
  await act(async () => { api[2]('see you at six'); });
  expect(api[0]).toBe('see you at six, bring straps');
  await act(async () => { api[2]('see you at six, bring straps'); });
  expect(api[0]).toBe('');
});
