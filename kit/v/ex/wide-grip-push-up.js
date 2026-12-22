import {start,V,lerp,plank,palm} from './_wB.js';
const Z=5.0,X=4.25;
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[17,8,32],cam2:[-29,7,20],setup:{cam:[-29,7,20]},fault:{red:['hips','lower_back'],cam:[36,6,11]},follow:0,rects:[[X,Z,1.1,2],[-X,Z,1.1,2],[.95,-8,.9,1],[-.95,-8,.9,1],[0,0,2.6,9]],update(r,M){const x=M.bad,j=1-M.set;
 plank({sag:x,kneel:j,toe:V(0,.12,-8.4),sh:lerp(4.62,1.75,r)+1.5*x,phi:lerp(68,82,r),clav:{p:lerp(4,-6,r)},arm:(S,s)=>({...palm(X,Z,s,-14),pole:V(s*1,.35,-.45)})})}});
