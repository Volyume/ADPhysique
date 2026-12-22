import {start,pose,V,D,lerp,palm,box,add,steel,vinyl,rot} from './_a_press.js';
const Y=4.4,ZB=-1.5;
add(box(9,.55,2.7,.24),vinyl(),V(0,Y-.275,ZB));add(box(7.4,.5,.7),steel,V(0,Y-.8,ZB));
for(const s of [1,-1]){add(box(.6,Y-1,.6),steel,V(3.2*s,(Y-1)/2+.25,ZB));add(box(.7,.42,3.2),steel,V(3.2*s,.24,ZB))}
start({primary:'triceps',secondary:['chest','front_delts'],first:'lower',cam:[30,10,-13],rects:[[3.2,ZB,.7,3.2],[-3.2,ZB,.7,3.2],[1,7.5,.9,1.2],[-1,7.5,.9,1.2],[0,1,3,2.5]],update(r){
 pose({pelvis:V(0,lerp(4.05,2.2,r),lerp(1.25,1.45,r)),pitch:lerp(-6,-3,r),neck:3,clav:{e:lerp(-3,9,r)},arm:(S,s)=>({...palm(2.35,-.55,s,-6,Y),curl:.12,pole:V(s*.25,0,-1)}),
  leg:(H,s)=>({A:V(1.05*s,.84,7.8),foot:rot(V(1,0,0),-28),pole:V(.05*s,1,.3)})})}});
