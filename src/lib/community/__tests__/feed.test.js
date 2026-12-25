/**
 * What this suite pins (blueprint sections 5.7, 6; SD-04, SD-09, SD-10;
 * product review 2026-09-06 finding 3, security review finding 9):
 *
 *  - every list RPC answers a WRAPPER object (`{posts, cursor}`,
 *    `{people, cursor}`, `{comments, cursor}`, `{activity, cursor}`), and
 *    the rows that leave this module are always arrays. Treating a
 *    wrapper as an array is silent: the inbox reads empty and the hub
 *    calls `.map` on an object;
 *  - the cursor carried onward is the SERVER's string. Rebuilding one
 *    from `created_at` is refused by `_community_cursor_parts` as
 *    `invalid_input`, so nothing here mints its own;
 *  - reading Discover never requires a Community profile (SD-04);
 *    `community_dimensions_me` is never called by Discover at all any
 *    more (F18 fix, fresh-eyes review of the Community client phases
 *    0-3: `myDimensions()` and the `joined`-gated branch that reached it
 *    were dead code -- the one real caller always paired
 *    `segment: 'discover'` with `joined: false`, the opposite of what
 *    the branch needed, so it and the function are both removed rather
 *    than kept unreachable);
 *  - a failing STORIES read is the only way Discover empties; nothing
 *    else it reads can fail any more;
 *  - `community_suggested_people` is never called by `loadHub` at all
 *    (spec 1.3, community-product-audit-2026-09-07 section 1.3): the hub
 *    never rendered `people`, so the read was removed rather than kept
 *    unrendered. The RPC and `suggestedPeople()` stay for compatibility;
 *    `hub.people` is simply always empty.
 *
 * Programme-sharing (publish/discover/search/adapt) was removed from
 * Community entirely (`docs/community-product-audit-2026-09-07/
 * 40-GAP-CLOSURE.md` §2): `loadHub`'s Discover half is posts only now.
 */

jest.mock('../transport', () => ({ callCommunity: jest.fn() }));
jest.mock('../profile', () => ({ currentUserId: () => 'u1' }));
jest.mock('../../dayKey', () => ({ localDayKey: jest.fn(() => '2026-09-10') }));
// Founder order 2026-09-22 (item 1, "wire the pushes"): reactToPost now
// calls notifyCommunityEvent, so it must be mocked here too -- the real
// notify.js reaches for invokeCommunityFunction, which the transport mock
// above does not export.
jest.mock('../notify', () => ({ notifyCommunityEvent: jest.fn() }));

const { callCommunity } = require('../transport');
const { notifyCommunityEvent } = require('../notify');
const {
  loadHub, loadFeed, listComments, clearCachedHub,
  loadHubSummary, loadDimensionRecent,
  createPost, setPostNote, reactToPost, hubCacheKey,
} = require('../feed');
const { loadActivity } = require('../activity');

function refusal(code) {
  const e = new Error(code);
  e.code = code;
  return e;
}

/** Answer each RPC by name, so a call that should never happen is loud. */
function server(map) {
  callCommunity.mockImplementation((name) => {
    if (!(name in map)) return Promise.reject(refusal('unexpected_rpc'));
    const value = map[name];
    return value instanceof Error ? Promise.reject(value) : Promise.resolve(value);
  });
}

const POST_PAGE = { posts: [{ post: { id: 'p1' } }], cursor: '2026-09-06T10:00:00.000000+00|p1' };

beforeEach(async () => {
  jest.clearAllMocks();
  // The hub caches per user, and an offline open is meant to fall back to
  // it. Each case starts from a cold cache so the assertion is about the
  // read, not about what a previous case left behind.
  await clearCachedHub('u1');
});

