/**
 * The report file on the phone (lead brief 2026-12-24): it holds injuries and weights, so it must not outlive its use.
 * iOS answers when the share is over, so the file goes at once; Android answers while the receiving app may still be
 * reading, so there it stays until the next report or sign-out (fullExportClear.test.js).
 */
import { Platform } from 'react-native';
import { regionOfLocale, reportPageSize, A4, US_LETTER } from '../reportPageSize';

const mockCalls = [];
const mockPrint = jest.fn(async () => ({ uri: 'file:///cache/Print/x.pdf' }));
jest.mock('expo-print', () => ({ printToFileAsync: (...a) => mockPrint(...a) }));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: async (uri) => { mockCalls.push(['share', uri]); },
}));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  readDirectoryAsync: async (dir) => (dir.endsWith('Print/') ? ['interrupted.pdf'] : ['volyume_coach_report_2026-01-02.pdf', 'someone_elses.pdf']),
  deleteAsync: async (uri) => { mockCalls.push(['delete', uri]); },
  moveAsync: async ({ to }) => { mockCalls.push(['move', to]); },
}));
jest.mock('../database', () => new Proxy({ __esModule: true }, {
  get: (t, k) => (k in t ? t[k] : async () => (k === 'getNutritionTargets' ? { goal: 'mild_cut', targetKcal: 2000, phase: 'Lose weight (steady)' } : null)),
  has: () => true,
}));

const { exportCoachReportPdf } = require('../coachReport');
const os = Platform.OS;
beforeEach(() => { mockCalls.length = 0; mockPrint.mockClear(); });
afterEach(() => { Platform.OS = os; });

test('iOS: the report is deleted once the share sheet has closed', async () => {
  Platform.OS = 'ios';
  const { fileUri } = await exportCoachReportPdf({ userId: 'u1' });
  expect(fileUri).toMatch(/volyume_coach_report_[\d-]+\.pdf$/);
  expect(mockCalls.slice(-2)).toEqual([['share', fileUri], ['delete', fileUri]]);
});

test('Android: it is not pulled from under the app it was sent to; an earlier report and an interrupted one go first', async () => {
  Platform.OS = 'android';
  const { fileUri } = await exportCoachReportPdf({ userId: 'u1' });
  expect(mockCalls).toEqual([
    ['delete', 'file:///cache/Print/interrupted.pdf'],
    ['delete', 'file:///cache/volyume_coach_report_2026-01-02.pdf'], ['move', fileUri], ['share', fileUri],
  ]);
});

test('the printer is given a paper size, never left on its US Letter default', async () => {
  await exportCoachReportPdf({ userId: 'u1' });
  expect(mockPrint.mock.calls[0][0]).toMatchObject(reportPageSize());
});

describe('reportPageSize', () => {
  test.each(['en-US', 'en-CA', 'fr_CA', 'es-MX', 'es-Latn-MX', 'en-us', 'en-US-u-ca-gregory'])('%s prints on Letter', (l) => {
    expect(reportPageSize(l)).toEqual(US_LETTER);
  });
  test.each(['en-GB', 'en', 'de-DE', 'es-419', 'zh-Hant-TW', 'en-GB-u-ca-gregory', 'en-u-ca-gregory', '', null, undefined, 7])('%s prints on A4', (l) => {
    if (l !== undefined) expect(reportPageSize(l)).toEqual({ width: 595, height: 842 });
    expect(A4).toEqual({ width: 595, height: 842 });
  });
  test('an extension value is never read as a region', () => {
    expect(regionOfLocale('en-u-ca-gregory')).toBeNull();
  });
});
