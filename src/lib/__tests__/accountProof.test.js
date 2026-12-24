const mockAlert = jest.fn();
const mockGetUser = jest.fn();
const mockResend = jest.fn();
let mockUser = null;
jest.mock('../../components/AppAlert', () => ({ appAlert: (...a) => mockAlert(...a) }));
jest.mock('../supabase', () => ({ getCurrentUser: () => mockGetUser(), resendSignupEmail: (e) => mockResend(e) }));
jest.mock('../errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: { getState: () => ({ user: mockUser }) } }));

const { isEmailUnconfirmed, mayPostYet, readEmailUnconfirmed, sendConfirmEmail } = require('../accountProof');

const emailAccount = { id: 'u1', email: 'rowan@example.test', app_metadata: { provider: 'email', providers: ['email'] } };
const confirmed = { ...emailAccount, email_confirmed_at: '2026-12-24T10:00:00Z' };
beforeEach(() => { jest.clearAllMocks(); mockUser = emailAccount; });

test('only an email account whose link was never opened is unconfirmed', () => {
  expect(isEmailUnconfirmed(emailAccount)).toBe(true);
  expect(isEmailUnconfirmed(confirmed)).toBe(false);
  expect(isEmailUnconfirmed({ app_metadata: { provider: 'google', providers: ['google'] } })).toBe(false);
  expect(isEmailUnconfirmed({ app_metadata: { provider: 'email', providers: ['email', 'apple'] } })).toBe(false);
  expect(isEmailUnconfirmed({ id: 'u1' })).toBe(false); // methods not known
  expect(isEmailUnconfirmed(null)).toBe(false);
});

test('the server is asked first; offline falls back to the signed-in user', async () => {
  mockGetUser.mockResolvedValueOnce(confirmed); // opened on another device
  expect(await readEmailUnconfirmed()).toBe(false);
  mockGetUser.mockRejectedValueOnce(new Error('Network request failed'));
  expect(await readEmailUnconfirmed()).toBe(true);
});

test('posting: a confirmed account goes straight through, an unconfirmed one is told why and offered the link', async () => {
  const notify = jest.fn();
  mockGetUser.mockResolvedValueOnce(confirmed);
  expect(await mayPostYet(notify)).toBe(true);
  expect(mockAlert).not.toHaveBeenCalled();

  mockGetUser.mockResolvedValueOnce(emailAccount);
  expect(await mayPostYet(notify)).toBe(false);
  const [title, body, buttons] = mockAlert.mock.calls[0];
  expect(title).toBe('Confirm your email first');
  expect(body).toContain('rowan@example.test');
  expect(buttons.map((b) => b.text)).toEqual(['Not now', 'Send the link']);
  mockResend.mockResolvedValueOnce({ data: {}, error: null });
  buttons[1].onPress();
  await new Promise((r) => { setImmediate(r); });
  expect(mockResend).toHaveBeenCalledWith('rowan@example.test');
  expect(notify).toHaveBeenCalledWith(expect.stringMatching(/^Link sent to rowan@example\.test/), { variant: 'success' });
});

test('a failed resend says so in plain words and never throws', async () => {
  mockResend.mockRejectedValueOnce(new Error('Network request failed'));
  expect((await sendConfirmEmail('a@b.c')).variant).toBe('error');
  mockResend.mockResolvedValueOnce({ error: { message: 'email rate limit exceeded' } });
  expect((await sendConfirmEmail('a@b.c')).text).toMatch(/Wait a minute/);
});
