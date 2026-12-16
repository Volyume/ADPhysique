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
    expect(src).toMatch(/const scrollRef = useRef\(null\);\s*useScrollToTop\(scrollRef\);/);
    // F-168: the outer scroller is VirtualPage, which keeps the ScrollView calls on its ref.
    expect(src).toMatch(/<VirtualPage\s+ref=\{scrollRef\}/);
  });
});
