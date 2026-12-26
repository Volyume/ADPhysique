/**
 * migrate_216 (set counts on workout posts) and migrate_217 (profile photos),
 * owner rulings of 2026-12-25. Both files re-issue live functions in full, and a
 * re-issue that drifts from its source changes behaviour nobody asked for, so
 * each body is compared with the file it was copied from: with the marked lines
 * taken out it must be the same text. The storage rules are pinned as written;
 * they were also exercised on the local stack through the Storage API.
 */
const fs = require('fs');
const path = require('path');
const { POST_PAYLOAD_KEYS } = require('../lib/community/validation');
const { MODERATION_ACTIONS } = require('../lib/community/moderation');

const ROOT = path.resolve(__dirname, '../..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const migration = (n) => read(`supabase/${fs.readdirSync(path.join(ROOT, 'supabase')).find((f) => f.startsWith(`migrate_${n}_`))}`);
const M216 = migration(216);
const M217 = migration(217);
const M218 = migration(218);
const { COMMUNITY_RULES_VERSION } = require('../lib/community/limits');
const code = (sql) => sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');

function body(sql, name) {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
  expect({ name, start }).not.toEqual({ name, start: -1 });
  return sql.slice(start, sql.indexOf('$$;', sql.indexOf('AS $$', start) + 5) + 3);
}

/** Every line of the old body is still there in order, and these are the only new ones. */
function addedLines(oldBody, newBody) {
  const old = oldBody.split('\n');
  const added = [];
  let i = 0;
  for (const line of newBody.split('\n')) {
    if (line === old[i]) i += 1;
    else added.push(line.trim());
  }
  return { added, missing: old.slice(i) };
}

describe('house shape', () => {
  // 216, 217 and 218 went to production on 2026-12-26.
  test.each([['216', M216, true], ['217', M217, true], ['218', M218, true]])('%s: header, applied state, additive', (n, sql, applied) => {
    const header = sql.slice(0, sql.indexOf('-- ─── Part 1'));
    const state = applied ? 'Applied remotely: YES, 2026-12-26' : 'Applied remotely: NO';
    for (const field of ['Purpose:', 'Applied locally:', state, 'Safe to re-run:', 'Rollback:', 'Transaction:', 'Depends on:']) {
      expect(header).toContain(field);
    }
    expect(code(sql)).not.toMatch(/\b(DROP TABLE|DROP COLUMN|DROP FUNCTION|TRUNCATE)\b/);
    const row = applied ? 'Applied to production 2026-12-26' : 'NOT APPLIED to production';
    expect(read('supabase/README.md')).toMatch(new RegExp(`\\| ${n} \\| .*\\*\\*${row}\\*\\*`));
  });
});

describe('216: counts and library ids, nothing else', () => {
  test('both functions are their sources plus the marked lines', () => {
    const create = addedLines(body(migration(187), 'community_create_post'), body(M216, 'community_create_post'));
    expect(create.missing).toEqual([]);
    expect(create.added.filter((l) => !l.startsWith('--'))).toEqual([
      "IF NOT public._community_exercise_sets_ok(_payload) THEN RAISE EXCEPTION USING message = 'invalid_input'; END IF;",
    ]);
    expect(body(M216, '_community_payload_keys').replace(", 'exerciseSets'] -- migrate_216", ']'))
      .toBe(body(migration(178), '_community_payload_keys'));
  });

  test('the server list and the app list for a session are the same', () => {
    const session = /WHEN 'session' THEN ARRAY\[([^\]]*)\]/.exec(body(M216, '_community_payload_keys'))[1];
    expect([...session.matchAll(/'(\w+)'/g)].map((m) => m[1]).sort()).toEqual([...POST_PAYLOAD_KEYS.session].sort());
  });

  test('an entry may hold an id and a whole number of sets only', () => {
    const check = body(M216, '_community_exercise_sets_ok');
    expect(check).toContain("(v_item - 'id' - 'sets') <> '{}'::jsonb THEN RETURN false");
    expect(check).toContain("!~ '^[0-9]{1,3}$' THEN RETURN false");
    expect(check).toContain("jsonb_array_length(v_sets) <> jsonb_array_length(_payload -> 'exercises')");
  });
});

