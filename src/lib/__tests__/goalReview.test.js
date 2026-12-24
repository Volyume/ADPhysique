/**
 * The confirm step of a goal change (trust fault, 24 Dec 2026: "Review and save" used to save first).
 * Pins that the commit runs the one producer once, stores the show date only when the form asked for
 * it, tells the form under the review that its edits are saved, and that undo puts both back.
 */
const mockSave = jest.fn(async () => ({ updatedProfile: { trainingPhase: 'cut' } }));
const mockRestore = jest.fn(async () => true);
jest.mock('../goalPhaseSave', () => ({
  goalPhaseSnapshot: async () => ({ snap: 1 }),
  saveGoalPhase: (...a) => mockSave(...a),
  restoreGoalPhase: (...a) => mockRestore(...a),
}));
const mockSetShow = jest.fn(async () => {});
jest.mock('../database', () => ({
  getActivePeakWeekPlan: async () => ({ showDate: '2027-01-01' }),
  setPeakWeekShowDate: (...a) => mockSetShow(...a),
}));
jest.mock('../errorLog', () => ({ logError: jest.fn() }));

const fs = require('fs');
const path = require('path');
const { commitGoalReview, setGoalReviewSaved } = require('../goalReview');

const commit = (review, notify = jest.fn()) => commitGoalReview({
  user: { id: 'u1' }, userProfile: {}, review: { selectedPhase: 'cut', proteinApproach: 'optimised', ...review }, saveLocalProfile: jest.fn(), notify,
});
beforeEach(() => { jest.clearAllMocks(); setGoalReviewSaved(null); });

test('one save, no show date write when the form had no show date, and the form is told once', async () => {
  const told = jest.fn();
  setGoalReviewSaved(told);
  await commit({});
  expect(mockSave).toHaveBeenCalledTimes(1);
  expect(mockSetShow).not.toHaveBeenCalled();
  expect(told).toHaveBeenCalledWith({ trainingPhase: 'cut' });
  await commit({});
  expect(told).toHaveBeenCalledTimes(1);
});

test('the show date is stored with the goal, and undo puts goal and show date back', async () => {
  const undo = await commit({ showDate: null });
  expect(mockSetShow).toHaveBeenLastCalledWith('u1', null);
  await undo();
  expect(mockRestore.mock.calls[0][0]).toEqual({ snap: 1 });
  expect(mockSetShow).toHaveBeenLastCalledWith('u1', '2027-01-01');
});

test('a show date that will not store never loses the goal; a goal that will not save throws and leaves the form unsaved', async () => {
  const notify = jest.fn();
  mockSetShow.mockRejectedValueOnce(new Error('db'));
  await commit({ showDate: '2027-02-02' }, notify);
  expect(notify.mock.calls[0][0]).toMatch(/show date could not be stored/);
  const told = jest.fn();
  setGoalReviewSaved(told);
  mockSave.mockRejectedValueOnce(new Error('no'));
  await expect(commit({})).rejects.toThrow('no');
  expect(told).not.toHaveBeenCalled();
});

test('the review screen says nothing is saved yet and saves only from its button', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'GoalChangeSummaryScreen.js'), 'utf8');
  expect(src).toContain('Nothing is saved yet. Check what will change, then save.');
  expect(src).toMatch(/<Button title="Save changes" onPress=\{handleSave\}/);
  expect(src.match(/commitGoalReview\(/g)).toHaveLength(1);
  // The planned pace is deficit framing, so it goes with the rest under a flag or calm mode.
  expect(src).toMatch(/const paceLine = review && !edFlagOpen && /);
});
