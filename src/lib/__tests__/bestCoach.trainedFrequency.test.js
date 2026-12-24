/** Best coach 2.4 (D270), the missed session of 2.3 (D269), and 2.9 (D271). Observations and an offer: nothing changes a plan. */
import { trainedFrequency, frequencyLine } from '../bestCoach/trainedFrequency';
import { recoveryLink, recoveryLinkLine } from '../bestCoach/sixCheckins';

test('the offer opens Adjust training plan in the Train tab, on the days offered', () => {
  const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../screens/CoachOutputScreen.js'), 'utf8');
  expect(src).toContain("navigateCrossTab(navigation, 'PlansTab', 'PlanUpdate', { days: planReads.frequency.days })");
});

const plan = (n) => ['Push', 'Pull', 'Legs', 'Upper', 'Lower'].slice(0, n).map((name) => ({ id: name, name }));

describe('2.4 the plan at the frequency actually trained', () => {
  const three = ['Push', 'Pull', 'Legs'];
  test('three sessions a week on a five-day plan offers three days', () => {
    const read = trainedFrequency({ weeks: [three, three, ['Push', 'Pull'], three], routines: plan(5) });
    expect(read).toEqual({ kind: 'frequency', days: 3, planned: 5 });
    expect(frequencyLine(read)).toMatchObject({
      title: 'You have trained 3 times a week for the last month on a 5-day plan.', action: 'See a 3-day plan',
    });
  });
  test.each([
    ['a restriction shaped the weeks', { restricted: true }],
    ['two weeks were time off', { weeks: [three, three, [], []] }],
    ['only two weeks were short', { weeks: [three, three, plan(5).map((r) => r.id), plan(5).map((r) => r.id)] }],
    ['other workouts were done instead', { weeks: Array(4).fill(['x', 'y']) }],
  ])('no offer when %s', (_n, over) => {
    expect(trainedFrequency({ weeks: Array(4).fill(three), routines: plan(5), ...over })).toBeNull();
  });
  test('three of four sessions is not a plan that is too big', () => {
    expect(trainedFrequency({ weeks: [['Push', 'Pull', 'Legs'], ['Push', 'Pull', 'Upper'], ['Push', 'Legs', 'Upper'], ['Pull', 'Legs', 'Upper']], routines: plan(4) })).toBeNull();
  });
  test('the same session missed three weeks of four is named, without blame', () => {
    const read = trainedFrequency({ weeks: [three, three, three, plan(4).map((r) => r.id)], routines: plan(4) });
    expect(read).toEqual({ kind: 'missed_session', name: 'Upper', missed: 3 });
    expect(frequencyLine(read)).toEqual({ title: 'Upper has been missed 3 weeks out of the last 4.', sub: 'Doing it first in the week makes it easier to fit in.', action: null });
  });
});

describe('2.9 six check-ins read together', () => {
  const row = (sleepHours, prs, over = {}) => ({ sleepHours, energyScore: 3, trainingPerformance: 'hit', prs, ...over });
  const good = row(7.5, 2);
  const short = row(6, 0);
  test('an exact match is said as "looks like"', () => {
    const link = recoveryLink([short, good, short, good, short, good]);
    expect(link).toEqual({ cause: 'sleep', weeks: 3 });
    expect(recoveryLinkLine(link)).toMatch(/It looks like sleep is the limit here/);
  });
  test('low energy is read when sleep does not match', () => {
    const low = row(7.5, 2, { energyScore: 2, trainingPerformance: 'struggled' });
    expect(recoveryLink([low, good, low, good, low, good])).toEqual({ cause: 'energy', weeks: 3 });
  });
  test.each([
    ['one weak week with good sleep', [short, row(7.5, 0), short, good, short, good]],
    ['one short week that went well', [short, row(6, 3), short, good, short, good]],
    ['five check-ins', [short, good, short, good, short]],
    ['a week with no training answer', [short, good, short, good, short, row(7.5, 2, { trainingPerformance: null })]],
    ['a week with no sleep answer', [short, good, short, good, short, row(null, 2)]],
  ])('%s says nothing', (_n, rows) => { expect(recoveryLink(rows)).toBeNull(); });
});