describe('217: who may see, add and remove a photo', () => {
  const policy = (name) => {
    const at = M217.indexOf(`CREATE POLICY ${name} ON storage.objects`);
    return M217.slice(at, M217.indexOf(';', at));
  };

  test('the bucket is private, small and JPEG only', () => {
    expect(M217).toContain("VALUES ('community-avatars', 'community-avatars', false, 204800, ARRAY['image/jpeg'])");
    expect(M217).toContain("SET public = false, file_size_limit = 204800, allowed_mime_types = ARRAY['image/jpeg']");
  });

  test('three policies, for signed-in people and this bucket only; none lets a file be changed', () => {
    const all = [...M217.matchAll(/CREATE POLICY (\w+) ON storage\.objects FOR (\w+) TO (\w+)/g)].map((m) => m.slice(1));
    expect(all).toEqual([
      ['community_avatars_read', 'SELECT', 'authenticated'],
      ['community_avatars_add', 'INSERT', 'authenticated'],
      ['community_avatars_remove', 'DELETE', 'authenticated'],
    ]);
    for (const [name] of all) expect(policy(name)).toContain("bucket_id = 'community-avatars' AND");
  });

  test('read: your own folder, the one visibility rule, or a moderator', () => {
    expect(policy('community_avatars_read')).toMatch(/split_part\(name, '\/', 1\) = \(SELECT auth\.uid\(\)\)::text\s+OR public\.community_photo_readable\(name\)\s+OR public\.community_photo_moderated\(name\)/);
    const rule = body(M217, '_community_avatar_photo');
    // _community_can_view is the profile's own audience: blocks both ways, suspension, followers-only.
    expect(rule).toContain('public._community_can_view(_viewer, _owner)');
    // Neither side may be under 18, read fresh; no date of birth reads as under 18 (174).
    expect(rule).toContain('p.is_minor = false');
    expect(rule).toContain('AND NOT public._community_minor(_owner)');
    expect(rule).toContain('AND NOT public._community_minor(_viewer)');
    expect(body(M217, 'community_photo_readable')).toContain('public._community_avatar_photo(p.user_id, auth.uid()) = _name');
    expect(body(M217, 'community_photo_moderated')).toMatch(/NOT public\.community_is_moderator\(\)\s+OR public\._community_minor\(auth\.uid\(\)\) THEN RETURN false/);
    expect(body(M217, 'community_photo_moderated')).toContain('public.community_reports');
  });

  test('add: your own folder, an adult in good standing, few files', () => {
    expect(policy('community_avatars_add')).toContain('public.community_photo_uploadable(name)');
    const rule = body(M217, 'community_photo_uploadable');
    expect(rule).toContain("_name ~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}\\.jpg$')");
    expect(rule).toContain("p.user_id = auth.uid() AND p.status = 'active' AND p.is_minor = false");
    expect(rule).toContain('AND NOT public._community_minor(auth.uid())');
    expect(rule).toContain('< 5');
  });

  test('delete: your own folder, with or without a profile, or a moderator', () => {
    expect(policy('community_avatars_remove')).toMatch(/split_part\(name, '\/', 1\) = \(SELECT auth\.uid\(\)\)::text\s+OR public\.community_photo_moderated\(name\)/);
  });

  test('no function the app can call takes the viewer as an argument', () => {
    expect(M217).toContain('REVOKE ALL ON FUNCTION public._community_avatar_photo(uuid, uuid) FROM PUBLIC, anon, authenticated;');
    const granted = [...code(M217).matchAll(/GRANT EXECUTE ON FUNCTION public\.(\w+)/g)].map((m) => m[1]);
    expect(granted.filter((f) => f.startsWith('_'))).toEqual([]);
    for (const [, name] of M217.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\(/g)) {
      expect(body(M217, name)).toMatch(/SECURITY DEFINER\nSET search_path = public, pg_temp/);
    }
  });

  test('set: an adult, their own uploaded file, or a clear', () => {
    const set = body(M217, 'community_set_avatar_photo');
    expect(set).toContain("IF v_me.is_minor OR public._community_minor(v_uid) THEN RAISE EXCEPTION USING message = 'minor_restricted'");
    expect(set).toContain("v_path !~ ('^' || v_uid::text || '/");
    expect(set).toContain('SET avatar_photo = v_path WHERE user_id = v_uid');
  });

  test.each([
    [180, '_community_profile_card'], [180, '_community_cohort_stats'], [191, 'community_hub_summary'],
    [191, '_community_group_message_json'], [191, 'community_challenge_board'],
    [160, 'community_moderate'], [165, 'community_moderation_queue'],
  ])('migrate_%s %s is its source plus the marked lines', (from, name) => {
    const now = body(M217, name);
    // The line before an added key gains a comma (or loses its bracket to the new last line).
    const plain = now
      .replace(/,\n\s+'avatar_photo', public\._community_avatar_photo\((?:x|s)\.user_id, \w+\) -- migrate_217/g, '')
      .replace(/,\n\s+'avatar_photo', public\._community_avatar_photo\(p\.user_id, _viewer\)\) -- migrate_217/, ')')
      .replace(/\n\s+'avatar_photo', +public\._community_avatar_photo\(\w+, \w+\), -- migrate_217/, '')
      .replace(/,\n\s+'remove_photo'\) THEN -- migrate_217/, ') THEN')
      .replace(/\n {2}-- migrate_217: a report[\s\S]*?SET avatar_photo = NULL WHERE user_id = v_r\.target_owner_id;/, '')
      .replace(/\n\s+'target_photo', \(SELECT[\s\S]*?-- migrate_217/, '')
      .replace(/\n\s+'avatar_photo_review', [^\n]*-- migrate_217[^\n]*/, '')
      .replace(/\n {2}-- migrate_217 review:[\s\S]*?-- migrate_217 review end\n/, '');
    expect(plain).toBe(body(migration(from), name));
    expect(now).toContain('migrate_217');
  });

  test('every place that gives out a preset gives out the photo', () => {
    // Files after 217 that re-issue one of these must carry the photo too.
    const files = fs.readdirSync(path.join(ROOT, 'supabase')).filter((f) => Number(/^migrate_(\d+)_/.exec(f)?.[1]) >= 217);
    for (const f of files) {
      const sql = code(read(`supabase/${f}`));
      const count = (re) => (sql.match(re) ?? []).length;
      expect({ f, ok: count(/'avatar_photo',/g) >= count(/'avatar_preset',/g) }).toEqual({ f, ok: true });
    }
  });

  test('a moderator can remove a photo, in the app and on the server', () => {
    expect(MODERATION_ACTIONS).toContain('remove_photo');
    expect(body(M217, 'community_moderate')).toContain("'remove_photo'");
  });

  test('public pages never carry a photo', () => {
    expect(read('supabase/functions/community-public/index.ts')).not.toMatch(/avatar_photo|community-avatars/);
  });
});

