import {start,V,lerp,pu,palm,box,add,steel,vinyl} from './_wH.js';
const Y=4.4,ZB=4.35,X=2.75,Z=4.35;
add(box(9,.6,2.7,.24),vinyl(),V(0,Y-.3,ZB));add(box(7.6,.45,.6),steel,V(0,Y-.82,ZB));for(const s of [1,-1]){add(box(.55,Y-.9,.55),steel,V(3.2*s,(Y-.9)/2+.2,ZB));add(box(.7,.4,3.4),steel,V(3.2*s,.22,ZB))}
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[26,7,26],cam2:[-31,8,16],setup:{cam:[-31,8,16]},fault:{red:['hips','lower_back'],cam:[37,6,8]},follow:0,rects:[[3.2,ZB,.7,3.4],[-3.2,ZB,.7,3.4],[.95,-7.4,.9,1],[-.95,-7.4,.9,1]],update(r,M){const x=M.bad,j=1-M.set;
 pu({sag:.62*x,kneel:.45*j,toe:V(0,.12,-7.6),sh:lerp(9.3,5.95,r)+.9*x,phi:lerp(52,66,r),neck:-12,clav:{p:lerp(4,-6,r)},arm:(S,s)=>({...palm(X,Z,s,4,Y),pole:V(s*1,.15,-1)})})}});
