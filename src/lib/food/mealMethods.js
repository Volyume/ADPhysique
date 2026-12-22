/**
 * food/mealMethods.js
 *
 * A short method, a time and, where it suits, a batch note for every meal in
 * curatedMeals.js, so a plan meal reads as a recipe. This is authored content
 * shipped with the app. It is not user data and is never stored or synced.
 *
 * Steps never state an amount (no weight, volume or count of an ingredient):
 * portions are solved per person, so the words must stay true at any size.
 * Times and temperatures are fine.
 *
 * Writing rules:
 *   - British English and UK kitchen words; ovens as "200C (180C fan)".
 *   - Every component of the meal is named. No other food is named, apart
 *     from water, salt, pepper, spray oil, and "seasoning" or "herbs and
 *     spices to taste". Cooking oil is used only where the meal lists
 *     olive oil. Seasoning ideas live in mealAdditions.js.
 *   - Food safety is stated plainly where it matters: chicken and mince until
 *     cooked through with no pink, reheated food until piping hot, cooked
 *     rice chilled within an hour and eaten within a day.
 *   - Calm and plain. No health, body, calorie or macro talk.
 *
 * Shape: keyed by curated meal id, in the same order as CURATED_MEALS.
 *   { minutes: hands-on plus cooking time for one portion,
 *     steps: 1 to 5 strings,
 *     batch: null, or one sentence on keeping and freezing }
 */