describe('the wrapper objects are unwrapped', () => {
  test('the feed answers rows and the server cursor, never the wrapper', async () => {
    server({ community_feed: POST_PAGE });
    const page = await loadFeed({});
    expect(page.posts).toEqual(POST_PAGE.posts);
    expect(page.cursor).toBe(POST_PAGE.cursor);
  });

  test('the activity inbox answers rows, not an empty list', async () => {
    server({ community_activity: { activity: [{ id: 'a1', kind: 'reaction' }], cursor: 'c1' } });
    const page = await loadActivity({});
    expect(page.activity).toHaveLength(1);
    expect(page.cursor).toBe('c1');
  });

  test('comments answer rows and the server cursor', async () => {
    server({ community_list_comments: { comments: [{ id: 'c1' }], cursor: 'k1' } });
    const page = await listComments('post', 'p1');
    expect(page.comments).toEqual([{ id: 'c1' }]);
    expect(page.cursor).toBe('k1');
  });

  test('a payload of the wrong shape leaves an array behind, never undefined', async () => {
    server({ community_feed: null });
    const page = await loadFeed({});
    expect(page.posts).toEqual([]);
    expect(page.cursor).toBeNull();
  });

  test('a cursor the server did not mint is never invented', async () => {
    server({ community_feed: { posts: [{ post: { id: 'p1', created_at: 12345 } }] } });
    const page = await loadFeed({});
    expect(page.cursor).toBeNull();
  });
});

describe('Discover without a Community profile (SD-04)', () => {
  test('the read that needs a profile is not made', async () => {
    server({
      community_discover_posts: POST_PAGE,
    });

    const hub = await loadHub('discover', {});

    const called = callCommunity.mock.calls.map(([name]) => name);
    expect(called).not.toContain('community_dimensions_me');
    expect(hub.posts).toEqual(POST_PAGE.posts);
    expect(hub.people).toEqual([]);
    expect(hub.dimensions).toEqual([]);
    expect(hub.error).toBeNull();
  });

  // F18 (fresh-eyes review): `community_dimensions_me` (`myDimensions()`)
  // is gone from this path entirely, not merely conditional on `joined`
  // -- the only real caller (`CommunityHubScreen.js`) always paired
  // `segment: 'discover'` with `joined: false`, so `loadHub('discover',
  // { joined: true })` was a combination nothing ever requested, and the
  // dead branch behind it is removed along with `myDimensions` itself.
  test('community_dimensions_me and community_suggested_people are never called by loadHub at all (spec 1.3)', async () => {
    server({
      community_discover_posts: POST_PAGE,
    });

    await loadHub('discover', {});

    const called = callCommunity.mock.calls.map(([name]) => name);
    expect(called).not.toContain('community_dimensions_me');
    expect(called).not.toContain('community_suggested_people');
  });

  test('the paging cursor is the stories cursor the server minted', async () => {
    server({
      community_discover_posts: POST_PAGE,
    });
    const hub = await loadHub('discover', {});
    expect(hub.cursor).toBe(POST_PAGE.cursor);
  });
});

describe('one failing section never empties Discover', () => {
  test('a refused stories read is a failure', async () => {
    server({
      community_discover_posts: refusal('offline'),
    });

    const hub = await loadHub('discover', {});

    expect(hub.error).toBe('offline');
    expect(hub.fromCache).toBe(false);
    expect(hub.posts).toEqual([]);
  });

  test('with something read earlier, offline shows that instead of nothing', async () => {
    server({
      community_discover_posts: POST_PAGE,
    });
    await loadHub('discover', {});

    server({
      community_discover_posts: refusal('offline'),
    });
    const hub = await loadHub('discover', {});

    expect(hub.fromCache).toBe(true);
    expect(hub.error).toBe('offline');
    expect(hub.posts).toEqual(POST_PAGE.posts);
  });
});

