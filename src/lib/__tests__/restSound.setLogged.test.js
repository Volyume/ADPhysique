/**
 * restSound.playSetLoggedSound (logger enhancements, stage 1): the set-logged
 * sound is OFF by default, plays only when the stored switch is exactly true,
 * is quiet, never throws, and the audio mode mixes with / ducks the user's
 * music instead of stopping it.
 */
const mockReplay = jest.fn(async () => {});
const mockCreate = jest.fn(async () => ({ sound: { replayAsync: mockReplay, unloadAsync: jest.fn(async () => {}) } }));
const mockSetMode = jest.fn(async () => {});
jest.mock('expo-av', () => ({
  Audio: { Sound: { createAsync: (...a) => mockCreate(...a) }, setAudioModeAsync: (...a) => mockSetMode(...a) },
  InterruptionModeIOS: { MixWithOthers: 0, DoNotMix: 1, DuckOthers: 2 },
  InterruptionModeAndroid: { DoNotMix: 1, DuckOthers: 2 },
}));

let mockState = {};
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: { getState: () => mockState },
}));

const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

describe('set-logged sound', () => {
  let playSetLoggedSound;
  let unloadRestBeeps;
  beforeEach(async () => {
    jest.resetModules();
    mockReplay.mockClear();
    mockCreate.mockClear();
    mockSetMode.mockClear();
    mockState = {};
    ({ playSetLoggedSound, unloadRestBeeps } = require('../restSound'));
    await unloadRestBeeps();
  });

  test('the store default is off', () => {
    expect(require('fs').readFileSync(require('path').resolve(__dirname, '../../store/useAppStore.js'), 'utf8'))
      .toMatch(/setCompleteSoundEnabled: false,/);
  });

  test('silent when the switch is off, absent, or the store cannot be read', async () => {
    playSetLoggedSound();
    mockState = { setCompleteSoundEnabled: false };
    playSetLoggedSound();
    mockState = { setCompleteSoundEnabled: 'yes' };
    playSetLoggedSound();
    await flush();
    expect(mockReplay).not.toHaveBeenCalled();
    expect(mockSetMode).not.toHaveBeenCalled();
  });

  test('plays once, quietly, when switched on', async () => {
    mockState = { setCompleteSoundEnabled: true };
    playSetLoggedSound();
    await flush();
    expect(mockReplay).toHaveBeenCalledTimes(1);
    expect(mockReplay.mock.calls[0][0].volume).toBeLessThan(0.6);
  });

  test('letting the sounds go waits for ones still loading, and lets every one go', async () => {
    const { preloadRestBeeps } = require('../restSound');
    const unload = jest.fn(async () => {});
    mockCreate.mockImplementation(async () => ({ sound: { replayAsync: mockReplay, unloadAsync: unload } }));
    preloadRestBeeps();
    await unloadRestBeeps();
    expect(mockCreate.mock.calls.length).toBeGreaterThan(0);
    expect(unload).toHaveBeenCalledTimes(mockCreate.mock.calls.length);
  });

  test('a failing player never throws into logging', async () => {
    mockState = { setCompleteSoundEnabled: true };
    mockReplay.mockRejectedValueOnce(new Error('busy'));
    expect(() => playSetLoggedSound()).not.toThrow();
    await flush();
  });

  test('the audio mode mixes on iOS and ducks on Android, never "do not mix"', async () => {
    mockState = { setCompleteSoundEnabled: true };
    playSetLoggedSound();
    await flush();
    expect(mockSetMode).toHaveBeenCalledTimes(1);
    const mode = mockSetMode.mock.calls[0][0];
    expect(mode.interruptionModeIOS).toBe(0); // MixWithOthers
    expect(mode.interruptionModeAndroid).toBe(2); // DuckOthers
    expect(mode.shouldDuckAndroid).toBe(true);
  });
});
