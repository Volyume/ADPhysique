/**
 * Settings, Coaching: the pregnancy or after-birth answer and the medicine answer (founder rulings, 24 Dec 2026). Nothing is
 * stored until Save, the statement comes first, and taking the pregnancy answer back moves the goal to maintenance before the hold lifts.
 */
import renderer, { act } from 'react-test-renderer';

const mockAlert = jest.fn();
const mockOrder = [];
const mockSaveGoalPhase = jest.fn(async () => { mockOrder.push('goal'); });
const mockToast = { show: jest.fn() };
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@react-navigation/native', () => ({ useFocusEffect: () => {}, useNavigation: () => ({ navigate: () => {} }), useRoute: () => ({}) }));
jest.mock('../../components/AppAlert', () => ({ appAlert: (...a) => mockAlert(...a) }));
jest.mock('../../components/Toast', () => ({ __esModule: true, useToast: () => mockToast, default: () => null }));
jest.mock('../../lib/goalPhaseSave', () => ({ saveGoalPhase: (...a) => mockSaveGoalPhase(...a), currentProteinApproach: async () => 'optimised' }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), light: jest.fn(), success: jest.fn(), warning: jest.fn() }));
jest.mock('../../lib/database', () => ({ getUserBodyProfile: async () => null }));
jest.mock('../../lib/energyChoiceEnforce', () => ({ enforceEnergyChoice: jest.fn(), noteTargetInputsChanged: jest.fn() }));
jest.mock('../../lib/notifications/scheduler', () => ({ relayWeighInFromPrefs: jest.fn(async () => {}) }));
jest.mock('../../lib/sync', () => ({ setUserPref: jest.fn(), deleteUserPref: jest.fn() }));
jest.mock('../../lib/community/calmSync', () => ({ afterCalmModeChange: jest.fn() }));
jest.mock('../../components/SettingsPrimitives', () => {
  const React = require('react');
  return {
    SettingsPage: ({ children }) => React.createElement('page', null, children), SectionHeader: () => null,
    SettingRow: ({ label, rightElement: right }) => React.createElement('row', { label }, right), settingsStyles: {}, useSettingsStyles: () => ({}),
  };
});
jest.mock('../../components/ChipRow', () => 'chip-row');
jest.mock('../../components/Switch', () => 'app-switch');

const useAppStore = require('../../store/useAppStore').default;
const { BODY_ANSWER_COPY: COPY } = require('../../lib/bodyAnswers');
const SettingsCoachingScreen = require('../SettingsCoachingScreen').default;

const PROFILE = { sex: 'female', trainingPhase: 'cut', goalPhase: 'mild_cut', phaseStartedAt: 5 };
const saveLocalProfile = jest.fn(async (_id, p) => { mockOrder.push('answer'); useAppStore.setState({ userProfile: p }); });
let tree;
const mount = async (profile) => {
  useAppStore.setState({ user: { id: 'u1' }, userProfile: profile, saveLocalProfile });
  await act(async () => { tree = renderer.create(<SettingsCoachingScreen navigation={{ navigate() {}, goBack() {} }} />); });
};
const pick = (v) => act(async () => { tree.root.findAll((n) => n.type === 'chip-row' && n.props.accessibilityLabel === COPY.pregnancyLabel)[0].props.onChange(v); });
const medicine = () => tree.root.findAll((n) => n.type === 'app-switch' && n.props.accessibilityLabel === COPY.medicineLabel)[0];
const press = (label) => act(async () => { await mockAlert.mock.calls.at(-1)[2].find((b) => b.text === label).onPress?.(); for (let i = 0; i < 10; i += 1) await Promise.resolve(); });

beforeEach(() => { jest.clearAllMocks(); mockOrder.length = 0; });
afterEach(() => act(() => tree.unmount()));

test('an answer is stored only on Save, after the statement', async () => {
  await mount(PROFILE);
  await pick('pregnant');
  expect(mockAlert.mock.calls[0].slice(0, 2)).toEqual([COPY.saveTitle, COPY.saveBody]);
  expect(mockAlert.mock.calls[0][2].map((b) => b.text)).toEqual(['Cancel', 'Save']);
  await press('Cancel');
  expect(saveLocalProfile).not.toHaveBeenCalled();
  await press('Save');
  expect(useAppStore.getState().userProfile).toMatchObject({ pregnancyAnswer: 'pregnant', trainingPhase: 'cut' });
  await act(async () => { medicine().props.onValueChange(true); });
  expect(useAppStore.getState().userProfile).not.toHaveProperty('weightLossMedicine');
  await press('Save');
  expect(useAppStore.getState().userProfile.weightLossMedicine).toBe(true);
  expect(mockSaveGoalPhase).not.toHaveBeenCalled();
});

test('Neither takes the stored answer away, after the goal has gone to maintenance', async () => {
  await mount({ ...PROFILE, pregnancyAnswer: 'postnatal', pregnancyAnswerAt: 10 });
  await pick('none');
  expect(mockAlert.mock.calls[0].slice(0, 2)).toEqual([COPY.clearTitle, `${COPY.clearBody} ${COPY.liftBody}`]);
  expect(saveLocalProfile).not.toHaveBeenCalled();
  await press('Save');
  expect(mockOrder).toEqual(['goal', 'answer']);
  expect(mockSaveGoalPhase.mock.calls[0][0].selectedPhase).toBe('maintain');
  expect(useAppStore.getState().userProfile).not.toHaveProperty('pregnancyAnswer');
  expect(useAppStore.getState().userProfile.trainingPhase).toBe('maintain');
});

test('when the goal cannot be saved the answer stays, and says so', async () => {
  await mount({ ...PROFILE, pregnancyAnswer: 'pregnant', pregnancyAnswerAt: 10 });
  mockSaveGoalPhase.mockRejectedValueOnce(new Error('db'));
  await pick('none');
  await press('Save');
  expect(useAppStore.getState().userProfile.pregnancyAnswer).toBe('pregnant');
  expect(mockToast.show).toHaveBeenCalledWith(COPY.notSaved, { variant: 'error' });
});

test('with no profile read there is nothing to answer on', async () => {
  await mount(null);
  expect(tree.root.findAll((n) => n.type === 'chip-row' && n.props.accessibilityLabel === COPY.pregnancyLabel)).toHaveLength(0);
  expect(medicine().props.disabled).toBe(true);
});

// A pause starts only from a tap on the control that names it: arriving at the page, however, pauses nothing.
test('arriving at the pause section pauses nothing', async () => {
  useAppStore.setState({ user: { id: 'u1' }, userProfile: { ...PROFILE, firstName: 'Alex' }, saveLocalProfile });
  await act(async () => {
    tree = renderer.create(<SettingsCoachingScreen navigation={{ navigate() {}, goBack() {} }} route={{ params: { section: 'pause', pauseNow: true } }} />);
  });
  await act(async () => { for (let i = 0; i < 10; i += 1) await Promise.resolve(); });
  expect(saveLocalProfile).not.toHaveBeenCalled();
});
