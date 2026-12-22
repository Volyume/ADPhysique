# Building the remaining exercises, video-ready

Read KIT.md, then KITV.md, in full. This file adds to them and wins where they differ. You build each exercise from nothing directly in `v/ex/<id>.js`, import from '../kit.js', and give it everything KITV.md asks for in one go: start pose, movement, cam, cam2, setup, fault.

## Work order
- Your ids are in wgroups.json under your group letter, most used first. Keep that order. Copy (Setup, Execution, Watch), muscles and equipment: list.csv by ID.
- Most are close relatives of one of the 296 finished exercises in v/ex. Find the nearest one first (ls v/ex, and the shared files v/ex/_*.js hold parametric builders for whole families: presses, flys, push-ups, rows, pulldowns, squats, hinges, lunges, curls, extensions, carries, ballistic lifts, planks). Import its builder and change what is really different: grip, stance, bench angle, equipment, range, tempo. Do not copy large blocks of code. Different names with the same movement can share almost everything, but every exercise must show its own defining feature clearly (for example a paused bench press visibly pauses, a deficit deadlift stands on a plate).
- Put new shared code for your group in `v/ex/_<group>.js` (for example _wA.js). Do not edit any existing v/ex/_*.js or any existing v/ex/<id>.js: other workers and the running render queue use them. If a builder lacks an option, copy that one function into your own file.
- One-sided exercises: put {"<id>": 1 or 2} in your own `sides_<group>.json` (same meaning as sides.json: 1 lights one side only, 2 lights only the arm muscles on one side). Red on one side only: see redSide in _e_arms.js and redArm in _vf.js.
- New floor shadows must be transparent MeshBasicMaterial with depthWrite false. Everything else uses the kit materials (steel, dark, vinyl, chrome and so on). Bands are #6b675f. Never use other bright colours, text or logos.

## Correctness
The owner is a competitive bodybuilder. Wrong form is the worst outcome, then hands that don't touch the handle, limbs through the body or equipment, and feet that slide. If the copy itself is wrong or contradicts how the lift is really done, show the correct form and report it. Fast or explosive moves keep a natural speed. Static holds: a slow move into position, a hold with small breathing, and back, so the figure is not frozen. Moves that travel (walks, carries, sleds, stairs, jumps) stay in place or go out and back so the loop closes.

## Checking
`python3 vrun.py check <ids>` (up to 6 at once) for the 8 stills. LOOK at every picture, at full size when hands, feet or equipment are close. Reach miss under .15. Fix, recheck, then append the id to `vapproved_<group>.txt` straight away. The machine has two cores and a render queue has priority, so checks are slow: author several files, then check them together, and write the next files while a check runs in the background.
Never touch kit files, v/kit.js, vrun.py, run.py, vapproved.txt, git, or other groups' files. Never run `vrun.py make`. Do not launch agents.

## Final message
Only: ids needing a human look, one per line `<id>: <reason>`; ids whose copy is wrong, with a proposed wording; and `done: <count>`.

## Processor use (added 17:50)
Checks now take turns: `vrun.py check` waits until the previous one is finished. Send full batches of 5 or 6 ids, one check at a time per worker, and avoid your own browser scripts unless really needed (if you write one, take the same lock: fcntl.flock on /home/claude/w/check.lock).

## Camera taste (added 18:25)
Never film a lying or seated figure from between or behind spread legs at low height, and never put red on the inner thighs or groin from the front: it looks wrong in the app. Use a side, three-quarter or higher view and mark the hips from the side, the lower back or the knees instead.
In barbell shots make sure no plate hides the fault.
