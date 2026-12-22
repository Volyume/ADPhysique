import {start,V,lerp,plank,palm} from './_a_press.js';
import * as VA from './_va.js';
const Z=5.0,X=2.75;
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[25,3,27],cam2:[-31,5,18],setup:{cam:[-31,5,18]},fault:{red:['hips','lower_back'],cam:[37,5,10]},follow:0,rects:[[X,Z,1.1,2],[-X,Z,1.1,2],[.95,-8,.9,1],[-.95,-8,.9,1],[0,0,2.6,9]],update(r,M){const x=M.bad,j=1-M.set;
 plank({sag:x,kneel:j,toe:V(0,.12,-8.4),sh:lerp(5.12,1.75,r)+1.5*x,phi:lerp(68,82,r),clav:{p:lerp(4,-6,r)},arm:(S,s)=>({...palm(X,Z,s,4),pole:V(s*1,.2,-1)})})}});
