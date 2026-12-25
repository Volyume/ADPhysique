/**
 * previewCopy.js: the notifications shown to the person before the phone asks
 * for permission. Each is the title and body Volyume really sends: the rest
 * alert (restEnd.js), the morning weigh-in and the weekly check-in reminder
 * (scheduler.js). previewCopy.test.js fails if a sent string moves on without
 * this one. Words only: nothing here schedules anything.
 */
export const REST_PREVIEW = Object.freeze({ title: 'Rest done', body: 'Your next set is ready when you are.' });
export const MORNING_PREVIEW = Object.freeze({
  title: 'Good morning',
  body: "Whenever you're ready, hop on the scales and log today's weight.",
});
export const CHECKIN_PREVIEW = Object.freeze({
  title: 'How has your week gone?',
  body: 'A two-minute check-in is all it takes, and your coach uses it to plan your next week.',
});
