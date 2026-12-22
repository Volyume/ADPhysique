import {start,V,lerp,kneePlank,palm} from './_wB.js';
const Z=4.35,X=2.7;
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[25,4,27],cam2:[-31,6,18],setup:{cam:[-31,6,18]},fault:{red:['hips','lower_back'],cam:[37,5,10]},follow:0,rects:[[X,Z,1.1,2],[-X,Z,1.1,2],[.95,-6,1.1,4.6],[-.95,-6,1.1,4.6]],update(r,M){const x=M.bad,j=1-M.set;
 kneePlank({sh:lerp(5.1,1.8,r)+1.7*x,sag:x,j,clav:{p:lerp(4,-6,r)},neck:-14,arm:(S,s)=>({...palm(X,Z,s,4),pole:V(s*.95,.2,-1)})})}});
