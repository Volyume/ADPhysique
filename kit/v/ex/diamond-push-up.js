import {start,V,lerp,plank,palm} from './_a_press.js';
import * as VA from './_va.js';
const Z=4.4;
start({primary:'triceps',secondary:['chest'],first:'lower',cam:[27,17,-14],cam2:[-30,11,16],setup:{cam:[-30,11,16]},fault:{red:['elbows'],cam:[16,24,-20]},follow:0,rects:[[0,Z,2.6,2],[.95,-8,.9,1],[-.95,-8,.9,1],[0,0,2.6,9]],update(r,M){const x=M.bad,j=1-M.set;
 plank({kneel:j,toe:V(0,.12,-8.4),sh:lerp(4.95,2.15,r),phi:lerp(68,81,r),clav:{p:lerp(6,-3,r)},arm:(S,s)=>({...palm(.7,Z,s,25),pole:V(s*(.75+1.0*x),.3,-1+.95*x)})})}});