describe('paging Discover', () => {
  test('pages the stories only, and asks for nothing else again', async () => {
    server({ community_discover_posts: { posts: [{ post: { id: 'p2' } }], cursor: 'next' } });

    const page = await loadHub('discover', { cursor: 'c0' });

    expect(callCommunity.mock.calls.map(([name]) => name)).toEqual(['community_discover_posts']);
    expect(page.posts).toHaveLength(1);
    expect(page.cursor).toBe('next');
  });
});

describe('loadHubSummary (community_hub_summary)', () => {
  test('answers cohorts and groups, sending the same _today', async () => {
    server({
      community_hub_summary: {
        cohorts: [{ kind: 'gym', key: 'g1', label: 'PureGym Leeds', member_count: 4, trained_today_count: 1, sample: [] }],
        groups: [{ id: 'grp1', name: 'Leeds crew', access: 'invite', member_count: 3, trained_today_count: 1, sample: [] }],
      },
    });

    const summary = await loadHubSummary();

    expect(callCommunity).toHaveBeenCalledWith('community_hub_summary', { _today: '2026-09-10' });
    expect(summary.cohorts).toHaveLength(1);
    expect(summary.groups).toHaveLength(1);
  });

  test('a payload of the wrong shape leaves arrays behind, never undefined', async () => {
    server({ community_hub_summary: null });
    const summary = await loadHubSummary();
    expect(summary).toEqual({ cohorts: [], groups: [], trainingNow: null });
  });
});

// ─── Phase 3 (`docs/communities-revamp-2026-09-10/23-PHASE3-SPEC.md`
// section 2; `22-MIGRATION-170A-CONTRACT.md` Part B): createPost's three
// new trailing parameters, and the new community_post_set_note wrapper.
describe('addComment (SF1)', () => {
  test('answers the created comment id so the notify ref can be the comment', async () => {
    callCommunity.mockResolvedValueOnce({ id: 'c-1' });
    const out = await require('../feed').addComment('post', 'p-1', 'hi');
    expect(out.id).toBe('c-1');
  });
});

describe('createPost: auto, client_ref and group_ids', () => {
  test('a plain manual post still sends the original five parameters, with the new three defaulted', async () => {
    server({ community_create_post: { id: 'p1' } });
    await createPost({ kind: 'session', payload: { a: 1 }, visibility: 'public' });
    expect(callCommunity).toHaveBeenCalledWith('community_create_post', {
      _kind: 'session', _payload: { a: 1 }, _caption: null, _programme_id: null, _visibility: 'public',
      _auto: false, _client_ref: null, _group_ids: null,
    });
  });

  test('an auto item carries _auto, _client_ref and its visibility', async () => {
    server({ community_create_post: { id: 'p2' } });
    await createPost({
      kind: 'session', payload: {}, visibility: 'followers', auto: true, clientRef: 'w1',
    });
    expect(callCommunity).toHaveBeenCalledWith('community_create_post', expect.objectContaining({
      _auto: true, _client_ref: 'w1', _visibility: 'followers',
    }));
  });

  test('an empty group_ids array is sent as null, never an empty array', async () => {
    server({ community_create_post: { id: 'p3' } });
    await createPost({ kind: 'session', payload: {}, visibility: 'groups', groupIds: [] });
    expect(callCommunity).toHaveBeenCalledWith('community_create_post', expect.objectContaining({
      _group_ids: null,
    }));
  });

  test('set counts an older server refuses are dropped and the post goes once more', async () => {
    const payload = { exercises: ['Row'], exerciseSets: [{ id: null, sets: 3 }] };
    callCommunity.mockReset().mockRejectedValueOnce(refusal('invalid_input')).mockResolvedValueOnce({ id: 'p5' });
    await expect(createPost({ kind: 'session', payload, auto: true, clientRef: 'w1' })).resolves.toEqual({ id: 'p5' });
    expect(callCommunity.mock.calls.map((c) => c[1]._payload)).toEqual([payload, { exercises: ['Row'] }]);
    expect(callCommunity.mock.calls[1][1]).toMatchObject({ _auto: true, _client_ref: 'w1' });
  });

  test('any other refusal, or one without set counts, is not sent again', async () => {
    for (const [code, payload] of [['rate_limited', { exerciseSets: [] }], ['invalid_input', { exercises: ['Row'] }]]) {
      callCommunity.mockReset().mockRejectedValue(refusal(code));
      // eslint-disable-next-line no-await-in-loop
      await expect(createPost({ kind: 'session', payload })).rejects.toMatchObject({ code });
      expect(callCommunity).toHaveBeenCalledTimes(1);
    }
  });

  test('a real group_ids list travels through', async () => {
    server({ community_create_post: { id: 'p4' } });
    await createPost({ kind: 'session', payload: {}, visibility: 'groups', groupIds: ['g1', 'g2'] });
    expect(callCommunity).toHaveBeenCalledWith('community_create_post', expect.objectContaining({
      _group_ids: ['g1', 'g2'],
    }));
  });
});

