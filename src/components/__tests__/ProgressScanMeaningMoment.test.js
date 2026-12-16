// p9 / F-100 (LOC-1217, owner answer 11 Dec 2026): the photo feature's own
// disclosure, shown BEFORE the first capture with its own agreement, and
// re-readable at any time. Before LOC-1217 this was a one-time "Before your
// first score" explainer with a single "Understood", shown after a capture.
jest.mock('../../lib/haptics', () => ({ selection: jest.fn() }));

import { create, act } from 'react-test-renderer';
import ProgressScanMeaningMoment from '../ProgressScanMeaningMoment';
import { MEANING_MOMENT_BODY } from '../../lib/progressScanResultsContract';

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}

function byLabel(tree, label) {
  return tree.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
}

describe('ProgressScanMeaningMoment', () => {
  test('asking: the disclosure text, then Agree and continue or Not now', async () => {
    const onAgree = jest.fn();
    const onClose = jest.fn();
    let tree;
    await act(async () => { tree = create(<ProgressScanMeaningMoment mode="agree" onAgree={onAgree} onClose={onClose} />); });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Before your first photos');
    expect(text).toContain(MEANING_MOMENT_BODY);
    expect(MEANING_MOMENT_BODY).toMatch(/no score and no body rating/);
    expect(MEANING_MOMENT_BODY).toMatch(/not a body fat measurement, a medical assessment, or a comparison with anyone else/);
    await act(async () => { byLabel(tree, 'Agree and continue').props.onPress(); });
    expect(onAgree).toHaveBeenCalledTimes(1);
    await act(async () => { byLabel(tree, 'Not now').props.onPress(); });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(byLabel(tree, 'Close')).toBeUndefined();
  });

  test('re-reading: the same text with only Close, and nothing to agree to', async () => {
    const onAgree = jest.fn();
    const onClose = jest.fn();
    let tree;
    await act(async () => { tree = create(<ProgressScanMeaningMoment mode="read" onAgree={onAgree} onClose={onClose} />); });
    expect(flattenText(tree.toJSON())).toContain(MEANING_MOMENT_BODY);
    expect(byLabel(tree, 'Agree and continue')).toBeUndefined();
    await act(async () => { byLabel(tree, 'Close').props.onPress(); });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onAgree).not.toHaveBeenCalled();
  });

  test('carries no em dash, no number and no score wording', async () => {
    let tree;
    await act(async () => { tree = create(<ProgressScanMeaningMoment mode="agree" onAgree={jest.fn()} onClose={jest.fn()} />); });
    const text = flattenText(tree.toJSON());
    expect(text).not.toContain('—');
    expect(text).not.toMatch(/\d/);
    expect(text).not.toMatch(/Volyume Score|\/100|band/i);
  });
});
