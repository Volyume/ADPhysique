import {redSide,start,lerp,pistol,upFault,reach} from './_wI.js';
redSide(1);start({primary:'quads',secondary:['glutes'],first:'lower',cam:[28,5,21],cam2:[-20,6,30],setup:{cam:[28,5,21]},fault:{red:['knees'],cam:[6,6,34],phase:upFault(.8)},update(r,m){const b=m.bad,q=1-m.set;
 pistol(r,m,{p:[2,37],sh:[1,38],th:[3,109],ext:[24,88],cave:.75*b,side:0,clav:{p:6+6*r},arm:(S,s)=>reach(S,s,lerp(lerp(62,84,r),6,q),{x:.02+.14*q})})}});