describe('setPostNote (community_post_set_note)', () => {
  test('sends the post id and text', async () => {
    server({ community_post_set_note: { id: 'p1', caption: 'Great session' } });
    const out = await setPostNote('p1', 'Great session');
    expect(callCommunity).toHaveBeenCalledWith('community_post_set_note', {
      _post_id: 'p1', _text: 'Great session',
    });
    expect(out.caption).toBe('Great session');
  });

  test('an empty string clears the note as null, not an empty string', async () => {
    server({ community_post_set_note: { id: 'p1', caption: null } });
    await setPostNote('p1', '');
    expect(callCommunity).toHaveBeenCalledWith('community_post_set_note', { _post_id: 'p1', _text: null });
  });
});

describe('loadDimensionRecent (community_dimension_recent)', () => {
  // The live function (migrate_170) answers `{ rows, cursor }`.
  const LIVE = {
    rows: [{ post: { id: 'p1' }, author: { user_id: 'u2' }, my_reaction: true }],
    cursor: '2026-09-06T10:00:00.000000+00|p1',
  };

  test('sends the kind, key, cursor and limit, and reads the live rows as posts', async () => {
    server({ community_dimension_recent: LIVE });

    const page = await loadDimensionRecent('discipline', 'bodybuilding', { cursor: 'c0', limit: 10 });

    expect(callCommunity).toHaveBeenCalledWith('community_dimension_recent', {
      _kind: 'discipline', _key: 'bodybuilding', _cursor: 'c0', _limit: 10,
    });
    expect(page.posts).toEqual(LIVE.rows);
    expect(page.cursor).toBe(LIVE.cursor);
  });

  test('a `posts` wrapper is still accepted, and a row with no post is dropped', async () => {
    server({ community_dimension_recent: { posts: [{ post: { id: 'p2' } }, null, {}], cursor: null } });

    const page = await loadDimensionRecent('gym', 'g');

    expect(page.posts).toEqual([{ post: { id: 'p2' }, author: null, my_reaction: false }]);
  });

  test('cursor and limit default the same way every other paged reader here does', async () => {
    server({ community_dimension_recent: { rows: [], cursor: null } });

    await loadDimensionRecent('age_band', '25_34');

    expect(callCommunity).toHaveBeenCalledWith('community_dimension_recent', {
      _kind: 'age_band', _key: '25_34', _cursor: null, _limit: 20,
    });
  });
});