// Lead's ruling 2026-12-25: a reported profile photo is hidden from everyone but
// moderators on the FIRST report, until a moderator keeps or removes it. Posts
// and comments keep the three-reporter rule.
describe('217: one report hides a profile photo', () => {
  test('community_report is 209 with only the hold added, for a profile report', () => {
    const now = body(M217, 'community_report');
    const hold = /\n {2}-- migrate_217 review:[\s\S]*?-- migrate_217 review end\n/;
    expect(now.replace(hold, '')).toBe(body(migration(209), 'community_report'));
    expect(now.match(hold)[0]).toMatch(/IF _target_kind = 'profile' THEN\s+UPDATE public\.community_profiles SET avatar_photo_review = true\s+WHERE user_id = v_owner AND avatar_photo IS NOT NULL;/);
  });

  test('while held the one rule gives it to nobody, and only its owner is told', () => {
    expect(body(M217, '_community_avatar_photo')).toContain('AND NOT p.avatar_photo_review');
    expect(body(M217, '_community_profile_card')).toContain("'avatar_photo_review', _viewer = _uid AND p.avatar_photo_review");
    // The moderator's queue reads the file itself, so they can decide.
    expect(body(M217, 'community_moderation_queue')).toContain("'target_photo', (SELECT op.avatar_photo");
  });

  test('only a moderator releases it: removing it, or deciding the last open report on the profile', () => {
    const moderate = body(M217, 'community_moderate');
    expect(moderate).toMatch(/IF _action = 'remove_photo'\s+OR \(v_r\.target_kind = 'profile' AND NOT EXISTS \([\s\S]*?o\.status = 'open'\)\) THEN\s+UPDATE public\.community_profiles SET avatar_photo_review = false/);
    expect(code(M217).match(/avatar_photo_review = false/g)).toHaveLength(1);
    expect(body(M217, 'community_set_avatar_photo')).not.toContain('avatar_photo_review');
  });
});

