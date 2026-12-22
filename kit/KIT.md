# Exercise loop kit: rules for building one exercise

One file per exercise: `ex/<id>.js`. Never edit kit*.js, run.py or another exercise's file. If the kit needs something, write it inside your own file.
Read `kit_pose.js`, `kit_end.js` (helpers) and these worked examples first: ex/dumbbell-lateral-raise.js (free weights, FK arms), ex/barbell-bench-press.js (lying), ex/romanian-deadlift-barbell.js (hinge), ex/lat-pulldown-wide-grip.js (seated cable), ex/leg-press.js (machine with a sled).
The Setup / Execution / Watch text comes from `list.csv` (python csv, column ID). The movement must show exactly that copy: grip, stance, range, and body position. Primary and secondary muscles must be the CSV's.

## World
1 unit = 10 cm. Y up, floor y=0, figure faces +Z, figure's LEFT is +X (s=+1). Figure 1.75 m.
Standing: pelvis (hip centre) y 8.55-8.6 with ankles y .71 (hip to ankle at most ~7.95). Shoulder joint is ~5.4 above the hip and at x=2.17. Hip joints x=.99. Upper arm DIM.LUP 2.57, forearm DIM.LF 2.63, wrist to grip DIM.GR .9. Thigh DIM.LT 3.52, shin DIM.LS 4.46.
Seated: pelvis y = seat top + .85. Lying on the back: pitch -90, pelvis y = bench top + 1.2, head towards -Z. Prone: pitch 90. Chest surface is ~1.1 in front of the shoulder line, back ~1.0 behind, top of thigh ~.8 above the bone.

## start({...})
primary, secondary[] (names: chest back quads hamstrings glutes triceps biceps front_delts side_delts rear_delts traps calves forearms abs adductors tibialis neck), first:'lift' (default; moves on effort first) or 'lower' (starts at the top, lowers first: squats, presses from lockout, hinges), cam [x,y,z] DIRECTION only (distance and framing are automatic), rects [[x,z,w,d]] floor contact shadows of equipment, update(r) with r 0 = start pose, 1 = end of the range.
update must be a pure function of r. Start pose must match the end of the loop (r=0).
pose({pelvis:V, pitch (+ leans forward), yaw, roll, spine (deg of extra flexion), side, twist, neck, head, clav:{e elevation,p protraction} or {L:{},R:{}}, arm(S,s), leg(H,s)}).
arm returns {G: grip point (centre of the bar/handle in the hand), k: thumb direction, pole: direction the elbow points, f: finger direction or omit for a straight wrist, curl 0 open .. 1 fist}. Palm faces f x k on the left, mirrored on the right. Overhand bar grip: k:V(-s,0,0) (thumbs towards the middle) with the palm facing down/back/away; underhand: k:V(s,0,0). Neutral with arms down: k:V(0,0,1).
leg returns {A: ankle, pole: direction the knee points, foot: optional quaternion}. Flat foot: A.y = .71. On tiptoe: rot(V(1,0,0),deg) with the ankle raised so the toes stay on the floor.
out.L/out.R {S,E,W,G,f,k} and out.legL/legR {H,K,A} give solved joints after pose(); use them to place dumbbells, cables and pads.
Equipment helpers: barbell, ezbar, dumbbell, along, bench, tower, pulley, pullbar, link, box, rod, add, vinyl(), steel, dark, chrome, plate.

## Rules
- Contact: hands on the handle, pads on the limb, feet planted, backs on pads, bodies resting on seats and floors. No limb or bar passing through the body or equipment.
- Real gym machine shapes: base on the floor, uprights, pads, stack or plates. No amber or red equipment, no text, no logos.
- Alternating or single-arm exercises: show one side working through the rep (figure's left unless the copy says otherwise), the other arm placed as the copy says.
- Static holds: r may only be a small breath or tremor; the pose is the exercise.
- Camera: 3/4 view that shows the primary muscle AND the movement, not hidden by plates, uprights or limbs. Back, glute, hamstring, rear delt and tricep work usually needs a rear 3/4 view.
- Joint limits: knees and elbows never bend backwards or lock hard; spine flat unless the exercise is spinal flexion; natural wrists.

## Check, then hand over
`python3 run.py check <id>` writes chk/<id>.png: top row start/middle/end from the loop camera, bottom row the end pose from the side, front and back. reachMiss should be under ~.15 (above that a hand or foot cannot reach its target). LOOK at the picture with Read, compare it with the copy, fix, and repeat until it is right. `python3 zoom.py out.png '[["<id>",r,[dx,dy,dz],"light",zoom,[tx,ty,tz]]]'` gives close-ups for contact points. Do NOT run `run.py loop`: the lead renders.
Share a family file when exercises differ only by details (put it in ex/_<yourgroup>.js and import it).
Finish with one line per id: `ok` or `review: <what you are unsure of>`.