// Founder order 2026-09-22 (item 1, "wire the pushes"; audit A-01/Q5,
// B-01): reactToPost is centralised here as the ONE place every Respect
// surface's notify call lives (CommunityPostScreen, CommunityGroupScreen,
// CommunityDimensionScreen, CommunityProfileScreen and CommunityHubScreen
// all call this one wrapper), rather than repeated at each call site.
describe('reactToPost: notifying (founder order 2026-09-22, item 1)', () => {
  test('turning Respect on notifies reaction, target = the author, ref = the post', async () => {
    server({ community_react: {} });
    await reactToPost('p1', true, 'author1');
    expect(notifyCommunityEvent).toHaveBeenCalledTimes(1);
    expect(notifyCommunityEvent).toHaveBeenCalledWith('reaction', 'author1', 'p1');
    expect(callCommunity).toHaveBeenCalledWith('community_react', { _post_id: 'p1', _on: true });
  });

  test('turning Respect off never notifies', async () => {
    server({ community_react: {} });
    await reactToPost('p1', false, 'author1');
    expect(notifyCommunityEvent).not.toHaveBeenCalled();
  });

  test('no author id (e.g. a caller that has not loaded one) never notifies', async () => {
    server({ community_react: {} });
    await reactToPost('p1', true, null);
    expect(notifyCommunityEvent).not.toHaveBeenCalled();
  });

  test('a refused reaction never notifies', async () => {
    server({ community_react: refusal('blocked') });
    await expect(reactToPost('p1', true, 'author1')).rejects.toMatchObject({ code: 'blocked' });
    expect(notifyCommunityEvent).not.toHaveBeenCalled();
  });
});

// ─── migrate_190: feed scopes and sort (spec 2.2, lane 1B) ──────────────

function signatureError(kind) {
  const e = new Error(
    kind === 'PGRST202'
      ? 'Could not find the function public.community_feed(_cursor, _limit, _scope, _sort) in the schema cache'
      : 'function public.community_feed(text, integer, text, text) does not exist',
  );
  if (kind !== 'PGRST202') e.code = kind;
  return e;
}

describe('loadFeed sends the scope and the sort', () => {
  test('defaults are following and newest', async () => {
    server({ community_feed: POST_PAGE });
    await loadFeed({});
    expect(callCommunity).toHaveBeenCalledWith('community_feed', {
      _cursor: null, _limit: 20, _scope: 'following', _sort: 'newest',
    });
  });

  test('gym and respected are sent as given, with the cursor', async () => {
    server({ community_feed: POST_PAGE });
    await loadFeed({ cursor: '3|t|id', limit: 10, scope: 'gym', sort: 'respected' });
    expect(callCommunity).toHaveBeenCalledWith('community_feed', {
      _cursor: '3|t|id', _limit: 10, _scope: 'gym', _sort: 'respected',
    });
  });

  test('an unknown scope or sort is never sent to the server', async () => {
    server({ community_feed: POST_PAGE });
    await loadFeed({ scope: 'x', sort: 'y' });
    expect(callCommunity.mock.calls[0][1]).toMatchObject({ _scope: 'following', _sort: 'newest' });
  });
});

