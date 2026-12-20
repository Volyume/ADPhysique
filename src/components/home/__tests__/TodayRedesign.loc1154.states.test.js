/**
 * LOC-855 Q1, CEO ruling of 15 Dec on LOC-1154 (comment 0fb01abf): the coach brief is read from the "Latest review" row
 * and nowhere else on Today. With no completed Latest review row, or with no active plan, it is not shown on Today
 * (left out on purpose, R33, R232). Both states are pinned on the real Today body, with the brief present in the data.
 */
const React = require('react');
const { create, act } = require('react-test-renderer');

jest.mock('react-native-svg', () => {
  const R = require('react');
  const mk = (name) => (props) => R.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../../store/useAppStore', () => {
  const fn = (selector) => selector({ accessibility: { reduceMotion: true } });
  return { __esModule: true, default: fn };
});
jest.mock('../../../lib/database', () => ({}));
jest.mock('../../AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../../lib/telemetry/growth', () => ({ trackNow: jest.fn(), trackOncePerDay: jest.fn(), trackFeatureSeen: jest.fn() }));
jest.mock('../../../hooks/useCommunityMe', () => ({ __esModule: true, default: () => ({ me: {}, loading: false, error: null, refresh: jest.fn() }) }));
jest.mock('../../../navigation/navigateCrossTab', () => ({ navigateCrossTab: jest.fn(), openLiveWorkout: jest.fn() }));
const { navigateCrossTab } = require('../../../navigation/navigateCrossTab');
jest.mock('@react-native-community/netinfo', () => ({ __esModule: true, default: { addEventListener: () => () => {} } }));
jest.mock('../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

const TodayRedesign = require('../TodayRedesign').default;

const BRIEF = { headline: 'Ready for the week', body: 'ZZ-BRIEF-BODY-ZZ', lines: [] };
const base = (over = {}) => ({
  navigation: {}, route: {}, displayWorkout: { routine: { id: 'r1', name: 'Push day' } }, programmePosition: null, effectiveSessionCount: 5, exerciseCounts: { r1: 5 },
  readinessSummary: null, setShowBlockShape: jest.fn(), setShowChangeWorkout: jest.fn(), hasActiveWorkout: false,
  blockAwaitingDecision: false, currentMesoWeek: 1, weekComplete: false, planAllWorkouts: [{ id: 'r1', name: 'Push day' }], activePlan: { id: 'p1', name: 'Push Pull Legs' },
  recoveryLabel: null, circuitLine: null, isStartingWorkout: false, handleStartNextWorkout: jest.fn(), planHasNoSessions: false,
  coachBrief: BRIEF, dismissBrief: jest.fn(), initialLoading: false, startBlankSession: jest.fn(), user: { id: 'u1' },
  coachingSetUp: true, todayWeight: null, bwu: 'kg', recentWeights: [], userProfile: {}, firstReviewFacts: { edFlagOpen: false },
  savingWeight: false, handleLogWeight: jest.fn(), shownOfferKey: null, dismissHytOffer: jest.fn(), dismissCommunityIntro: jest.fn(),
  activationNudge: null, dismissActivationNudge: jest.fn(), evidencePanelItem: null, openFirstReviewSurface: jest.fn(),
  communityRowVisible: false, communityFriendsCount: 0, communityFollowingNone: false, communityInviteProfile: null,
  showPlateauBanner: false, plateauBanner: null, dismissPlateauBanner: jest.fn(), todayLineItem: null,
  latestCoachOutput: { weekStart: '2026-12-07' }, latestCoachDecisionComplete: true, lastSession: null, lastSessionParams: null,
  units: 'metric', remainingToday: null, energyUnit: 'kcal', loadFailed: false, retryLoad: jest.fn(),
  ...over,
});
const render = (v) => { let r; act(() => { r = create(React.createElement(TodayRedesign, { v })); }); return r; };
const text = (r) => JSON.stringify(r.toJSON());
const reviewRow = (r) => r.root.findAll((n) => n.props.testID === 'today-latest-review' && typeof n.props.onPress === 'function');

describe('Q1 states: the brief is reached only from a drawn "Latest review" row (CEO ruling 15 Dec)', () => {
  test('control: a completed review and an active plan draw the row, and the brief opens from it', () => {
    const r = render(base());
    expect(reviewRow(r).length).toBeGreaterThan(0);
    act(() => reviewRow(r)[0].props.onPress());
    expect(text(r)).toContain('ZZ-BRIEF-BODY-ZZ');
  });
  test('no completed Latest review row: no brief text on Today', () => {
    const r = render(base({ latestCoachDecisionComplete: false }));
    expect(text(r)).toContain('Start workout'); // the page drew; only the row and the brief are absent
    expect(reviewRow(r)).toHaveLength(0);
    expect(text(r)).not.toContain('ZZ-BRIEF-BODY-ZZ');
  });
  test('no active plan: no brief text on Today', () => {
    const r = render(base({ activePlan: null, displayWorkout: null }));
    expect(text(r)).toContain('Choose your plan');
    expect(text(r)).not.toContain('ZZ-BRIEF-BODY-ZZ');
    for (const row of reviewRow(r)) act(() => row.props.onPress());
    expect(text(r)).not.toContain('ZZ-BRIEF-BODY-ZZ');
  });
});

// Usability round one, R2-2 (2026-12-20): while coaching is paused, Today's Coaching section is ONE row, "Coaching is paused", that
// opens the Coach tab (where Resume is). No block status, review or check-in row stands beside it. Not paused: unchanged.
describe('R2-2: Today while coaching is paused', () => {
  test('paused: the Coaching section is one row, "Coaching is paused", with the plan-and-targets line', () => {
    const r = render(base({ coachingPaused: true, evidencePanelItem: { countdown: 'In 3 days' } }));
    expect(r.root.findAll((n) => n.props.testID === 'today-coaching').length).toBeGreaterThan(0);
    const t = text(r);
    expect(t).toContain('Coaching is paused');
    expect(t).toContain('Your plan and targets stay as they are.');
    expect(r.root.findAll((n) => n.props.testID === 'today-coaching-paused' && typeof n.props.onPress === 'function').length).toBeGreaterThan(0);
    // No other coaching rows: no block status, no review, no check-in.
    expect(r.root.findAll((n) => n.props.testID === 'today-coaching-block')).toHaveLength(0);
    expect(r.root.findAll((n) => n.props.testID === 'today-latest-review')).toHaveLength(0);
    expect(r.root.findAll((n) => n.props.testID === 'today-next-checkin')).toHaveLength(0);
  });

  test('paused: the row opens the Coach tab', () => {
    navigateCrossTab.mockClear();
    const r = render(base({ coachingPaused: true, evidencePanelItem: { countdown: 'In 3 days' } }));
    const rows = r.root.findAll((n) => n.props.testID === 'today-coaching-paused' && typeof n.props.onPress === 'function');
    act(() => rows[rows.length - 1].props.onPress());
    expect(navigateCrossTab).toHaveBeenCalledWith(expect.anything(), 'ProfileTab', 'You');
  });

  test('not paused: the section is unchanged (latest review and next check-in rows, no paused row)', () => {
    const r = render(base({ coachingPaused: false, evidencePanelItem: { countdown: 'In 3 days' } }));
    expect(text(r)).not.toContain('Coaching is paused');
    expect(r.root.findAll((n) => n.props.testID === 'today-latest-review').length).toBeGreaterThan(0);
    expect(r.root.findAll((n) => n.props.testID === 'today-next-checkin').length).toBeGreaterThan(0);
  });
});
