/**
 * Pins the order of the finish's duration-correction prompt (logger enhancements,
 * review fix): the workout is saved with its recorded duration BEFORE the sheet is
 * shown, a chosen correction is a later update that moves the end with the length
 * (startedAt + minutes * 60000, as sessionCorrection does), and dismissing the
 * sheet keeps the recorded duration. Source-level, like the other finish guards.
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.resolve(__dirname, '..', 'ActiveWorkoutScreen.js'), 'utf8').replace(/\r\n/g, '\n');
const sheet = fs.readFileSync(path.resolve(__dirname, '..', '..', 'components', 'DurationCorrectionSheet.js'), 'utf8');

describe('finish: duration prompt comes after the save', () => {
  const save = SRC.indexOf('await updateWorkout(activeWorkout.id, workoutUpdate);');
  const finishSave = SRC.indexOf('finishWorkoutWithSessionResolution(\n          activeWorkout.id, workoutUpdate');
  const show = SRC.indexOf('setDurationOffer(durationOfferToShow);');

  test('the offer is only computed before the save, never awaited there', () => {
    expect(save).toBeGreaterThan(-1);
    expect(finishSave).toBeGreaterThan(-1);
    expect(show).toBeGreaterThan(save);
    expect(show).toBeGreaterThan(finishSave);
    expect(SRC.indexOf('durationChoiceRef.current = resolve;')).toBe(SRC.lastIndexOf('durationChoiceRef.current = resolve;'));
  });

  test('a chosen correction is written as an update with an agreeing end time', () => {
    expect(SRC).toContain('correction.endedAt = startMs + minutes * 60000;');
    expect(SRC).toContain('await updateWorkout(activeWorkout.id, correction);');
    expect(SRC.indexOf('await updateWorkout(activeWorkout.id, correction);')).toBeGreaterThan(show);
  });

  test('keeping the recorded length writes nothing, and the sheet always clears', () => {
    expect(SRC).toContain('minutes !== durationOfferToShow.recordedMinutes');
    expect(SRC).toContain('durationChoiceRef.current = null;\n          setDurationOffer(null);');
  });

  test('closing the sheet answers with the recorded length so the finish never waits on it', () => {
    expect(sheet).toContain('onClose={() => onChoose(recordedMinutes)}');
  });
});
