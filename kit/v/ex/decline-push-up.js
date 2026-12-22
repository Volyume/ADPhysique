import {start,V,lerp,plank,palm,box,add,steel,vinyl} from './_a_press.js';
const Z=5.0,X=2.75,Y=3.6,ZB=-7.7;
add(box(7.4,.6,2.7,.24),vinyl(),V(0,Y-.3,ZB));add(box(6,.45,.6),steel,V(0,Y-.82,ZB));
for(const s of [1,-1]){add(box(.55,Y-.9,.55),steel,V(2.5*s,(Y-.9)/2+.2,ZB));add(box(.7,.4,3),steel,V(2.5*s,.22,ZB))}
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[25,3.5,27],rects:[[X,Z,1.1,2],[-X,Z,1.1,2],[2.5,ZB,.7,3],[-2.5,ZB,.7,3],[0,1,2.6,8]],update(r){
 plank({toe:V(0,Y+.12,-8.1),sh:lerp(5.12,2.05,r),phi:lerp(78,92,r),neck:lerp(-16,-26,r),head:lerp(-8,-14,r),clav:{p:lerp(4,-6,r)},arm:(S,s)=>({...palm(X,Z,s,4),pole:V(s*1,.2,-1)})})}});
