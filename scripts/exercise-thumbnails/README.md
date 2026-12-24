# Exercise stills

Small pictures for the exercise lists, cut from the demonstration videos on the `exercise-loops` branch. The app fetches them from that branch; they are not in the app bundle.

## Running it

GitHub, Actions, "Exercise stills", Run workflow, on `main`. Tick "dry run" to cut the pictures and report without committing. Run it again whenever videos are added or replaced: only stills whose video, moment or settings changed are cut. The job commits `thumbs/` and `thumbs.json` to `exercise-loops` and nothing else. It never writes to main.

If any video cannot be read, the job fails, lists every one, and commits nothing.

## Which moment is used

Three quarters through the video's execution part (from its cue file). That part is two repetitions, so this is the far point of the second one. The plain midpoint of a video usually falls between repetitions, with the figure back at the start. A video with no cue file uses its midpoint.

## Choosing another moment for one exercise

Add it to `overrides.json` as seconds into the video, by the exercise's name in `manifest.json`, land it on main and run the workflow again:

```json
{ "barbell-hang-power-clean": 9.4 }
```

Avoid the end of a video: the "watch" part shows the mistake.

## The files on the branch

- `thumbs/<slug>-dark.webp` and `thumbs/<slug>-light.webp`: 160 px square.
- `thumbs.json`: what the app reads. Each value is a short hash of the still, and it goes in the still's address, so a replaced still is fetched again by phones that hold the old one.
- `thumbs/state.json`: what each still was cut from.

They are not in `manifest.json` because `kit/publish2.py` writes that file from scratch each time. A clone used by the kit must pull before it publishes, or its push is refused.
