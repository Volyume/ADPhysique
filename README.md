# Exercise loops and videos

Never merge this branch into main. It shares no history with it. Copy the files to storage from here.

- `v2/`: demonstration videos (296 so far) for exercises used in plans. `<id>-dark.mp4` and `<id>-light.mp4` have no audio track. `<id>.m4a` is the narration, the same length as the video and shared by both themes. `<id>.json` gives the setup, execution and watch times in seconds.
- `v1/`: silent 5.2 second loops.
- `manifest.json` (version 2) lists only files that passed the checks. `review` is filled where a person should look.
- `copy-changes.json`: approved corrections to Setup text. The app text must be changed to match the narration.
- `copy-changes-2.json`: the second approved set, for exercises not in plans: `text` (field, old, new) and `tags` (primary, secondary, equipment).
- `kit/`: the source used to render everything.

## Voice
Narration is computer generated with Kokoro-82M v1.0, voice `bm_george` (British English), run locally through kokoro-onnx. The model weights are published under the Apache License 2.0, which allows commercial use: https://huggingface.co/hexgrad/Kokoro-82M

## Figure
The body model comes from MakeHuman's base mesh and targets, released as CC0.
