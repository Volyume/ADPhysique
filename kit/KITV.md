# Turning a finished loop into a demonstration video

Every plan exercise already has a finished, approved movement in `v/ex/<id>.js` (a copy of the loop source). You add a setup movement, the common mistake and a second camera to that file. Read KIT.md first for the figure, units and helpers, then these five finished examples: v/ex/romanian-deadlift-barbell.js, lat-pulldown-wide-grip.js, dumbbell-lateral-raise.js, leg-press.js, barbell-bench-press.js.

## What the video shows (narration timing is automatic)
1. s: setup, about 5 to 6 s. `m.set` goes 0 to 1 while r=0. set=1 is exactly the existing start pose. At the end of the video the same movement plays backwards, so set=0 is also the closing pose.
2. a: first rep from `cam2`. 3. l: second rep from the existing `cam`.
4. m: one slow rep showing the main fault from the Watch copy, then its correction, then the finish of the rep.

## What to add to start({...})
- `cam2:[x,y,z]` a clearly different angle for the first rep, 40 degrees or more from `cam`, that still shows the working muscle and is not blocked by plates or uprights (a mirrored version of `cam` is often right).
- `setup:{cam:[x,y,z]}` camera for the setup (often cam or cam2).
- `fault:{red:[...], mode?, cam?, dim?}`. `red` = the body part that suffers or cheats in the Watch copy, one or two of: lower_back knees elbows wrists shoulders neck upper_back hips ankles, or a muscle name (traps, front_delts, biceps ...).
- `update(r,m)` takes a second argument: `const b=m.bad,q=1-m.set;`. b 0..1 is how far into the mistake, q 1..0 is how far from ready in the setup. With b=0 and q=0 the result must be IDENTICAL to the original.
- Fault modes: default goes into the fault, holds it at r=1, corrects it in place (b 1 to 0 at r=1), then finishes the rep. `mode:'redo'` shows the whole faulty rep, returns to the start, then a clean rep; use it when the fault takes a different path (bar behind the neck, wrong start, swinging, bouncing, rushing) or shows at the start of the rep. `m.f` is 1 during the faulty part. For anything else give `phase:u=>[r,bad,f]` with u 0..1 covering the whole section, starting and ending at r=0, bad=0.
- If the original has its own `phase(t)`: add `reps:n` = how many equal repetitions that phase contains in 4.7 s when each one starts and ends at the start pose (swings: 2 or 3); leave it out when it is one long sequence (get-ups, carries, left then right). Give `fault.phase` for these.
- The camera follows by itself when the pose gets much smaller (hinges, squats). `follow:0` turns that off, `follow:.7` forces it.

## Rules
- The setup must show the Setup copy: sitting back onto the pad, taking the grip, planting the feet, un-racking, lying down the last part, bracing from a slouch to tall. Simple and natural. Hands go to the handle from a believable place by a path that clears the body and equipment (see the lat pulldown), or stay on it. Feet do not slide: lift or keep them planted.
- The fault must be the one in the Watch copy, exaggerated enough to be obvious on a phone, still physically possible, hands and pads still in contact. No limb through the body or equipment.
- No text, arrows or badges. No other colours.
- Do not change the approved movement, grip, equipment or `cam`.
- Shared files v/ex/_*.js: only change ones belonging to your groups, only by adding optional parameters whose defaults keep every existing exercise identical (other exercises import them). Functions there that call pose() need to pass m through.
- Never touch kit*.js, v/kit.js, vrun.py, ex/, the queue files or git. Do not run `vrun.py make`. Do not launch agents.

## Check
`python3 vrun.py check <id> [<id>...]` (up to 6 at once) writes chk/v_<id>.png: top row setup at the start, middle and end, then first rep from cam2; bottom row second rep from cam, going into the fault, fault held, after the correction starts. It prints reach miss for setup and fault: keep both under .15. LOOK at every picture with Read, compare with the copy, fix and recheck. Close-ups: write your own small variant if you really need one.
When an id is right, append it on its own line to `vapproved_<yourgroup>.txt` so it can be rendered straight away. Do not wait until the end to do this.
