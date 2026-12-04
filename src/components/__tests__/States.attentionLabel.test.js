/**
 * AttentionLine's spoken name (LOC-871 review, finding 4): the sentence, then the action, with exactly one
 * stop between them. Every Hub notice sentence already ends in a full stop, and the line used to add a second
 * ("...unless you change it.. Change who sees this"), which a screen reader reads as a doubled pause. Written
 * to FAIL on the old `${children}. ${actionLabel}`.
 */
import { attentionLabel } from '../States';

describe('attentionLabel', () => {
  test('a sentence that ends in a stop is not given a second one', () => {
    expect(attentionLabel('The Community rules have changed.', 'Read the rules')).toBe('The Community rules have changed. Read the rules');
    expect(attentionLabel('Reason: Spam.', 'Community rules')).toBe('Reason: Spam. Community rules');
  });
  test('a sentence with no closing punctuation gets one stop; a question or exclamation keeps its own', () => {
    expect(attentionLabel('Check-in due', 'Open')).toBe('Check-in due. Open');
    expect(attentionLabel('Ready?', 'Start')).toBe('Ready? Start');
    expect(attentionLabel('Done!', 'Close')).toBe('Done! Close');
  });
  test('no action: just the sentence', () => {
    expect(attentionLabel('Offline.')).toBe('Offline.');
  });
});