describe('217: the phone follows the hold at once', () => {
  test('the reporter drops the face and the cached feed on sending the report', () => {
    expect(read('src/screens/CommunityProfileScreen.js'))
      .toMatch(/targetKind="profile"[\s\S]{0,200}?onReported=\{\(\) => \{[\s\S]*?patchCard\(\{ \.\.\.card, avatar_photo: null \}\);\s+clearCachedHub\(currentUserId\(\)\);/);
  });

  test('the owner can still remove a held photo, and is told why it is hidden', () => {
    const field = read('src/components/community/ProfilePhotoField.js');
    expect(field).toContain('{photo || underReview ? (');
    expect(field).toContain('Your photo was reported and is hidden while a moderator reviews it.');
    expect(read('src/screens/CommunityEditProfileScreen.js')).toContain('underReview={!!profile.avatar_photo_review}');
  });
});

describe('216: your own posts are in the Everyone feed, and nobody else gains anything', () => {
  test('discover is 160 and the feed is 190, each with only the marked lines added', () => {
    const disc = addedLines(body(migration(160), 'community_discover_posts'), body(M216, 'community_discover_posts'));
    expect(disc.missing).toEqual([]);
    expect(disc.added).toEqual([
      "AND ((r.author_id = v_uid AND p.status <> 'suspended') OR (true -- migrate_218 own posts",
      ')) -- migrate_218',
    ]);
    const feed = M216.slice(M216.indexOf('\nCREATE OR REPLACE FUNCTION public.community_feed('));
    const from = migration(190).slice(migration(190).indexOf('\nCREATE OR REPLACE FUNCTION public.community_feed('));
    const upTo = (sql) => sql.slice(0, sql.indexOf('END $$;'));
    expect(addedLines(upTo(from), upTo(feed))).toEqual({
      added: ["OR (v_scope = 'everyone' AND r.author_id = v_uid) -- migrate_218 own posts"],
      missing: [],
    });
  });
});

// Founder ruling 2026-12-26: a change to the rules never stops anyone using
// Community. migrate_220 undoes 218, and the app stays on the version every
// member has accepted, so nobody is asked to accept the rules twice.
describe('220: changed rules are not accepted a second time', () => {
  const M220 = read('supabase/migrate_220_community_rules_version_3.sql');
  test('the server and the app agree on 3, and 220 is 175s function again', () => {
    expect(COMMUNITY_RULES_VERSION).toBe(3);
    expect(body(M220, '_community_rules_version')).toContain(`SELECT ${COMMUNITY_RULES_VERSION};`);
    expect(addedLines(body(migration(175), '_community_rules_version'), body(M220, '_community_rules_version')))
      .toEqual({ added: [], missing: [] });
    expect(M220).toContain('Applied remotely: YES, 2026-12-26');
  });
  test('the rules screen does not promise a second acceptance', () => {
    const label = 'Community rules, updated 25 December 2026.';
    for (const f of ['src/screens/CommunityRulesScreen.js', 'docs/community-safety/COMMUNITY-RULES.md']) {
      expect(read(f)).toContain(label);
      expect(read(f)).not.toMatch(/asked to accept it/);
    }
  });
});

describe('the photo goes when the person goes', () => {
  test('the delete-account function removes the files before the sign-in', () => {
    const fn = read('supabase/functions/delete-account/index.ts');
    const photos = fn.indexOf("storage.from('community-avatars')");
    expect(photos).toBeGreaterThan(fn.indexOf("rpc('delete_user_data')"));
    expect(photos).toBeLessThan(fn.indexOf('auth.admin.deleteUser(user.id)'));
    expect(fn).toContain('photos.list(user.id)');
  });

  test('the app removes them first as well, which covers the fallback wipe', () => {
    const hook = read('src/hooks/useAccountActions.js');
    const at = hook.indexOf('await deleteOwnPhotos(userId)');
    expect(at).toBeGreaterThan(hook.indexOf('async function performDeleteAccount'));
    expect(at).toBeLessThan(hook.indexOf("invoke('delete-account'"));
  });
});

describe('what people are told', () => {
  const flat = (p) => read(p).replace(/\s+/g, ' ');
  test('the policy, the rules and the receipt name the photo and the set counts', () => {
    const policy = flat('src/components/PrivacyPolicyBody.js');
    expect(policy).toContain('If you are 18 or over you can add a profile photo.');
    expect(policy).toContain('the exercises and how many sets you did of each');
    expect(policy).toContain('Leaving deletes your profile, photo, posts and follows');
    expect(flat('src/screens/CommunityRulesScreen.js')).toContain('a profile photo and an area or gym label');
    expect(flat('docs/community-safety/COMMUNITY-RULES.md')).toContain('a profile photo and an area or gym label');
    expect(flat('src/components/community/PrivacyReceipt.js')).toContain('profile photo if you add one');
    expect(flat('src/screens/CommunityComposeScreen.js')).toContain('People also see how many sets you did of each exercise');
  });
});
