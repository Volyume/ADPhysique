import {redSide,start,lerp,rearSquat,reach,upFault} from './_wI.js';
redSide(1);start({primary:'quads',secondary:['glutes'],first:'lower',cam:[28,5,20],cam2:[-29,5,17],setup:{cam:[28,5,20]},fault:{red:['knees'],cam:[7,6,34],phase:upFault(.8)},update(r,m){const b=m.bad,q=1-m.set;
 rearSquat(r,m,{sh:[1,37],p:[4,33],tr:[-6,-27],kn:[72,76],pf:[18,26],cave:.7*b,clav:{p:6+4*r},arm:(S,s)=>reach(S,s,lerp(lerp(22,82,r),6,q),{x:.08})})}});
