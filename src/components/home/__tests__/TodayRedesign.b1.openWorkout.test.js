/**
 * B1 (usability round one, 2026-12-20): Today names a workout left open, says when it started and how many sets
 * are in it, and never draws "Start workout" while the kill-recovery read is still pending.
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


describe('B1: the hero while a workout is open', () => {
  test('names the workout, says when it started and how many sets are logged, with Return to workout as the one primary', () => {
    const r = render(base({
      hasActiveWorkout: true,
      openWorkout: { title: 'Upper A', started: 'Started yesterday at 18:40', setsLine: '12 sets logged' },
    }));
    const t = text(r);
    expect(t).toContain('Upper A');
    expect(t).toContain('Started yesterday at 18:40');
    expect(t).toMatch(/12.sets logged/); // DesignText keeps a number with its unit
    expect(t).toContain('Return to workout');
    expect(t).not.toContain('Start workout');
  });

  test('while the restore is pending Today draws a skeleton, not "Start workout"', () => {
    const r = render(base({ restorePending: true }));
    expect(r.root.findAll((n) => n.props.testID === 'today-restore-pending').length).toBeGreaterThan(0);
    expect(text(r)).not.toContain('Start workout');
  });

  test('a saved workout that could not be read says so, offers Try again, and leaves Start workout', () => {
    const retrySavedWorkout = jest.fn();
    const r = render(base({ savedWorkoutUnread: true, retrySavedWorkout }));
    expect(text(r)).toContain('Could not load your workout in progress.');
    expect(text(r)).toContain('Start workout');
    const row = r.root.findAll((n) => n.props.testID === 'today-saved-workout-unread' && typeof n.props.onPress === 'function')[0];
    act(() => { row.props.onPress(); });
    expect(retrySavedWorkout).toHaveBeenCalled();
    expect(text(render(base({})))).not.toContain('Could not load your workout');
  });

  test('once the restore has settled with nothing open, Start workout is drawn', () => {
    const r = render(base({ restorePending: false }));
    expect(text(r)).toContain('Start workout');
  });
});

// lead ruling 2026-12-23: once a workout has been finished today the card says so, and the next one is secondary.
describe('after a workout was finished today', () => {
  const finished = { id: 'w1', routineName: 'Legs', startedAt: Date.now(), isCompleted: 1 };
  const startButton = (r) => r.root.findAll((n) => n.props.testID === 'today-start' && typeof n.props.onPress === 'function')[0];

  test('the card says "Done today" and starting the next workout is a secondary button', () => {
    const handleStartNextWorkout = jest.fn();
    const r = render(base({ lastSession: finished, handleStartNextWorkout }));
    const t = text(r);
    expect(t).toContain('Done today');
    expect(t).toContain('Next workout: Push day');
    expect(t).not.toContain('Start workout');
    expect(startButton(r).props.variant).toBe('secondary');
    act(() => { startButton(r).props.onPress(); });
    expect(handleStartNextWorkout).toHaveBeenCalledWith(false);
  });

  test('a workout from another day, or one picked from the options, keeps the ordinary Start card', () => {
    const older = { ...finished, startedAt: Date.now() - 2 * 86400000 };
    expect(text(render(base({ lastSession: older })))).toContain('Start workout');
    expect(text(render(base({ lastSession: finished, pickedAnother: true })))).toContain('Start workout');
  });
});
