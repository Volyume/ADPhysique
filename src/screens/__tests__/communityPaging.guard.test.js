/**
 * Community list paging: a next page that fails keeps the cursor, so the list
 * can carry on after a dropped connection instead of ending early; and the
 * comments ask for one page at a time, so no page is added twice.
 */
const fs = require('fs');
const path = require('path');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', `${name}.js`), 'utf8');

test.each([
  'CommunityActivityScreen', 'CommunityBoardScreen', 'CommunityConnectionsScreen', 'CommunityFollowersScreen',
  'CommunityGroupMembersScreen', 'CommunityPeopleListScreen', 'CommunityGroupScreen',
])('%s keeps its cursor when a next page fails', (name) => {
  const src = read(name);
  const at = src.indexOf('const onEndReached = useCallback');
  const failed = /catch \(_e\) \{([\s\S]*?)\} finally/.exec(src.slice(at));
  expect(failed).not.toBeNull();
  expect(failed[1]).not.toContain('setCursor');
});

test('the post comments fetch one page at a time', () => {
  const src = read('CommunityPostScreen');
  const body = src.slice(src.indexOf('const loadMoreComments'), src.indexOf('}, [cursor, id]);'));
  expect(body).toContain('moreBusyRef.current) return;');
  expect(body).toMatch(/finally \{\s*moreBusyRef\.current = false;/);
});
