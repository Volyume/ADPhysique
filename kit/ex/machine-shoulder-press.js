import {start,pose,V,D,lerp,pressMachine,box,add,rod,steel} from './_a_press.js';
const PY=14.0,PZ=-6.4,m=pressMachine({rec:6,pivot:[PY,PZ],h0:[11.45,.55],ang:-44,tz:-8.6,fz:-6.4});
for(const s of [1,-1]){add(box(.55,PY+.4,.8),steel,V(2.9*s,(PY+.4)/2,PZ));add(box(.7,.42,3),steel,V(2.9*s,.24,PZ))}
add(box(5.8,.5,.6),steel,V(0,.8,PZ));add(box(5.8,.5,.6),steel,V(0,9.2,PZ));
start({primary:'front_delts',secondary:['triceps','side_delts'],first:'lift',cam:[21,6,31],rects:[...m.rects,[2.9,PZ,.7,3],[-2.9,PZ,.7,3]],update(r){
 pose({pelvis:V(0,5.38,.2),pitch:-6,neck:5,clav:{e:lerp(1,17,r)},arm:(S,s)=>({G:m.handle(r,s),k:V(-s,0,0),pole:V(s*1,lerp(-1,-.4,r),.4)}),leg:(H,s)=>({A:V(2.0*s,.71,3.5),pole:V(.3*s,1,.8)})});m.set(r)}});
