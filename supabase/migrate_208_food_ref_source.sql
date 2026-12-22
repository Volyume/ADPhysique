-- migrate_208_food_ref_source.sql
--
-- Purpose:          `global:<id>` food refs carry a `foods` id that is random
--                   per install (src/lib/food/seed.js, libraryDelta.js,
--                   waterfall.js), so on a second device or a reinstall a
--                   recipe ingredient, a diary entry's name and a favourite do
--                   not resolve. This adds nullable `food_source text` and
--                   `food_source_id text` (the pair that IS stable across
--                   installs) to recipe_ingredients, food_entries and
--                   food_favourites, and re-issues food_sync_push (197's body,
--                   only the food_entries and food_favourites writes changed)
--                   so it stores them. recipe_ingredients is upserted directly
--                   and needs no function change. food_sync_pull returns
--                   to_jsonb(row), so it needs none either. No RLS, policy,
--                   grant or trigger change.
-- Applied locally:  NOT APPLICABLE (no local column: the client reads the pair
--                   from the cloud row and remaps food_ref).
-- Applied remotely: YES, 2026-12-22 13:46:01 UTC, on the founder's "you can run
--                   migrations as needed" (through the Supabase connector;
--                   the stored function's text was checked against this
--                   file's by checksum, and a rolled-back call stored and
--                   kept the pair). FOOD_REF_SOURCE_PUSH is on from then.
-- Depends on:       migrate_197_food_late_delete_delivery.sql.
-- Safe to re-run:   YES (ADD COLUMN IF NOT EXISTS; CREATE OR REPLACE).
-- Old builds:       send neither key; the stored values are kept (COALESCE,
--                   and PostgREST updates only the columns sent).
-- Rollback:         re-apply 197's food_sync_push; then, optionally, drop the
--                   six columns.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'food_sync_push'
      AND pronamespace = 'public'::regnamespace
      AND prosrc LIKE '%CASE WHEN food_entries.deleted_at IS NULL THEN v_now%'
  ) THEN
    RAISE EXCEPTION 'migrate_208: the live public.food_sync_push is not migrate_197''s. Apply 197 first. Nothing was changed.';
  END IF;
END $$;

ALTER TABLE public.recipe_ingredients
  ADD COLUMN IF NOT EXISTS food_source text,
  ADD COLUMN IF NOT EXISTS food_source_id text;
ALTER TABLE public.food_entries
  ADD COLUMN IF NOT EXISTS food_source text,
  ADD COLUMN IF NOT EXISTS food_source_id text;
ALTER TABLE public.food_favourites
  ADD COLUMN IF NOT EXISTS food_source text,
  ADD COLUMN IF NOT EXISTS food_source_id text;