describe('signature tolerance (migrate_190 not applied)', () => {
  test.each(['PGRST202', '42883', 'PGRST203', '42725'])(
    'code %s: gym falls back to following and says fallback scope', async (code) => {
      let n = 0;
      callCommunity.mockImplementation((name, args) => {
        n += 1;
        if ('_scope' in args) return Promise.reject(signatureError(code));
        return Promise.resolve(POST_PAGE);
      });
      const page = await loadFeed({ scope: 'gym', cursor: 'c' });
      expect(n).toBe(2);
      expect(callCommunity.mock.calls[1]).toEqual(['community_feed', { _cursor: 'c', _limit: 20 }]);
      expect(page.fallback).toBe('scope');
      expect(page.posts).toEqual(POST_PAGE.posts);
    },
  );

  test('groups also reports scope; scope wins over sort', async () => {
    callCommunity.mockImplementation((n, a) => ('_scope' in a
      ? Promise.reject(signatureError('PGRST202')) : Promise.resolve(POST_PAGE)));
    const page = await loadFeed({ scope: 'groups', sort: 'respected' });
    expect(page.fallback).toBe('scope');
  });

  test('respected on following falls back to newest, drops the cursor, says sort', async () => {
    callCommunity.mockImplementation((n, a) => ('_scope' in a
      ? Promise.reject(signatureError('42883')) : Promise.resolve(POST_PAGE)));
    const page = await loadFeed({ sort: 'respected', cursor: '3|t|id' });
    expect(callCommunity.mock.calls[1][1]).toEqual({ _cursor: null, _limit: 20 });
    expect(page.fallback).toBe('sort');
  });

  test('plain following newest on an old server reports no fallback', async () => {
    callCommunity.mockImplementation((n, a) => ('_scope' in a
      ? Promise.reject(signatureError('PGRST202')) : Promise.resolve(POST_PAGE)));
    const page = await loadFeed({});
    expect(page.fallback).toBeUndefined();
  });

  test('any other error is thrown, not retried', async () => {
    server({ community_feed: refusal('offline') });
    await expect(loadFeed({ scope: 'gym' })).rejects.toMatchObject({ code: 'offline' });
    expect(callCommunity).toHaveBeenCalledTimes(1);
  });

  test('loadHub carries the fallback through', async () => {
    callCommunity.mockImplementation((n, a) => ('_scope' in a
      ? Promise.reject(signatureError('PGRST202')) : Promise.resolve(POST_PAGE)));
    const hub = await loadHub('gym', {});
    expect(hub.fallback).toBe('scope');
    expect(hub.posts).toEqual(POST_PAGE.posts);
    expect(hub.scope).toBe('gym');
  });
});

describe('the fallback page is cached under the effective key only (F5)', () => {
  test('a gym request that fell back never writes the gym key', async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    callCommunity.mockImplementation((n, a) => ('_scope' in a
      ? Promise.reject(signatureError('PGRST202')) : Promise.resolve(POST_PAGE)));
    await loadHub('gym', {});
    const keys = AsyncStorage.setItem.mock.calls.map((c) => c[0]);
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.some((k) => k.includes('gym'))).toBe(false);
  });
});

describe('discover maps to everyone', () => {
  test('both names read the same Discover RPC and report scope everyone', async () => {
    server({ community_discover_posts: POST_PAGE });
    const a = await loadHub('discover', {});
    const b = await loadHub('everyone', {});
    expect(a.scope).toBe('everyone');
    expect(b.scope).toBe('everyone');
    expect(a.segment).toBe('discover');
    expect(callCommunity.mock.calls.every(([n]) => n === 'community_discover_posts')).toBe(true);
  });

  test('everyone sorted by respected reads community_feed with the scope', async () => {
    server({ community_feed: POST_PAGE });
    await loadHub('everyone', { sort: 'respected' });
    expect(callCommunity).toHaveBeenCalledWith('community_feed', expect.objectContaining({
      _scope: 'everyone', _sort: 'respected',
    }));
  });
});

describe('the hub cache is keyed by scope and sort', () => {
  test('keys differ by scope and by sort; the default keeps the old key', () => {
    expect(hubCacheKey('u1')).toBe('@volyume_community_hub_u1');
    expect(hubCacheKey('u1', 'gym', 'newest')).not.toBe(hubCacheKey('u1', 'groups', 'newest'));
    expect(hubCacheKey('u1', 'gym', 'newest')).not.toBe(hubCacheKey('u1', 'gym', 'respected'));
    expect(hubCacheKey('u1', 'discover')).toBe(hubCacheKey('u1', 'everyone'));
  });

  test('an offline open shows the view it asked for, not another scope', async () => {
    server({ community_feed: POST_PAGE });
    await loadHub('gym', {});
    server({ community_feed: { posts: [{ post: { id: 'f' } }], cursor: null } });
    await loadHub('following', {});
    server({ community_feed: refusal('offline') });
    const gym = await loadHub('gym', {});
    expect(gym.fromCache).toBe(true);
    expect(gym.posts).toEqual(POST_PAGE.posts);
    const respected = await loadHub('gym', { sort: 'respected' });
    expect(respected.fromCache).toBe(false);
  });
});