export const MEAL_METHODS = Object.freeze({
  // ─── OMNIVORE: meat and fish ─────────────────────────────────────────────
  // Breakfast
  curated_om_eggs_salmon_oats: {
    minutes: 10,
    steps: [
      'Cook the oats with water and a pinch of salt in a small pan for 4 to 5 minutes, stirring, until thick.',
      'Beat the eggs with pepper. Stir them in a non-stick pan with spray oil over a low heat until softly set.',
      'Serve the eggs and smoked salmon alongside the oats.',
    ],
    batch: null,
  },
  curated_om_eggs_toast_salmon: {
    minutes: 10,
    steps: [
      'Beat the eggs with a little salt and pepper.',
      'Toast the wholemeal bread. Meanwhile, stir the eggs in a non-stick pan over a low heat until softly set.',
      'Spoon the eggs on to the toast and lay the smoked salmon over the top.',
    ],
    batch: null,
  },
  curated_om_bacon_eggs: {
    minutes: 10,
    steps: [
      'Heat the grill to high and cook the bacon medallions for 3 to 4 minutes on each side.',
      'While the bacon cooks, fry the eggs in a non-stick pan with spray oil until the whites are set.',
      'Season with pepper and serve together.',
    ],
    batch: null,
  },

  // Lunch / dinner
  curated_om_chicken_rice: {
    minutes: 25,
    steps: [
      'Cook the rice in boiling water for 10 to 12 minutes, then drain.',
      'Slice the chicken, season it and fry in the olive oil for 8 to 10 minutes, until cooked through with no pink.',
      'Steam or boil the broccoli for 4 to 5 minutes, until tender with a little bite.',
      'Serve the chicken and broccoli over the rice.',
    ],
    batch: 'Chill within an hour, eat within a day and reheat until piping hot, or freeze on the day you cook it.',
  },
  curated_om_beef_chilli: {
    minutes: 30,
    steps: [
      'Brown the beef mince in a non-stick pan for 6 to 8 minutes, breaking it up, until cooked through with no pink.',
      'Stir in herbs and spices to taste and cook for 1 minute.',
      'Add the tomato sauce, drained kidney beans and a splash of water, then simmer for 15 minutes, stirring now and then.',
      'While the chilli simmers, cook the rice in boiling water for 10 to 12 minutes and drain.',
    ],
    batch: 'Chill within an hour; rice keeps 1 day, chilli 2 days or 3 months frozen; reheat until piping hot.',
  },
  curated_om_spag_bol: {
    minutes: 25,
    steps: [
      'Brown the beef mince in a non-stick pan for 6 to 8 minutes, breaking it up, until cooked through with no pink.',
      'Add the tomato sauce, herbs to taste and a splash of water, then simmer gently for 10 to 15 minutes.',
      'Meanwhile, boil the pasta in salted water for 10 to 12 minutes, then drain.',
      'Toss the pasta through the sauce and season to taste.',
    ],
    batch: 'The sauce keeps 2 days chilled or 3 months frozen; cook the pasta fresh and reheat the sauce until piping hot.',
  },
  curated_om_turkey_stirfry: {
    minutes: 20,
    steps: [
      'Cook the rice in boiling water for 10 to 12 minutes, then drain.',
      'Heat the olive oil in a large frying pan and fry the turkey mince for 6 to 8 minutes, until cooked through with no pink.',
      'Add the stir-fry veg and herbs and spices to taste, then stir-fry for 3 to 4 minutes.',
      'Serve over the rice.',
    ],
    batch: 'Chill within an hour, eat within a day and reheat until piping hot, or freeze on the day you cook it.',
  },
  curated_om_salmon_rice_broccoli: {
    minutes: 20,
    steps: [
      'Heat the oven to 200C (180C fan). Put the salmon on a lined tray, season and bake for 12 to 15 minutes.',
      'Cook the rice in boiling water for 10 to 12 minutes, then drain.',
      'Steam or boil the broccoli for 4 to 5 minutes.',
      'Check the salmon flakes easily, then serve it with the rice and broccoli.',
    ],
    batch: null,
  },
  curated_om_cod_bake: {
    minutes: 35,
    steps: [
      'Heat the oven to 200C (180C fan). Slice the potatoes thickly, boil for 8 minutes and drain.',
      'Put the cod in an ovenproof dish, season it and lay the potato slices over the top.',
      'Scatter over the cheddar.',
      'Bake for 18 to 20 minutes, until the cod flakes easily and the top is golden.',
    ],
    batch: null,
  },
  curated_om_chicken_sweetpot_greens: {
    minutes: 20,
    steps: [
      'Season the chicken and fry it in the olive oil over a medium heat for 6 to 8 minutes on each side.',
      'Meanwhile, prick the sweet potato and microwave on high for about 8 minutes, turning halfway, until soft.',
      'Boil or steam the green beans for 4 to 5 minutes.',
      'Check the chicken is cooked through with no pink, then slice it and serve with the sweet potato and beans.',
    ],
    batch: 'Keeps 2 days in the fridge or 3 months in the freezer; reheat until piping hot.',
  },
  curated_om_chicken_jacket: {
    minutes: 20,
    steps: [
      'Season the chicken and fry it in some of the olive oil for 6 to 8 minutes on each side.',
      'While it cooks, prick the potato and microwave on high for 8 to 10 minutes, turning halfway, until soft.',
      'Check the chicken is cooked through with no pink, then slice it.',
      'Toss the salad in the rest of the olive oil and serve with the split potato and chicken.',
    ],
    batch: null,
  },
  curated_om_jacket_tuna: {
    minutes: 10,
    steps: [
      'Prick the potato all over and microwave on high for 8 to 10 minutes, turning halfway, until soft in the middle.',
      'Drain the tuna, flake it and season with pepper.',
      'Split the potato, spoon in the tuna and serve with the salad.',
    ],
    batch: null,
  },
  curated_om_steak_potatoes: {
    minutes: 25,
    steps: [
      'Cut the potatoes into chunks and boil in salted water for 15 to 20 minutes, until tender, then drain.',
      'Heat a frying pan until very hot. Spray the steak with oil, season, and cook for 2 to 4 minutes on each side.',
      'Rest the steak on a plate for 5 minutes, then slice.',
      'Serve with the potatoes and salad.',
    ],
    batch: null,
  },
  curated_om_prawn_stirfry: {
    minutes: 15,
    steps: [
      'Cook the rice in boiling water for 10 to 12 minutes, then drain.',
      'Heat the olive oil in a large frying pan and stir-fry the veg for 3 to 4 minutes.',
      'Add the cooked prawns and seasoning for 1 to 2 minutes, only until warmed through.',
      'Serve over the rice.',
    ],
    batch: null,
  },
  curated_om_chicken_pasta: {
    minutes: 25,
    steps: [
      'Boil the pasta in salted water for 10 to 12 minutes, adding the broccoli for the last 4 minutes, then drain.',
      'Meanwhile, cut the chicken into pieces and fry in the olive oil for 8 to 10 minutes, until cooked through with no pink.',
      'Add the tomato sauce and herbs to taste, then simmer for 3 to 4 minutes.',
      'Stir the pasta and broccoli through the sauce.',
    ],
    batch: 'Keeps 2 days chilled or 3 months frozen; reheat until piping hot.',
  },
  curated_om_beef_rice_greens: {
    minutes: 20,
    steps: [
      'Cook the rice in boiling water for 10 to 12 minutes, then drain.',
      'Fry the beef mince in a non-stick pan for 8 to 10 minutes, breaking it up, until cooked through with no pink.',
      'Season the mince with herbs and spices to taste and add a splash of water.',
      'Boil or steam the green beans for 4 to 5 minutes, then serve everything together.',
    ],
    batch: 'Chill within an hour, eat within a day and reheat until piping hot, or freeze on the day you cook it.',
  },
  curated_om_turkey_potato_greens: {
    minutes: 25,
    steps: [
      'Cut the potatoes into chunks and boil in salted water for 15 to 20 minutes.',
      'Meanwhile, heat the olive oil and fry the turkey mince for 8 to 10 minutes, until cooked through with no pink.',
      'Season the mince with herbs and spices to taste.',
      'Add the green beans to the potato pan for the last 5 minutes, then drain and serve with the mince.',
    ],
    batch: 'Keeps 2 days in the fridge; reheat until piping hot, and freeze the mince on its own if you like.',
  },
  curated_om_salmon_sweetpot: {
    minutes: 20,
    steps: [
      'Heat the oven to 200C (180C fan). Bake the seasoned salmon on a lined tray for 12 to 15 minutes.',
      'Prick the sweet potato and microwave on high for about 8 minutes, turning halfway, until soft.',
      'Steam or boil the broccoli for 4 to 5 minutes.',
      'Check the salmon flakes easily and serve with the sweet potato and broccoli.',
    ],
    batch: null,
  },
  curated_om_cod_rice_peas: {
    minutes: 20,
    steps: [
      'Heat the oven to 200C (180C fan). Put the cod on a lined tray, brush with the olive oil and season.',
      'Bake the cod for 12 to 15 minutes, until it flakes easily.',
      'Cook the rice in boiling water for 10 to 12 minutes, adding the peas for the last 3 minutes.',
      'Drain the rice and peas and serve with the cod.',
    ],
    batch: null,
  },
  curated_om_chicken_potato_veg: {
    minutes: 45,
    steps: [
      'Heat the oven to 200C (180C fan). Cut the potatoes into small chunks and toss with the olive oil and seasoning.',
      'Roast the potatoes on a large tray for 20 minutes.',
      'Cut the chicken into large pieces, add to the tray and roast for 20 minutes, until cooked through with no pink.',
      'Boil the mixed veg for 3 to 4 minutes, drain and serve alongside.',
    ],
    batch: 'Keeps 2 days chilled, reheated until piping hot; it can be frozen, though the potatoes soften.',
  },

  // Snack / pre / post
  curated_om_sn_tuna_ricecakes: {
    minutes: 5,
    steps: [
      'Drain the tuna and mix with salt and pepper to taste.',
      'Spoon the tuna on to the rice cakes right before eating so they stay crisp.',
    ],
    batch: null,
  },
  curated_om_pre_chicken_rice: {
    minutes: 20,
    steps: [
      'Cook the rice in boiling water for 10 to 12 minutes, then drain.',
      'Slice the chicken and season it. Fry with spray oil for 8 to 10 minutes, until cooked through with no pink.',
      'Serve the chicken over the rice.',
    ],
    batch: 'Chill within an hour, eat within a day and reheat until piping hot, or freeze on the day you cook it.',
  },
  curated_om_post_chicken_rice: {
    minutes: 20,
    steps: [
      'Cook the rice in boiling water for 10 to 12 minutes, then drain.',
      'Slice the chicken and season it. Fry with spray oil for 8 to 10 minutes, until cooked through with no pink.',
      'Boil the mixed veg for 3 to 4 minutes and drain.',
      'Serve the chicken and veg with the rice.',
    ],
    batch: 'Chill within an hour, eat within a day and reheat until piping hot, or freeze on the day you cook it.',
  },

  // ─── PESCATARIAN ─────────────────────────────────────────────────────────
  curated_pesc_bf_salmon_bagel: {
    minutes: 10,
    steps: [
      'Beat the eggs with pepper. Stir in a non-stick pan over a low heat until softly set.',
      'Split and toast the bagel.',
      'Top the bagel with the eggs and smoked salmon.',
    ],
    batch: null,
  },
  curated_pesc_bf_salmon_sourdough: {
    minutes: 10,
    steps: [
      'Toast the sourdough.',
      'Wilt the spinach in a non-stick pan with a splash of water for 1 to 2 minutes, then press out the liquid.',
      'Pile the spinach and smoked salmon on the toast and finish with black pepper.',
    ],
    batch: null,
  },
  curated_pesc_tuna_sweetpot_salad: {
    minutes: 10,
    steps: [
      'Prick the sweet potato and microwave on high for about 8 minutes, turning halfway, until soft.',
      'Drain the tuna and season it with pepper.',
      'Split the sweet potato, top with the tuna and serve with the salad.',
    ],
    batch: null,
  },
  curated_pesc_salmon_quinoa_greenbeans: {
    minutes: 20,
    steps: [
      'Rinse the quinoa, then simmer it in water for about 15 minutes until tender. Drain well.',
      'Fry the salmon in a non-stick pan for 4 to 5 minutes on each side, until it flakes easily.',
      'Boil or steam the green beans for 4 to 5 minutes.',
      'Season and serve the salmon with the quinoa and beans.',
    ],
    batch: null,
  },
  curated_pesc_cod_sweetpot_spinach: {
    minutes: 20,
    steps: [
      'Heat the oven to 200C (180C fan). Bake the seasoned cod on a lined tray for 12 to 15 minutes.',
      'Prick the sweet potato and microwave on high for about 8 minutes, turning halfway, until soft.',
      'Wilt the spinach in a pan with a splash of water for 1 to 2 minutes, then drain.',
      'Serve the cod, once it flakes easily, with the sweet potato and spinach.',
    ],
    batch: null,
  },
  curated_pesc_prawn_tomato_pasta: {
    minutes: 15,
    steps: [
      'Boil the pasta in salted water for 10 to 12 minutes.',
      'Meanwhile, warm the tomato sauce with herbs and spices to taste in a frying pan.',
      'Add the cooked prawns for the last 2 minutes, only until warmed through.',
      'Drain the pasta, keeping a splash of its water, and toss everything together.',
    ],
    batch: null,
  },
  curated_pesc_tuna_bean_rice: {
    minutes: 15,
    steps: [
      'Cook the rice in boiling water for 10 to 12 minutes, adding the drained kidney beans for the last 2 minutes.',
      'Drain well and season to taste.',
      'Spoon into a bowl and top with the drained tuna and the salad.',
    ],
    batch: null,
  },
  curated_pesc_prawn_noodles: {
    minutes: 10,
    steps: [
      'Heat a large frying pan with spray oil and stir-fry the veg for 3 to 4 minutes.',
      'Add the cooked noodles with a splash of water and seasoning, and toss for 2 minutes until piping hot.',
      'Stir in the cooked prawns for the last minute or two, only until warmed through.',
    ],
    batch: null,
  },
  curated_pesc_sn_salmon_cottage: {
    minutes: 5,
    steps: [
      'Spoon the cottage cheese into a bowl.',
      'Tear the smoked salmon over the top and finish with black pepper.',
    ],
    batch: null,
  },
  curated_pesc_sn_prawn_avocado: {
    minutes: 5,
    steps: [
      'Halve the avocado, remove the stone and chop the flesh.',
      'Toss with the cooked prawns and a pinch of salt and pepper, and eat cold.',
    ],
    batch: null,
  },

  // ─── VEGETARIAN: dairy and egg, no meat or fish ──────────────────────────
  curated_veg_protein_porridge: {
    minutes: 5,
    steps: [
      'Cook the oats in the milk over a medium heat for 4 to 5 minutes, stirring often.',
      'Take off the heat, leave for a minute, then stir in the whey with a splash of water if it is thick.',
      'Top with the berries and peanut butter.',
    ],
    batch: null,
  },
  curated_veg_overnight_oats: {
    minutes: 5,
    steps: [
      'Mix the oats, whey, Greek yoghurt and milk in a jar or tub until no dry powder is left.',
      'Cover and chill overnight.',
      'Stir, loosen with a little water if needed, and top with the peanut butter.',
    ],
    batch: 'Keeps 2 days in the fridge, so you can make two jars at once.',
  },
  curated_veg_protein_pancakes: {
    minutes: 15,
    steps: [
      'Blend the oats, whey, egg whites and banana to a smooth batter.',
      'Heat a non-stick pan with spray oil over a medium-low heat and spoon in small rounds of batter.',
      'Cook for about 2 minutes, until bubbles show, then flip and cook for 1 to 2 minutes until set.',
      'Stack and spread with the peanut butter.',
    ],
    batch: null,
  },
  curated_veg_greek_yogurt_bowl: {
    minutes: 5,
    steps: [
      'Spoon the Greek yoghurt into a bowl.',
      'Top with the berries and almonds, then drizzle over the honey.',
    ],
    batch: null,
  },
  curated_veg_skyr_berry_bowl: {
    minutes: 5,
    steps: [
      'Spoon the skyr into a bowl.',
      'Scatter the granola and mixed seeds over the top right before eating.',
    ],
    batch: null,
  },
  curated_veg_eggwhite_scramble_sourdough: {
    minutes: 10,
    steps: [
      'Beat the eggs and egg whites together with salt and pepper.',
      'Wilt the spinach in a non-stick pan with spray oil for 1 minute.',
      'Lower the heat, pour in the eggs and stir gently until set.',
      'Toast the sourdough and spoon the scramble on top.',
    ],
    batch: null,
  },
  curated_veg_cottage_toast_egg: {
    minutes: 10,
    steps: [
      'Bring a pan of water to a gentle simmer, crack in the eggs and poach for 3 to 4 minutes.',
      'Meanwhile, toast the wholemeal bread and spread it with the cottage cheese.',
      'Lift the eggs out with a slotted spoon, drain on kitchen paper and set them on the toast.',
    ],
    batch: null,
  },

  curated_veg_quorn_chilli: {
    minutes: 25,
    steps: [
      'Heat the olive oil and fry herbs and spices to taste for 1 minute, then add the Quorn mince.',
      'Stir in the tomato sauce, drained kidney beans and a splash of water, then simmer for 12 to 15 minutes until piping hot.',
      'While it simmers, cook the rice in boiling water for 10 to 12 minutes and drain.',
      'Serve the chilli over the rice.',
    ],
    batch: 'Chill within an hour; rice keeps 1 day, chilli 2 days or 3 months frozen; reheat until piping hot.',
  },
  curated_veg_quorn_bolognese: {
    minutes: 20,
    steps: [
      'Heat the olive oil and fry the Quorn mince with herbs to taste for 3 to 4 minutes.',
      'Add the tomato sauce and a splash of water, then simmer for 10 minutes until piping hot.',
      'Meanwhile, boil the pasta in salted water for 10 to 12 minutes, then drain.',
      'Toss the pasta through the sauce.',
    ],
    batch: 'The sauce keeps 2 days chilled or 3 months frozen; cook the pasta fresh and reheat the sauce until piping hot.',
  },
  curated_veg_quorn_pieces_curry: {
    minutes: 20,
    steps: [
      'Heat the olive oil and fry herbs and spices to taste for 1 minute.',
      'Add the Quorn pieces, mixed veg and a good splash of water, cover and simmer for 12 minutes until piping hot.',
      'While it simmers, cook the rice in boiling water for 10 to 12 minutes and drain.',
      'Season the curry and serve with the rice.',
    ],
    batch: 'Chill within an hour; rice keeps 1 day, curry 2 days or 3 months frozen; reheat until piping hot.',
  },
  curated_veg_halloumi_veg: {
    minutes: 40,
    steps: [
      'Heat the oven to 200C (180C fan). Cut the potatoes into small chunks, spray with oil and season.',
      'Roast on a large tray for 20 minutes.',
      'Add the mixed veg and sliced halloumi, spray again and roast for 12 to 15 minutes, until golden.',
    ],
    batch: null,
  },
  curated_veg_egg_fried_rice_tofu: {
    minutes: 25,
    steps: [
      'Cook the rice in boiling water for 10 to 12 minutes, drain well and let the steam escape.',
      'Cube the tofu, pat dry with kitchen paper and fry in a large pan with spray oil for 6 to 8 minutes until golden.',
      'Add the rice and peas and stir-fry for 3 to 4 minutes, until piping hot.',
      'Push to one side, scramble the eggs in the space until set, then toss through with seasoning.',
    ],
    batch: null,
  },
  curated_veg_jacket_cheese_beans: {
    minutes: 15,
    steps: [
      'Prick the potato all over and microwave on high for 8 to 10 minutes, turning halfway, until soft.',
      'Warm the baked beans in a small pan until piping hot.',
      'Split the potato, spoon over the beans and scatter the cheddar on top.',
    ],
    batch: null,
  },

  curated_veg_sn_yogurt_whey: {
    minutes: 5,
    steps: [
      'Stir the whey into the Greek yoghurt a little at a time until smooth, adding a splash of water if stiff.',
    ],
    batch: null,
  },
  curated_veg_sn_cottage_pineapple: {
    minutes: 5,
    steps: [
      'Chop the pineapple and serve it over the cottage cheese.',
    ],
    batch: null,
  },
  curated_veg_pre_oats_whey: {
    minutes: 5,
    steps: [
      'Cook the oats with water in the microwave for about 2 minutes, stirring halfway.',
      'Leave for a minute, then stir in the whey with a little more water.',
      'Drizzle over the honey.',
    ],
    batch: null,
  },
  curated_veg_pre_yogurt_ricecakes: {
    minutes: 5,
    steps: [
      'Spoon the Greek yoghurt on to the rice cakes, or serve it in a bowl alongside them.',
      'Drizzle over the honey right before eating.',
    ],
    batch: null,
  },
  curated_veg_post_whey_banana: {
    minutes: 5,
    steps: [
      'Put the milk, whey and banana in a blender and blend until smooth.',
    ],
    batch: null,
  },
  curated_veg_post_skyr_berries: {
    minutes: 5,
    steps: [
      'Spoon the skyr into a bowl, top with the berries and drizzle over the honey.',
    ],
    batch: null,
  },

  // More vegetarian variety
  curated_veg_bf_weetabix_banana: {
    minutes: 5,
    steps: [
      'Put the Weetabix in a bowl and pour over the milk, warmed first if you prefer.',
      'Slice the banana over the top.',
    ],
    batch: null,
  },
  curated_veg_bf_cottage_granola: {
    minutes: 5,
    steps: [
      'Spoon the cottage cheese into a bowl.',
      'Top with sliced banana and the granola right before eating.',
    ],
    batch: null,
  },
  curated_veg_paneer_curry: {
    minutes: 20,
    steps: [
      'Cook the rice in boiling water for 10 to 12 minutes, then drain.',
      'Cube the paneer and brown it in the olive oil for 4 to 5 minutes, turning, then lift it out.',
      'Fry herbs and spices to taste in the same pan for 1 minute, then add the spinach and a splash of water.',
      'When the spinach has wilted, return the paneer, simmer for 3 to 4 minutes and serve with the rice.',
    ],
    batch: 'Chill within an hour; rice keeps 1 day, curry 2 days or 3 months frozen; reheat until piping hot.',
  },
  curated_veg_halloumi_quinoa: {
    minutes: 20,
    steps: [
      'Rinse the quinoa, then simmer it in water for about 15 minutes until tender. Drain well.',
      'Slice the halloumi and cook in a non-stick pan for 2 to 3 minutes on each side, until golden.',
      'Toss the quinoa with the salad and top with the halloumi.',
    ],
    batch: null,
  },
  curated_veg_cottage_jacket: {
    minutes: 10,
    steps: [
      'Prick the potato all over and microwave on high for 8 to 10 minutes, turning halfway, until soft in the middle.',
      'Split it, spoon in the cottage cheese, season with pepper and serve with the salad.',
    ],
    batch: null,
  },
  curated_veg_mushroom_omelette: {
    minutes: 15,
    steps: [
      'Slice the mushrooms and fry in a non-stick pan with spray oil for 5 to 6 minutes, until golden.',
      'Beat the eggs with salt and pepper, pour over the mushrooms and cook gently, drawing in the edges.',
      'When nearly set, scatter over the cheddar, fold and cook for another minute.',
      'Toast the sourdough and serve alongside.',
    ],
    batch: null,
  },
  curated_veg_sn_cheese_toast: {
    minutes: 5,
    steps: [
      'Heat the grill to high and toast the wholemeal bread on one side.',
      'Turn it over, cover with the cheddar and grill for 2 to 3 minutes, until bubbling.',
    ],
    batch: null,
  },
  curated_veg_sn_yogurt_granola_berries: {
    minutes: 5,
    steps: [
      'Spoon the Greek yoghurt into a bowl and top with the berries and granola.',
    ],
    batch: null,
  },
  curated_veg_sn_paneer_apple: {
    minutes: 10,
    steps: [
      'Cube the paneer and brown it in a non-stick pan for 4 to 5 minutes, turning, then season.',
      'Slice the apple and eat it alongside.',
    ],
    batch: null,
  },

  // ─── VEGAN ───────────────────────────────────────────────────────────────
  curated_vg_tofu_scramble: {
    minutes: 10,
    steps: [
      'Pat the tofu dry with kitchen paper and crumble it into a non-stick pan with spray oil.',
      'Add herbs and spices to taste and fry for 5 to 6 minutes, stirring, until lightly golden.',
      'Stir in the spinach until wilted.',
      'Toast the sourdough and pile the scramble on top.',
    ],
    batch: null,
  },
  curated_vg_overnight_oats: {
    minutes: 5,
    steps: [
      'Mix the oats, soya protein and soya milk in a jar or tub until no dry powder is left.',
      'Cover and chill overnight.',
      'Stir, then top with the berries and peanut butter.',
    ],
    batch: 'Keeps 2 days in the fridge, so you can make two jars at once.',
  },
  curated_vg_protein_pancakes: {
    minutes: 15,
    steps: [
      'Blend the oats, vegan protein powder, soya milk and banana to a smooth batter, then rest it for 2 minutes.',
      'Heat a non-stick pan with spray oil over a medium-low heat and spoon in small rounds.',
      'Cook for 2 to 3 minutes, flip carefully and cook for 2 minutes more, until set through.',
      'Spread with the peanut butter.',
    ],
    batch: null,
  },
  curated_vg_soy_yogurt_granola: {
    minutes: 5,
    steps: [
      'Stir the vegan protein powder into the soya yoghurt until smooth.',
      'Top with the granola and berries.',
    ],
    batch: null,
  },
  curated_vg_chickpea_pancakes: {
    minutes: 15,
    steps: [
      'Whisk the chickpea flour, vegan protein powder and soya milk to a smooth batter, adding water if very thick.',
      'Heat a non-stick pan with spray oil and spoon in small rounds of batter.',
      'Cook over a medium-low heat for 2 to 3 minutes on each side, until cooked through with no wet centre.',
      'Top with sliced banana and the peanut butter.',
    ],
    batch: null,
  },
  curated_vg_chia_pudding: {
    minutes: 5,
    steps: [
      'Whisk the vegan protein powder into the soya milk, then stir in the chia seeds.',
      'Leave for 10 minutes, stir again to break up clumps, then cover and chill for at least 2 hours.',
      'Top with the berries.',
    ],
    batch: 'Keeps 2 days in the fridge, so you can make it ahead.',
  },
  curated_vg_green_smoothie: {
    minutes: 5,
    steps: [
      'Put the soya milk and spinach in a blender and blend until no leaves are left.',
      'Add the oats, vegan protein powder, berries and peanut butter and blend until smooth.',
    ],
    batch: null,
  },
  curated_vg_beans_tofu_toast: {
    minutes: 10,
    steps: [
      'Crumble the tofu into a non-stick pan with spray oil and seasoning and fry for 5 to 6 minutes.',
      'Warm the baked beans in a small pan until piping hot.',
      'Toast the wholemeal bread and top with the beans, with the scrambled tofu alongside.',
    ],
    batch: null,
  },
  curated_vg_tempeh_avocado_wrap: {
    minutes: 15,
    steps: [
      'Slice the tempeh thinly, season and fry in a non-stick pan with spray oil for 3 to 4 minutes on each side.',
      'Mash the avocado with a pinch of salt and pepper and spread it over the tortilla wrap.',
      'Add the spinach and tempeh, fold in the ends and roll up tightly.',
    ],
    batch: null,
  },
  curated_vg_soyyog_pb_banana: {
    minutes: 5,
    steps: [
      'Stir the vegan protein powder into the soya yoghurt until smooth.',
      'Top with sliced banana, the peanut butter and the mixed seeds.',
    ],
    batch: null,
  },

  curated_vg_tofu_stirfry: {
    minutes: 25,
    steps: [
      'Cook the rice in boiling water for 10 to 12 minutes, then drain.',
      'Press the tofu dry with kitchen paper, cube it and fry with spray oil for 8 to 10 minutes, turning, until golden.',
      'Add the stir-fry veg, seasoning and a splash of water, then stir-fry for 3 to 4 minutes.',
      'Serve over the rice.',
    ],
    batch: 'Chill within an hour, eat within a day and reheat until piping hot.',
  },
  curated_vg_tempeh_sweetpot: {
    minutes: 20,
    steps: [
      'Prick the sweet potato and microwave on high for about 8 minutes, turning halfway, until soft.',
      'Cube the tempeh and fry with spray oil and seasoning for 6 to 8 minutes, turning, until browned.',
      'Steam or boil the broccoli for 4 to 5 minutes.',
      'Cut up the sweet potato and serve in a bowl with the tempeh and broccoli.',
    ],
    batch: 'Keeps 2 days chilled; reheat until piping hot.',
  },
  curated_vg_lentil_chilli: {
    minutes: 25,
    steps: [
      'Heat the olive oil and fry herbs and spices to taste for 1 minute.',
      'Add the tomato sauce, lentils, drained kidney beans and a splash of water, then simmer for 12 to 15 minutes.',
      'While it simmers, cook the rice in boiling water for 10 to 12 minutes and drain.',
      'Season the chilli and serve over the rice.',
    ],
    batch: 'Chill within an hour; rice keeps 1 day, chilli 2 days or 3 months frozen; reheat until piping hot.',
  },
  curated_vg_chickpea_lentil_curry: {
    minutes: 20,
    steps: [
      'Heat the olive oil and fry herbs and spices to taste for 1 minute.',
      'Add the lentils, drained chickpeas and water to cover, then simmer for 10 minutes, mashing a few to thicken.',
      'While it simmers, cook the rice in boiling water for 10 to 12 minutes and drain.',
      'Stir the spinach into the curry until wilted, season and serve with the rice.',
    ],
    batch: 'Chill within an hour; rice keeps 1 day, curry 2 days or 3 months frozen; reheat until piping hot.',
  },
  curated_vg_quorn_curry: {
    minutes: 20,
    steps: [
      'Heat the olive oil and fry herbs and spices to taste for 1 minute.',
      'Add the Quorn vegan pieces, mixed veg and a good splash of water, cover and simmer for 12 minutes until piping hot.',
      'While it simmers, cook the rice in boiling water for 10 to 12 minutes and drain.',
      'Season the curry and serve with the rice.',
    ],
    batch: 'Chill within an hour; rice keeps 1 day, curry 2 days or 3 months frozen; reheat until piping hot.',
  },
  curated_vg_seitan_potato_greens: {
    minutes: 25,
    steps: [
      'Cut the potatoes into chunks and boil in salted water for 15 to 20 minutes.',
      'Slice the seitan and fry in the olive oil with seasoning for 5 to 6 minutes, until browned at the edges.',
      'Add the green beans to the potato pan for the last 5 minutes.',
      'Drain and serve with the seitan.',
    ],
    batch: 'Keeps 2 days chilled and reheats until piping hot, but is not one for the freezer.',
  },
  curated_vg_seitan_noodles: {
    minutes: 15,
    steps: [
      'Slice the seitan and fry in the olive oil for 4 to 5 minutes, until browned.',
      'Add the stir-fry veg and stir-fry for 3 to 4 minutes.',
      'Add cooked noodles suitable for vegans, a splash of water and seasoning, and toss until piping hot.',
    ],
    batch: null,
  },
  curated_vg_tofu_sweetpot: {
    minutes: 20,
    steps: [
      'Prick the sweet potato and microwave on high for about 8 minutes, turning halfway, until soft.',
      'Press the tofu dry, cube it and fry with spray oil and seasoning for 8 to 10 minutes, turning, until golden.',
      'Steam or boil the broccoli for 4 to 5 minutes.',
      'Cut up the sweet potato and serve in a bowl with the tofu and broccoli.',
    ],
    batch: 'Keeps 2 days chilled; reheat until piping hot.',
  },
  curated_vg_soya_mince_bolognese: {
    minutes: 25,
    steps: [
      'Cover the soya mince with hot water and leave for 5 to 10 minutes, then drain and press out the excess.',
      'Fry the soya mince in the olive oil with herbs to taste for 3 minutes.',
      'Add the tomato sauce and a splash of water, then simmer for 8 to 10 minutes.',
      'Meanwhile, boil the pasta in salted water for 10 to 12 minutes, drain and toss through the sauce.',
    ],
    batch: 'The sauce keeps 2 days chilled or 3 months frozen; cook the pasta fresh and reheat the sauce until piping hot.',
  },
  curated_vg_blackbean_sweetpot: {
    minutes: 20,
    steps: [
      'Prick the sweet potato and microwave on high for about 8 minutes, turning halfway, until soft.',
      'Heat the olive oil and fry herbs and spices to taste for 1 minute.',
      'Add the drained black beans, mixed veg and a splash of water, then simmer for 6 to 8 minutes until piping hot.',
      'Cut up the sweet potato and serve in a bowl with the beans and veg.',
    ],
    batch: 'Keeps 2 days chilled or 3 months frozen; reheat until piping hot.',
  },

  curated_vg_sn_edamame: {
    minutes: 5,
    steps: [
      'Boil the edamame for 3 to 5 minutes, then drain.',
      'Sprinkle with salt and eat warm or cold.',
    ],
    batch: null,
  },
  curated_vg_sn_soy_yogurt_pb: {
    minutes: 5,
    steps: [
      'Spoon the soya yoghurt into a bowl and swirl the peanut butter through.',
    ],
    batch: null,
  },
  curated_vg_sn_pea_shake_berries: {
    minutes: 5,
    steps: [
      'Shake or blend the vegan protein powder with the soya milk until smooth.',
      'Eat the berries alongside, or blend them into the shake.',
    ],
    batch: null,
  },
  curated_vg_pre_soy_oats_banana: {
    minutes: 5,
    steps: [
      'Cook the oats with water in the microwave for about 2 minutes, stirring halfway.',
      'Leave for a minute, then stir in the soya protein with a little more water.',
      'Top with sliced banana.',
    ],
    batch: null,
  },
  curated_vg_post_pea_oats_berries: {
    minutes: 5,
    steps: [
      'Cook the oats with water in the microwave for about 2 minutes, stirring halfway.',
      'Leave for a minute, then stir in the vegan protein powder with a little more water.',
      'Top with the berries.',
    ],
    batch: null,
  },
  curated_vg_post_soy_banana_shake: {
    minutes: 5,
    steps: [
      'Put the soya milk, soya protein and banana in a blender and blend until smooth.',
    ],
    batch: null,
  },

  // More vegan snacks and mains
  curated_vg_sn_chickpeas: {
    minutes: 35,
    steps: [
      'Heat the oven to 200C (180C fan). Drain and rinse the chickpeas, then dry well with kitchen paper.',
      'Toss on a tray with the olive oil, salt and spices to taste.',
      'Roast for 25 to 30 minutes, shaking the tray halfway, until golden and crisp.',
    ],
    batch: 'Keeps 2 days chilled in a sealed tub, though they soften and need crisping again in a hot oven.',
  },
  curated_vg_sn_shake_apple: {
    minutes: 5,
    steps: [
      'Shake or blend the vegan protein powder with the soya milk until smooth.',
      'Slice the apple and eat it alongside.',
    ],
    batch: null,
  },
  curated_vg_sn_tofu_edamame: {
    minutes: 15,
    steps: [
      'Pat the tofu dry, cube it and fry with spray oil for 8 to 10 minutes, turning, until golden.',
      'Boil the edamame for 3 to 5 minutes and drain.',
      'Put both in a bowl and season to taste.',
    ],
    batch: null,
  },
  curated_vg_sn_edamame_ricecakes: {
    minutes: 10,
    steps: [
      'Boil the edamame for 3 to 5 minutes, then drain.',
      'Crush lightly with a fork, season, and spoon on to the rice cakes right before eating.',
    ],
    batch: null,
  },
  curated_vg_chickpea_quinoa_lentil_bowl: {
    minutes: 20,
    steps: [
      'Rinse the quinoa, then simmer it in water for about 15 minutes until tender. Drain well.',
      'Heat the olive oil and fry herbs and spices to taste for 1 minute.',
      'Add the drained chickpeas, lentils and a splash of water and cook for 5 to 6 minutes, until piping hot.',
      'Stir in the spinach until wilted, then spoon over the quinoa.',
    ],
    batch: 'Keeps 2 days chilled or 3 months frozen; reheat until piping hot.',
  },
  curated_vg_lentilpasta_tomato_spinach: {
    minutes: 15,
    steps: [
      'Boil the lentil pasta in salted water for 6 to 8 minutes, then drain.',
      'Meanwhile, warm the tomato sauce with herbs to taste and stir in the spinach until wilted.',
      'Toss the pasta through the sauce.',
    ],
    batch: 'The sauce keeps 2 days chilled or 3 months frozen; cook the lentil pasta fresh.',
  },
  curated_vg_tofu_asparagus_stirfry: {
    minutes: 25,
    steps: [
      'Cook the rice in boiling water for 10 to 12 minutes, then drain.',
      'Press the tofu dry, cube it and fry in the olive oil for 8 to 10 minutes, turning, until golden.',
      'Snap the woody ends off the asparagus and cut the spears into short lengths.',
      'Add to the pan with seasoning and a splash of water, stir-fry for 4 to 5 minutes and serve over the rice.',
    ],
    batch: 'Chill within an hour, eat within a day and reheat until piping hot.',
  },
});

/** The method for a curated meal id, or null when there is none. */
export function getMealMethod(mealId) {
  return MEAL_METHODS[mealId] ?? null;
}
