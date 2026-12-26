/**
 * B2 (best-practice audit): pressing the Nutrition tab again scrolls the diary to the top, the way the other tab roots
 * do. DiaryScreen hands its ScrollView ref to React Navigation's useScrollToTop.
 */
import fs from 'fs';
import path from 'path';

const src = fs.readFileSync(path.join(__dirname, '..', 'DiaryScreen.js'), 'utf8');

describe('DiaryScreen scroll to top on tab re-press (B2)', () => {
  test('useScrollToTop is imported and given the diary ScrollView ref', () => {
    expect(src).toMatch(/import \{[^}]*useScrollToTop[^}]*\} from '@react-navigation\/native'/);
    expect(src).toMatch(/const \{ scrollRef, [^}]*\} = useDragAutoScrollBridge\(\);\s*useScrollToTop\(scrollRef\);/);
    expect(src).toMatch(/<ScrollView\s+ref=\{scrollRef\}/);
  });
});