-- CREATE OR REPLACE keeps the function's existing grants.
CREATE OR REPLACE FUNCTION public.food_sync_push(changes jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_result jsonb := '{}'::jsonb;
  v_row jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'food_sync_push: not authenticated';
  END IF;

  IF changes ? 'custom_foods' THEN
    -- 195: `created` AND `updated` go through this one upsert. Before 195 only
    -- `created` was read, so an edited food (and a food edited before its
    -- first push, which the client sends as `updated`) never reached the
    -- cloud. The client maps both buckets with the same mapper, so an
    -- `updated` record carries exactly the keys a `created` one does.
    FOR v_row IN SELECT jsonb_array_elements(
      COALESCE(changes->'custom_foods'->'created', '[]'::jsonb)
      || COALESCE(changes->'custom_foods'->'updated', '[]'::jsonb))
    LOOP
      INSERT INTO custom_foods (
        id, user_id, name, brand, serving_g, serving_label,
        kcal_100g, protein_100g, carbs_100g, fat_100g, fibre_100g,
        sodium_100g, sugar_100g, barcode_ean, portions_json, created_at, updated_at
      ) VALUES (
        (v_row->>'id')::uuid, v_uid,
        v_row->>'name', v_row->>'brand',
        (v_row->>'serving_g')::real, v_row->>'serving_label',
        (v_row->>'kcal_100g')::real, (v_row->>'protein_100g')::real,
        (v_row->>'carbs_100g')::real, (v_row->>'fat_100g')::real,
        NULLIF(v_row->>'fibre_100g','')::real,
        NULLIF(v_row->>'sodium_100g','')::real,
        NULLIF(v_row->>'sugar_100g','')::real,
        NULLIF(v_row->>'barcode_ean',''),
        CASE WHEN jsonb_typeof(v_row->'portions_json') = 'array'
             THEN v_row->'portions_json' ELSE NULL END,
        v_now, v_now
      )
      ON CONFLICT (user_id, id) DO UPDATE
        SET name = EXCLUDED.name,
            brand = EXCLUDED.brand,
            serving_g = EXCLUDED.serving_g,
            serving_label = EXCLUDED.serving_label,
            kcal_100g = EXCLUDED.kcal_100g,
            protein_100g = EXCLUDED.protein_100g,
            carbs_100g = EXCLUDED.carbs_100g,
            fat_100g = EXCLUDED.fat_100g,
            fibre_100g = EXCLUDED.fibre_100g,
            sodium_100g = EXCLUDED.sodium_100g,
            sugar_100g = EXCLUDED.sugar_100g,
            barcode_ean = EXCLUDED.barcode_ean,
            -- portions_json: written only when the pushed record carries the
            -- key, so a build that predates the column never blanks the
            -- portions another device set.
            portions_json = CASE WHEN v_row ? 'portions_json'
                                 THEN EXCLUDED.portions_json
                                 ELSE custom_foods.portions_json END,
            updated_at = v_now
        -- 195: a food tombstoned in the cloud stays exactly as it is. A
        -- `created` or `updated` record for it (a stale device, a re-push)
        -- changes nothing: deleted_at is never cleared here, and the row's
        -- figures and updated_at are not touched either.
        WHERE custom_foods.deleted_at IS NULL;
    END LOOP;

    -- 195: `deleted` is a soft delete, the tombstone convention this
    -- function's food_favourites and daily_water branches use (migrate_090):
    -- deleted_at from the record, else now, and the change time likewise.
    -- custom_foods has carried deleted_at since migrate_015, and
    -- food_sync_pull (migrate_090) already returns a custom food whose
    -- deleted_at is newer than the caller's cursor in its `deleted` slice.
    -- A food not yet in the cloud matches nothing and is left alone.
    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'custom_foods'->'deleted', '[]'::jsonb))
    LOOP
      UPDATE custom_foods
        SET deleted_at = COALESCE((v_row->>'deleted_at')::timestamptz, v_now),
            -- 197: the change time is the SERVER's, stamped when the row first
            -- becomes a tombstone, so food_sync_pull's `deleted` slice delivers
            -- a delete pushed late to a device that pulled meanwhile (D1).
            updated_at = CASE WHEN custom_foods.deleted_at IS NULL THEN v_now ELSE custom_foods.updated_at END
      WHERE id = (v_row->>'id')::uuid AND user_id = v_uid;
    END LOOP;
  END IF;

  IF changes ? 'food_entries' THEN
    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'food_entries'->'created', '[]'::jsonb))
    LOOP
      INSERT INTO food_entries (
        id, user_id, entry_date, meal_slot, food_ref, quantity_g,
        kcal, protein_g, carbs_g, fat_g, fibre_g, weight_state, eaten_at, note,
        food_source, food_source_id,
        created_at, updated_at
      ) VALUES (
        (v_row->>'id')::uuid, v_uid,
        (v_row->>'entry_date')::date, v_row->>'meal_slot',
        v_row->>'food_ref', (v_row->>'quantity_g')::real,
        (v_row->>'kcal')::real, (v_row->>'protein_g')::real,
        (v_row->>'carbs_g')::real, (v_row->>'fat_g')::real,
        NULLIF(v_row->>'fibre_g','')::real,
        COALESCE(NULLIF(v_row->>'weight_state',''), 'as_weighed'),
        NULLIF(v_row->>'eaten_at','')::timestamptz,
        NULLIF(left(v_row->>'note', 120), ''),
        v_row->>'food_source', v_row->>'food_source_id',
        v_now, v_now
      )
      -- 196 (lead ruling on restore): a `created` record revives a TOMBSTONE
      -- made at or before the record's own created_at, and nothing else. The
      -- client stamps created_at at the moment of an Undo (restoreFoodEntry,
      -- restoreFoodEntries), so a restore of an entry deleted in the cloud
      -- brings it back with the values it carries. A stale re-send of an old
      -- `created` record (its created_at older than the delete) changes
      -- nothing, and a live row is never touched by `created`. A record with
      -- no readable created_at compares as NULL and revives nothing.
      ON CONFLICT (user_id, id) DO UPDATE
        SET entry_date = EXCLUDED.entry_date,
            meal_slot = EXCLUDED.meal_slot,
            food_ref = EXCLUDED.food_ref,
            quantity_g = EXCLUDED.quantity_g,
            kcal = EXCLUDED.kcal,
            protein_g = EXCLUDED.protein_g,
            carbs_g = EXCLUDED.carbs_g,
            fat_g = EXCLUDED.fat_g,
            fibre_g = EXCLUDED.fibre_g,
            weight_state = EXCLUDED.weight_state,
            eaten_at = EXCLUDED.eaten_at,
            note = EXCLUDED.note,
            food_source = COALESCE(EXCLUDED.food_source, food_entries.food_source),
            food_source_id = COALESCE(EXCLUDED.food_source_id, food_entries.food_source_id),
            created_at = EXCLUDED.created_at,
            deleted_at = NULL,
            updated_at = v_now
        WHERE food_entries.deleted_at IS NOT NULL
          AND food_entries.deleted_at <= (v_row->>'created_at')::timestamptz;
    END LOOP;

    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'food_entries'->'updated', '[]'::jsonb))
    LOOP
      UPDATE food_entries SET
        entry_date = (v_row->>'entry_date')::date,
        meal_slot = v_row->>'meal_slot',
        food_ref = v_row->>'food_ref',
        quantity_g = (v_row->>'quantity_g')::real,
        kcal = (v_row->>'kcal')::real,
        protein_g = (v_row->>'protein_g')::real,
        carbs_g = (v_row->>'carbs_g')::real,
        fat_g = (v_row->>'fat_g')::real,
        fibre_g = NULLIF(v_row->>'fibre_g','')::real,
        weight_state = COALESCE(NULLIF(v_row->>'weight_state',''), 'as_weighed'),
        eaten_at = NULLIF(v_row->>'eaten_at','')::timestamptz,
        -- note: written only when the pushed record carries the key, so a
        -- build that predates the column never blanks a note another device set.
        note = CASE WHEN v_row ? 'note' THEN NULLIF(left(v_row->>'note', 120), '') ELSE note END,
        -- 208: a record without the pair keeps what is stored.
        food_source = COALESCE(v_row->>'food_source', food_source),
        food_source_id = COALESCE(v_row->>'food_source_id', food_source_id),
        updated_at = v_now
      -- 196: an edit never touches (or revives) a tombstone.
      WHERE id = (v_row->>'id')::uuid AND user_id = v_uid AND deleted_at IS NULL;
    END LOOP;

    -- 196: `deleted` is a SOFT delete (195's custom_foods convention, from
    -- migrate_090): deleted_at and updated_at from the record, else now. The
    -- tombstone stays, so food_sync_pull's `deleted` slice (deleted_at newer
    -- than the caller's cursor, migrate_090) tells every other device, and the
    -- rollup trigger (migrate_015) leaves the row out of the day's totals.
    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'food_entries'->'deleted', '[]'::jsonb))
    LOOP
      UPDATE food_entries
        SET deleted_at = COALESCE((v_row->>'deleted_at')::timestamptz, v_now),
            -- 197: the change time is the SERVER's, stamped when the row first
            -- becomes a tombstone, so food_sync_pull's `deleted` slice delivers
            -- a delete pushed late to a device that pulled meanwhile (D1).
            updated_at = CASE WHEN food_entries.deleted_at IS NULL THEN v_now ELSE food_entries.updated_at END
      WHERE id = (v_row->>'id')::uuid AND user_id = v_uid;
    END LOOP;
  END IF;

  IF changes ? 'daily_intake_rollups' THEN
    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'daily_intake_rollups'->'updated', '[]'::jsonb))
    LOOP
      INSERT INTO daily_intake_rollups (
        user_id, entry_date, kcal_total, protein_total, carbs_total,
        fat_total, fibre_total, updated_at
      ) VALUES (
        v_uid, (v_row->>'entry_date')::date,
        (v_row->>'kcal_total')::real, (v_row->>'protein_total')::real,
        (v_row->>'carbs_total')::real, (v_row->>'fat_total')::real,
        NULLIF(v_row->>'fibre_total','')::real, v_now
      )
      ON CONFLICT (user_id, entry_date) DO UPDATE
        SET kcal_total = EXCLUDED.kcal_total,
            protein_total = EXCLUDED.protein_total,
            carbs_total = EXCLUDED.carbs_total,
            fat_total = EXCLUDED.fat_total,
            fibre_total = EXCLUDED.fibre_total,
            updated_at = v_now;
    END LOOP;
  END IF;

  IF changes ? 'food_favourites' THEN
    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'food_favourites'->'updated', '[]'::jsonb))
    LOOP
      -- 196: `kind` is written, in the insert and (under the same
      -- last-write-wins condition) in the update. Before 196 it was never
      -- read, so every row took the column default 'fav' and a "Not
      -- suggested" (dislike) came back as a favourite on the next pull. A
      -- record without the key (a build before migrate_048) or with any value
      -- other than 'dislike' stores 'fav', so no push can fail the CHECK
      -- (kind IN ('fav', 'dislike'), migrate_048).
      INSERT INTO food_favourites (user_id, food_ref, last_used_at, kind, food_source, food_source_id)
      VALUES (
        v_uid, v_row->>'food_ref',
        COALESCE((v_row->>'last_used_at')::timestamptz, v_now),
        CASE WHEN v_row->>'kind' = 'dislike' THEN 'dislike' ELSE 'fav' END,
        v_row->>'food_source', v_row->>'food_source_id'
      )
      ON CONFLICT (user_id, food_ref) DO UPDATE
        SET last_used_at = EXCLUDED.last_used_at,
            kind = EXCLUDED.kind,
            deleted_at = NULL,
            -- 208: a record without the pair keeps what is stored.
            food_source = COALESCE(EXCLUDED.food_source, food_favourites.food_source),
            food_source_id = COALESCE(EXCLUDED.food_source_id, food_favourites.food_source_id)
        WHERE food_favourites.last_used_at < EXCLUDED.last_used_at;
    END LOOP;

    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'food_favourites'->'deleted', '[]'::jsonb))
    LOOP
      UPDATE food_favourites
        SET deleted_at = COALESCE((v_row->>'deleted_at')::timestamptz, v_now),
            last_used_at = COALESCE((v_row->>'last_used_at')::timestamptz, v_now),
            -- 197: the change time is the SERVER's, stamped when the row first
            -- becomes a tombstone, so food_sync_pull's `deleted` slice delivers
            -- a delete pushed late to a device that pulled meanwhile (D1).
            updated_at = CASE WHEN food_favourites.deleted_at IS NULL THEN v_now ELSE food_favourites.updated_at END
      WHERE user_id = v_uid AND food_ref = v_row->>'food_ref';
    END LOOP;
  END IF;

  IF changes ? 'daily_water' THEN
    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'daily_water'->'updated', '[]'::jsonb))
    LOOP
      INSERT INTO daily_water (user_id, entry_date, ml, updated_at)
      VALUES (
        v_uid, (v_row->>'entry_date')::date,
        (v_row->>'ml')::integer, v_now
      )
      ON CONFLICT (user_id, entry_date) DO UPDATE
        SET ml = EXCLUDED.ml,
            updated_at = v_now,
            deleted_at = NULL
        WHERE daily_water.updated_at < EXCLUDED.updated_at;
    END LOOP;

    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'daily_water'->'deleted', '[]'::jsonb))
    LOOP
      UPDATE daily_water
        SET deleted_at = COALESCE((v_row->>'deleted_at')::timestamptz, v_now),
            -- 197: the change time is the SERVER's, stamped when the row first
            -- becomes a tombstone, so food_sync_pull's `deleted` slice delivers
            -- a delete pushed late to a device that pulled meanwhile (D1).
            updated_at = CASE WHEN daily_water.deleted_at IS NULL THEN v_now ELSE daily_water.updated_at END
      WHERE user_id = v_uid AND entry_date = (v_row->>'entry_date')::date;
    END LOOP;
  END IF;

  IF changes ? 'saved_meals' THEN
    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'saved_meals'->'created', '[]'::jsonb))
    LOOP
      -- FIX: column is items_json (matches the table + every client
      -- layer), not ingredients. Was silently failing every push.
      INSERT INTO saved_meals (id, user_id, name, items_json, created_at, updated_at)
      VALUES (
        (v_row->>'id')::uuid, v_uid, v_row->>'name',
        COALESCE(v_row->'items_json', '[]'::jsonb), v_now, v_now
      )
      ON CONFLICT (user_id, id) DO NOTHING;
    END LOOP;

    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'saved_meals'->'updated', '[]'::jsonb))
    LOOP
      UPDATE saved_meals SET
        name = v_row->>'name',
        items_json = COALESCE(v_row->'items_json', '[]'::jsonb),
        updated_at = v_now
      -- 196: an edit never touches (or revives) a tombstone.
      WHERE id = (v_row->>'id')::uuid AND user_id = v_uid AND deleted_at IS NULL;
    END LOOP;

    -- 196: a soft delete, as food_entries above.
    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'saved_meals'->'deleted', '[]'::jsonb))
    LOOP
      UPDATE saved_meals
        SET deleted_at = COALESCE((v_row->>'deleted_at')::timestamptz, v_now),
            -- 197: the change time is the SERVER's, stamped when the row first
            -- becomes a tombstone, so food_sync_pull's `deleted` slice delivers
            -- a delete pushed late to a device that pulled meanwhile (D1).
            updated_at = CASE WHEN saved_meals.deleted_at IS NULL THEN v_now ELSE saved_meals.updated_at END
      WHERE id = (v_row->>'id')::uuid AND user_id = v_uid;
    END LOOP;
  END IF;

  IF changes ? 'recipes' THEN
    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'recipes'->'created', '[]'::jsonb))
    LOOP
      -- 196 (e): cooked_weight_g when the record carries it, else NULL.
      INSERT INTO recipes (id, user_id, name, servings, notes, cooked_weight_g, created_at, updated_at)
      VALUES (
        (v_row->>'id')::uuid, v_uid, v_row->>'name',
        NULLIF(v_row->>'servings','')::real,
        v_row->>'notes',
        CASE WHEN v_row ? 'cooked_weight_g' THEN NULLIF(v_row->>'cooked_weight_g','')::numeric ELSE NULL END,
        v_now, v_now
      )
      ON CONFLICT (user_id, id) DO NOTHING;
    END LOOP;

    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'recipes'->'updated', '[]'::jsonb))
    LOOP
      UPDATE recipes SET
        name = v_row->>'name',
        servings = NULLIF(v_row->>'servings','')::real,
        notes = v_row->>'notes',
        -- 196 (e): written only when the record carries the key.
        cooked_weight_g = CASE WHEN v_row ? 'cooked_weight_g'
                               THEN NULLIF(v_row->>'cooked_weight_g','')::numeric
                               ELSE recipes.cooked_weight_g END,
        updated_at = v_now
      -- 196: an edit never touches (or revives) a tombstone.
      WHERE id = (v_row->>'id')::uuid AND user_id = v_uid AND deleted_at IS NULL;
    END LOOP;

    -- 196: a soft delete, as food_entries above. The recipe's ingredients
    -- stay in the cloud under their tombstoned recipe (the client stops
    -- pushing them, src/lib/sync/tables/recipeIngredients.js).
    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'recipes'->'deleted', '[]'::jsonb))
    LOOP
      UPDATE recipes
        SET deleted_at = COALESCE((v_row->>'deleted_at')::timestamptz, v_now),
            -- 197: the change time is the SERVER's, stamped when the row first
            -- becomes a tombstone, so food_sync_pull's `deleted` slice delivers
            -- a delete pushed late to a device that pulled meanwhile (D1).
            updated_at = CASE WHEN recipes.deleted_at IS NULL THEN v_now ELSE recipes.updated_at END
      WHERE id = (v_row->>'id')::uuid AND user_id = v_uid;
    END LOOP;
  END IF;

  IF changes ? 'recipe_ingredients' THEN
    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'recipe_ingredients'->'created', '[]'::jsonb))
    LOOP
      INSERT INTO recipe_ingredients (
        id, user_id, recipe_id, food_ref, quantity_g, created_at, updated_at
      ) VALUES (
        (v_row->>'id')::uuid, v_uid,
        (v_row->>'recipe_id')::uuid,
        v_row->>'food_ref', (v_row->>'quantity_g')::real,
        v_now, v_now
      )
      ON CONFLICT (user_id, id) DO NOTHING;
    END LOOP;

    FOR v_row IN SELECT jsonb_array_elements(COALESCE(changes->'recipe_ingredients'->'deleted', '[]'::jsonb))
    LOOP
      DELETE FROM recipe_ingredients
      WHERE id = (v_row->>'id')::uuid AND user_id = v_uid;
    END LOOP;
  END IF;

  v_result := jsonb_build_object('applied_at', v_now);
  RETURN v_result;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.food_sync_push(jsonb) TO authenticated;
