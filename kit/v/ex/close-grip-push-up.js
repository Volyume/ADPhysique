import {start,V,lerp,pu,palm} from './_wH.js';
const Z=4.6,X=1.35;
start({primary:'chest',secondary:['triceps'],first:'lower',cam:[23,8,28],cam2:[-29,8,19],setup:{cam:[-29,8,19]},fault:{red:['elbows','shoulders'],cam:[13,18,29]},follow:0,rects:[[0,Z,3.8,2],[.95,-8,.9,1],[-.95,-8,.9,1],[0,0,2.6,9]],update(r,M){const x=M.bad,j=1-M.set;
 pu({kneel:j,sh:lerp(5.05,1.95,r)+.1*x,phi:lerp(68,82,r),clav:{p:lerp(5,-5,r)},arm:(S,s)=>({...palm(X,Z,s,6),pole:V(s*lerp(lerp(.45,.30,r),1.7,x),lerp(.3,.35,x),lerp(-1,-.1,x))})})}});
