/**
 * Source pins for Community defects fixed 2026-12-22, each written to fail on
 * the old code: a group creator must be able to leave and delete (migrate_209),
 * group search must refresh as groups, a failed blocked-list read must never
 * say "nobody", Connections has its own door, "My groups" needs a group, a
 * reported group message is named, a profile pages past 20 posts, and a post
 * link is offered only for a post the web page will show.
 */

const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const SQL = read('../supabase/migrate_209_community_group_creator_nullable.sql');

describe('migrate_209', () => {
  test('the creator link is nullable and set to NULL on delete, never RESTRICT', () => {
    expect(SQL).toMatch(/ALTER COLUMN created_by DROP NOT NULL/);
    expect(SQL).toMatch(/DROP CONSTRAINT IF EXISTS community_groups_created_by_fkey/);
    expect(SQL).toMatch(/FOREIGN KEY \(created_by\) REFERENCES public\.community_profiles\(user_id\) ON DELETE SET NULL/);
  });

  test('community_report is 191 plus only the marked lines', () => {
    const body = (sql) => sql.slice(
      sql.indexOf('CREATE OR REPLACE FUNCTION public.community_report('),
      sql.indexOf('GRANT EXECUTE ON FUNCTION public.community_report('),
    );
    const before = body(read('../supabase/migrate_191_community_stage3_presence_groups_challenges.sql'))
      .split('\n').filter((l) => !l.includes("IF v_owner IS NULL THEN RAISE"));
    const after = body(SQL).split('\n').filter((l) => !l.includes('migrate_209'));
    expect(after).toEqual(before);
  });

  test('older posts apply the same block and visibility tests as the profile read', () => {
    const fn = SQL.slice(SQL.indexOf('FUNCTION public.community_profile_posts('));
    for (const test of ['_community_is_blocked(v_uid, v_target)', "status <> 'suspended'",
      '_community_can_view(v_uid, v_target)', "p.status = 'visible'", "p.visibility = 'followers'",
      "p.visibility = 'groups'", 'REVOKE ALL ON FUNCTION public.community_profile_posts(uuid, uuid) FROM PUBLIC, anon']) {
      expect(fn).toContain(test);
    }
  });
});

describe('client', () => {
  test('pull to refresh keeps the search mode', () => {
    expect(read('screens/CommunitySearchScreen.js')).toContain('await run(query, mode)');
  });

  test('"nobody blocked" is said only after a read succeeded', () => {
    const src = read('screens/CommunityPrivacyScreen.js');
    for (const list of ['blocked', 'muted']) {
      expect(src).toContain(`listsState === 'ok' && !lists.${list}.length`);
      expect(src).toContain(`Your ${list} list could not be loaded.`);
    }
    expect(src).toContain("disabled: value === 'groups' && !hasGroups");
  });

  test('Connections has its own row, and group messages have a label', () => {
    expect(read('screens/CommunityHubScreen.js')).toContain("navigation.navigate('CommunityConnections')");
    expect(read('screens/CommunityModerationScreen.js')).toContain("group_message: 'Group message'");
  });

  test('a profile pages its posts and its follow lists', () => {
    const src = read('screens/CommunityProfileScreen.js');
    expect(src).toContain('onEndReached={morePosts}');
    expect(src).toContain('loadProfilePosts(card.user_id, oldest)');
    expect(src).toContain('cursor: followsCursor');
  });

  test('a post link is offered only for a public post by a public profile', () => {
    const src = read('screens/CommunityPostScreen.js');
    expect(src).toContain("post?.visibility === 'public' && author?.visibility === 'public'");
    expect(src).toContain('postUrl={postUrl}');
    expect(read('components/community/ProfileMenuSheet.js')).toContain("label: 'Share post'");
  });

  test('the sharing sentence never claims automatic posting on an unconfirmed phone', () => {
    const { sessionsSharingSentence } = require('../lib/community/trainingProfile');
    expect(sessionsSharingSentence(true, 'everyone', { automatic: false }))
      .toMatch(/not posted on their own/);
  });
});
