/**
 * F-452: a quick-start person who taps "Start with a plan" lands on coaching
 * setup. With no line saying why, that read as an unexplained detour. The
 * button now passes reason 'start_with_plan' (route params only: nothing is
 * written, no default is invented) and the first setup step draws one calm
 * line from COACHING_SETUP_COPY. A person who opens setup any other way
 * (Coach tab, Today card) gets no extra line.
 */
const fs = require('fs');
const path = require('path');
const { COACHING_SETUP_COPY } = require('../../lib/coachingSetup');

const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');

describe('openCoachingSetup carries the reason', () => {
  const mockNavigateCrossTab = jest.fn();
  beforeEach(() => {
    jest.resetModules();
    mockNavigateCrossTab.mockClear();
    jest.doMock('../../navigation/navigateCrossTab', () => ({ navigateCrossTab: mockNavigateCrossTab }));
    jest.doMock('../../store/useAppStore', () => ({ __esModule: true, default: () => null }));
  });

  test('with a reason: coaching mode stays and the reason travels', () => {
    const { openCoachingSetup } = require('../../hooks/useCoachingSetUp');
    openCoachingSetup({}, { reason: 'start_with_plan' });
    expect(mockNavigateCrossTab).toHaveBeenCalledWith({}, 'ProfileTab', 'CoachingSetup', { mode: 'coaching', reason: 'start_with_plan' });
  });

  test('without a reason: the call is exactly what it was', () => {
    const { openCoachingSetup } = require('../../hooks/useCoachingSetUp');
    openCoachingSetup({});
    expect(mockNavigateCrossTab).toHaveBeenCalledWith({}, 'ProfileTab', 'CoachingSetup');
  });
});

describe('the setup screen says why, only for that reason', () => {
  const SRC = read('screens', 'ProOnboardingScreen.js');

  test('the line is drawn from the copy table, in coaching mode, for start_with_plan only', () => {
    expect(SRC).toMatch(/coachingMode && route\?\.params\?\.reason === 'start_with_plan'/);
    expect(SRC).toContain('{COACHING_SETUP_COPY.startWithPlanReason}');
  });

  test('the copy is plain British English with no em dash and no blame', () => {
    const line = COACHING_SETUP_COPY.startWithPlanReason;
    expect(line).toMatch(/training goal/);
    expect(line).not.toMatch(/—/);
    expect(line).not.toMatch(/\b(must|failed|error|wrong)\b/i);
  });
});
